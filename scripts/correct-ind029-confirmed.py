"""Targeted, user-confirmed pin correction; preserve signalling observations."""
import json
import sqlite3
import uuid
import os
from pathlib import Path
from datetime import datetime, timezone

os.umask(0o077)
db = sqlite3.connect('/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
code = 'EXT-IND-029'
now = datetime.now(timezone.utc).isoformat()
try:
    db.execute('BEGIN IMMEDIATE')
    rows = [dict(r) for r in db.execute('SELECT * FROM reports WHERE reportNumber IN (?,?)', ('RAP-2026-0815','RAP-2026-1022'))]
    assert len(rows) == 2
    assert not db.execute("SELECT 1 FROM portal_publications WHERE published=1 AND resourceId IN (?,?)",tuple(r['id'] for r in rows)).fetchone(), 'Publication detected: stop'
    prepared = []
    for r in rows:
        items = json.loads(r['equipmentItems'])
        target = [i for i in items if i.get('assetCode') == code]
        assert len(target) == 1
        item = target[0]
        assert item['status'] == 'anomalie' and item['checklist']['pin'] == 'NOK', 'Control changed: stop'
        assert all(v == 'OK' for k,v in item['checklist'].items() if k != 'pin'), 'Other failing check: stop'
        item['checklist']['pin'] = 'OK'
        item['status'] = 'conforme'
        item['notes'] = 'Observation de signalisation : pictogramme d’emplacement manquant.\nPoids relevé : 16 kg.'
        anomalies = json.loads(r['anomalyItems'])
        assert len(anomalies) == 1 and anomalies[0]['equipmentRef'] == code
        details = json.loads(r['typeDetails'])
        if r['reportNumber'] == 'RAP-2026-1022':
            assert r['status'] == 'Brouillon' and len(items) == 40
            assert all(i['status'] == 'conforme' for i in items)
            r['summary'] = 'MAINTENANCE - OCTOBRE 2026\n40 équipement(s) dans le registre. États saisis : 40 conforme(s), 0 en surveillance, 0 en anomalie, 0 critique(s).'
            old = 'dont 39 conformes et 1 présentant une anomalie.'
            assert old in details.get('observations','')
            details['observations'] = details['observations'].replace(old, 'tous classés conformes au contrôle des appareils. Les observations de signalisation et de couverture du site restent à traiter.')
            obsolete = '3. De procéder au traitement de l’anomalie relevée lors de la maintenance, conformément aux actions correctives indiquées dans le registre des équipements.'
            assert obsolete in r['recommendations']
            r['recommendations'] = r['recommendations'].replace(obsolete,'').rstrip()
        else:
            assert r['status'] == 'Valide'
            r['summary'] = 'Maintenance préventive réalisée depuis SCR Code. EXT-IND-029 - Extincteur. Goupille confirmée présente et en bon état : OK.\n' + item['notes']
        r['anomalies'] = ''
        r['equipmentItems'] = json.dumps(items,ensure_ascii=False)
        r['anomalyItems'] = '[]'
        r['typeDetails'] = json.dumps(details,ensure_ascii=False)
        prepared.append(r)
    # Preserve complete originals, including photos, before the atomic correction.
    originals = [dict(r) for r in db.execute('SELECT * FROM reports WHERE reportNumber IN (?,?)', ('RAP-2026-0815','RAP-2026-1022'))]
    folder = Path('/var/lib/docker/volumes/scr-app_scr_app_data/_data/audit-backups')
    folder.mkdir(exist_ok=True)
    backup = folder / ('ind029-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '.json')
    with backup.open('x') as f:
        json.dump(originals,f,ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    assert json.loads(backup.read_text()) == originals
    for r in prepared:
        fields = ['summary','anomalies','recommendations','equipmentItems','anomalyItems','typeDetails']
        db.execute('UPDATE reports SET '+','.join(k+'=?' for k in fields)+' WHERE id=?',[r[k] for k in fields]+[r['id']])
        db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
            (str(uuid.uuid4()),'report',r['id'],now,'','','Correction confirmée par le demandeur',
             'EXT-IND-029 : goupille présente et en bon état confirmée par le demandeur. pin NOK corrigé en OK ; appareil conforme. Anomalie erronée retirée. Pictogramme manquant conservé comme observation de signalisation. Sauvegarde : '+str(backup),now))
    db.commit()
    print(json.dumps({'corrected':[r['reportNumber'] for r in prepared],'backup':str(backup),'equipment':'conforme','pin':'OK','signallingObservationPreserved':True},ensure_ascii=False))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
