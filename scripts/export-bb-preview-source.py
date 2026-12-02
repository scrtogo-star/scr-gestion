"""Export the selected report lineage from a read-only database connection."""
import json
import sqlite3
import sys

db = sqlite3.connect(f'file:{sys.argv[1]}?mode=ro', uri=True)
db.row_factory = sqlite3.Row
pending = ['82c52ce7-cef4-46b8-a141-15a7e6fdaf60']
seen, reports = set(), []
while pending:
    identifier = pending.pop()
    if identifier in seen:
        continue
    seen.add(identifier)
    row = db.execute('SELECT * FROM reports WHERE id=?', (identifier,)).fetchone()
    if not row:
        continue
    report = dict(row)
    for key in ('equipmentItems', 'anomalyItems', 'photos', 'typeDetails', 'sectionFiles', 'environmentalItems'):
        if key in report:
            report[key] = json.loads(report[key] or ('{}' if key in ('typeDetails', 'sectionFiles') else '[]'))
    pending.extend(item['sourceReportId'] for item in report['equipmentItems'] if item.get('sourceReportId'))
    reports.append(report)
print(json.dumps(reports, ensure_ascii=False))
