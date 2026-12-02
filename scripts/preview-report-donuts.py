"""Visual review with explicitly fictional data; no production access."""
from pathlib import Path
import pdfplumber
from professional_report import build_report

root = Path(__file__).resolve().parents[1]
types = [('Extincteur poudre ABC', '9 kg', 24), ('Extincteur CO2', '5 kg', 12),
         ('Extincteur eau + additif', '6 L', 8), ('RIA', 'DN 33', 6)]
rows = []
for label, capacity, count in types:
    for _ in range(count):
        n = len(rows) + 1
        state = 'Action corrective' if n % 13 == 0 else 'À surveiller' if n % 17 == 0 else 'Conforme'
        rows.append(dict(code=f'DEMO-{n:03d}', type=label, capacity=capacity,
                         zone=f'Secteur {n%3+1}', location='Atelier DEMO', status=state,
                         observation='Constat DEMO à confirmer' if state != 'Conforme' else '-',
                         recommended_action='Vérification DEMO par le responsable technique' if state != 'Conforme' else ''))
report = dict(number='DEMO-ANNEAUX-2026', client='CLIENT DE DÉMONSTRATION', site='Usine DEMO',
              type='Maintenance des équipements incendie', period='Septembre 2026', date='27/09/2026',
              technicians='Équipe DEMO', demo=True, template='carlito', validation_status='Brouillon',
              summary='Données fictives : présentation des répartitions par secteur, type et état.',
              conclusion='Conclusion de démonstration. Ce document ne constitue pas un rapport client.')
output = root / 'output/pdf/rapport-analyse-anneaux-demo.pdf'
build_report(output, report, rows, [], root / 'public/assets')
with pdfplumber.open(output) as pdf:
    text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
    assert all(row['code'] in text for row in rows)
    assert all(label in text for label, _, _ in types)
    for page in pdf.pages:
        assert all(20 <= c['x0'] < c['x1'] <= page.width-20 for c in page.chars)
        assert all(15 <= c['top'] < c['bottom'] <= page.height-20 for c in page.chars)
    print(output, len(pdf.pages), 'pages; text bounds OK')
