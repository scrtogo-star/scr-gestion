import sqlite3, hashlib, json
c = sqlite3.connect('file:/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite?mode=ro', uri=True)
result = {}
c.execute('BEGIN')
for table in ['clients','client_sites','equipment_assets','reports','quotes','invoices','expenses','spare_parts','opportunities','client_requests','workflow_tasks']:
    columns = [r[1] for r in c.execute('PRAGMA table_info('+table+')') if r[1] != 'crm']
    h = hashlib.sha256()
    count = 0
    for row in c.execute('SELECT '+','.join('"'+col+'"' for col in columns)+' FROM '+table+' ORDER BY id'):
        h.update(json.dumps(row, ensure_ascii=False, default=str).encode())
        count += 1
    result[table] = {'count':count,'sha256':h.hexdigest()}
print(json.dumps(result, sort_keys=True))
