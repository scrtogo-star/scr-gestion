import importlib.util
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
script = root/'scripts/prepare-bb-photo-revision.py'
source = next(r for r in json.loads(Path('/tmp/bb-current-source.json').read_text()) if r['id']=='82c52ce7-cef4-46b8-a141-15a7e6fdaf60')
source = {k: json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v for k,v in source.items()}
document = '/Users/josias/Documents/Codex/PHOTOS BB (4)_9703938757547395906.docx'
with tempfile.TemporaryDirectory(prefix='scr-revision-test-') as folder:
    path=Path(folder)/'test.sqlite'
    db=sqlite3.connect(path)
    columns=list(source)
    db.execute('CREATE TABLE reports ('+','.join('"'+k+'" TEXT'+(' PRIMARY KEY' if k=='id' else '') for k in columns)+')')
    db.execute('INSERT INTO reports VALUES ('+','.join('?' for _ in columns)+')',[source[k] for k in columns])
    db.commit()
    before=db.execute('SELECT * FROM reports').fetchone()
    base=[sys.executable,str(script),str(path),document]
    subprocess.run(base,check=True,capture_output=True)
    assert db.execute('SELECT COUNT(*) FROM reports').fetchone()[0]==1
    subprocess.run(base+['--apply','--backup',str(Path(folder)/'backup.sqlite')],check=True,capture_output=True)
    assert db.execute('SELECT * FROM reports WHERE id=?',(source['id'],)).fetchone()==before
    db.row_factory=sqlite3.Row
    draft=dict(db.execute('SELECT * FROM reports WHERE id!=?',(source['id'],)).fetchone())
    assert draft['status']=='Brouillon'
    details=json.loads(draft['typeDetails'])
    assert details['_revisionOf']==source['id'] and not details.get('technicalValidationDate')
    photos=json.loads(draft['photos'])
    supplied=[p for p in photos if isinstance(p,dict) and p.get('provenance',{}).get('document')==Path(document).name]
    assert len(supplied)==4 and len({p['equipmentRef'] for p in supplied})==4
    again=subprocess.run(base+['--apply','--backup',str(Path(folder)/'backup2.sqlite')],capture_output=True)
    assert again.returncode!=0 and db.execute('SELECT COUNT(*) FROM reports').fetchone()[0]==2
    print('PASS: dry run, verified backup, four persisted linked photos, immutable original, draft status, repeat rejected')
