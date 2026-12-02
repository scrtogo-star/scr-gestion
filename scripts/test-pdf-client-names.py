"""Regression examples use clearly identified demonstration data only."""
from pathlib import Path
import importlib.util
import os
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/pdf/client-names'
OUT.mkdir(parents=True, exist_ok=True)
def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
financial = load('financial', 'generate_financial_pdf.py')
report = load('report', 'generate_report_safety_hub_demo.py')
name = os.environ.get('CLIENT_TEST_NAME', 'DEMO BOISSONS RAFRAICHISSANTES BB LOMÉ S.A')
for kind in ['quote', 'invoice']:
    doc = dict(client=name, siteAddress='Site industriel de démonstration', clientReference='BON DE COMMANDE DEMO AVEC RÉFÉRENCE COMPLÈTE 2026', subject='DEMO Maintenance des équipements', quoteNumber='S-DEMO', date='2026-09-18', validUntil='2026-10-18', dueDate='2026-10-18', lines=[dict(description='DEMO Maintenance extincteur', quantity=1,unitPrice=3500,unit='U',total=3500)]*45, totalHT=157500,totalTTC=185850,taxAmount=28350)
    if kind=='invoice': doc['invoiceNumber']='26FA-DEMO'
    doc.update(quoteDate='2026-09-18', issueDate='2026-09-18', subtotal=157500, taxRate=0.18, tax=28350, total=185850, paidAmount=0, balance=185850)
    path=OUT/(kind+'.pdf')
    c=financial.FinancialPdfCanvas(str(path),pagesize=financial.A4)
    financial.draw_document(c,doc,None,None,kind);c.save()
    pages=PdfReader(path).pages
    assert len(pages)>=3
    for page in pages:
        text=' '.join(page.extract_text().split())
        assert name in text, text[:500]
    print(kind,len(pages),'pages: complete client on every page')
report.REPORT['client']=name
path=OUT/'report.pdf'
c=report.canvas.Canvas(str(path),pagesize=report.A4)
report.draw_page_one(c,1);c.save()
assert name in ' '.join(PdfReader(path).pages[0].extract_text().split())
print('report: complete client; no customer data modified')
