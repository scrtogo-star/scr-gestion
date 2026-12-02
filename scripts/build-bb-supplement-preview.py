"""Build a local preview only; no database or publication changes."""
import base64
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import zipfile
import xml.etree.ElementTree as ET

from professional_report import build_report

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('reconcile_bb', root / 'scripts/reconcile-bb-preview.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
graph = json.loads(Path(sys.argv[1]).read_text())
payload = json.loads(Path(sys.argv[2]).read_text())
payload, audit = module.reconcile(graph, payload)
document = Path(sys.argv[3])
output = Path(sys.argv[4])
links = {'S4-048': 'word/media/image1.jpeg', 'S4-046': 'word/media/image2.jpeg',
         'S4-052': 'word/media/image3.jpeg', 'S4-053': 'word/media/image4.jpeg'}
provenance = []
with zipfile.ZipFile(document) as archive:
    xml = ET.fromstring(archive.read('word/document.xml'))
    paragraphs = [''.join(p.itertext()) for p in xml.findall('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p')]
    for short, member in links.items():
        assert any(short in p for p in paragraphs), f'Caption missing: {short}'
        ref = 'EXT-BBLOME-' + short
        matches = [e for e in payload['equipments'] if e['code'] == ref]
        assert len(matches) == 1, f'Ambiguous equipment: {ref}'
        data = archive.read(member)
        payload['report']['corrective_photos'].append(dict(
            src='data:image/jpeg;base64,' + base64.b64encode(data).decode(),
            equipmentRef=ref, category='proof',
            caption='Photo complémentaire fournie par SCR.\nIdentification selon la légende du document transmis.\nDate de prise de vue non renseignée.'))
        provenance.append(dict(equipment=ref, document=document.name, member=member,
                               sha256=hashlib.sha256(data).hexdigest(), captureDate=None))

targets = {entry['equipment'] for entry in audit}
photos = [photo for photo in payload['report']['corrective_photos'] if photo.get('equipmentRef') in targets]
payload['report']['corrective_photos'] = photos
refs = {p['equipmentRef'] for p in photos}
assert len(refs) == 20, f'Expected 20 illustrated equipment, found {len(refs)}'
assert 'EXT-BBLOME-PMOB-015' not in refs
assert len(payload['equipments']) == 468 and len(payload['anomalies']) == 21
payload['report'].update(number='RAP-2026-0665', template='carlito',
    validation_status='APERÇU COMPLÉTÉ - NON PUBLIÉ', include_photo_appendix=False)
output.parent.mkdir(parents=True, exist_ok=True)
build_report(output, payload['report'], payload['equipments'], payload['anomalies'], root/'public/assets')
for variant, suffix in [('anomalies', 'actions-photos'), ('register', 'registre')]:
    variant_output = output.with_name(output.stem + '-' + suffix + '.pdf')
    build_report(variant_output, {**payload['report'], 'variant': variant}, payload['equipments'], payload['anomalies'], root/'public/assets')
output.with_suffix('.audit.json').write_text(json.dumps(dict(
    published=False, sourceReport='RAP-2026-0665', equipmentCount=468,
    findingCount=21, illustratedEquipment=20, suppliedPhotos=provenance,
    sourceAudit=audit), ensure_ascii=False, indent=2))
print(json.dumps(dict(pdf=str(output), photos=len(photos), illustratedEquipment=len(refs))))
