"""Local visual proposal only; does not change the application generator."""
from pathlib import Path
import json
import types
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/pdf/proposition-compacte'
OUT.mkdir(parents=True, exist_ok=True)
source = (ROOT / 'scripts/generate_financial_pdf.py').read_text()
# Try compact single-line rows without reducing the established font size.
source = source.replace('max(39, 16 + len(desc_lines) * 12)', 'max(26, 14 + len(desc_lines) * 12)')
m = types.ModuleType('compact_preview')
m.__file__ = str(ROOT / 'scripts/generate_financial_pdf.py')
exec(compile(source, m.__file__, 'exec'), m.__dict__)
logo = m.load_image(str(ROOT / 'public/assets/1.scr-logo-officiel.webp'))

def totals(c, doc, y):
    x = m.PAGE_W - 34 - 168
    c.setFillColor(m.WHITE)
    c.setStrokeColor(m.LINE)
    c.roundRect(x, y-82, 168, 82, 4, fill=1, stroke=1)
    for i,(label,value) in enumerate([('Total HT',doc['subtotal']), (m.tax_label(doc['taxRate']),doc['tax']), ('Total TTC',doc['total'])]):
        row_y = y - 20 - i*22
        if i == 2:
            c.setFillColor(m.RED)
            c.rect(x,row_y-11,168,22,fill=1,stroke=0)
        c.setFillColor(m.WHITE if i==2 else m.INK)
        c.setFont('Helvetica-Bold' if i==2 else 'Helvetica',9)
        c.drawString(x+12,row_y-3,label)
        c.setFont('Helvetica-Bold',9)
        c.drawRightString(x+156,row_y-3,m.money(value))

def extensive_conditions(c, doc):
    number=doc['quoteNumber']
    y=m.draw_official_financial_header(c,logo,'quote',doc)
    y=m.draw_official_subject_block(c,doc,'quote',y)
    y=m.draw_official_client_strip(c,doc,y)
    m.draw_official_footer(c,1,number)
    widths=[28,270,42,38,72,77]
    m.draw_official_table_header(c,34,y,widths)
    y-=23
    for i,line in enumerate(doc['lines']):
        y-=m.draw_official_line_item(c,34,y,widths,line,i)
    y-=18
    width=m.PAGE_W-68
    rows=m.official_condition_rows(doc,width,False)
    used,count=48,0
    for row in rows:
        needed=row[3]+(11 if row[0]=='heading' else 0)
        if used+needed > y-m.OFFICIAL_FOOTER_RESERVED:
            break
        used+=row[3]
        count+=1
    if count:
        m.draw_official_conditions_box(c,34,y,width,used,doc,False,rows[:count])
        rows=rows[count:]
    c.showPage()
    c._scr_mini_header_pages[2]=(doc,number,'quote')
    y=m.draw_official_mini_header(c,doc,number,'quote',2)
    m.draw_official_footer(c,2,number)
    height=48+sum(row[3] for row in rows)
    m.draw_official_conditions_box(c,34,y,width,height,doc,False,rows)
    y-=height+18
    assert y-90 >= m.OFFICIAL_FOOTER_RESERVED
    totals(c,doc,y)
    m.draw_official_signature_box(c,34,y,250,90,'Bon pour accord client','')

for number,filename in [('240','source.json'),('243','source-243.json')]:
    doc=json.loads((Path('/tmp/scr-devis-240-audit')/filename).read_text())[0]
    doc['lines']=json.loads(doc['lines'])
    doc['quoteDate']=doc.get('quoteDate') or doc['createdAt'][:10]
    output=OUT/f'devis-{number}-proposition.pdf'
    c=m.FinancialPdfCanvas(str(output),pagesize=m.A4)
    c.setTitle(f"Proposition locale - {doc['quoteNumber']}")
    if number=='240':
        m.draw_document(c,doc,logo,None,'quote')
    else:
        extensive_conditions(c,doc)
    c.save()
    with pdfplumber.open(output) as pdf:
        assert len(pdf.pages)==(1 if number=='240' else 2)
        text='\n'.join(page.extract_text() or '' for page in pdf.pages)
        assert text.count('Total TTC')==1
        assert m.money(doc['total']) in text
        for i,page in enumerate(pdf.pages,1):
            assert not [ch for ch in page.chars if page.height-m.OFFICIAL_FOOTER_RESERVED+4 < ch['top'] < page.height-30]
            page.to_image(resolution=110).save(OUT/f'{number}-page-{i}.png')
        print(number,len(pdf.pages),'pages; total preserved',m.money(doc['total']))
