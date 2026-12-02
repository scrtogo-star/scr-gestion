"""Targeted recovery, inspect by default; run with backups mounted read-only."""
import json
import sqlite3
import sys
import unicodedata
from datetime import datetime, timezone

sources = [
    ('/backups/quote-delay-20260924-161615/scr.sqlite', '0e61fa81-a887-4684-be25-fcdb74f22a80'),
    ('/backups/scr-pre-parc-extincteurs-20260913-094155.sqlite', '708d6874-f8aa-4fda-89fa-fe45c2a8c89c'),
    ('/backups/pre-import-bb-lome-20260812/scr-before-bb-lome.sqlite', '99addea9-edbb-4bae-bd99-46c06e4b79e7'),
]
apply = '--apply' in sys.argv
db = sqlite3.connect('file:/data/scr.sqlite' + ('' if apply else '?mode=ro'), uri=True, timeout=30)
db.row_factory = sqlite3.Row
def key(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if c.isalnum())

try:
    db.execute('BEGIN IMMEDIATE' if apply else 'BEGIN')
    live = [dict(r) for r in db.execute('SELECT * FROM clients')]
    columns = [r[1] for r in db.execute('PRAGMA table_info(clients)')]
    prefix = 'CLI-2026-'
    last = max([int(r['clientCode'][len(prefix):]) for r in live if r['clientCode'].startswith(prefix) and r['clientCode'][len(prefix):].isdigit()] or [0])
    plan = []
    for source, client_id in sources:
        saved = sqlite3.connect('file:' + source + '?mode=ro', uri=True)
        saved.row_factory = sqlite3.Row
        record = saved.execute('SELECT * FROM clients WHERE id=?', (client_id,)).fetchone()
        if record is None:
            raise RuntimeError('Client absent de la sauvegarde: ' + client_id)
        record = dict(record)
        saved.close()
        if any(r['id'] == client_id for r in live):
            plan.append({'name': record['name'], 'action': 'already_present'})
            continue
        duplicates = [r['name'] for r in live if key(r['name']) == key(record['name']) or (record.get('nif') and key(r.get('nif') or '') == key(record['nif']))]
        if duplicates:
            raise RuntimeError('Doublon possible: ' + record['name'] + ' / ' + repr(duplicates))
        last += 1
        new_code = prefix + str(last).zfill(3)
        linked = {}
        for (table,) in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
            identifier = '"' + table.replace('"', '""') + '"'
            fields = [r[1] for r in db.execute('PRAGMA table_info(' + identifier + ')')]
            if 'clientId' in fields:
                count = db.execute('SELECT count(*) FROM ' + identifier + ' WHERE clientId=?', (client_id,)).fetchone()[0]
                if count:
                    linked[table] = count
        plan.append({'name':record['name'], 'id':client_id, 'oldCode':record['clientCode'], 'newCode':new_code, 'source':source, 'linkedRecords':linked, 'action':'restore'})
        if apply:
            old_code = record['clientCode']
            record['clientCode'] = new_code
            history = json.loads(record.get('history') or '[]')
            history.append({'at':datetime.now(timezone.utc).isoformat(), 'action':'Restauration depuis sauvegarde apres collision de code client', 'previousCode':old_code, 'sourceBackup':source})
            record['history'] = json.dumps(history, ensure_ascii=False)
            fields = [c for c in columns if c in record]
            db.execute('INSERT INTO clients (' + ','.join('"'+c+'"' for c in fields) + ') VALUES (' + ','.join('?' for _ in fields) + ')', [record[c] for c in fields])
    if apply:
        expected = len(live) + sum(p['action'] == 'restore' for p in plan)
        assert db.execute('SELECT count(*) FROM clients').fetchone()[0] == expected
        for before in live:
            after = dict(db.execute('SELECT * FROM clients WHERE id=?', (before['id'],)).fetchone())
            assert before == after, 'Existing client changed'
        db.commit()
    else:
        db.rollback()
    print(json.dumps({'applied':apply, 'plan':plan}, ensure_ascii=False, indent=2))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
