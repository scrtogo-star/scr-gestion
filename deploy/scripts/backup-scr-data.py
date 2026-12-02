#!/usr/bin/env python3
"""Verified SQLite snapshot and active files; historical backups are kept separately."""
import argparse
import fcntl
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import sqlite3
import tarfile
import tempfile
import time

EXCLUDED = {'audit-backups', 'purge-backups'}

def sha(path):
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()

def run(data, destination, reserve, keep):
    os.umask(0o077)
    destination.mkdir(parents=True, exist_ok=True)
    with (destination / '.backup-v2.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        files = []
        for root, dirs, names in os.walk(data):
            if Path(root) == data:
                dirs[:] = [d for d in dirs if d not in EXCLUDED]
            for name in names:
                path = Path(root) / name
                relative = path.relative_to(data).as_posix()
                if relative in {'scr.sqlite', 'scr.sqlite-wal', 'scr.sqlite-shm', 'scr.sqlite-journal'}:
                    continue
                if path.is_symlink():
                    raise RuntimeError('Unexpected symlink: ' + relative)
                files.append((path, relative))
        database = data / 'scr.sqlite'
        # Allow the snapshot plus a worst-case uncompressed archive and a safety margin.
        required = 2 * database.stat().st_size + sum(p.stat().st_size for p, _ in files) + reserve
        if shutil.disk_usage(destination).free < required:
            raise RuntimeError(f'Insufficient space: need {required} bytes; no backup removed')
        name = time.strftime('scr_active_v2_%Y%m%dT%H%M%SZ', time.gmtime())
        archive = destination / (name + '.tar.gz')
        receipt = destination / (name + '.json')
        if archive.exists() or receipt.exists():
            raise RuntimeError('Backup name already exists')
        partial = destination / (name + '.partial')
        try:
            with tempfile.TemporaryDirectory(prefix='.snapshot-', dir=destination) as folder:
                snapshot = Path(folder) / 'scr.sqlite'
                started = time.monotonic()
                def progress(*_):
                    if time.monotonic() - started > 180:
                        raise RuntimeError('SQLite snapshot timeout')
                source = sqlite3.connect(database.as_uri() + '?mode=ro', uri=True)
                target = sqlite3.connect(snapshot)
                try:
                    source.backup(target, pages=256, progress=progress, sleep=0.1)
                    if target.execute('PRAGMA quick_check').fetchall() != [('ok',)]:
                        raise RuntimeError('Snapshot integrity check failed')
                finally:
                    target.close()
                    source.close()
                manifest = {}
                with tarfile.open(partial, 'w:gz', compresslevel=1) as tar:
                    for path, relative in [(snapshot, 'scr.sqlite')] + files:
                        before = path.stat()
                        digest = sha(path)
                        tar.add(path, arcname=relative, recursive=False)
                        after = path.stat()
                        if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
                            raise RuntimeError('File changed during backup: ' + relative)
                        manifest[relative] = digest
                    content = json.dumps({'files': manifest, 'excluded_history': sorted(EXCLUDED)}).encode()
                    info = tarfile.TarInfo('BACKUP-MANIFEST.json')
                    info.size = len(content)
                    tar.addfile(info, io.BytesIO(content))
                with tarfile.open(partial, 'r:gz') as tar:
                    seen = set()
                    for member in tar:
                        if member.name == 'BACKUP-MANIFEST.json':
                            continue
                        stream = tar.extractfile(member)
                        digest = hashlib.sha256()
                        for block in iter(lambda: stream.read(1024 * 1024), b''):
                            digest.update(block)
                        if digest.hexdigest() != manifest.get(member.name):
                            raise RuntimeError('Archive verification failed: ' + member.name)
                        seen.add(member.name)
                    if seen != set(manifest):
                        raise RuntimeError('Missing archived file')
                with partial.open('rb') as stream:
                    os.fsync(stream.fileno())
                partial.rename(archive)
                record = {'archive': archive.name, 'sha256': sha(archive), 'verified': True,
                          'files': len(manifest), 'bytes': archive.stat().st_size,
                          'sqlite_check': 'ok', 'excluded_history': sorted(EXCLUDED)}
                with receipt.open('x') as stream:
                    json.dump(record, stream, indent=2)
                    stream.flush()
                    os.fsync(stream.fileno())
                # Rotate only verified archives produced by this version, never legacy backups.
                verified = []
                for p in sorted(destination.glob('scr_active_v2_*.json'), reverse=True):
                    metadata = json.loads(p.read_text())
                    candidate = destination / (p.stem + '.tar.gz')
                    if metadata.get('verified') and metadata.get('archive') == candidate.name and candidate.exists():
                        verified.append((candidate, p))
                for old, metadata in verified[keep:]:
                    old.unlink()
                    metadata.unlink()
                print(json.dumps(record), flush=True)
        finally:
            partial.unlink(missing_ok=True)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', type=Path, default=Path('/var/lib/docker/volumes/scr-app_scr_app_data/_data'))
    parser.add_argument('--destination', type=Path, default=Path('/opt/scr-app/backups'))
    parser.add_argument('--reserve-mib', type=int, default=768)
    parser.add_argument('--keep', type=int, default=3)
    args = parser.parse_args()
    if args.keep < 2 or args.reserve_mib < 0:
        parser.error('keep must be at least 2 and reserve must not be negative')
    run(args.data.resolve(), args.destination.resolve(), args.reserve_mib * 1024**2, args.keep)
