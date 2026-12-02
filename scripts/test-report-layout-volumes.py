"""Regression checks on synthetic parks; does not read or modify a database."""
import tempfile
import json
from pathlib import Path
import pdfplumber
from professional_report import build_report, metrics
from generate_report_safety_hub_demo import load_payload, REPORT

assets = Path(__file__).resolve().parents[1] / 'public' / 'assets'
report = dict(number='DEMO-TEST', client='CLIENT DEMO', site='SITE DEMO', template='carlito',
              demo=True, validation_status='Brouillon', variant='client-complete',
              summary='DONNEES DE TEST', conclusion='Conclusion de demonstration.',
              recommendations='Recommandations de demonstration.', technicians='DEMO', period='DEMO')
with tempfile.TemporaryDirectory() as folder:
    fixture=Path(folder)/'metadata.json'
    fixture.write_text(json.dumps({'report':{'technical_validator':'RESPONSABLE DEMO','technical_validation_date':'29/09/2026'},'equipments':[],'anomalies':[]}))
    load_payload(str(fixture))
    assert REPORT['technical_validator']=='RESPONSABLE DEMO'
    assert REPORT['technical_validation_date']=='29/09/2026'
    report.update(technical_validator=REPORT['technical_validator'],technical_validation_date=REPORT['technical_validation_date'])
    for count in [1, 50, 200, 500, 1000]:
        rows=[dict(code=f'EXT-DEMO-{i:05d}',type='Extincteurs',capacity='50 kg',site='SITE DEMO',zone='Secteur A',
                   location='Atelier',status='Conforme',observation='-',replacement_required=False) for i in range(count)]
        target=Path(folder)/f'{count}.pdf'
        build_report(target, report, rows, [], assets)
        with pdfplumber.open(target) as pdf:
            text='\n'.join(page.extract_text() or '' for page in pdf.pages)
            assert all(row['code'] in text for row in rows), 'Code absent ou coupe'
            assert '17/08/2026' not in text
            assert '29/09/2026' in text and 'RESPONSABLE DEMO' in text
            assert metrics(rows)['controlled']==count
            print(count, 'equipements:', len(pdf.pages), 'pages, codes complets')
