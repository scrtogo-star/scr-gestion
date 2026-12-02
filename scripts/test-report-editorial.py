"""Editorial safeguards and readable previews, with no database access."""
from pathlib import Path
from collections import Counter
import pdfplumber
from professional_report import build_report, metrics, conclusion_text, paired_distribution, priority_overview

ROOT = Path(__file__).resolve().parents[1]
report = dict(number='DEMO-QUALITE-2026', client='CLIENT DEMO', site='Usine de démonstration',
              date='23/09/2026', type='Maintenance des extincteurs', technicians='Équipe DEMO',
              template='carlito', demo=True, validation_status='Brouillon',
              conclusion='Conclusion DEMO rédigée par SCR : programmer le remplacement des flexibles signalés.',
              observations='Observation DEMO : accès accompagné par le responsable du site.',
              summary='Contrôles de démonstration sur trois secteurs. Données fictives pour validation de la présentation.')
rows = [dict(code=f'DEMO-{i:03d}', type='Extincteur poudre ABC', capacity='9 kg',
             zone=f'Secteur {i%3+1}', location=f'Atelier {i%3+1}',
             status='Non retrouvé' if i==0 else 'Non renseigné' if i==1 else 'Action corrective' if i%10==0 else 'Conforme',
             observation='Flexible détérioré' if i%10==0 and i else '-',
             recommended_action='Remplacer le flexible' if i%10==0 and i else '') for i in range(50)]
assert metrics(rows)['controlled'] == 49
assert 'ne peut pas être établie' in conclusion_text(metrics(rows), [])
assert 'non calculable' in conclusion_text(metrics([]), [])
assert len(paired_distribution(Counter({'ABC':50}))) == 2
assert priority_overview([{'observation':'Fuite'}])[0] == ('Fuite', 1, 'Non renseignée')
out = ROOT/'output/pdf/rapport-carlito-ameliore-demo.pdf'
build_report(out, report, rows, [], ROOT/'public/assets')
with pdfplumber.open(out) as pdf:
    all_text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
    assert '49 équipements contrôlés retenus' in all_text
    assert 'Priorité saisie' in all_text
    assert 'Conclusion DEMO rédigée par SCR' in all_text
    assert 'Observation DEMO' in all_text
    assert 'Le périmètre retenu comprend' not in all_text
    assert all(row['code'] in all_text for row in rows)
    for page in pdf.pages:
        assert all(20 <= c['x0'] < c['x1'] <= page.width-20 for c in page.chars)
        assert all(15 <= c['top'] < c['bottom'] <= page.height-20 for c in page.chars)
    print(f'PASS editorial checks: {len(pdf.pages)} pages; {out}')
