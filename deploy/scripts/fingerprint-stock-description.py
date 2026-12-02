import sqlite3, hashlib, json
c = sqlite3.connect('file:/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite?mode=ro', uri=True)
c.execute('BEGIN')
result = {}
for table in ['spare_parts', 'stock_receipts', 'catalog_items', 'catalog_stock_links']:
    columns = [r[1] for r in c.execute('PRAGMA table_info('+table+')')
               if not (table == 'spare_parts' and r[1] == 'description')]
    values = sorted(json.dumps(row, ensure_ascii=False) for row in c.execute(
        'SELECT '+','.join('"'+col+'"' for col in columns)+' FROM '+table))
    result[table] = {'count':len(values), 'sha256':hashlib.sha256('\n'.join(values).encode()).hexdigest()}
print(json.dumps(result, sort_keys=True))
