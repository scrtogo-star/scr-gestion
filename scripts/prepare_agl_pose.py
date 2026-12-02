import json
from pathlib import Path
from urllib.parse import urljoin
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from generate_qr_labels_ol125 import draw_sheet, PAGE_WIDTH, PAGE_HEIGHT

root = Path(__file__).resolve().parents[1]
assets = json.loads(Path('/tmp/agl-pose.json').read_text())['assets']
out = root / 'output/pdf/AGL-lots-pose'
out.mkdir(parents=True, exist_ok=True)
styles = getSampleStyleSheet()
story = []
for zone, slug in [('Magasin 1', 'magasin-1'), ('Magasin 2', 'magasin-2'), ('GOOD LINE 2', 'good-line-2')]:
    rows = sorted([dict(a) for a in assets if a['sectorName'] == zone], key=lambda a: a['assetCode'])
    c = canvas.Canvas(str(out / f'QR-AGL-{slug}.pdf'), pagesize=(PAGE_WIDTH, PAGE_HEIGHT))
    for a in rows:
        a['qrUrl'] = urljoin('https://app.scrtogo.com', a['qrUrl'])
    for start in range(0, len(rows), 10):
        if start:
            c.showPage()
        draw_sheet(c, rows[start:start+10], str(root/'public/assets/scr-shield-logo.png'), '')
    c.save()
    if story:
        story.append(PageBreak())
    story += [Paragraph(f'AGL - {zone.upper()}', styles['Title']),
              Paragraph(f'LISTE DE POSE QR | {len(rows)} appareils | Extraction du 20/10/2026', styles['Normal']), Spacer(1, 10),
              Paragraph('Emplacements et numeros de serie non renseignes dans le registre. Confirmer la correspondance physique avant toute pose. Ne pas attribuer un QR sur la seule ressemblance entre appareils. Ordre des etiquettes : code SCR croissant, pas ordre de parcours confirme.', styles['Normal']), Spacer(1, 10)]
    data = [['N.', 'Code SCR', 'Type / capacite', 'Emplacement a relever', 'Pose', 'Scan']]
    for i,a in enumerate(rows, 1):
        data.append([str(i), a['assetCode'], Paragraph(escape(a['equipmentType']+' / '+a['capacity']), styles['Normal']), '', '[ ]', '[ ]'])
    table = Table(data, colWidths=[24,104,132,178,35,35], repeatRows=1, rowHeights=[26]+[38]*len(rows))
    table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#eeeeee')),('FONTNAME',(0,0),(-1,0),'Helvetica-Bold'),('FONTSIZE',(0,0),(-1,-1),9),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#cccccc'))]))
    story += [table, Spacer(1,12), Paragraph('Technicien : ____________________  Date : _______________<br/>Ecarts / appareils non identifies : _________________________________________', styles['Normal'])]

def footer(c,d):
    c.setFont('Helvetica',8)
    c.drawString(28,20,'SCR - Liste de pose interne | Ne constitue pas un rapport de maintenance')
    c.drawRightString(A4[0]-28,20,str(d.page))

SimpleDocTemplate(str(out/'AGL-listes-de-pose.pdf'),pagesize=A4,rightMargin=28,leftMargin=28,topMargin=28,bottomMargin=34).build(story,onFirstPage=footer,onLaterPages=footer)
print(out)
