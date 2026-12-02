from pathlib import Path
import importlib.util
import pdfplumber

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('financial', root/'scripts/generate_financial_pdf.py')
pdf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf)
runs = [dict(text='Maintenance préventive du parc d’extincteurs', bold=True, color='#C8102E'),
        dict(text='\nEntretien et contrôle de l’ensemble du parc comprenant :\n', bold=False),
        dict(text='• ', color='#C8102E'), dict(text='19 extincteurs poudre ABC 9 kg\n'),
        dict(text='• ', color='#C8102E'), dict(text='1 extincteur CO2 5 kg\n'),
        dict(text='Rapport d’intervention inclus.', bold=True, color='#59636E')]
line = dict(description=''.join(r['text'] for r in runs), descriptionRuns=runs,
            quantity=1, unit='Forfait', unitPrice=384500, total=384500)
out = root/'output/pdf/designation-demo.pdf'
out.parent.mkdir(parents=True,exist_ok=True)
doc = dict(client='CLIENT DEMO',quoteNumber='S-DEMO',quoteDate='2026-10-01',validUntil='2026-10-31',
           subject='DEMO - Présentation de la désignation',lines=[line],subtotal=384500,taxRate=0.18,tax=69210,total=453710)
for count in (1,45):
    doc['lines'] = [line.copy() for _ in range(count)]
    target = out if count==1 else out.with_name('designation-multipage-test.pdf')
    c=pdf.FinancialPdfCanvas(str(target),pagesize=pdf.A4)
    pdf.draw_document(c,doc,pdf.load_image(str(root/'public/assets/1.scr-logo-officiel.webp')),None,'quote')
    c.save()
    with pdfplumber.open(target) as d:
        text='\n'.join(p.extract_text() or '' for p in d.pages)
        assert text.count('Rapport d’intervention inclus.')==count
        assert any('Bold' in ch['fontname'] for p in d.pages for ch in p.chars if ch['text']=='M')
        assert any(ch.get('non_stroking_color') == (200/255,16/255,46/255) or (isinstance(ch.get('non_stroking_color'),tuple) and abs(ch['non_stroking_color'][0]-200/255)<0.001) for ch in d.pages[0].chars if ch['text']=='M')
        for p in d.pages:
            assert not [ch for ch in p.chars if p.height-pdf.OFFICIAL_FOOTER_RESERVED+4<ch['top']<p.height-30]
        print('PASS rich PDF',count,'items',len(d.pages),'pages')
doc['lines']=[line]
doc['invoiceNumber']='26FA-DEMO'
doc['issueDate']='2026-10-01'
doc['dueDate']='2026-10-31'
doc['paidAmount']=0
doc['balance']=doc['total']
c=pdf.FinancialPdfCanvas(str(out.with_name('facture-designation-demo.pdf')),pagesize=pdf.A4)
pdf.draw_document(c,doc,pdf.load_image(str(root/'public/assets/1.scr-logo-officiel.webp')),None,'invoice')
c.save()
