"""Exercise backup restore, exclusions, retention and low-disk refusal in isolation."""
import importlib.util
import json
from pathlib import Path
import sqlite3
import tarfile
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('backup', Path(__file__).resolve().parents[1] / 'deploy/scripts/backup-scr-data.py')
backup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backup)
with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    data = root / 'data'
    dest = root / 'backups'
    data.mkdir()
    c = sqlite3.connect(data / 'scr.sqlite')
    c.execute('CREATE TABLE example(value TEXT)')
    c.execute("INSERT INTO example VALUES ('preserved')")
    c.commit()
    c.close()
    (data / 'uploads').mkdir()
    (data / 'uploads/photo.jpg').write_bytes(b'original photo bytes')
    (data / 'audit-backups').mkdir()
    (data / 'audit-backups/old.sqlite').write_bytes(b'old copy')
    dest.mkdir()
    legacy = dest / 'scr_app_data_legacy.tar.gz'
    legacy.write_bytes(b'untouched legacy archive')
    for i in range(4):
        with patch.object(backup.time, 'strftime', return_value=f'scr_active_v2_20261005T00000{i}Z'):
            backup.run(data, dest, 0, 3)
    assert len(list(dest.glob('scr_active_v2_*.tar.gz'))) == 3
    assert legacy.read_bytes() == b'untouched legacy archive'
    newest = sorted(dest.glob('scr_active_v2_*.tar.gz'))[-1]
    with tarfile.open(newest) as tar:
        assert not any('audit-backups' in n for n in tar.getnames())
        assert tar.extractfile('uploads/photo.jpg').read() == b'original photo bytes'
        restored = root / 'restored.sqlite'
        restored.write_bytes(tar.extractfile('scr.sqlite').read())
    c = sqlite3.connect(restored)
    assert c.execute('SELECT value FROM example').fetchone() == ('preserved',)
    c.close()
    before = set(dest.iterdir())
    try:
        backup.run(data, dest, 10**18, 3)
        raise AssertionError('Low-space check did not reject')
    except RuntimeError as error:
        assert 'Insufficient space' in str(error)
    assert set(dest.iterdir()) == before
print('PASS: restored database and photo, exclusions, three generations, legacy preserved, low-space guard')
