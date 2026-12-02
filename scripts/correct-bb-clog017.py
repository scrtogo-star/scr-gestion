"""One-off authorized textual correction; preserve source reports and technical states."""
import sqlite3
import json
import uuid
import hashlib
from pathlib import Path
from datetime import datetime, timezone

db = sqlite3.connect('/data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')
folder = Path('/backups') / ('clog017-correction-' + stamp)
folder.mkdir()
backup = folder / 'scr.sqlite'
saved = sqlite3.connect(backup)
db.backup(saved)
assert saved.execute('PRAGMA integrity_check').fetchone()[0] == 'ok'
saved.close()
with backup.open('rb') as stream:
    digest = hashlib.file_digest(stream, 'sha256').hexdigest()
(folder / 'SHA256SUMS').write_text(digest + '  scr.sqlite\n')
try:
    db.execute('BEGIN IMMEDIATE')
    row = db.execute('SELECT * FROM reports WHERE reportNumber=?', ('RAP-2026-0665',)).fetchone()
    assert row and row['status'] == 'Brouillon', 'Report is no longer draft'
    assert not db.execute("SELECT 1 FROM portal_publications WHERE resourceType='report' AND resourceId=? AND published=1", (row['id'],)).fetchone(), 'Report published'
    before = dict(row)
    items, anomalies = json.loads(row['equipmentItems']), json.loads(row['anomalyItems'])
    target = [item for item in items if item.get('assetCode') == 'EXT-BBLOME-CLOG-017']
    found = [item for item in anomalies if item.get('equipmentRef') == 'EXT-BBLOME-CLOG-017']
    assert len(target) == len(found) == 1
    assert target[0]['notes'] == 'Pneus endommagé'
    assert found[0]['description'] == 'État final : Maintenance requise - Pneus endommagé'
    target[0]['notes'] = ''
    found[0]['description'] = 'État final : Maintenance requise'
    db.execute('UPDATE reports SET equipmentItems=?, anomalyItems=? WHERE id=?',
               (json.dumps(items, ensure_ascii=False), json.dumps(anomalies, ensure_ascii=False), row['id']))
    after = dict(db.execute('SELECT * FROM reports WHERE id=?', (row['id'],)).fetchone())
    assert all(before[key] == after[key] for key in before if key not in ('equipmentItems', 'anomalyItems'))
    now = datetime.now(timezone.utc).isoformat()
    db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
               (str(uuid.uuid4()), 'report', row['id'], now, '', '', 'Correction autorisée par le demandeur',
                'CLOG-017 : suppression de « Pneus endommagé » ; appareil sans pneus selon le demandeur. État, pression NOK et recharge inchangés. Rapports sources conservés.', now))
    db.commit()
    print(json.dumps({'report': row['reportNumber'], 'corrected': True, 'backup': str(backup), 'sha256': digest}, ensure_ascii=False))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
