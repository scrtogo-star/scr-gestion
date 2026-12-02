"""Isolated page-2 proposal transcribed from the supplied March report."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.platypus import Paragraph, Table, TableStyle
from reportlab.lib.styles import ParagraphStyle
from reportlab.graphics import renderPDF
from report_svg_icons import icon

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/pdf/SCR-page-2-repartition-detaillee-v4.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
W,H=A4
RED=HexColor('#C8102E'); INK=HexColor('#1F2937'); GREY=HexColor('#6B7280'); LINE=HexColor('#E5E7EB')
c=Canvas(str(OUT),pagesize=A4)
c.setTitle('SCR - Page 2 - Répartition détaillée - Proposition v4')


def text(x,y,value,size=10,bold=False,color=INK):
    c.setFont('Helvetica-Bold' if bold else 'Helvetica',size);c.setFillColor(color);c.drawString(x,y,str(value))


def para(x,y,value,width,size=9,color=INK):
    p=Paragraph(value,ParagraphStyle('p',fontName='Helvetica',fontSize=size,leading=size*1.4,textColor=color))
    _,height=p.wrap(width,800);p.drawOn(c,x,y-height)


def line(y):
    c.setStrokeColor(LINE);c.setLineWidth(.6);c.line(38,y,W-38,y)


def table(y,headers,rows):
    data=[headers]+[[label,str(count),percent] for label,count,percent in rows]
    t=Table(data,colWidths=[325,85,W-76-410],rowHeights=[24]+[19]*len(rows))
    t.setStyle(TableStyle([
        ('FONTNAME',(0,0),(-1,-1),'Helvetica'),('FONTSIZE',(0,0),(-1,-1),9),
        ('TEXTCOLOR',(0,0),(-1,-1),INK),('FONTNAME',(0,0),(-1,0),'Helvetica-Bold'),
        ('BACKGROUND',(0,0),(-1,0),HexColor('#F5F6F8')),
        ('VALIGN',(0,0),(-1,-1),'MIDDLE'),('ALIGN',(1,0),(-1,-1),'RIGHT'),
        ('LEFTPADDING',(0,0),(-1,-1),10),('RIGHTPADDING',(0,0),(-1,-1),10),
        ('LINEBELOW',(0,0),(-1,-1),.35,LINE),
        ('FONTNAME',(0,-1),(-1,-1),'Helvetica-Bold'),('BACKGROUND',(0,-1),(-1,-1),HexColor('#F5F6F8')),
    ]))
    _,height=t.wrap(W-76,800);t.drawOn(c,38,y-height)
    return y-height


sectors=[('Secteur I',51),('Secteur II',60),('Secteur III',62),('Secteurs IV et V',89),
         ('Parc mobile - Extincteurs sur chariot',27),('Maison Directeur',49),('Réserve',68),('Centre Log PIA + SORAD',61)]
types=[('Poudre ABC 6 kg',272),('CO2 5 kg',104),('Poudre ABC 9 kg',42),('Poudre ABC 50 kg',24),
       ('Eau 6 L',16),('Eau 50 L',6),('CO2 30 kg',7),('CO2 10 kg',3),('Automatique poudre 9 kg',2)]
assert sum(v for _,v in sectors)==467
assert sum(v for _,v in types)==476
def percent(count,total):return f'{count/total*100:.2f}'.replace('.',',')+' %'

c.drawImage(str(ROOT/'public/assets/1.scr-logo-officiel.webp'),38,771,111,52,preserveAspectRatio=True,mask='auto')
text(175,803,'RAPPORT DE MAINTENANCE',9,True)
text(175,786,'BB Lomé - Mars 2026',9,color=GREY)
text(461,801,'PROPOSITION V4',7,True,RED)
text(461,787,'PAGE 2',8,color=GREY)
line(764)
renderPDF.draw(icon('ChartNoAxesCombined',20),c,38,725)
text(70,735,'3. Répartition détaillée',21,True)
text(70,710,'des extincteurs contrôlés',21,True)
text(38,684,'Transcription du rapport fourni - données historiques à confirmer.',8,color=GREY)

text(38,655,'3.1',10,True,RED);text(67,655,'Par secteur / site',12,True)
table(640,['Secteur / site','Quantité','Part du total'],[(label,n,percent(n,467)) for label,n in sectors]+[('TOTAL EXTINCTEURS CONTRÔLÉS',467,'100,00 %')])

text(38,420,'3.2',10,True,RED);text(67,420,'Par type d’extincteur',12,True)
text(38,401,'Les quantités ci-dessous sont celles du document source.',8,color=GREY)
table(387,['Type d’extincteur','Quantité','Part du total*'],[(label,n,'À vérifier') for label,n in types]+[('SOMME DES LIGNES PAR TYPE',476,'À vérifier')])

renderPDF.draw(icon('TriangleAlert',17),c,38,127)
text(65,138,'Écart à vérifier avant émission au client',10,True,RED)
para(65,125,'<b>467</b> équipements par secteur contre <b>476</b> par type : écart de <b>9</b>. '
     '* Les pourcentages par type restent à recalculer après rapprochement. '
     'La ligne « Chariots contrôlés » du document source est renommée ici '
     '« Parc mobile - Extincteurs sur chariot ».',W-103,8,GREY)
line(51)
text(38,35,'SCR SARL | Sécurité Incendie',7,True)
text(38,23,'Maquette de page - non destinée à être envoyée au client en l’état.',6.5,color=GREY)
text(430,32,'PROPOSITION / PAGE 02',7,color=GREY)
c.save();print(OUT)
