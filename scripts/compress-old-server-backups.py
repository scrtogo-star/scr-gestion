"""Lossless compression of old, inactive SQLite backups, never the live database."""
import argparse
import gzip
import hashlib
import json
import os
import shutil
import time
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--root', default='/opt/scr-app/backups')
parser.add_argument('--days', type=int, default=7)
parser.add_argument('--apply', action='store_true')
parser.add_argument('--limit', type=int, default=0)
args = parser.parse_args()
root = Path(args.root).resolve()
cutoff = time.time() - args.days * 86400
paths = sorted(p for p in root.rglob('*.sqlite') if not p.is_symlink() and p.is_file() and p.stat().st_mtime < cutoff and p.stat().st_size > 1024*1024)
if args.limit:
    paths = paths[:args.limit]
print(json.dumps({'candidates': len(paths), 'original_bytes': sum(p.stat().st_size for p in paths), 'apply': args.apply}), flush=True)
saved = 0
for source in paths:
    target = Path(str(source) + '.gz')
    if target.exists():
        print('SKIP existing archive: ' + str(target), flush=True)
        continue
    if not args.apply:
        continue
    assert source.resolve().is_relative_to(root)
    before = source.stat()
    temp = Path(str(target) + '.tmp')
    digest = hashlib.sha256()
    with source.open('rb') as incoming, temp.open('xb') as output:
        os.chmod(temp, 0o600)
        with gzip.GzipFile(filename=source.name, mode='wb', fileobj=output, compresslevel=1, mtime=int(before.st_mtime)) as archive:
            for chunk in iter(lambda: incoming.read(1024*1024), b''):
                digest.update(chunk)
                archive.write(chunk)
        output.flush()
        os.fsync(output.fileno())
    verified = hashlib.sha256()
    with gzip.open(temp, 'rb') as archive:
        for chunk in iter(lambda: archive.read(1024*1024), b''):
            verified.update(chunk)
    assert verified.digest() == digest.digest(), 'Decompressed data mismatch'
    current = source.stat()
    assert (current.st_size,current.st_mtime_ns,current.st_ino) == (before.st_size,before.st_mtime_ns,before.st_ino), 'Source changed'
    if temp.stat().st_size >= before.st_size:
        temp.unlink()
        continue
    compressed = hashlib.sha256()
    with temp.open('rb') as archive:
        for chunk in iter(lambda: archive.read(1024*1024), b''):
            compressed.update(chunk)
    manifests = []
    for manifest in set(source.parent.glob('*SHA256*')) | set(source.parent.glob('*.sha256')):
        if not manifest.is_file() or manifest.name.endswith('.before-compression'):
            continue
        text = manifest.read_text()
        rewritten = []
        changed = False
        for line in text.splitlines():
            parts = line.split(maxsplit=1)
            if len(parts) == 2 and len(parts[0]) == 64:
                name = parts[1].lstrip('*')
                referenced = Path(name) if Path(name).is_absolute() else manifest.parent / name
                if referenced.resolve() == source:
                    assert parts[0].lower() == digest.hexdigest(), 'Original manifest mismatch: ' + str(source)
                    line = compressed.hexdigest() + '  ' + name + '.gz'
                    changed = True
            rewritten.append(line)
        if changed:
            manifests.append((manifest, '\n'.join(rewritten)+'\n'))
    temp.rename(target)
    for manifest, text in manifests:
        original = Path(str(manifest) + '.before-compression')
        if not original.exists():
            shutil.copy2(manifest, original)
        replacement = Path(str(manifest) + '.tmp')
        replacement.write_text(text)
        os.chmod(replacement, 0o600)
        replacement.replace(manifest)
    Path(str(target)+'.sha256').write_text(compressed.hexdigest()+'  '+target.name+'\n')
    record = {'source': str(source), 'archive': str(target), 'original_bytes': before.st_size,
              'compressed_bytes': target.stat().st_size, 'original_sha256': digest.hexdigest(),
              'archive_sha256': compressed.hexdigest(), 'verified_at': time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
    with (root/'compression-history.jsonl').open('a') as ledger:
        ledger.write(json.dumps(record)+'\n')
        ledger.flush()
        os.fsync(ledger.fileno())
    # Only discard the redundant raw copy after a verified replacement and audit record exist.
    source.unlink()
    saved += before.st_size - target.stat().st_size
    print(json.dumps({'file': source.name, 'directory': source.parent.name, 'saved_bytes': before.st_size-target.stat().st_size}), flush=True)
print(json.dumps({'saved_bytes': saved}), flush=True)
