"""Recover BB draft photo links only from exact images and source-report ancestry."""
import sqlite3, json, os, hashlib, uuid, sys
from pathlib import Path
from datetime import datetime, timezone

os.umask(0o077)
apply = '--apply' in sys.argv
c = sqlite3.connect('/data/scr.sqlite' if apply else 'file:/data/scr.sqlite?mode=ro', uri=not apply, timeout=30)
cache = {}
def get_report(rid):
    if rid not in cache:
        row = c.execute('SELECT clientName,equipmentItems,photos,reportNumber FROM reports WHERE id=?', (rid,)).fetchone()
        cache[rid] = None if not row else (row[0], json.loads(row[1]), json.loads(row[2]), row[3])
    return cache[rid]
def src(photo):
    return photo if isinstance(photo, str) else photo.get('src') or photo.get('dataUrl') or ''
def resolve(photo, rid, seen=()):
    if not rid or rid in seen:
        return set()
    report = get_report(rid)
    if not report or report[0] != client:
        return set()
    matches = [item for item in report[2] if src(item) == src(photo)]
    if not matches:
        return set()
    if len(report[1]) == 1:
        item = report[1][0]
        return {(item.get('assetCode') or item.get('reference') or '', rid, report[3])}
    return set().union(*(resolve(item, item.get('sourceReportId'), seen + (rid,)) for item in matches if isinstance(item, dict)))
try:
    if apply:
        c.execute('BEGIN IMMEDIATE')
    row = c.execute("SELECT id,status,photos FROM reports WHERE reportNumber='RAP-2026-0665'").fetchone()
    assert row and row[1] == 'Brouillon', 'Draft required'
    assert not c.execute("SELECT 1 FROM portal_publications WHERE resourceType='report' AND resourceId=? AND published=1", (row[0],)).fetchone(), 'Published report'
    client, equipment, photos, number = get_report(row[0])
    codes = {item.get('assetCode') or item.get('reference') for item in equipment}
    changed, unresolved = [], []
    for index, photo in enumerate(photos):
        if not isinstance(photo, dict) or photo.get('equipmentRef'):
            continue
        matches = resolve(photo, photo.get('sourceReportId'))
        refs = {item[0] for item in matches if item[0] in codes}
        if len(refs) != 1:
            unresolved.append({'photo': index+1, 'candidates': sorted(refs)})
            continue
        photo['equipmentRef'] = next(iter(refs))
        photo['sourceInspectionIds'] = sorted({item[1] for item in matches})
        if len(matches) == 1:
            match = next(iter(matches))
            photo['consolidatedFromReportId'] = photo.get('sourceReportId', '')
            photo['sourceReportId'], photo['sourceReportNumber'] = match[1:]
        changed.append(index+1)
    if apply and changed:
        now = datetime.now(timezone.utc)
        folder = Path('/backups') / ('bb-photo-links-' + now.strftime('%Y%m%d-%H%M%S'))
        folder.mkdir()
        payload = json.dumps({'reportId':row[0], 'photos':row[2]}, ensure_ascii=False).encode()
        file = folder / 'before.json'
        with file.open('wb') as stream:
            stream.write(payload); stream.flush(); os.fsync(stream.fileno())
        digest = hashlib.sha256(payload).hexdigest()
        assert hashlib.sha256(file.read_bytes()).hexdigest() == digest
        (folder/'SHA256SUMS').write_text(digest + '  before.json\n')
        c.execute('UPDATE reports SET photos=? WHERE id=?', (json.dumps(photos, ensure_ascii=False), row[0]))
        c.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)', (str(uuid.uuid4()),'report',row[0],now.isoformat(),'','','Restauration des liens des photos',f'{len(changed)} photos rattachées par identité exacte des images et provenance des inspections. {len(unresolved)} photos ambiguës non modifiées. Images et contrôles sources conservés.',now.isoformat()))
    if apply:
        c.commit()
    print(json.dumps({'applied':apply, 'recovered':len(changed), 'unresolved':unresolved}, ensure_ascii=False))
except:
    c.rollback()
    raise
finally:
    c.close()
