"""One-off, guarded client-label correction; run only after verified backup."""
import datetime
import hashlib
import json
import sqlite3
import uuid
from pathlib import Path

CLIENT = 'f23164cd-ec02-431b-8c7a-a7c04494ccbf'
NAME = 'SIVOP TOGO'
BACKUP = 'scr-live-20261020T145904Z'
db = sqlite3.connect('/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
specs = [
    ('equipment_assets', 'equipment', "clientName='SIVOP' AND clientId=?", (CLIENT,), 136),
    ('reports', 'report', "clientName='SIVOP'", (), 17),
    ('planning_items', 'planning', "clientName='SIVOP'", (), 1),
]

def digest(row):
    data = {k: row[k] for k in row.keys() if k not in ('clientName', 'updatedAt')}
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

try:
    db.execute('BEGIN IMMEDIATE')
    assert db.execute('SELECT name FROM clients WHERE id=? AND active=1', (CLIENT,)).fetchone()[0] == NAME
    batches = []
    for table, kind, where, args, expected in specs:
        rows = db.execute(f'SELECT * FROM {table} WHERE {where}', args).fetchall()
        assert len(rows) == expected, (table, len(rows), expected)
        if table == 'planning_items':
            assert all(not r['clientId'] or r['clientId'] == CLIENT for r in rows)
        batches.append((table, kind, rows))
    saved = {'externalBackup': BACKUP, 'time': now, 'changes': [
        {'table': table, 'id': r['id'], 'clientName': r['clientName'],
         'updatedAt': r['updatedAt'] if 'updatedAt' in r.keys() else None,
         'unchangedFieldsSha256': digest(r)}
        for table, kind, rows in batches for r in rows
    ]}
    backup = Path('/opt/scr-app/releases/sivop-labels-before-20261020.json')
    with backup.open('x') as f:
        json.dump(saved, f, ensure_ascii=False, indent=2)
    backup.chmod(0o600)
    for table, kind, rows in batches:
        for row in rows:
            if 'updatedAt' in row.keys():
                db.execute(f'UPDATE {table} SET clientName=?,updatedAt=? WHERE id=? AND clientName=?', (NAME, now, row['id'], row['clientName']))
            else:
                db.execute(f'UPDATE {table} SET clientName=? WHERE id=? AND clientName=?', (NAME, row['id'], row['clientName']))
            after = db.execute(f'SELECT * FROM {table} WHERE id=?', (row['id'],)).fetchone()
            assert digest(row) == digest(after), (table, row['id'])
            assert after['clientName'] == NAME
            db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
                       (str(uuid.uuid4()), kind, row['id'], now, '', '', 'Harmonisation nom client',
                        'SIVOP -> SIVOP TOGO. Correction administrative autorisee par le responsable via Codex le 20/10/2026. Aucun changement technique, de statut ou de piece jointe. Sauvegarde : '+BACKUP, now))
    db.commit()
    print(json.dumps({'ok': True, 'backup': str(backup), 'counts': {table: len(rows) for table,kind,rows in batches}, 'otherFieldsUnchanged': True}))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
