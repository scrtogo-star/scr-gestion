"""Standalone design preview; never used by the production badge routes."""
from pathlib import Path
from xml.sax.saxutils import escape
import generate_personnel_badge_pdf as badge_pdf
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph

m = badge_pdf
root = Path(__file__).resolve().parents[1]
badge = dict(employeeName='PRÉNOM NOM', functionTitle='Technicien sécurité incendie',
             matricule='DEMO-001', siteName='Multi-sites', expiresDate='2027-12-31',
             qrUrl='https://example.invalid/badge/DEMO-001')
logo = m.image_from_path(str(root / 'public/assets/1.scr-logo-officiel.webp'))
output = root / 'output/pdf/badge-recto-centre-DEMO.pdf'
c = m.canvas.Canvas(str(output), pagesize=(m.CARD_W, m.CARD_H))
c.setTitle('SCR - Proposition de badge centre - DEMO')

def centered(text, top, height, size, color=m.TEXT):
    style = ParagraphStyle('centered', fontName='Helvetica-Bold', fontSize=size,
                           leading=size * 1.15, alignment=TA_CENTER, textColor=color)
    p = Paragraph(escape(text), style)
    _, actual = p.wrap(46 * m.mm, height * m.mm)
    assert actual <= height * m.mm, text
    p.drawOn(c, 4 * m.mm, top * m.mm - actual)

m.draw_card_border(c)
m.draw_brand(c, logo, None)
c.setStrokeColor(m.RED)
c.setLineWidth(.8)
c.line(5*m.mm, 64*m.mm, 49*m.mm, 64*m.mm)
centered('AFFECTATION MULTI-SITES', 61.7, 4, 5.5, m.MUTED)
m.draw_photo(c, None, 16*m.mm, 30*m.mm, 22*m.mm, 27*m.mm, 'Photo')
centered(badge['employeeName'], 27.5, 6, 9)
centered(badge['functionTitle'], 21, 6, 6.5)
centered('MATRICULE', 13, 3, 4.6, m.MUTED)
centered(badge['matricule'], 10, 4, 7)
c.setFillColor(m.RED)
c.rect(0, 0, m.CARD_W, 4*m.mm, fill=1, stroke=0)
m.center_text(c, 'SCR SARL  |  CARTE PROFESSIONNELLE', 0, 1.4*m.mm, m.CARD_W, 4.5)
c.showPage()
m.draw_back(c, badge, logo, None, m.qr_image(badge['qrUrl']))
c.save()
print(output)
