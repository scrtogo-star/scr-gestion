"""Reference-style layout mockup using historical, unverified source figures."""
from math import cos, sin, radians
import argparse
from pathlib import Path
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.lib.styles import ParagraphStyle
from reportlab.graphics import renderPDF
from report_svg_icons import icon

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--font',default='Helvetica',choices=['Helvetica','Carlito','NotoSans','NotoSerif'])
parser.add_argument('--font-dir',type=Path)
parser.add_argument('--output',type=Path,default=ROOT/'output/pdf/SCR-repartition-tableaux-graphiques-v5.pdf')
args=parser.parse_args()
FONT,FONT_BOLD='Helvetica','Helvetica-Bold'
if args.font != 'Helvetica':
    if not args.font_dir:
        parser.error('--font-dir is required for embedded font previews')
    FONT,FONT_BOLD=args.font,args.font+'-Bold'
    pdfmetrics.registerFont(TTFont(FONT,str(args.font_dir/(args.font+'-Regular.ttf'))))
    pdfmetrics.registerFont(TTFont(FONT_BOLD,str(args.font_dir/(args.font+'-Bold.ttf'))))
    pdfmetrics.registerFontFamily(FONT,normal=FONT,bold=FONT_BOLD,italic=FONT,boldItalic=FONT_BOLD)
OUT=args.output
OUT.parent.mkdir(parents=True,exist_ok=True)
W,H=A4
RED=HexColor('#C8102E'); INK=HexColor('#1F2937'); GREY=HexColor('#6B7280'); LINE=HexColor('#E5E7EB')
c=Canvas(str(OUT),pagesize=A4)
c.setTitle('SCR - Répartition détaillée - Tableaux et graphiques - V5')
c.setAuthor('SCR SARL')


def text(x,y,value,size=9,bold=False,color=INK):
    c.setFillColor(color);c.setFont(FONT_BOLD if bold else FONT,size);c.drawString(x,y,str(value))


def paragraph(value,width,size=8,bold=False,color=INK):
    return Paragraph(value,ParagraphStyle('p',fontName=FONT_BOLD if bold else FONT,fontSize=size,leading=size*1.25,textColor=color))


def para(x,y,value,width,size=8,color=INK):
    item=paragraph(value,width,size,color=color);_,h=item.wrap(width,800);item.drawOn(c,x,y-h)


def line(x,y,end,color=LINE):
    c.setStrokeColor(color);c.setLineWidth(.5);c.line(x,y,end,y)


def svg(name,x,y,size=17):
    renderPDF.draw(icon(name,size),c,x,y)


def grid(y,headers,rows,widths,total):
    data=[[paragraph(label,width,7,True) for label,width in zip(headers,widths)]]
    data += [[paragraph(str(value),width,7.5) for value,width in zip(row,widths)] for row in rows]
    data += [[paragraph(str(value),width,7.5,True) for value,width in zip(total,widths)]]
    table=Table(data,colWidths=widths,rowHeights=[23]+[21]*len(rows)+[24])
    table.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),HexColor('#F5F6F8')),('BACKGROUND',(0,-1),(-1,-1),HexColor('#F5F6F8')),
        ('LINEBELOW',(0,0),(-1,-1),.35,LINE),('VALIGN',(0,0),(-1,-1),'MIDDLE'),
        ('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3),
        ('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),
    ]))
    _,h=table.wrap(sum(widths),800);table.drawOn(c,34,y-h)


sectors=[('Secteur I',51),('Secteur II',60),('Secteur III',62),('Secteurs IV et V',89),
         ('Parc mobile - Extincteurs sur chariot',27),('Maison Directeur',49),('Réserve',68),('Centre Log PIA + SORAD',61)]
types=[('Poudre ABC 6 kg',272),('CO2 5 kg',104),('Poudre ABC 9 kg',42),('Poudre ABC 50 kg',24),
       ('Eau 6 L',16),('Eau 50 L',6),('CO2 30 kg',7),('CO2 10 kg',3),('Automatique poudre 9 kg',2)]
assert sum(n for _,n in sectors)==467 and sum(n for _,n in types)==476

c.drawImage(str(ROOT/'public/assets/1.scr-logo-officiel.webp'),34,771,115,54,preserveAspectRatio=True,mask='auto')
text(172,804,'RAPPORT DE MAINTENANCE',10,True)
text(172,787,'BOISSONS RAFRAICHISSANTES BB LOMÉ S.A',8)
text(172,773,'Période : mars 2026',8,color=GREY)
text(484,809,'MAQUETTE V5',7,True,RED)
if args.font != 'Helvetica':
    text(484,793,{'Carlito':'A / Carlito','NotoSans':'B / Noto Sans','NotoSerif':'C / Noto Serif'}[args.font],7,True)
line(34,758,W-34)
svg('ChartNoAxesCombined',34,719,19)
text(64,735,'3. Répartition détaillée',18,True)
text(64,713,'des extincteurs contrôlés',18,True)
text(34,691,'Données transcrites du rapport fourni - chiffres à rapprocher avant émission.',7.5,color=GREY)

text(34,667,'3.1  Par secteur / site',11,True,RED)
text(327,667,'Répartition par secteur',11,True)
grid(653,['N°','Secteur / site','Qté','Part'],[[i+1,label,n,f'{n/467*100:.2f}'.replace('.',',')+' %'] for i,(label,n) in enumerate(sectors)],
     [22,153,33,51],['','TOTAL',467,'100 %'])

palette=list(map(HexColor,['#C8102E','#252B33','#69717A','#A1A8B0','#E1E4E8','#B55B6B','#414A55','#C0C5CB']))
cx,cy,r=439,553,76
angle=90
for i,((label,n),color) in enumerate(zip(sectors,palette)):
    extent=-360*n/467
    c.setFillColor(color);c.wedge(cx-r,cy-r,cx+r,cy+r,angle,extent,stroke=0,fill=1)
    mid=radians(angle+extent/2)
    c.setFillColor(INK if i in (3,4,7) else white);c.setFont(FONT_BOLD,8)
    c.drawCentredString(cx+61*cos(mid),cy+61*sin(mid)-3,str(i+1))
    angle+=extent
c.setFillColor(white);c.circle(cx,cy,45,stroke=0,fill=1)
c.setFillColor(INK);c.setFont(FONT_BOLD,26);c.drawCentredString(cx,cy+2,'467')
c.setFont(FONT,8);c.drawCentredString(cx,cy-15,'contrôlés')
para(329,454,'Repères 1 à 8 : secteurs du tableau.<br/>Chaque portion correspond à sa quantité.',226,8,GREY)

text(34,414,'3.2  Par type d’extincteur',11,True,RED)
text(327,414,'3.3  Répartition par type',11,True)
grid(399,['N°','Type d’extincteur','Qté'],[[i+1,label,n] for i,(label,n) in enumerate(types)],
     [22,190,47],['','SOMME DES LIGNES',476])
plot_x,plot_y,plot_w,plot_h=344,235,211,142
for value in (0,100,200,300):
    y=plot_y+value/300*plot_h
    line(plot_x,y,plot_x+plot_w)
    text(321,y-2,str(value),6.5,color=GREY)
for i,(_,n) in enumerate(types):
    x=plot_x+i*24
    c.setFillColor(RED if i==0 else INK)
    c.rect(x+3,plot_y,14,n/300*plot_h,stroke=0,fill=1)
    c.setFillColor(INK);c.setFont(FONT_BOLD,7)
    c.drawCentredString(x+10,plot_y+n/300*plot_h+5,str(n))
    c.setFont(FONT,7);c.drawCentredString(x+10,plot_y-12,str(i+1))
para(327,209,'Repères 1 à 9 : types du tableau.<br/><b>476 par type / 467 par secteur : écart de 9.</b>',230,7.5,GREY)

text(34,142,'SYNTHÈSE DU DOCUMENT SOURCE',9,True,RED)
line(34,132,W-34)
for i,(name,count,label) in enumerate([
    ('ShieldCheck','426','Conformes'),('TriangleAlert','41','Défectueux'),
    ('PackageSearch','12','Non retrouvés sur chariots'),('Wrench','3','À remplacer sur chariots'),
    ('ClipboardCheck','482*','Parc théorique annoncé')]):
    x=34+i*106
    svg(name,x,103,16);text(x+23,103,count,20,True)
    para(x,94,label,96,7.3,GREY)
para(34,63,'* Total annoncé, non validé. Les décomptes doivent être rapprochés ; aucun chiffre n’a été corrigé arbitrairement.',W-68,7,GREY)
line(34,37,W-34)
text(34,23,'SCR SARL | Sécurité Incendie - Maquette non destinée à l’envoi client',6.6,color=GREY)
text(490,23,'PAGE 02 / V5',6.6,color=GREY)
c.save();print(OUT)
