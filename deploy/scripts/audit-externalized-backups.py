"""Produce a deletion-candidate manifest without deleting any local archive."""
import hashlib
import json
from pathlib import Path
import runpy
import subprocess

m=runpy.run_path('/usr/local/sbin/scr-external-backup.py')
status=json.loads((m['STATE']/'status.json').read_text())
assert status['ok'] and status['verified'] and status['archive'].startswith('scr-history-')
archive=status['archive']
items={x['path']:x for x in (json.loads(s) for s in m['borg']('list','--json-lines','::'+archive).splitlines())}
result=[]
for path in sorted(Path('/opt/scr-app/backups').glob('scr_app_data_*.tar.gz')):
    if path.stat().st_size < 500*1024**2:continue
    rel=str(path).lstrip('/')
    assert rel in items and items[rel]['size']==path.stat().st_size
    digest=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(8*1024**2),b''):digest.update(b)
    recovered=hashlib.sha256()
    p=subprocess.Popen(['borg','extract','--stdout','::'+archive,rel],env=m['environment'](),stdout=subprocess.PIPE)
    for b in iter(lambda:p.stdout.read(8*1024**2),b''):recovered.update(b)
    assert p.wait()==0 and digest.digest()==recovered.digest(), 'External archive mismatch'
    row={'path':str(path),'bytes':path.stat().st_size,'sha256':digest.hexdigest(),'external_archive':archive,'restored_stream_verified':True}
    result.append(row)
    print(json.dumps(row),flush=True)
(m['STATE']/'local-cleanup-candidates.json').write_text(json.dumps(result,indent=2))
print(json.dumps({'verified_candidates':len(result),'recoverable_bytes':sum(r['bytes'] for r in result),'deleted':0}),flush=True)
