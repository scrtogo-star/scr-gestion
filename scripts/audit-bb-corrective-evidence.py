"""Read-only evidence audit; print metadata only, never image contents."""
import json
import sqlite3
import sys

connection = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
connection.row_factory = sqlite3.Row
cache = {}

def report(identifier):
    if identifier not in cache:
        row = connection.execute('SELECT * FROM reports WHERE id=?', (identifier,)).fetchone()
        value = dict(row) if row else None
        if value:
            for key in ('equipmentItems', 'anomalyItems', 'photos', 'typeDetails'):
                value[key] = json.loads(value.get(key) or ('{}' if key == 'typeDetails' else '[]'))
        cache[identifier] = value
    return cache[identifier]

def code(item):
    return str(item.get('reference') or item.get('assetCode') or item.get('code') or '').strip().upper()

root = report('82c52ce7-cef4-46b8-a141-15a7e6fdaf60')
results = []
for ref in sorted({str(a.get('equipmentRef') or '').strip().upper() for a in root['anomalyItems']}):
    matches = [e for e in root['equipmentItems'] if code(e) == ref]
    entry = dict(equipment=ref)
    results.append(entry)
    if not ref or len(matches) != 1:
        entry['error'] = 'Identification absente ou non unique'
        continue
    item, current = matches[0], root
    entry.update(location=item.get('location'), zone=item.get('zone'), status=item.get('status'))
    visited = {root['id']}
    while item.get('sourceReportId'):
        sid, index = item['sourceReportId'], item.get('sourceItemIndex')
        source = report(sid)
        if sid in visited or not source or not isinstance(index, int) or not 0 <= index < len(source['equipmentItems']):
            entry['error'] = 'Filiation du controle non resolue'
            break
        candidate = source['equipmentItems'][index]
        if code(candidate) != ref or (item.get('assetId') and candidate.get('assetId') and item['assetId'] != candidate['assetId']):
            entry['error'] = 'Identite contradictoire'
            break
        if root.get('clientId') and source.get('clientId') and root['clientId'] != source['clientId']:
            entry['error'] = 'Client contradictoire'
            break
        visited.add(sid)
        current, item = source, candidate
    if entry.get('error'):
        continue
    images = [item.get('photo')]
    images.extend(a.get('photo') for a in current['anomalyItems'] if str(a.get('equipmentRef', '')).strip().upper() == ref)
    for photo in current['photos']:
        if isinstance(photo, str):
            photo = {'src': photo}
        photo_ref = str(photo.get('equipmentRef') or '').strip().upper()
        if photo_ref == ref or (not photo_ref and len(current['equipmentItems']) == 1):
            images.append(photo.get('src') or photo.get('dataUrl'))
    entry.update(source=current['reportNumber'], date=current['visitDate'], sourcePhotos=len({p for p in images if isinstance(p, str) and p.startswith('data:image/')}))
    entry['findings'] = [a.get('description') for a in root['anomalyItems'] if str(a.get('equipmentRef', '')).strip().upper() == ref]
print(json.dumps(dict(report=root['reportNumber'], status=root['status'], equipmentCount=len(root['equipmentItems']), photos=len(root['photos']), findings=results), ensure_ascii=False, indent=2))
