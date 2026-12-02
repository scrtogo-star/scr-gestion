#!/usr/bin/env python3
"""Restore an external backup into temporary files and an isolated PostgreSQL."""
import hashlib
import json
from pathlib import Path
import runpy
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile
import time
import uuid

m = runpy.run_path('/usr/local/sbin/scr-external-backup.py')
borg, command = m['borg'], m['command']
status = json.loads((m['STATE'] / 'status.json').read_text())
assert status['ok'] and status['archive'].startswith('scr-live-')
archive = status['archive']
entries = [json.loads(line) for line in borg('list','--json-lines','::'+archive).splitlines()]
names = {entry['path'] for entry in entries}
assert not any(p.startswith('opt/scr-app/backups/') or '/audit-backups/' in p for p in names)
assert 'opt/scr-app/server.js' in names
size = sum(entry.get('size',0) for entry in entries if entry.get('type') == '-')
if shutil.disk_usage('/var/lib/scr-backup').free < size + 512*1024**2:
    raise RuntimeError('Insufficient space for isolated full restore; production untouched')
container = 'scr-restore-probe-' + uuid.uuid4().hex[:8]
started = False
with tempfile.TemporaryDirectory(prefix='restore-',dir='/var/lib/scr-backup') as folder:
    root=Path(folder)
    command(['borg','extract','::'+archive],cwd=root)
    metadata=next(root.glob('var/lib/scr-backup/stage-*/snapshot.json'))
    stage=metadata.parent
    expected=json.loads(metadata.read_text())['counts']
    db=sqlite3.connect((stage/'scr.sqlite').as_uri()+'?mode=ro',uri=True)
    assert db.execute('PRAGMA integrity_check').fetchall()==[('ok',)]
    counts={t:db.execute('SELECT count(*) FROM '+t).fetchone()[0] for t in expected}
    assert counts==expected
    db.close()
    with tarfile.open(stage/'runtime.tar') as tar:
        assert './server.js' in tar.getnames()
    uploads=list((root/str(m['DATA']).lstrip('/')/'uploads').rglob('*'))
    files=[p for p in uploads if p.is_file()]
    assert files, 'No restored uploads'
    for p in files:
        original=Path('/')/p.relative_to(root)
        assert hashlib.sha256(p.read_bytes()).digest()==hashlib.sha256(original.read_bytes()).digest(), str(p)
    try:
        image=command(['docker','inspect','scr-postgres','--format','{{.Image}}'],capture_output=True,text=True).stdout.strip()
        command(['docker','run','-d','--name',container,'--network','none','--memory','512m','--tmpfs','/var/lib/postgresql/data:rw,size=256m',
                 '-e','POSTGRES_USER=scr_restore_probe','-e','POSTGRES_DB=restore_probe','-e','POSTGRES_HOST_AUTH_METHOD=trust',image],capture_output=True)
        started=True
        for _ in range(40):
            ready=subprocess.run(['docker','exec',container,'pg_isready','-U','scr_restore_probe','-d','restore_probe'],capture_output=True)
            if ready.returncode==0:break
            time.sleep(1)
        else:raise RuntimeError('Restore PostgreSQL not ready')
        with (stage/'postgres.sql').open('rb') as source:
            command(['docker','exec','-i',container,'psql','-U','scr_restore_probe','-d','restore_probe','-v','ON_ERROR_STOP=1'],stdin=source,capture_output=True)
        tables=command(['docker','exec',container,'psql','-U','scr_restore_probe','-d','scr_gestion','-Atc',"SELECT count(*) FROM information_schema.tables WHERE table_schema='public'"],capture_output=True,text=True).stdout.strip()
    finally:
        if started:
            subprocess.run(['docker','rm','-f',container],check=True,capture_output=True)
    result={'archive':archive,'sqlite_integrity':'ok','counts':counts,'restored_uploads_sha256_checked':len(files),
            'postgres_restored':True,'postgres_public_tables':tables,'runtime_archive':'ok','production_modified':False}
    (m['STATE']/'restore-test.json').write_text(json.dumps(result,indent=2))
    (m['CONFIG']/'restore-verified').write_text(archive+'\n')
    print(json.dumps(result),flush=True)
