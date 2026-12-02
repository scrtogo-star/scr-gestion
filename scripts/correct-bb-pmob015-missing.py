"""Authorized correction of the draft report; original controls stay untouched."""
import os
import json
import sqlite3
import hashlib
import uuid
from pathlib import Path
from datetime import datetime, timezone
from collections import Counter

os.umask(0o077)
db = sqlite3.connect('/data/scr.sqlite', timeout=30)
db.row_factory = sqlite3.Row
try:
    db.execute('BEGIN IMMEDIATE')
    report = db.execute("SELECT * FROM reports WHERE reportNumber='RAP-2026-0665'").fetchone()
    assert report and report['status'] == 'Brouillon'
    assert not db.execute("SELECT 1 FROM portal_publications WHERE resourceType='report' AND resourceId=? AND published=1", (report['id'],)).fetchone()
    before = dict(report)
    equipment = json.loads(report['equipmentItems'])
    anomalies = json.loads(report['anomalyItems'])
    details = json.loads(report['typeDetails'])
    targets = [x for x in equipment if x.get('assetCode') == 'EXT-BBLOME-PMOB-015']
    findings = [x for x in anomalies if x.get('equipmentRef') == 'EXT-BBLOME-PMOB-015']
    assert len(targets) == len(findings) == 1 and targets[0]['status'] == 'conforme'
    now = datetime.now(timezone.utc).isoformat()
    folder = Path('/backups') / ('pmob015-missing-' + datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S'))
    folder.mkdir()
    payload = json.dumps(before, ensure_ascii=False).encode()
    backup = folder / 'report-before.json'
    with backup.open('wb') as stream:
        stream.write(payload)
        stream.flush()
        os.fsync(stream.fileno())
    digest = hashlib.sha256(payload).hexdigest()
    assert hashlib.sha256(backup.read_bytes()).hexdigest() == digest
    (folder / 'SHA256SUMS').write_text(digest + '  report-before.json\n')
    note = 'Chariot n° 92 non retrouvé lors du passage. L’extincteur associé n’a donc pas pu être contrôlé. Localisation à confirmer avec le responsable du site.'
    targets[0].update(status='manquant', action='aucune', notes=note, checklist={})
    findings[0].update(description=note, recommendation='Confirmer la localisation du chariot n° 92 et de son extincteur avec le responsable du site ; organiser le contrôle lorsque l’équipement est retrouvé.')
    counts = Counter(x.get('status') for x in equipment)
    missing = counts['manquant']
    controlled = len(equipment) - missing
    summary = (str(details.get('campagne') or 'Maintenance') + '\n' +
               f'{len(equipment)} équipement(s) dans le registre : {controlled} contrôlé(s), {missing} non retrouvé(s). ' +
               f'États saisis des équipements contrôlés : {counts["conforme"]} conforme(s), {counts["surveillance"]} en surveillance, {counts["anomalie"]} en anomalie, {counts["critique"]} critique(s).')
    old = 'a permis de documenter les contrôles de 468 équipements.'
    conclusion = details.get('conclusion') or ''
    assert old in conclusion, 'Conclusion changed; manual review needed'
    details['conclusion'] = conclusion.replace(old, f'a porté sur un registre de {len(equipment)} équipements, dont {controlled} contrôlés et {missing} non retrouvé. Le chariot n° 92 et son extincteur associé (EXT-BBLOME-PMOB-015) n’ont pas été retrouvés lors du passage ; cet appareil n’est pas compté parmi les équipements contrôlés.')
    detail = 'Confirmation du demandeur : chariot n° 92 absent. PMOB-015 corrigé en Non retrouvé dans le brouillon ; anciens OK retirés de cette version, contrôles sources conservés. Synthèse et conclusion recalculées.'
    db.execute('UPDATE reports SET equipmentItems=?,anomalyItems=?,typeDetails=?,summary=?,anomalies=? WHERE id=?',
               (json.dumps(equipment, ensure_ascii=False), json.dumps(anomalies, ensure_ascii=False), json.dumps(details, ensure_ascii=False), summary,
                f'{len(anomalies)} constat(s) enregistré(s), dont le chariot n° 92 non retrouvé. Voir le détail des actions à réaliser.', report['id']))
    db.execute('INSERT INTO dossier_events (id,dossierType,dossierId,eventAt,userId,userEmail,action,detail,createdAt) VALUES (?,?,?,?,?,?,?,?,?)',
               (str(uuid.uuid4()), 'report', report['id'], now, '', '', 'Correction PMOB-015 confirmée par le demandeur', detail, now))
    assert db.execute('SELECT status FROM reports WHERE id=?', (report['id'],)).fetchone()[0] == 'Brouillon'
    db.commit()
    print(json.dumps({'report': report['reportNumber'], 'backup': str(backup), 'controlled': controlled, 'missing': missing, 'counts': counts}, ensure_ascii=False))
except Exception:
    db.rollback()
    raise
finally:
    db.close()
