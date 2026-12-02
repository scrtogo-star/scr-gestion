"""Restore a user-confirmed observation in the draft only, with a row backup."""
import hashlib
import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

os.umask(0o077)
db = sqlite3.connect('/data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
try:
    db.execute('BEGIN IMMEDIATE')
    asset = db.execute("SELECT * FROM equipment_assets WHERE assetCode='EXT-BBLOME-CLOG-017'").fetchone()
    assert asset and asset['capacity'] == '50 kg', 'Capacity requires confirmation'
    row = db.execute("SELECT * FROM reports WHERE reportNumber='RAP-2026-0665'").fetchone()
    assert row and row['status'] == 'Brouillon'
    assert not db.execute("SELECT 1 FROM portal_publications WHERE resourceType='report' AND resourceId=? AND published=1", (row['id'],)).fetchone()
    before = dict(row)
    items, anomalies = json.loads(row['equipmentItems']), json.loads(row['anomalyItems'])
    targets = [x for x in items if x.get('assetCode') == asset['assetCode']]
    findings = [x for x in anomalies if x.get('equipmentRef') == asset['assetCode']]
    assert len(targets) == len(findings) == 1
    assert targets[0]['notes'] == '' and targets[0]['model'] == '9 kg'
    assert findings[0]['description'] == 'État final : Maintenance requise'
    now = datetime.now(timezone.utc).isoformat()
    folder = Path('/backups') / ('clog017-restoration-' + datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S'))
    folder.mkdir()
    path = folder / 'report-before.json'
    content = json.dumps(before, ensure_ascii=False).encode('utf-8')
    with path.open('wb') as f:
        f.write(content)
        f.flush()
        os.fsync(f.fileno())
    digest = hashlib.sha256(content).hexdigest()
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
    (folder / 'SHA256SUMS').write_text(digest + '  report-before.json\n')
    targets[0]['notes'] = 'Pneus endommagés'
    targets[0]['model'] = '50 kg'
    if 'capacity' in targets[0]:
        targets[0]['capacity'] = '50 kg'
    findings[0]['description'] = 'État final : Maintenance requise - Pneus endommagés'
    db.execute('UPDATE reports SET equipmentItems=?, anomalyItems=? WHERE id=?',
               (json.dumps(items, ensure_ascii=False), json.dumps(anomalies, ensure_ascii=False), row['id']))
    after = dict(db.execute('SELECT * FROM reports WHERE id=?', (row['id'],)).fetchone())
    assert all(before[k] == after[k] for k in before if k not in ('equipmentItems', 'anomalyItems'))
    db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
               (str(uuid.uuid4()), 'report', row['id'], now, '', '', 'Rectification confirmée par le demandeur',
                'CLOG-017 : observation « Pneus endommagés » rétablie après confirmation photo par le demandeur. Capacité du brouillon alignée sur la fiche corrigée manuellement : 50 kg. État, pression NOK et recharge conservés ; sources validées inchangées.', now))
    db.commit()
    print(json.dumps({'report': row['reportNumber'], 'backup': str(path), 'restored': True}, ensure_ascii=False))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
