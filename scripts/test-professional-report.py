"""Exercise dynamic reports with synthetic data only; never access the database."""
import tempfile
from pathlib import Path
import pdfplumber
from professional_report import build_report, metrics, anomaly_rows, table

ROOT = Path(__file__).resolve().parents[1]
REPORT = dict(number='DEMO-2026', client='CLIENT DEMO - Société industrielle de démonstration',
              site='Usine de démonstration', type='Maintenance', date='22/09/2026',
              period='01/09/2026 - 22/09/2026', technicians='Technicien DEMO', demo=True,
              summary='Contrôles fictifs pour validation du modèle.', validation_status='Brouillon')


def fixtures(count):
    rows = []
    for i in range(count):
        status = 'Non renseigné' if i == 0 else 'Action corrective' if i % 11 == 0 else 'Conforme'
        rows.append(dict(code=f'EXT-DEMO-{i+1:05d}', type='Extincteur poudre ABC', capacity='9 kg',
                         zone=f'Secteur {i%6+1}', location='Atelier de production', status=status,
                         observation='Flexible usé' if status == 'Action corrective' else '-',
                         recommended_action='Remplacer le flexible' if status == 'Action corrective' else ''))
    return rows


assert metrics([dict(status='Non renseigné')])['conform'] == 0
assert metrics([])['rate'] is None
assert metrics([dict(status='Non retrouvé')])['controlled'] == 0
assert metrics([dict(status='Conforme'), dict(status='Non renseigné')])['rate'] == 50
assert len(anomaly_rows([], [dict(code='X', observation='Fuite')]*2)) == 1

# A normal observation must move with its equipment code, not split across pages.
pagination = table(['Code', 'Observation'], [('EXT-TEST', 'Observation détaillée. ' * 30)], [100, 300])
pagination.wrap(400, 700)
assert pagination.split(400, 60) == []
assert pagination.splitInRow == 0
oversized = table(['Code', 'Observation'], [('EXT-LONG', 'Observation détaillée. ' * 1000)], [100, 300])
oversized.wrap(400, 700)
assert oversized.split(400, 650)
assert oversized.splitInRow == 1

with tempfile.TemporaryDirectory() as temp:
    for count in (0, 1, 10, 50, 200, 500, 1000):
        rows = fixtures(count)
        output = Path(temp)/f'{count}.pdf'
        build_report(output, REPORT, rows, [], ROOT/'public/assets')
        with pdfplumber.open(output) as doc:
            texts = [page.extract_text() or '' for page in doc.pages]
            all_text = '\n'.join(texts)
            for row in rows:
                assert row['code'] in all_text, row['code']
            for index, page in enumerate(doc.pages):
                assert f'Page {index+1} sur {len(doc.pages)}' in texts[index]
                assert all(20 <= char['x0'] < char['x1'] <= page.width-20 for char in page.chars), index
                assert all(15 <= char['top'] < char['bottom'] <= page.height-20 for char in page.chars), index
                assert len(texts[index]) > 100, ('empty page', index)
            print(f'PASS {count} équipements : {len(doc.pages)} pages')
    for variant in ('client-summary', 'client-photos', 'anomalies', 'register', 'internal'):
        build_report(Path(temp)/f'{variant}.pdf', {**REPORT, 'variant': variant}, fixtures(50), [], ROOT/'public/assets')
    try:
        build_report(Path(temp)/'duplicate.pdf', REPORT, fixtures(1)*2, [], ROOT/'public/assets')
        raise AssertionError('Duplicate accepted')
    except ValueError:
        pass
    long = fixtures(1)
    long[0]['observation'] = 'Texte long sans troncature. '*500
    build_report(Path(temp)/'long.pdf', REPORT, long, [], ROOT/'public/assets')
    print('PASS variantes, doublons bloqués et longues observations')

output = ROOT/'output/pdf/rapport-professionnel-demo.pdf'
output.parent.mkdir(parents=True, exist_ok=True)
build_report(output, REPORT, fixtures(50), [], ROOT/'public/assets')
print(output)
