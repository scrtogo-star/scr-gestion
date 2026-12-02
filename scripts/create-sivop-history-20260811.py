"""Create only an unpublished historical draft from confirmed declarations."""
import datetime
import hashlib
import json
import sqlite3
import uuid

CLIENT = 'f23164cd-ec02-431b-8c7a-a7c04494ccbf'
MARKER = 'sivop-history-20260811-confirmed-20261020'
findings = {
    'ABC-9KG-008': 'Sans pression',
    'CO2-5KG-003': 'Sans pression (constat transmis par les techniciens)',
    'CO2-5KG-004': 'Decharge',
    'ABC-9KG-010': 'Sans pression',
    'ABC-9KG-011': 'Sans pression',
    'ABC-9KG-009': 'Sans pression',
    'ABC-6KG-003': 'Defectueux, goupille absente',
    'CO2-5KG-012': 'Bouteille utilisee',
    'ABC-9KG-007': 'Decharge',
    'CO2-5KG-002': 'Decharge',
    'ABC-9KG-033': 'Decharge',
    'ABC-9KG-039': 'Poudre agglomeree, presence de grumeaux',
    'ABC-9KG-048': 'Decharge',
    'ABC-9KG-044': 'Decharge',
    'ABC-9KG-066': 'Manometre absent',
    'ABC-9KG-002': 'Decharge',
}
findings = {'EXT-SIVOP-'+k:v for k,v in findings.items()}
db = sqlite3.connect('/var/lib/docker/volumes/scr-app_scr_app_data/_data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
dump = lambda x: json.dumps(x, ensure_ascii=False)
def fingerprint(table):
    h = hashlib.sha256()
    for row in db.execute('SELECT * FROM '+table+' ORDER BY id'):
        h.update(dump(dict(row)).encode())
    return h.hexdigest()
try:
    db.execute('BEGIN IMMEDIATE')
    existing = db.execute("SELECT reportNumber FROM reports WHERE json_extract(typeDetails,'$._historicalImportKey')=?",(MARKER,)).fetchone()
    if existing:
        print(dump({'alreadyExists':existing[0]})); db.rollback(); raise SystemExit(0)
    assets = [dict(r) for r in db.execute('SELECT * FROM equipment_assets WHERE clientId=? AND active=1',(CLIENT,))]
    bycode = {r['assetCode']:r for r in assets}
    assert len(assets) == 146
    linked_ids, linked_codes = set(), set()
    for r in db.execute("SELECT equipmentItems FROM reports WHERE reportType='maintenance'"):
        for x in json.loads(r[0] or '[]'):
            linked_ids.add(x.get('assetId')); linked_codes.add(x.get('assetCode')); linked_codes.add(x.get('reference'))
    missing = [r for r in assets if r['id'] not in linked_ids and r['assetCode'] not in linked_codes]
    assert len(missing)==119, 'Coverage changed: review before proceeding'
    assert all(k in bycode for k in findings)
    selected = {r['assetCode']:r for r in missing}
    selected.update({k:bycode[k] for k in findings})
    assert len(selected)==121
    equipment_before = fingerprint('equipment_assets')
    previous_reports = {r['id']:hashlib.sha256(dump(dict(r)).encode()).hexdigest() for r in db.execute('SELECT * FROM reports')}
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    items, anomalies = [], []
    for code,a in sorted(selected.items()):
        finding = findings.get(code,'')
        items.append({'id':str(uuid.uuid4()),'assetId':a['id'],'assetCode':code,'reference':code,
                      'location':a['location'] or '', 'zone':a['zone'] or '',
                      'category':a['equipmentType'], 'model':' '.join(filter(None,[a['brand'],a['capacity']])),
                      'capacity':a['capacity'],'status':'anomalie' if finding else 'conforme',
                      'action':'', 'notes':finding or 'Conforme selon declaration confirmee pour le 11/08/2026.',
                      'checklist':{}, 'photo':'', 'source':'Reprise historique sur declaration', 'controlDate':'2026-08-11'})
        if finding:
            anomalies.append({'id':str(uuid.uuid4()),'equipmentRef':code,'location':a['location'] or '',
                              'description':finding,'recommendation':'','photo':''})
    assert sum(x['status']=='conforme' for x in items)==105 and len(anomalies)==16
    number = 'RAP-2026-'+str(db.execute("SELECT count(*) FROM reports WHERE reportNumber LIKE 'RAP-2026-%'").fetchone()[0]+1).zfill(4)
    assert not db.execute('SELECT 1 FROM reports WHERE reportNumber=?',(number,)).fetchone(), 'Number collision'
    report_id = str(uuid.uuid4())
    provenance = 'Saisie a posteriori sur declaration des techniciens, confirmee par le responsable demandeur le 20/10/2026. Maintenance du 11/08/2026. Aucune fiche papier ni photo justificative jointe a cette reprise.'
    summary = 'Maintenance historique SIVOP TOGO du 11/08/2026 : 121 appareils documentes, dont 105 declares conformes et 16 declares non conformes. Perimetre : 119 appareils auparavant sans rapport numerique et 2 appareils deja documentes. Ce rapport ne couvre pas les 146 appareils du parc. '+provenance
    details = {'consolidated':'true','source':'Reprise historique sur declaration',
               '_historicalImportKey':MARKER,'_historicalEntry':True,'_recordedAt':now,
               'campagne':'Reprise historique - maintenance du 11 aout 2026', 'periode':'2026-08-11',
               'observations':provenance+' Operations detaillees, recommandations, priorites et identite des intervenants non renseignees : a completer par le responsable technique. Les localisations proviennent du registre actuel et ne certifient pas la position au 11/08/2026.',
               'conclusion':'Sur le perimetre declare de 121 appareils, 105 sont declares conformes et 16 non conformes au 11/08/2026. Validation technique requise avant diffusion. Ces constats historiques ne remplacent pas les controles posterieurs.',
               'sourceReportCount':'0','technicians':'','_sourceReportIds':[],
               '_historicalContextReportNumbers':['RAP-2026-0070','RAP-2026-0455'],
               '_historicalMissingCount':119,'_historicalAdditionalCount':2}
    values = {'id':report_id,'technicianId':'','clientName':'SIVOP TOGO','siteAddress':'USINE COSMETIQUE',
              'visitDate':'2026-08-11','status':'Brouillon','summary':summary,
              'anomalies':'\n'.join(k+' : '+v for k,v in findings.items()),'recommendations':'',
              'photos':'[]','signature':'','createdAt':now,'reportType':'maintenance','typeDetails':dump(details),
              'sectionFiles':'{}','equipmentItems':dump(items),'anomalyItems':dump(anomalies),
              'reportNumber':number,'interventionStatus':'terminee'}
    db.execute('INSERT INTO reports ('+','.join(values)+') VALUES ('+','.join('?' for _ in values)+')',tuple(values.values()))
    db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
               (str(uuid.uuid4()),'report',report_id,now,'','','Creation brouillon historique',provenance+' Autorisation de creation recue via Codex. 121 appareils; aucun controle source modifie.',now))
    assert fingerprint('equipment_assets')==equipment_before
    for r in db.execute('SELECT * FROM reports WHERE id != ?',(report_id,)):
        assert previous_reports[r['id']]==hashlib.sha256(dump(dict(r)).encode()).hexdigest()
    assert not db.execute('SELECT 1 FROM portal_publications WHERE resourceId=?',(report_id,)).fetchone()
    db.commit()
    print(dump({'id':report_id,'reportNumber':number,'status':'Brouillon','equipment':121,'conform':105,'nonConform':16,'existingReportsAndEquipmentUnchanged':True,'published':False}))
except Exception:
    db.rollback();raise
finally:
    db.close()
