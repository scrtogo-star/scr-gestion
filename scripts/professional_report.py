"""Flow-based intervention reports. No database writes or inferred compliance."""
from __future__ import annotations

import base64
import re
from collections import Counter, defaultdict
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics.shapes import Drawing, Rect, Circle, String
from reportlab.graphics import renderPDF
from reportlab.graphics.charts.piecharts import Pie
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, KeepTogether, CondPageBreak,
    LongTable, Table, TableStyle, Image, Flowable,
)
from report_svg_icons import icon

RED = colors.HexColor('#C8102E')
INK = colors.HexColor('#1F2937')
GREY = colors.HexColor('#6B7280')
LINE = colors.HexColor('#E5E7EB')
WIDTH = A4[0] - 72
FONT, FONT_BOLD = 'Helvetica', 'Helvetica-Bold'
STYLES = {
    'body': ParagraphStyle('body', fontName='Helvetica', fontSize=9, leading=12, textColor=INK, spaceAfter=5),
    'small': ParagraphStyle('small', fontName='Helvetica', fontSize=7.5, leading=10, textColor=INK),
    'label': ParagraphStyle('label', fontName='Helvetica', fontSize=8, leading=11, textColor=GREY),
    'tablehead': ParagraphStyle('tablehead', fontName='Helvetica-Bold', fontSize=7.5, leading=10, textColor=INK),
    'subheading': ParagraphStyle('subheading', fontName='Helvetica-Bold', fontSize=10, leading=14, textColor=INK, spaceBefore=14, spaceAfter=8, keepWithNext=True),
    'section': ParagraphStyle('section', fontName='Helvetica-Bold', fontSize=14, leading=19, textColor=INK),
    'metric': ParagraphStyle('metric', fontName='Helvetica-Bold', fontSize=26, leading=31, textColor=INK),
    'coverlabel': ParagraphStyle('coverlabel', fontName='Helvetica-Bold', fontSize=8, leading=12, textColor=RED),
    'heading': ParagraphStyle('heading', fontName='Helvetica-Bold', fontSize=14, leading=19, textColor=INK, spaceBefore=17, spaceAfter=10, keepWithNext=True),
    'title': ParagraphStyle('title', fontName='Helvetica-Bold', fontSize=27, leading=34, textColor=INK, spaceAfter=20),
}

SECTION_ICONS = {
    'Synthèse générale': 'ClipboardCheck', 'Analyse du parc contrôlé': 'ChartNoAxesCombined',
    'Anomalies constatées': 'TriangleAlert', 'Actions correctives': 'Wrench',
    'Photos représentatives': 'Camera', 'Conclusion et recommandations': 'FileText',
    'Validation': 'Signature', 'Annexe - registre des équipements': 'FireExtinguisher',
    'Annexe photographique': 'Camera',
    'Annexe - photos des actions correctives': 'Camera',
    'Relevé des pressions par poste': 'ClipboardCheck',
    'Photographies des mesures de pression': 'Camera',
}


class SectionHeading(Table):
    def __init__(self, text, number):
        super().__init__([[icon(SECTION_ICONS[text]), p(text, 'section'), p(f'{number:02d}', 'coverlabel')]],
                         colWidths=[29, WIDTH-54, 25], hAlign='LEFT')
        self.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'), ('LEFTPADDING', (0,0), (-1,-1), 0),
            ('RIGHTPADDING', (0,0), (-1,-1), 0), ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 10), ('LINEBELOW', (0,0), (-1,-1), .5, LINE),
        ]))
        self.spaceBefore, self.spaceAfter, self.keepWithNext = 18, 12, True


class Metric(Flowable):
    def __init__(self, label, value, symbol):
        super().__init__()
        self.label, self.value, self.symbol = label, str(value), symbol
        self.width, self.height = (WIDTH-36)/3, 77

    def draw(self):
        renderPDF.draw(icon(self.symbol, 18), self.canv, 0, 50)
        self.canv.setFillColor(INK)
        self.canv.setFont(FONT_BOLD, 26)
        self.canv.drawString(30, 49, self.value)
        label = p(self.label, 'label')
        _, height = label.wrap(self.width, 30)
        label.drawOn(self.canv, 0, 32-height)


def indicator_band(figures):
    values = [
        ('Équipements contrôlés', figures['controlled'], 'ClipboardCheck'),
        ('Conformes', figures['conform'], 'ShieldCheck'),
        ('En anomalie / critiques', figures['corrective'], 'Wrench'),
        ('À surveiller', figures['watch'], 'TriangleAlert'),
        ('Non retrouvés', figures['missing'], 'PackageSearch'),
        ('États non renseignés', figures['unknown'], 'CircleHelp'),
    ]
    cells = [Metric(*entry) for entry in values]
    band = Table([cells[:3], cells[3:]], colWidths=[WIDTH/3]*3, hAlign='LEFT')
    band.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'), ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6), ('TOPPADDING', (0,0), (-1,-1), 12),
        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ('LINEBEFORE', (1,0), (-1,-1), .4, LINE),
        ('LINEBELOW', (0,0), (-1,0), .4, LINE),
    ]))
    return band


def cover_field(symbol, label, value):
    block = Table([[icon(symbol, 17), [p(label, 'coverlabel'), Spacer(1, 5), p(value)]]],
                  colWidths=[30, WIDTH-30], hAlign='LEFT')
    block.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'),
                              ('LEFTPADDING', (0,0), (-1,-1), 0), ('BOTTOMPADDING', (0,0), (-1,-1), 15)]))
    return block


def p(value, style='body'):
    return Paragraph(escape(str(value if value not in (None, '') else '-')).replace('\n', '<br/>'), STYLES[style])


def metrics(rows):
    states = Counter(row.get('status') or 'Non renseigné' for row in rows)
    missing = states['Non retrouvé']
    controlled = len(rows) - missing
    conform = states['Conforme']
    return dict(total=len(rows), controlled=controlled, missing=missing, conform=conform,
                replace=sum(bool(row.get('replacement_required')) for row in rows),
                corrective=states['Action corrective'], watch=states['À surveiller'],
                unknown=controlled-conform-states['Action corrective']-states['À surveiller'],
                rate=100*conform/controlled if controlled else None)


def anomaly_rows(rows, anomalies):
    """Keep distinct findings; collapse exact duplicates from explicit/derived sources."""
    result, seen = [], set()
    by_code = {str(row.get('code') or '').strip().casefold(): row for row in rows if row.get('code')}
    for entry in anomalies:
        item = {**entry}
        code = item.get('code', '')
        linked = by_code.get(str(code).strip().casefold(), {})
        if linked:
            item['code'] = linked['code']
        item['equipment_key'] = str(linked.get('code') or '').strip().casefold()
        item['site'] = linked.get('site') or item.get('site') or ''
        item['zone'] = linked.get('zone') or item.get('zone') or ''
        item['type'] = linked.get('type') or item.get('type') or 'Non renseigné'
        item['location'] = linked.get('location') or item.get('location') or '-'
        if not item.get('intervention') or item['intervention'].startswith('Action à définir'):
            item['intervention'] = linked.get('recommended_action') or 'À définir par le responsable'
        key = (str(code).strip().casefold(), str(item.get('observation', '')).strip().casefold(), item['site'], item['zone'], item['location'])
        if key not in seen:
            result.append(item)
            seen.add(key)
    linked_codes = {item.get('code') for item in result}
    for row in rows:
        if row.get('status') in ('Action corrective', 'À surveiller', 'Non retrouvé') and row.get('code') not in linked_codes:
            observation = row.get('observation')
            if not observation or str(observation).strip() == '-':
                observation = row['status'] if row['status'] == 'Non retrouvé' else f"{row['status']} : constat à préciser"
            result.append({**row, 'equipment_key': str(row.get('code') or '').strip().casefold(), 'observation': observation,
                           'intervention': row.get('recommended_action') or 'À définir par le responsable'})
    return result


def affected_count(items):
    return len({item['equipment_key'] for item in items if item.get('equipment_key')})


def finding_scope(item):
    return ' / '.join([item.get('site') or 'Site non renseigné', item.get('zone') or 'Secteur non renseigné'])


def urgent_finding(item):
    return str(item.get('priority') or '').strip().casefold() in ('critique', 'haute', 'urgente', 'urgent')


class ReportTable(LongTable):
    def split(self, availWidth, availHeight):
        self._calc(availWidth, availHeight)
        # Split within a row only when it cannot fit on a fresh A4 page.
        header = self._rowHeights[0] if self.repeatRows else 0
        self.splitInRow = int(any(height > A4[1] - 72 - 57 - 12 - header
                                  for height in self._rowHeights[1:]))
        return super().split(availWidth, availHeight)


def table(headers, rows, widths=None, compact=False):
    cells = [[p(value, 'tablehead') for value in headers]]
    cells += [[value if isinstance(value, Drawing) else p(value, 'small') for value in row] for row in rows]
    # Keep ordinary rows together, but allow an oversized observation to continue
    # onto the next page instead of failing the entire PDF export.
    result = ReportTable(cells, colWidths=widths or [WIDTH/len(headers)]*len(headers), repeatRows=1, hAlign='LEFT', splitByRow=1, splitInRow=0)
    result.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#F5F6F8')),
        ('LINEBELOW', (0,0), (-1,0), .5, LINE),
        ('LINEBELOW', (0,1), (-1,-1), .35, LINE),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('LEFTPADDING', (0,0), (-1,-1), 7), ('RIGHTPADDING', (0,0), (-1,-1), 7),
        ('TOPPADDING', (0,0), (-1,-1), 3 if compact else 4), ('BOTTOMPADDING', (0,0), (-1,-1), 3 if compact else 4),
    ]))
    return result


def chart(counter):
    maximum = max(counter.values(), default=1)
    items = []
    for label, count in counter.most_common():
        drawing = Drawing(170, 12)
        drawing.add(Rect(0, 2, 165, 7, fillColor=LINE, strokeColor=None))
        drawing.add(Rect(0, 2, 165*count/maximum, 7, fillColor=RED, strokeColor=None))
        items.append((label, count, drawing))
    return table(['Répartition', 'Nombre', 'Distribution'], items, [WIDTH-230, 46, 184])


def configure_fonts(template, assets):
    global FONT, FONT_BOLD
    FONT, FONT_BOLD = 'Helvetica', 'Helvetica-Bold'
    if template == 'carlito':
        folder = assets / 'fonts' / 'carlito'
        for name, filename in [('Carlito', 'Carlito-Regular.ttf'), ('Carlito-Bold', 'Carlito-Bold.ttf')]:
            if name not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(name, str(folder / filename)))
        pdfmetrics.registerFontFamily('Carlito', normal='Carlito', bold='Carlito-Bold')
        FONT, FONT_BOLD = 'Carlito', 'Carlito-Bold'
    for style in STYLES.values():
        style.fontName = FONT_BOLD if style.fontName.endswith('-Bold') else FONT


def paired_distribution(counter, bars=False, states=False, force_ring=False):
    """Small independently breakable groups keep long sector lists legible."""
    entries = counter.most_common()
    if not entries:
        return [p('Aucun équipement dans ce périmètre.', 'small')]
    remainder = []
    if len(entries) > 8 and force_ring:
        remainder = entries[7:]
        entries = entries[:7] + [('Autres capacités', sum(count for _, count in remainder))]
    if len(entries) > 8:
        # A common scale is more honest than independent pies for partial groups.
        return [chart(counter), Spacer(1, 8)]
    blocks = []
    for start in range(0, len(entries), 8):
        group = entries[start:start+8]
        total = sum(count for _, count in entries)
        left = table(['N°', 'Répartition', 'Qté', '%'],
                     [(start+i+1, label, count, f'{count/total*100:.1f}'.replace('.', ',')) for i, (label, count) in enumerate(group)],
                     [24, WIDTH*.62-97, 33, 40])
        drawing = Drawing(WIDTH*.34, 136)
        pie = Pie()
        pie.x, pie.y, pie.width, pie.height = 25, 13, 110, 110
        pie.data = [count for _, count in group]
        pie.labels = [''] * len(group)
        palette = ['#C8102E', '#1F2937', '#6B7280', '#9CA3AF', '#374151', '#D1D5DB', '#78716C', '#E5E7EB']
        pie.slices.fontName, pie.slices.fontSize = FONT, 8
        for i in range(len(group)):
            state_colors = {'Conforme':'#374151', 'Action corrective':'#C8102E', 'À surveiller':'#9CA3AF', 'Non renseigné':'#E5E7EB'}
            pie.slices[i].fillColor = colors.HexColor(state_colors.get(group[i][0], '#6B7280') if states else palette[i])
            pie.slices[i].strokeColor = colors.white
            pie.slices[i].strokeWidth = 1
        # Match the legend to the ring without overlapping tiny slice labels.
        legend_rows = []
        for i, (label, count) in enumerate(group):
            swatch = Drawing(12, 12)
            swatch.add(Rect(1, 2, 8, 8, fillColor=pie.slices[i].fillColor, strokeColor=None))
            legend_rows.append((swatch, label, count, f'{count/total*100:.1f}'.replace('.', ',')))
        left = table(['', 'Répartition', 'Qté', '%'], legend_rows, [24, WIDTH*.62-97, 33, 40])
        if bars:
            maximum = max(count for _, count in group)
            step = 170 / len(group)
            for i, (_, count) in enumerate(group):
                x, height = 15+i*step, 120*count/maximum
                drawing.add(Rect(x, 25, min(25, step*.65), height, fillColor=RED if i == 0 else GREY, strokeColor=None))
                drawing.add(String(x, 12, str(start+i+1), fontName=FONT, fontSize=8))
                drawing.add(String(x, 30+height, str(count), fontName=FONT, fontSize=8))
        else:
            drawing.add(pie)
            drawing.add(Circle(80, 68, 33, fillColor=colors.white, strokeColor=None))
            drawing.add(String(80, 69, str(sum(count for _, count in group)), textAnchor='middle', fontName=FONT_BOLD, fontSize=19, fillColor=INK))
            drawing.add(String(80, 54, 'équipements', textAnchor='middle', fontName=FONT, fontSize=7, fillColor=GREY))
        pair = Table([[left, drawing]], colWidths=[WIDTH*.64, WIDTH*.36], hAlign='LEFT')
        pair.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),
                                 ('LEFTPADDING',(0,0),(-1,-1),0),
                                 ('RIGHTPADDING',(0,0),(-1,-1),0)]))
        # Very long labels use a splittable full-width table instead of a rigid pair.
        if left.wrap(WIDTH*.56, 600)[1] > 430:
            blocks.extend([table(['N°', 'Répartition', 'Qté'],
                                [(start+i+1, label, count) for i, (label, count) in enumerate(group)],
                                [30, WIDTH-75, 45]), drawing])
        else:
            blocks.append(pair)
        if len(entries) > 8:
            blocks.append(p(f'Répartition du groupe {start+1} à {start+len(group)} : {sum(count for _, count in group)} équipements. Numéros associés au tableau.', 'label'))
        blocks.append(Spacer(1, 12))
    if remainder:
        note = p('Autres capacités : ' + ' ; '.join(f'{label} ({count})' for label,count in remainder) + '.', 'small')
        blocks = [KeepTogether([*blocks, note])]
    return blocks


def priority_overview(findings):
    groups = defaultdict(list)
    for item in findings:
        groups[(item.get('observation') or 'Constat à préciser',
                item.get('priority') or 'Non renseignée')].append(item)
    ranked = sorted(groups.items(), key=lambda entry: -len(entry[1]))[:3]
    return [(description, len(entries), priority) for (description, priority), entries in ranked]


def conclusion_text(figures, findings):
    rate = f"{figures['rate']:.2f} %" if figures['rate'] is not None else 'non calculable'
    text = (f"Le périmètre retenu comprend {figures['total']} équipements, dont {figures['controlled']} "
            f"contrôlés et {figures['missing']} explicitement signalés non retrouvés. "
            f"{figures['conform']} sont conformes, {figures['watch']} à surveiller et "
            f"{figures['corrective']} nécessitent une action corrective. "
            f"Le taux de conformité des contrôles retenus est de {rate}.")
    if figures['unknown']:
        text += f" L'état de {figures['unknown']} équipements reste non renseigné : la conformité de ces équipements ne peut pas être établie."
    if findings:
        text += f" {len(findings)} constats sont détaillés dans les anomalies et actions correctives."
    text += " Ce résultat ne certifie pas la conformité de l'ensemble du parc hors du périmètre documenté."
    return text


def image(source, width=WIDTH, height=180):
    try:
        if str(source).startswith('data:image/'):
            source = BytesIO(base64.b64decode(source.split(',', 1)[1], validate=True))
        elif not isinstance(source, Path) or not source.is_file():
            return None
        result = Image(source)
        scale = min(width/result.imageWidth, height/result.imageHeight)
        result.drawWidth, result.drawHeight = result.imageWidth*scale, result.imageHeight*scale
        result.hAlign = 'LEFT'
        return result
    except (ValueError, OSError, TypeError):
        return None


class NumberedCanvas(Canvas):
    def __init__(self, *args, report, **kwargs):
        super().__init__(*args, **kwargs)
        self.states, self.report = [], report

    def showPage(self):
        self.states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self.states)
        for state in self.states:
            self.__dict__.update(state)
            self.saveState()
            self.setFillColor(GREY)
            self.setFont(FONT, 7)
            self.setStrokeColor(LINE)
            self.line(36, 43, A4[0]-36, 43)
            self.drawString(36, 31, 'SCR SARL - Sécurité Incendie | administration@scrtogo.com')
            self.drawRightString(A4[0]-36, 31, f'Page {self._pageNumber} sur {total}')
            if self._pageNumber > 1 or self.report.get('variant') in ('anomalies', 'register'):
                label = p(f"SCR SARL | {self.report.get('number', '-')} | {self.report.get('client', '-')}", 'small')
                _, height = label.wrap(WIDTH, 45)
                label.drawOn(self, 36, A4[1]-25-height)
                self.setStrokeColor(RED)
                self.line(36, A4[1]-55, A4[0]-36, A4[1]-55)
            self.restoreState()
            super().showPage()
        super().save()


def build_report(output, report, rows, anomalies, assets):
    configure_fonts(report.get('template', 'current'), assets)
    # Duplicate equipment must be resolved upstream, never silently counted twice.
    codes = [str(row.get('code', '')).strip().casefold() for row in rows if row.get('code')]
    if len(set(codes)) != len(codes):
        raise ValueError('Plusieurs contrôles concernent le même équipement. Résoudre la sélection avant génération.')
    figures = metrics(rows)
    findings = anomaly_rows(rows, anomalies)
    variant = report.get('variant', 'client-complete')
    full = variant in ('client-complete', 'client-photos', 'internal')
    story = []
    section_number = 0

    def heading(text):
        nonlocal section_number
        section_number += 1
        story.append(SectionHeading(text, section_number))

    def photos(items, target=None):
        target = story if target is None else target
        for start in range(0, len(items), 2):
            cells = []
            for entry in items[start:start+2]:
                visual = image(entry.get('src', ''), (WIDTH-24)/2, 160)
                caption = '\n'.join(dict.fromkeys((entry.get('caption') or 'Photo terrain').splitlines()))
                cells.append([visual or p('Photo indisponible dans cet export.', 'small'), Spacer(1, 6), p(caption, 'small')])
            if len(cells) == 1:
                cells.append('')
            pair = Table([cells], colWidths=[WIDTH/2]*2, hAlign='LEFT')
            pair.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('RIGHTPADDING',(0,0),(-1,-1),12),('BOTTOMPADDING',(0,0),(-1,-1),14)]))
            target.append(pair)

    if variant not in ('register', 'anomalies'):
        logo = image(assets / '1.scr-logo-officiel.webp', 204, 98)
        masthead = Table([[logo or p('SCR SARL', 'heading'),
                          [p('RAPPORT TECHNIQUE', 'coverlabel'), Spacer(1, 8),
                           p(report.get('number'), 'section'), Spacer(1, 6),
                           p(report.get('validation_status', 'Brouillon'), 'label')]]],
                         colWidths=[WIDTH*.60, WIDTH*.40], hAlign='LEFT')
        masthead.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
                                     ('LEFTPADDING', (0,0), (-1,-1), 0),
                                     ('BOTTOMPADDING', (0,0), (-1,-1), 22),
                                     ('LINEBELOW', (0,0), (-1,-1), .8, RED)]))
        story.extend([masthead, Spacer(1, 44)])
        if report.get('demo'):
            story.append(p('DEMO - DONNÉES FICTIVES', 'label'))
        story.extend([p("Rapport d’intervention", 'title'), p(report.get('type'), 'section'), Spacer(1, 34),
                      cover_field('Building2', 'CLIENT', report.get('client')),
                      cover_field('MapPin', 'SITE / PÉRIMÈTRE', report.get('site')),
                      cover_field('CalendarDays', 'PÉRIODE D’INTERVENTION', report.get('period') or report.get('date')),
                      cover_field('ClipboardCheck', 'ÉQUIPE SCR', report.get('technicians')), PageBreak()])
        heading('Synthèse générale')
        rate = f"{figures['rate']:.2f} %" if figures['rate'] is not None else 'Non calculable'
        story.extend([indicator_band(figures), Spacer(1, 16)])
        rate_band = Table([[icon('Gauge', 22), p(rate, 'metric'),
                           [p('TAUX DE CONFORMITÉ', 'coverlabel'), Spacer(1, 3),
                            p('États enregistrés conformes / équipements contrôlés. Réserves précisées ci-dessous.', 'label')]]],
                          colWidths=[34, 135, WIDTH-169], hAlign='LEFT')
        rate_band.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
                                      ('LEFTPADDING', (0,0), (-1,-1), 5),
                                      ('TOPPADDING', (0,0), (-1,-1), 12),
                                      ('BOTTOMPADDING', (0,0), (-1,-1), 12),
                                      ('LINEABOVE', (0,0), (-1,-1), .6, LINE),
                                      ('LINEBELOW', (0,0), (-1,-1), .6, LINE)]))
        story.extend([rate_band, Spacer(1, 12), p(report.get('summary') or 'Synthèse non renseignée.')])
        if findings:
            story.append(p(f"Suivi correctif : {len(findings)} constat(s) concernant {affected_count(findings)} équipement(s). Ce suivi comprend aussi les réserves sur les équipements enregistrés conformes, les surveillances et les équipements non retrouvés ; il est distinct du compteur des états en anomalie / critiques.", 'body'))
            story.append(p('Principaux constats à examiner', 'subheading'))
            story.append(table(['Constat', 'Nombre', 'Priorité saisie'], priority_overview(findings),
                               [WIDTH*.65, WIDTH*.12, WIDTH*.23]))
            story.append(p('Trois constats les plus fréquents au maximum. La fréquence ne définit pas l’urgence ; les priorités sont celles saisies sur le terrain.', 'small'))
        if figures['unknown']:
            story.append(p(f"États non renseignés : {figures['unknown']}. Ces équipements ne sont pas comptés comme conformes.", 'body'))
        story.append(PageBreak())
        heading('Analyse du parc contrôlé')
        story.append(p('Périmètre et traçabilité', 'subheading'))
        story.append(table(['Indicateur complémentaire', 'Résultat'], [
            ('Équipements présents dans ce rapport', figures['total']),
            ('À remplacer / déclasser (inclus dans les états ci-dessus)', figures['replace']),
            ('Sites renseignés', len({row.get('site') or report.get('site') for row in rows if row.get('site') or report.get('site')})),
            ('Secteurs renseignés', len({(row.get('site') or report.get('site'), row['zone']) for row in rows if row.get('zone')})),
        ], [WIDTH*.72, WIDTH*.28]))
        story.extend([Spacer(1, 10), p("Le taux porte uniquement sur les équipements contrôlés de ce rapport. Une absence de contrôle ne signifie pas qu’un équipement est manquant. Les états non renseignés ne sont pas considérés conformes.", 'small')])
        story.append(p(f"Répartition des {figures['controlled']} équipements contrôlés retenus. Équipements explicitement non retrouvés : {figures['missing']} (exclus des graphiques, conservés dans le registre).", 'small'))
        controlled_rows = [row for row in rows if row.get('status') != 'Non retrouvé']
        generic_types = all((row.get('type') or '').casefold() in ('extincteurs', 'extincteur portatif', 'extincteur') for row in controlled_rows)
        for name, key in [('Par site / secteur', 'zone'), ('Par capacité d’extincteur' if generic_types else 'Par type d’équipement', 'type'), ('Par état', 'status')]:
            if key == 'type' and len(controlled_rows) > 50:
                story.append(PageBreak())
            story.append(p(name, 'subheading'))
            if key == 'zone':
                distribution = Counter(f"{row.get('site') or report.get('site') or 'Site non renseigné'} / {row.get('zone') or 'Secteur non renseigné'}" for row in controlled_rows)
            else:
                distribution = Counter(row.get(key) or 'Non renseigné' for row in controlled_rows)
            if key == 'type':
                def type_label(row):
                    kind = row.get('type') or 'Non renseigné'
                    if kind.casefold() in ('extincteurs', 'extincteur portatif', 'extincteur'):
                        return 'Extincteur · ' + (row.get('capacity') or 'capacité non renseignée')
                    return kind
                distribution = Counter(type_label(row) for row in controlled_rows)
                notice = p('Capacités issues du registre. Lorsque l’agent extincteur n’est pas renseigné, il n’est pas déduit de la capacité.', 'small')
                notice.keepWithNext = True
                story.append(notice)
            if report.get('template') == 'carlito':
                story.extend(paired_distribution(distribution, states=key == 'status', force_ring=key == 'type'))
            else:
                story.append(chart(distribution))

    survey = report.get('pressure_survey') or {}
    readings = survey.get('readings') or []
    if readings and (full or variant == 'register'):
        if story:
            story.append(PageBreak())
        heading('Relevé des pressions par poste')
        story.append(p(survey.get('method', ''), 'body'))
        story.append(p(f"Pression statique générale du réseau : {survey.get('staticDisplay', 'Non consignée')}. Les valeurs ci-dessous sont approximatives et relevées à l’ouverture, avant stabilisation de la pompe. Elles ne constituent pas des mesures en régime stabilisé.", 'small'))
        for family in ('RIA', 'PIA'):
            selected = [row for row in readings if row.get('family') == family]
            if not selected:
                continue
            story.append(p(f'{family} — {len(selected)} postes', 'subheading'))
            story.append(table(['Poste / code SCR', 'À l’ouverture', 'Stabilisée', 'Constat / action'], [
                [f"{row['label']}\n{row['code']}", row['display'], 'Non consignée', row.get('observation') or 'Voir le contrôle associé']
                for row in selected
            ], [WIDTH*.29, WIDTH*.17, WIDTH*.17, WIDTH*.37], compact=True))
        story.append(p('Les dates des contrôles restent celles de chaque intervention source. La date exacte des photographies et du relevé complémentaire n’est pas attestée. Les pressions ne déterminent pas, à elles seules, la conformité du poste.', 'small'))

    if variant != 'register':
        heading('Anomalies constatées')
        if findings:
            grouped = defaultdict(list)
            for item in findings:
                grouped[(item.get('observation') or 'Constat à préciser', finding_scope(item))].append(item)
            summary = []
            for (description, scope), entries in grouped.items():
                summary.append((description, affected_count(entries), scope))
            story.append(table(['Anomalie', 'Équipements', 'Site / zone / secteur'], summary, [WIDTH*.46, WIDTH*.16, WIDTH*.38]))
            unmatched = sum(not item.get('equipment_key') for item in findings)
            story.append(p(f'{len(findings)} constats distincts concernent {affected_count(findings)} équipements identifiés. Un même équipement peut présenter plusieurs anomalies : ne pas additionner les quantités des lignes.' + (f' {unmatched} constats sans équipement identifié ne sont pas inclus dans ces quantités.' if unmatched else ''), 'small'))
            heading('Actions correctives')
            ordered = sorted(findings, key=lambda item: not urgent_finding(item))
            story.append(table(['Équipement', 'Site / secteur / emplacement', 'Anomalie', 'Action recommandée', 'Priorité'], [
                (item.get('code') if item.get('equipment_key') else 'Équipement non identifié',
                 corrective_location(item, report, '\n'),
                 item.get('observation'), item.get('intervention'), item.get('priority')) for item in ordered
            ], [WIDTH*.18, WIDTH*.23, WIDTH*.22, WIDTH*.27, WIDTH*.10]))
        else:
            story.append(p('Aucune anomalie enregistrée dans les contrôles sélectionnés.'))
        if variant != 'anomalies' and report.get('photos'):
            story.append(PageBreak())
            heading('Photos représentatives')
            photos(report['photos'])
        if variant != 'anomalies':
            story.append(PageBreak())
            heading('Conclusion et recommandations')
            if report.get('observations'):
                story.extend([p('Observations générales', 'subheading'), p(report['observations'])])
            story.append(p(report.get('conclusion') or 'Conclusion SCR non renseignée. À compléter avant envoi au client.'))
            story.append(p(report.get('recommendations') or 'Recommandations à compléter par le responsable de l’intervention.'))
            heading('Validation')
            if report.get('technical_validator') and report.get('technical_validation_date'):
                story.append(table(['Validation technique SCR', 'Date de validation technique'], [[report['technical_validator'], report['technical_validation_date']]]))
                story.append(Spacer(1, 8))
            story.append(table(['Équipe SCR', 'Statut / référence du rapport', 'Visa client'], [[report.get('technicians'), f"{report.get('validation_status', 'Brouillon')}\n{report.get('number', '-')}", 'Signature enregistrée' if report.get('client_signature') else 'Non recueilli (facultatif)']]))
            for field, label in [('technician_signature', 'Signature SCR'), ('client_signature', 'Signature client')]:
                if report.get(field):
                    visual = image(report[field], 160, 65)
                    story.append(KeepTogether([p(label, 'label'), visual or p('Signature indisponible dans cet export.', 'small')]))

    if full or variant == 'register':
        if story:
            story.append(PageBreak())
        heading('Annexe - registre des équipements')
        story.append(p(f"{len(rows)} équipements - détail des contrôles retenus.", 'label'))
        site_names = list(dict.fromkeys(row.get('site') or report.get('site') or 'Non renseigné' for row in rows))
        site_keys = {name: f'S{i+1:02d}' for i, name in enumerate(site_names)}
        for name, key in site_keys.items():
            story.append(p(f'{key} : {name}', 'small'))
        story.append(Spacer(1, 10))
        actions = defaultdict(list)
        for item in findings:
            actions[item.get('code')].append(item)
        story.append(table(['N° / QR', 'Type / capacité', 'Site / secteur', 'Localisation', 'État', 'Anomalie / action'], [
            (row.get('code'), '\n'.join(str(value) for value in [row.get('type'), row.get('capacity')] if value and value != '-'),
             f"{site_keys[row.get('site') or report.get('site') or 'Non renseigné']}\n{row.get('zone') or '-'}", clean_location(row), row.get('status'),
             '\n'.join(f"{item.get('observation', '-')} : {item.get('intervention') or 'Action à définir'}" for item in actions[row.get('code')]) or row.get('observation') or '-')
            for row in rows
        ], [WIDTH*.23, WIDTH*.12, WIDTH*.15, WIDTH*.17, WIDTH*.11, WIDTH*.22], compact=True))
    pressure_sources = {row.get('photo') for row in readings} if full else set()
    corrective_sources = [photo for photo in report.get('corrective_photos', []) if photo.get('src') not in pressure_sources]
    corrective_keys = {item['equipment_key'] for item in findings if item.get('equipment_key')}
    if variant != 'register' and corrective_keys:
        story.append(PageBreak())
        heading('Annexe - photos des actions correctives')
        grouped_findings = defaultdict(list)
        for item in findings:
            if item.get('equipment_key'):
                grouped_findings[item['equipment_key']].append(item)
        for key, entries in grouped_findings.items():
            item = entries[0]
            linked_photos = [photo for photo in corrective_sources if str(photo.get('equipmentRef') or '').strip().casefold() == key]
            block = [p(item.get('code'), 'subheading'), p(corrective_location(item, report), 'label')]
            for entry in entries:
                block.append(p(f"Constat : {entry.get('observation') or 'À préciser'}\nAction recommandée : {entry.get('intervention') or 'À définir par le responsable'}"))
            if linked_photos:
                for photo_index, photo in enumerate(linked_photos):
                    visual = image(photo.get('src', ''), WIDTH * .43, 245)
                    text = block if photo_index == 0 else [p(item.get('code'), 'subheading')]
                    text = text + [Spacer(1, 8), p(corrective_photo_caption(photo, item), 'small')]
                    panel = Table([[visual or p('Photo indisponible dans cet export.', 'small'), text]],
                                  colWidths=[WIDTH * .46, WIDTH * .54], hAlign='LEFT')
                    panel.setStyle(TableStyle([
                        ('VALIGN', (0,0), (-1,-1), 'TOP'),
                        ('LEFTPADDING', (0,0), (-1,-1), 0),
                        ('RIGHTPADDING', (0,0), (-1,-1), 12),
                        ('TOPPADDING', (0,0), (-1,-1), 10),
                        ('BOTTOMPADDING', (0,0), (-1,-1), 14),
                        ('LINEBELOW', (0,0), (-1,-1), .35, LINE),
                    ]))
                    story.append(panel)
            else:
                missing = any(row.get('status') == 'Non retrouvé' and str(row.get('code') or '').strip().casefold() == key for row in rows)
                message = ('Équipement non retrouvé lors du passage. Aucune photographie actuelle disponible ; '
                           'une photographie ancienne ne constitue pas une preuve du constat actuel.') if missing else 'Aucune photo rattachée disponible pour cet équipement.'
                story.append(KeepTogether(block + [p(message, 'small')]))
            story.append(Spacer(1, 12))
    if readings and (full or variant == 'register'):
        story.append(PageBreak())
        heading('Photographies des mesures de pression')
        photos([{'src': row.get('photo', ''), 'caption': f"{row['label']} | {row['code']}\nPression à l’ouverture : {row['display']}"} for row in readings])
    remaining_photos = [photo for photo in report.get('photo_appendix', []) if photo.get('src') not in pressure_sources and (variant == 'register' or str(photo.get('equipmentRef') or '').strip().casefold() not in corrective_keys)]
    if report.get('include_photo_appendix', variant in ('internal', 'client-photos')) and remaining_photos:
        story.append(PageBreak())
        heading('Annexe photographique')
        photos(remaining_photos)
    doc = SimpleDocTemplate(str(output), pagesize=A4, rightMargin=36, leftMargin=36, topMargin=72, bottomMargin=57,
                            title=f"Rapport {report.get('number', '')}", author='SCR SARL')
    doc.build(story, canvasmaker=lambda *args, **kwargs: NumberedCanvas(*args, report=report, **kwargs))


def corrective_photo_caption(photo, item):
    code = str(item.get('code') or '').strip()
    lines = str(photo.get('caption') or '').splitlines()
    if lines and code and (lines[0] == code or lines[0].startswith(code + ' · ')):
        lines = lines[1:]
    redundant = {code, str(item.get('location') or '').strip()}
    return '\n'.join(dict.fromkeys(line.strip() for line in lines if line.strip() and line.strip() not in redundant)) or 'Photo du contrôle'


def corrective_location(item, report, separator=' / '):
    site = item.get('site') or report.get('site') or 'Site à préciser'
    zone = item.get('zone') or ''
    location = str(item.get('location') or '').strip()
    # Remove only exact repeated labels, preserving the recorded location details.
    parts = location.split(' - ')
    middle = len(parts) // 2
    if len(parts) % 2 == 0 and parts[:middle] == parts[middle:]:
        location = ' - '.join(parts[:middle])
    for prefix in (zone + ' - ', zone + ' / '):
        if zone and location.startswith(prefix):
            location = location[len(prefix):]
    roman = zone.removeprefix('Secteur ')
    if zone.startswith('Secteur ') and location.startswith(roman + ' / '):
        location = location[len(roman) + 3:]
    values = [value for value in (site, zone, location) if value and value != '-']
    return separator.join(dict.fromkeys(values))


def clean_location(row):
    location = row.get('location') or '-'
    prefix = (row.get('zone') or '') + ' - '
    if row.get('zone') and location.startswith(prefix):
        location = location[len(prefix):]
    if location == row.get('zone'):
        return '-'
    return location
