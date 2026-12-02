"""Read-only, local reconstruction using the selected control lineage, never code-only guesses."""
import json, hashlib, sys
from pathlib import Path

def code(item):
    return str(item.get('reference') or item.get('assetCode') or item.get('code') or '').strip().upper()

def digest(src):
    return hashlib.sha256(src.encode()).hexdigest()

def reconcile(graph, payload):
    by_id={r['id']:r for r in graph}
    root=by_id['82c52ce7-cef4-46b8-a141-15a7e6fdaf60']
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from professional_report import anomaly_rows
    findings=anomaly_rows(payload['equipments'],payload['anomalies'])
    targets={x['code'].upper():x for x in findings if x.get('equipment_key')}
    result=[]; audit=[]
    for ref,finding in targets.items():
        matches=[x for x in root['equipmentItems'] if code(x)==ref]
        row={'equipment':ref,'photos':0,'chain':[],'exceptions':[]}
        audit.append(row)
        if len(matches)!=1:
            row['exceptions'].append('Identification non unique');continue
        item=matches[0];current=root;seen=set()
        while item.get('sourceReportId'):
            sid=item['sourceReportId']; idx=item.get('sourceItemIndex')
            if sid in seen or sid not in by_id:
                row['exceptions'].append('Source inaccessible ou cyclique');break
            seen.add(sid);source=by_id[sid]
            if not isinstance(idx,int) or idx<0 or idx>=len(source['equipmentItems']):
                row['exceptions'].append('Index du controle source absent');break
            candidate=source['equipmentItems'][idx]
            if code(candidate)!=ref or (item.get('assetId') and candidate.get('assetId') and item['assetId']!=candidate['assetId']):
                row['exceptions'].append('Identite contradictoire dans la filiation');break
            current=source;item=candidate;row['chain'].append(source['reportNumber'])
        if row['exceptions']:continue
        row['source']=current['reportNumber']; row['date']=current['visitDate']
        if finding.get('status')=='Non retrouvé' or 'non retrouvé' in finding.get('observation','').lower():
            row['exceptions'].append('Non retrouve : les anciennes photos ne prouvent pas le constat actuel');continue
        candidates=[]
        if item.get('photo'):candidates.append({'src':item['photo'],'category':'control'})
        for anomaly in current['anomalyItems']:
            if str(anomaly.get('equipmentRef','')).upper()==ref and anomaly.get('photo'):
                candidates.append({'src':anomaly['photo'],'category':'anomaly'})
        single=len(current['equipmentItems'])==1 and code(current['equipmentItems'][0])==ref
        for photo in current['photos']:
            if isinstance(photo,str):photo={'src':photo}
            explicit=str(photo.get('equipmentRef') or '').strip().upper()
            if explicit==ref or (not explicit and single):candidates.append(photo)
        used=set()
        for photo in candidates:
            src=photo.get('src') or photo.get('dataUrl') or ''
            if not src.startswith('data:image/') or digest(src) in used:continue
            used.add(digest(src))
            caption='\n'.join([ref, finding.get('location') or 'Emplacement à préciser',f"Photo du contrôle retenu : {current['reportNumber']} - {current['visitDate']}",finding.get('observation') or ''])
            result.append({**photo,'src':src,'equipmentRef':ref,'category':photo.get('category') or 'control','caption':caption,'sourceReportId':current['id'],'sourceReportNumber':current['reportNumber']})
        row['photos']=len(used)
        row['hashes']=sorted(used)
        if not used:row['exceptions'].append('Aucune photo identifiable dans le controle retenu')
    # Never propagate an image that is linked to different equipment in this reconstruction.
    refs={}
    for photo in result:refs.setdefault(digest(photo['src']),set()).add(photo['equipmentRef'])
    conflicts={h for h,v in refs.items() if len(v)>1}
    if conflicts:
        result=[p for p in result if digest(p['src']) not in conflicts]
        for row in audit:
            if set(row.get('hashes',[])) & conflicts:
                row['exceptions'].append('Image partagee par plusieurs equipements, isolee');row['photos']=sum(p['equipmentRef']==row['equipment'] for p in result)
    for field in ['photos','photo_appendix','corrective_photos']:
        payload['report'][field]=[p for p in payload['report'].get(field,[]) if str(p.get('equipmentRef','')).upper() not in targets]
    payload['report']['corrective_photos'].extend(result)
    payload['report']['number']='RAP-2026-0665 - APERÇU RAPPROCHÉ'
    payload['report']['validation_status']='APERÇU NON PUBLIÉ - rapprochement documentaire'
    payload['report']['include_photo_appendix']=False
    return payload,audit

if __name__=='__main__':
    graph=json.loads(Path(sys.argv[1]).read_text())
    payload=json.loads(Path(sys.argv[2]).read_text())
    payload,audit=reconcile(graph,payload)
    Path('/tmp/bb-reconciled-payload.json').write_text(json.dumps(payload,ensure_ascii=False))
    Path('/tmp/bb-reconciled-audit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2))
    print(json.dumps([{k:v for k,v in r.items() if k!='hashes'} for r in audit],ensure_ascii=False,indent=2))
