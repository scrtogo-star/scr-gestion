"""Three-page, isolated SCR design proposal. All business data is fictional."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.graphics import renderPDF
from report_svg_icons import icon

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'output/pdf/proposition-rapport-scr-editorial.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
W, H = A4
M, R = 40, W-40
RED, INK, GREY, LINE, PALE = map(HexColor, ['#C8102E','#20252B','#69717A','#DFE3E7','#F5F6F8'])
c = Canvas(str(OUT), pagesize=A4)
c.setTitle('SCR - Rapport technique - Proposition éditoriale DEMO')
c.setAuthor('SCR SARL')


def t(x,y,value,size=10,bold=False,color=INK):
    c.setFillColor(color)
    c.setFont('Helvetica-Bold' if bold else 'Helvetica',size)
    c.drawString(x,y,str(value))


def p(x,y,value,width,size=10,color=INK,bold=False):
    para=Paragraph(value,ParagraphStyle('text',fontName='Helvetica-Bold' if bold else 'Helvetica',fontSize=size,leading=size*1.45,textColor=color))
    _,h=para.wrap(width,700)
    para.drawOn(c,x,y-h)
    return h


def rule(y,x=M,end=R,color=LINE,width=.6):
    c.setStrokeColor(color);c.setLineWidth(width);c.line(x,y,end,y)


def svg(name,x,y,size=18):
    renderPDF.draw(icon(name,size),c,x,y)


def logo(x,y,w=168,h=78):
    c.drawImage(str(ROOT/'public/assets/1.scr-logo-officiel.webp'),x,y,w,h,preserveAspectRatio=True,anchor='c',mask='auto')


def footer(page):
    rule(49)
    t(M,34,'SCR SARL  |  SÉCURITÉ INCENDIE',7,True)
    t(M,22,'DEMO - Données fictives - Maquette non contractuelle',6.5,color=GREY)
    t(R-110,30,f'RAP-DEMO-026    /    {page:02d} sur 03',7,color=GREY)


def header(section):
    logo(M,777,69,34)
    t(127,803,'RAPPORT DE MAINTENANCE',8,True)
    t(127,788,'Société industrielle DEMO',8,color=GREY)
    t(441,803,'RAP-DEMO-026',8,True)
    t(441,788,section,7,color=GREY)
    rule(772)


def small_heading(number,title,y,symbol):
    svg(symbol,M,y-2,17)
    t(M+28,y,title,13,True)
    t(R-14,y,number,8,True,RED)


# 1. Cover: strong typography, aligned details, no unrelated stock photograph.
logo(M,715,186,89)
t(405,788,'DOCUMENT TECHNIQUE',7.5,True,RED)
t(405,768,'RAP-DEMO-026',13,True)
t(405,751,'22 septembre 2026',8.5,color=GREY)
rule(702,color=RED,width=.9)
t(M,666,'MAINTENANCE PRÉVENTIVE',9,True,RED)
t(M-2,607,'Rapport',44,True)
t(M-2,557,'d’intervention',44,True)
p(M,527,'Sécurité incendie industrielle',R-M,18)
p(M,489,'Contrôles du parc · constats terrain · actions recommandées',R-M,10,GREY)

rule(452)
svg('Building2',M,407,19)
t(72,430,'CLIENT',7.5,True,GREY)
p(72,417,'SOCIÉTÉ INDUSTRIELLE DEMO',R-72,18,bold=True)
svg('MapPin',M,353,19)
t(72,376,'SITE / PÉRIMÈTRE',7.5,True,GREY)
t(72,356,'Usine de démonstration - Lomé',11)
rule(332)
for x,label,value,symbol in [(M,'PÉRIODE','01 - 22 septembre 2026','CalendarDays'),(315,'ÉQUIPE SCR','Équipe technique DEMO','ClipboardCheck')]:
    svg(symbol,x,287,17)
    t(x+28,308,label,7.5,True,GREY)
    t(x+28,290,value,10)

rule(258)
for x,value,label,symbol in [(M,'200','équipements contrôlés','FireExtinguisher'),(228,'5','secteurs inspectés','MapPin'),(400,'90 %','taux de conformité','Gauge')]:
    svg(symbol,x,209,20)
    t(x+30,206,value,29,True)
    t(x,184,label,8.5,color=GREY)
rule(164)
t(M,140,'COMPOSITION DU RAPPORT',7.5,True,GREY)
t(M,119,'01',9,True,RED);t(60,119,'Synthèse du parc',9)
t(230,119,'02',9,True,RED);t(250,119,'Constats et plan d’actions',9)
t(M,85,'Proposition de présentation - données de démonstration uniquement.',8,color=GREY)
footer(1);c.showPage()

# 2. Decision-first summary.
header('SYNTHÈSE')
t(M,735,'01 / SYNTHÈSE GÉNÉRALE',8,True,RED)
t(M,701,'L’essentiel de l’intervention',25,True)
p(M,680,'200 équipements contrôlés. <b>8 nécessitent une action corrective</b><br/>et <b>12 un suivi</b>. Les 180 autres sont conformes dans cet exemple.',R-M,11)
rule(627)
for x,value,label,symbol in [(M,'180','Conformes','ShieldCheck'),(222,'12','À surveiller','TriangleAlert'),(398,'8','À corriger','Wrench')]:
    svg(symbol,x,576,19)
    t(x+29,574,value,31,True)
    t(x,551,label,10,True)
    t(x,534,{'180':'90 % des contrôles','12':'6 % des contrôles','8':'4 % des contrôles'}[value],8,color=GREY)
rule(514)

cx,cy,r=101,426,53
start=90
for count,color in [(180,INK),(12,HexColor('#ADB4BB')),(8,RED)]:
    c.setFillColor(color);extent=-360*count/200
    c.wedge(cx-r,cy-r,cx+r,cy+r,start,extent,stroke=0,fill=1);start+=extent
c.setFillColor(white);c.circle(cx,cy,42,stroke=0,fill=1)
t(cx-30,cy,'90 %',22,True);t(cx-26,cy-16,'conformité',8,color=GREY)
t(183,476,'Un parc contrôlé dans son ensemble',12,True)
p(183,456,'200 équipements inventoriés dans cet exemple.<br/>200 contrôlés sur 5 secteurs.<br/>Aucun équipement déclaré non retrouvé.',R-183,10)
p(183,395,'<b>Base de calcul :</b> conformes / équipements contrôlés.<br/>Aucun état non renseigné dans ces données DEMO.',R-183,8,GREY)
rule(352)
small_heading('','Résultats par secteur',326,'ChartNoAxesCombined')
t(M,302,'SECTEUR',7,True,GREY);t(196,302,'CONFORMES / SUIVI / CORRECTION',7,True,GREY);t(515,302,'TOTAL',7,True,GREY)
sectors=[('Production',45,3,2),('Magasin',39,4,2),('Utilités',35,3,2),('Administration',32,1,2),('Logistique',29,1,0)]
for i,(name,ok,watch,fix) in enumerate(sectors):
    y=280-i*27
    t(M,y,name,9)
    x=196
    for count,color in [(ok,INK),(watch,HexColor('#ADB4BB')),(fix,RED)]:
        c.setFillColor(color);width=294*count/50
        c.rect(x,y-1,width,8,fill=1,stroke=0);x+=width
    t(525,y,ok+watch+fix,9,True)
for x,label,color in [(M,'Conformes',INK),(190,'À surveiller',HexColor('#ADB4BB')),(365,'À corriger',RED)]:
    c.setFillColor(color);c.rect(x,141,6,6,fill=1,stroke=0);t(x+13,141,label,8,color=GREY)
rule(123)
p(M,107,'<b>Priorité de suivi :</b> traiter les 8 équipements signalés en correction, puis organiser les recontrôles des 12 équipements à surveiller. Le plan proposé figure en page suivante.',R-M,9)
footer(2);c.showPage()

# 3. Practical action page. No invented photographic evidence or automatic approval.
header('PLAN D’ACTIONS')
t(M,735,'02 / CONSTATS ET RECOMMANDATIONS',8,True,RED)
t(M,701,'De l’observation à l’action',25,True)
p(M,680,'Chaque constat est relié à un équipement et à une localisation.<br/>Les priorités ci-dessous sont fictives et servent à illustrer la présentation.',R-M,10,GREY)
rule(636)

actions=[
    ('01','4','Flexibles détériorés','Production / Magasin','EXT-DEMO-001 à 004','Remplacer les flexibles concernés, puis vérifier le fonctionnement.','Haute'),
    ('02','3','Scellés absents','Utilités / Administration','EXT-DEMO-005 à 007','Vérifier les organes de sécurité et rétablir les scellés.','À confirmer'),
    ('03','1','Manomètre endommagé','Administration','EXT-DEMO-008','Contrôler l’appareil et remplacer le composant si nécessaire.','Haute'),
]
for index,(num,qty,title,place,codes,recommendation,priority) in enumerate(actions):
    y=610-index*127
    t(M,y,num,10,True,RED)
    t(76,y,title,14,True)
    t(506,y,qty+' éq.',10,True)
    t(76,y-21,place,9,color=GREY)
    t(76,y-36,codes,8,color=GREY)
    p(76,y-49,recommendation,320,9)
    t(438,y-49,'PRIORITÉ',7,True,GREY)
    t(438,y-64,priority,9,True,RED)
    t(76,y-89,'Échéance proposée : à convenir avec le client',8,color=GREY)
    rule(y-104)

svg('CalendarDays',M,211,18)
t(70,223,'12 équipements supplémentaires à surveiller',12,True)
p(70,206,'Organiser les recontrôles et consigner leur résultat dans le registre.<br/>Aucune clôture automatique avant vérification des actions réalisées.',R-70,9)
rule(158)
svg('Signature',M,116,18)
t(70,140,'RESPONSABLE SCR',7,True,GREY);t(70,122,'Équipe technique DEMO',10,True)
t(347,140,'VALIDATION CLIENT',7,True,GREY);t(347,122,'Facultative - non recueillie',9)
p(M,94,'Les photos de chantier et le registre équipement par équipement seront associés au rapport réel. Aucune photo d’un autre chantier n’est utilisée dans cette maquette.',R-M,8,GREY)
footer(3);c.save()
print(OUT)
