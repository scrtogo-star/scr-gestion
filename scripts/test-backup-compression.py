import gzip
import hashlib
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
from pathlib import Path

script = Path(__file__).with_name('compress-old-server-backups.py')
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    old = root/'old'
    old.mkdir()
    source = old/'scr.sqlite'
    db = sqlite3.connect(source)
    db.execute('CREATE TABLE test(value BLOB)')
    db.execute('INSERT INTO test VALUES(zeroblob(2097152))')
    db.commit()
    db.close()
    expected = hashlib.sha256(source.read_bytes()).hexdigest()
    (old/'SHA256SUMS').write_text(expected+'  scr.sqlite\n')
    recent = root/'recent.sqlite'
    recent.write_bytes(source.read_bytes())
    os.utime(source,(time.time()-8*86400,)*2)
    subprocess.run([sys.executable,str(script),'--root',directory,'--apply'],check=True)
    archive = old/'scr.sqlite.gz'
    assert not source.exists() and archive.exists() and recent.exists()
    assert hashlib.sha256(gzip.decompress(archive.read_bytes())).hexdigest()==expected
    manifest = (old/'SHA256SUMS').read_text().split()
    assert manifest == [hashlib.sha256(archive.read_bytes()).hexdigest(),'scr.sqlite.gz']
    subprocess.run([sys.executable,str(script),'--root',directory,'--apply'],check=True)
    assert recent.exists()
    print('PASS verified lossless archive, manifest update, recent backup preserved, repeat safe')
