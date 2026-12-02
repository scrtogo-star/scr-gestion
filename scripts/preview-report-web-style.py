"""Standalone design proposal. Fictional data; does not touch the report engine."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.graphics import renderPDF
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from report_svg_icons import icon

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/pdf/maquette-rapport-style-web.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
W, H = A4
RED, INK, MUTED, LINE, SOFT = map(HexColor, ['#C8102E', '#1F2937', '#6B7280', '#E5E7EB', '#F5F6F8'])
c = Canvas(str(OUT), pagesize=A4)
c.setTitle('SCR - Proposition visuelle de rapport - DEMO')
c.setAuthor('SCR SARL')


def text(x, y, value, size=10, bold=False, color=INK):
    c.setFillColor(color)
    c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
    c.drawString(x, y, str(value))


def para(x, y, value, width, size=10, color=INK, bold=False):
    p = Paragraph(value, ParagraphStyle('preview', fontName='Helvetica-Bold' if bold else 'Helvetica',
                                        fontSize=size, leading=size*1.45, textColor=color))
    _, h = p.wrap(width, 700)
    p.drawOn(c, x, y-h)
    return h


def line(x1, y1, x2, y2, color=LINE, width=.6):
    c.setStrokeColor(color)
    c.setLineWidth(width)
    c.line(x1, y1, x2, y2)


def svg(name, x, y, size=19):
    renderPDF.draw(icon(name, size), c, x, y)


def footer(page):
    line(36, 47, W-36, 47)
    text(36, 32, 'SCR SARL  /  SÉCURITÉ INCENDIE', 7, True)
    text(36, 21, 'DEMO - Données fictives - Proposition graphique', 6.5, color=MUTED)
    text(W-105, 28, f'RAP-DEMO-026   /   {page:02d}', 6.5, color=MUTED)


def section(number, title, y, symbol):
    svg(symbol, 36, y-3, 18)
    text(66, y, title, 15, True)
    text(W-51, y, number, 9, True, RED)
    line(36, y-15, W-36, y-15)


# Cover: editorial typography and a quiet, unframed identity block.
c.drawImage(str(ROOT/'public/assets/1.scr-logo-officiel.webp'), 36, H-130, 181, 84,
            preserveAspectRatio=True, anchor='c', mask='auto')
text(391, H-68, 'RAPPORT TECHNIQUE', 8, True, RED)
text(391, H-86, 'RAP-DEMO-026', 13, True)
text(391, H-103, '22 septembre 2026', 9, color=MUTED)
line(36, H-147, W-36, H-147)
text(36, 656, 'INTERVENTION  /  MAINTENANCE PRÉVENTIVE', 8, True, RED)
text(33, 603, 'Sécurité incendie', 38, True)
text(36, 566, 'Rapport de maintenance', 24)
para(36, 540, 'État du parc, constats terrain et plan d’actions.', 490, 12, MUTED)

svg('Building2', 36, 451)
text(68, 464, 'CLIENT', 8, True, MUTED)
text(68, 440, 'SOCIÉTÉ INDUSTRIELLE DEMO', 19, True)
svg('MapPin', 36, 398)
text(68, 412, 'SITE / PÉRIMÈTRE', 8, True, MUTED)
text(68, 391, 'Usine de démonstration - Lomé', 12)
line(36, 365, W-36, 365)

for x, symbol, label, value in [(36,'CalendarDays','PÉRIODE','01 - 22 septembre 2026'),
                                (312,'ClipboardCheck','RESPONSABLE SCR','Équipe technique DEMO')]:
    svg(symbol, x, 323, 18)
    text(x+29, 339, label, 7.5, True, MUTED)
    text(x+29, 319, value, 10)

line(36, 287, W-36, 287)
for x, value, label, symbol in [(36,'200','équipements contrôlés','FireExtinguisher'),
                               (222,'5','secteurs inspectés','MapPin'),
                               (405,'90 %','taux de conformité','Gauge')]:
    svg(symbol, x, 235, 20)
    text(x+31, 235, value, 26, True)
    text(x, 212, label, 9, color=MUTED)

line(36, 187, W-36, 187)
text(36, 158, 'UNE LECTURE EN DEUX NIVEAUX', 8, True, RED)
para(36, 143, '<b>La synthèse</b> pour décider.<br/><b>Le registre détaillé</b> pour assurer la traçabilité.', 480, 11)
footer(1)
c.showPage()

# Dashboard-like summary, with consistent vector icons and real computed charts.
c.drawImage(str(ROOT/'public/assets/1.scr-logo-officiel.webp'), 36, 781, 65, 35,
            preserveAspectRatio=True, anchor='c', mask='auto')
text(116, 803, 'RAPPORT DE MAINTENANCE', 8, True)
text(116, 789, 'Société industrielle DEMO', 8, color=MUTED)
text(456, 802, 'RAP-DEMO-026', 8, True)
text(456, 788, 'SYNTHÈSE / DEMO', 7, color=MUTED)
line(36, 774, W-36, 774)
section('01', 'Votre parc en un regard', 741, 'ClipboardCheck')

for x, value, label, subtitle, symbol in [
    (36,'200','Contrôlés','sur 200 inventoriés','FireExtinguisher'),
    (215,'180','Conformes','90 % du parc contrôlé','ShieldCheck'),
    (394,'20','À suivre','12 à surveiller · 8 à corriger','TriangleAlert')]:
    svg(symbol, x+2, 680, 20)
    text(x+32, 679, value, 31, True)
    text(x+2, 653, label, 10, True)
    text(x+2, 636, subtitle, 7.5, color=MUTED)
line(198, 634, 198, 710)
line(378, 634, 378, 710)
line(36, 617, W-36, 617)

# Donut segments are calculated from the demonstration dataset, not an image.
cx, cy, radius = 100, 534, 54
angle = 90
for count, color in [(180,INK),(12,HexColor('#AAB1BC')),(8,RED)]:
    c.setFillColor(color)
    sweep = -360*count/200
    c.wedge(cx-radius, cy-radius, cx+radius, cy+radius, angle, sweep, stroke=0, fill=1)
    angle += sweep
c.setFillColor(white)
c.circle(cx, cy, 42, stroke=0, fill=1)
text(cx-30, cy, '90 %', 22, True)
text(cx-26, cy-16, 'conformité', 8, color=MUTED)
text(180, 580, 'État des équipements', 12, True)
for y, label, count, color in [(554,'Conformes','180',INK),(531,'À surveiller','12',HexColor('#AAB1BC')),(508,'Action corrective requise','8',RED)]:
    c.setFillColor(color)
    c.rect(180,y-1,5,5,stroke=0,fill=1)
    text(194,y,label,9)
    text(515,y,count,10,True)
text(180, 482, '0 non retrouvé  /  0 état non renseigné', 8, color=MUTED)
line(36, 461, W-36, 461)

text(36, 438, 'Répartition par secteur', 12, True)
for i,(label,count) in enumerate([('Production',50),('Magasin',45),('Utilités',40),('Administration',35),('Logistique',30)]):
    y=414-i*23
    text(36,y,label,8.5)
    c.setFillColor(SOFT)
    c.rect(172,y-1,327,7,fill=1,stroke=0)
    c.setFillColor(INK)
    c.rect(172,y-1,327*count/50,7,fill=1,stroke=0)
    text(519,y,str(count),9,True)

section('02', 'Les actions à retenir', 280, 'Wrench')
for y,number,title,detail in [
    (242,'08','Corriger les équipements signalés','Prioriser les anomalies avant remise en service.'),
    (194,'12','Programmer les recontrôles','Planifier le suivi des équipements à surveiller.')]:
    text(36,y-3,number,22,True,RED)
    text(84,y,title,10,True)
    text(84,y-16,detail,8,color=MUTED)
    line(36,y-27,W-36,y-27)
para(36, 142, '<b>Lecture du résultat.</b> Le taux porte sur les 200 équipements contrôlés. '
     'Les 20 équipements nécessitant un suivi ne sont pas comptés conformes. '
     'Les constats individuels et les preuves photographiques figureraient dans la suite du rapport.', W-72, 8.5, MUTED)
footer(2)
c.save()
print(OUT)
