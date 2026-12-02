from pathlib import Path
import pdfplumber
from professional_report import anomaly_rows, affected_count, urgent_finding, build_report

root = Path(__file__).resolve().parents[1]
rows = [dict(code=f'EXT-DEMO-{i:03d}', site='Site DEMO', zone=f'Secteur {i}', location='Production',
             type='Extincteur ABC', capacity='9 kg', status='Action corrective') for i in (1, 2)]
findings = [dict(code='ext-demo-001', observation='Flexible détérioré', priority='Haute', intervention='Remplacer le flexible'),
            dict(code='EXT-DEMO-001', observation='Signalisation absente', priority='Moyenne', intervention='Installer un panneau'),
            dict(code='EXT-DEMO-002', observation='Flexible détérioré', priority='Moyenne', intervention='Remplacer le flexible'),
            dict(code='AN-001', observation='Accès encombré', priority='Moyenne')]
linked = anomaly_rows(rows, findings)
assert len(linked) == 4
assert affected_count(linked) == 2
assert affected_count(linked[:2]) == 1
assert linked[0]['code'] == 'EXT-DEMO-001'
assert linked[0]['zone'] == 'Secteur 1'
assert sum(map(urgent_finding, linked)) == 1
assert len(anomaly_rows(rows, findings+[findings[0]])) == 4
output = root/'output/pdf/rapport-anomalies-demo.pdf'
build_report(output, dict(number='DEMO-ANOMALIES', client='CLIENT DEMO', site='Site DEMO', template='carlito',
                         variant='client-complete', demo=True, technicians='Équipe DEMO', date='23/09/2026',
                         conclusion='Conclusion DEMO : interventions à programmer selon les priorités indiquées.'),
             rows, findings, root/'public/assets')
with pdfplumber.open(output) as pdf:
    text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
    assert '4 constats distincts concernent 2 équipements identifiés' in text
    assert 'Actions correctives' in text
    summary = text.split('Anomalies constatées')[1].split('Actions correctives')[0]
    assert 'EXT-DEMO' not in summary
    assert 'Secteur 1' in summary and 'Secteur 2' in summary
    actions = text.split('Actions correctives')[1].split('Conclusion et recommandations')[0]
    assert 'EXT-DEMO-001' in actions and 'Production' in actions
    assert 'EXT-DEMO-002' in actions
    assert actions.index('EXT-DEMO-001') < actions.index('EXT-DEMO-002')
    assert 'Haute' in actions and 'Moyenne' in actions
    for page in pdf.pages:
        assert all(20 <= c['x0'] < c['x1'] <= page.width-20 for c in page.chars)
    print('PASS equipment deduplication, unlinked findings, urgent codes and locations, anonymous summary, PDF bounds', len(pdf.pages))
