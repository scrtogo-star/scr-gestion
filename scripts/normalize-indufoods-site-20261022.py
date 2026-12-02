import sqlite3, json, hashlib, uuid, datetime
from pathlib import Path

db = sqlite3.connect('/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
site = 'd773e8ae-ce4e-4d19-a251-6d8cff2d9661'
name = 'USINE DE NOEPÉ AKEPEDO'
now = datetime.datetime.now(datetime.timezone.utc).isoformat()
def digest(row):
    return hashlib.sha256(json.dumps({k:row[k] for k in row.keys() if k not in ('siteAddress','updatedAt')},sort_keys=True).encode()).hexdigest()
try:
    db.execute('BEGIN IMMEDIATE')
    assert db.execute('SELECT name FROM client_sites WHERE id=? AND active=1',(site,)).fetchone()[0]==name
    assert db.execute("SELECT active FROM client_sites WHERE id='b7390763-3417-4de1-85b2-1bde1a6609b8'").fetchone()[0]==0
    batches = [
        ('reports','report',db.execute("SELECT * FROM reports WHERE clientName='INDUFOODS SARL' AND siteAddress='INDUFOODS'").fetchall(),41),
        ('equipment_assets','equipment',db.execute("SELECT * FROM equipment_assets WHERE siteId=? AND siteAddress='INDUFOODS'",(site,)).fetchall(),5)
    ]
    for table,kind,rows,n in batches: assert len(rows)==n, (table,len(rows))
    for row in batches[0][2]:
        items=json.loads(row['equipmentItems'])
        assert items
        for item in items:
            asset=db.execute('SELECT siteId FROM equipment_assets WHERE id=?',(item.get('assetId',''),)).fetchone()
            if not asset:
                asset=db.execute('SELECT siteId FROM equipment_assets WHERE assetCode=?',(item.get('assetCode') or item.get('reference'),)).fetchone()
            assert asset and asset[0]==site, row['reportNumber']
    before=[{'table':t,'id':r['id'],'siteAddress':r['siteAddress'],'updatedAt':r['updatedAt'] if 'updatedAt' in r.keys() else None,'otherFieldsSha256':digest(r)} for t,k,rows,n in batches for r in rows]
    path=Path('/opt/scr-app/releases/indufoods-site-labels-before-20261022.json')
    with path.open('x') as f:json.dump(before,f,ensure_ascii=False,indent=2)
    path.chmod(0o600)
    for table,kind,rows,n in batches:
        for r in rows:
            if 'updatedAt' in r.keys():db.execute(f'UPDATE {table} SET siteAddress=?,updatedAt=? WHERE id=?',(name,now,r['id']))
            else:db.execute(f'UPDATE {table} SET siteAddress=? WHERE id=?',(name,r['id']))
            after=db.execute(f'SELECT * FROM {table} WHERE id=?',(r['id'],)).fetchone()
            assert digest(r)==digest(after)
            db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
                (str(uuid.uuid4()),kind,r['id'],now,'','','Harmonisation nom du site','INDUFOODS -> '+name+'. Correction administrative autorisee via Codex. Equipements, constats, photos et validations inchanges.',now))
    db.commit()
    print(json.dumps({'ok':True,'reports':41,'equipment':5,'unchangedOtherFields':True,'backup':str(path)}))
except Exception:
    db.rollback();raise
finally:db.close()
