#!/usr/bin/env python3
import argparse
import base64
import io
import json
import os
import re
import unicodedata
import tempfile
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import portrait
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics.svgpath import SvgPath

try:
    import qrcode
except Exception:
    qrcode = None


CARD_W = 54 * mm
CARD_H = 86 * mm
RED = colors.HexColor("#E30613")
BLACK = colors.HexColor("#111111")
TEXT = colors.HexColor("#111827")
MUTED = colors.HexColor("#4B5563")
LINE = colors.HexColor("#D1D5DB")


def clean(value):
    return str(value or "").strip()


def badge_assignment(badge):
    site = clean(badge.get('siteName')) or clean(badge.get('clientName')) or '-'
    normalized = ''.join(c for c in unicodedata.normalize('NFD', site.lower()) if not unicodedata.combining(c))
    if re.fullmatch(r'(?:(?:intervenant|affectation|technicien)\s+)?multi[\s-]*sites?', normalized):
        return 'AFFECTATION MULTI-SITES', 'Intervenant SCR affecté aux sites clients selon les missions confiées.'
    if site == '-':
        return 'AFFECTATION À CONFIRMER', "Badge d'identification d'un intervenant SCR. Affectation à confirmer."
    return f'SITE : {site.upper()}', f"Badge d'identification d'un intervenant SCR affecté au site de {site}."


def date_fr(value):
    text = clean(value)
    if not text:
        return "-"
    try:
        return datetime.strptime(text[:10], "%Y-%m-%d").strftime("%d / %m / %Y")
    except Exception:
        return text


def image_from_data_url(data_url):
    text = clean(data_url)
    if not text.startswith("data:image/") or "," not in text:
        return None
    try:
        return ImageReader(io.BytesIO(base64.b64decode(text.split(",", 1)[1])))
    except Exception:
        return None


def image_from_path(path):
    if path and os.path.exists(path):
        return ImageReader(path)
    return None


def qr_image(value):
    if qrcode:
        img = qrcode.make(clean(value))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        return ImageReader(buf)
    return None


def draw_qr(c, qr, value, x, y, size):
    if qr:
        c.drawImage(qr, x, y, size, size, preserveAspectRatio=True, mask=None)
        return
    widget = QrCodeWidget(clean(value) or "-")
    bounds = widget.getBounds()
    width = bounds[2] - bounds[0]
    height = bounds[3] - bounds[1]
    drawing = Drawing(size, size, transform=[size / width, 0, 0, size / height, 0, 0])
    drawing.add(widget)
    renderPDF.draw(drawing, c, x, y)


def fit_text(c, text, x, y, max_width, start_size, min_size=4.8, font="Helvetica-Bold", color=TEXT):
    text = clean(text) or "-"
    size = start_size
    while size > min_size and c.stringWidth(text, font, size) > max_width:
        size -= 0.3
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawString(x, y, text)


def center_text(c, text, x, y, width, size, font="Helvetica-Bold", color=colors.white):
    text = clean(text)
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawCentredString(x + width / 2, y, text)


def draw_brand(c, logo, wordmark, y=72.7 * mm, centered=False):
    if not logo:
        raise ValueError('Logo officiel SCR manquant')
    width, height = logo.getSize()
    scale = min(48 * mm / width, 15.7 * mm / height)
    width, height = width * scale, height * scale
    c.drawImage(logo, (CARD_W - width) / 2, 65.3 * mm + (15.7 * mm - height) / 2,
                width, height, mask="auto")


def draw_card_border(c):
    c.setFillColor(colors.white)
    c.rect(0, 0, CARD_W, CARD_H, stroke=0, fill=1)
    c.setStrokeColor(BLACK)
    c.setLineWidth(0.45)
    c.roundRect(0.45 * mm, 0.45 * mm, CARD_W - 0.9 * mm, CARD_H - 0.9 * mm, 3.2 * mm, stroke=1, fill=0)


def draw_photo(c, image, x, y, w, h, name):
    c.setStrokeColor(RED)
    c.setLineWidth(0.8)
    c.roundRect(x, y, w, h, 2.2 * mm, stroke=1, fill=0)
    c.saveState()
    p = c.beginPath()
    p.roundRect(x, y, w, h, 2.2 * mm)
    c.clipPath(p, stroke=0, fill=0)
    if image:
        c.drawImage(image, x, y, w, h, preserveAspectRatio=True, anchor="c", mask="auto")
    else:
        c.setFillColor(colors.HexColor("#F3F4F6"))
        c.rect(x, y, w, h, stroke=0, fill=1)
        initials = "".join([part[:1] for part in clean(name).split()[:2]]).upper() or "SCR"
        c.setFillColor(RED)
        c.setFont("Helvetica-Bold", 15)
        c.drawCentredString(x + w / 2, y + h / 2 - 4, initials)
    c.restoreState()


def draw_extinguisher_icon(c, cx, cy, size, color=colors.white):
    s = size
    c.setStrokeColor(color)
    c.setFillColor(color)
    c.setLineWidth(max(0.6, s * 0.09))
    c.roundRect(cx - s * 0.16, cy - s * 0.27, s * 0.32, s * 0.47, s * 0.05, stroke=1, fill=0)
    c.line(cx - s * 0.18, cy + s * 0.25, cx + s * 0.18, cy + s * 0.25)
    c.line(cx, cy + s * 0.25, cx, cy + s * 0.39)
    c.line(cx - s * 0.16, cy + s * 0.39, cx + s * 0.16, cy + s * 0.39)
    c.line(cx + s * 0.15, cy + s * 0.27, cx + s * 0.43, cy + s * 0.38)
    c.line(cx - s * 0.05, cy - s * 0.02, cx + s * 0.08, cy - s * 0.02)


def draw_ria_icon(c, cx, cy, size, color=colors.white):
    s = size
    c.setStrokeColor(color)
    c.setLineWidth(max(0.55, s * 0.09))
    for offset in [-0.22, -0.07, 0.08, 0.23]:
        c.line(cx + s * offset, cy - s * 0.34, cx + s * offset, cy + s * 0.34)
    c.line(cx - s * 0.32, cy - s * 0.38, cx + s * 0.38, cy - s * 0.38)
    c.circle(cx + s * 0.42, cy, s * 0.14, stroke=1, fill=0)
    c.line(cx + s * 0.42, cy - s * 0.14, cx + s * 0.42, cy + s * 0.14)


def draw_flame_icon(c, cx, cy, size, color=colors.white):
    s = size
    p = c.beginPath()
    p.moveTo(cx, cy - s * 0.43)
    p.curveTo(cx - s * 0.38, cy - s * 0.18, cx - s * 0.33, cy + s * 0.14, cx - s * 0.08, cy + s * 0.39)
    p.curveTo(cx - s * 0.05, cy + s * 0.16, cx + s * 0.12, cy + s * 0.07, cx + s * 0.08, cy - s * 0.08)
    p.curveTo(cx + s * 0.36, cy + s * 0.09, cx + s * 0.37, cy + s * 0.34, cx + s * 0.18, cy + s * 0.49)
    p.curveTo(cx + s * 0.50, cy + s * 0.25, cx + s * 0.56, cy - s * 0.16, cx + s * 0.20, cy - s * 0.42)
    p.curveTo(cx + s * 0.12, cy - s * 0.47, cx + s * 0.05, cy - s * 0.47, cx, cy - s * 0.43)
    c.setFillColor(color)
    c.drawPath(p, stroke=0, fill=1)


def draw_group_icon(c, cx, cy, size, color=colors.white):
    s = size
    c.setFillColor(color)
    c.circle(cx, cy + s * 0.23, s * 0.13, stroke=0, fill=1)
    c.circle(cx - s * 0.28, cy + s * 0.12, s * 0.105, stroke=0, fill=1)
    c.circle(cx + s * 0.28, cy + s * 0.12, s * 0.105, stroke=0, fill=1)
    c.roundRect(cx - s * 0.20, cy - s * 0.34, s * 0.40, s * 0.38, s * 0.07, stroke=0, fill=1)
    c.roundRect(cx - s * 0.44, cy - s * 0.34, s * 0.27, s * 0.30, s * 0.06, stroke=0, fill=1)
    c.roundRect(cx + s * 0.17, cy - s * 0.34, s * 0.27, s * 0.30, s * 0.06, stroke=0, fill=1)


def draw_shield_check_icon(c, cx, cy, size, color=colors.white):
    s = size
    p = c.beginPath()
    p.moveTo(cx, cy + s * 0.46)
    p.lineTo(cx - s * 0.35, cy + s * 0.28)
    p.lineTo(cx - s * 0.32, cy - s * 0.08)
    p.curveTo(cx - s * 0.28, cy - s * 0.32, cx - s * 0.12, cy - s * 0.44, cx, cy - s * 0.52)
    p.curveTo(cx + s * 0.12, cy - s * 0.44, cx + s * 0.28, cy - s * 0.32, cx + s * 0.32, cy - s * 0.08)
    p.lineTo(cx + s * 0.35, cy + s * 0.28)
    p.close()
    c.setStrokeColor(color)
    c.setLineWidth(max(0.55, s * 0.08))
    c.drawPath(p, stroke=1, fill=0)
    c.setLineWidth(max(0.65, s * 0.10))
    c.line(cx - s * 0.18, cy - s * 0.02, cx - s * 0.04, cy - s * 0.16)
    c.line(cx - s * 0.04, cy - s * 0.16, cx + s * 0.22, cy + s * 0.14)


def draw_phone_icon(c, cx, cy, size, color=RED):
    # Render the licensed Lucide SVG paths as vectors in the print PDF.
    filename = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'icons', 'reports', 'phone.svg')
    svg = ET.parse(filename).getroot()
    drawing = Drawing(size, size, transform=[size / 24, 0, 0, -size / 24, 0, size])
    for element in svg.findall('{http://www.w3.org/2000/svg}path'):
        drawing.add(SvgPath(element.attrib['d'], fillColor=None, strokeColor=color,
                            strokeWidth=2, strokeLineCap=1, strokeLineJoin=1))
    renderPDF.draw(drawing, c, cx - size / 2, cy - size / 2)


def draw_warning_icon(c, cx, cy, size, color=RED):
    s = size
    c.setFillColor(color)
    p = c.beginPath()
    p.moveTo(cx, cy + s * 0.48)
    p.lineTo(cx - s * 0.48, cy - s * 0.38)
    p.lineTo(cx + s * 0.48, cy - s * 0.38)
    p.close()
    c.drawPath(p, stroke=0, fill=1)
    c.setStrokeColor(colors.white)
    c.setLineWidth(max(0.5, s * 0.07))
    c.line(cx, cy + s * 0.16, cx, cy - s * 0.12)
    c.circle(cx, cy - s * 0.25, s * 0.035, stroke=1, fill=0)


def draw_front_badge_icon(c, kind, cx, cy, size):
    drawers = {
        "extinguisher": draw_extinguisher_icon,
        "ria": draw_ria_icon,
        "flame": draw_flame_icon,
        "group": draw_group_icon,
    }
    drawer = drawers.get(kind)
    if drawer:
        drawer(c, cx, cy, size, colors.white)


def draw_front(c, badge, logo, wordmark, photo, qr):
    site = clean(badge.get("siteName")) or clean(badge.get("clientName")) or "-"
    draw_card_border(c)
    draw_brand(c, logo, wordmark)

    c.setFillColor(BLACK)
    c.rect(0, 59.5 * mm, CARD_W, 5.2 * mm, stroke=0, fill=1)
    center_text(c, "INTERVENANT EN SÉCURITÉ INCENDIE", 0, 61.1 * mm, CARD_W, 5.4)
    c.setFillColor(RED)
    c.rect(0, 54.3 * mm, CARD_W, 5.2 * mm, stroke=0, fill=1)
    center_text(c, badge_assignment(badge)[0], 1.5 * mm, 55.9 * mm, CARD_W - 3 * mm, 4.8)

    margin = 3.2 * mm
    photo_x = margin
    photo_y = 25.9 * mm
    photo_w = 20.0 * mm
    photo_h = 26.5 * mm
    draw_photo(c, photo, photo_x, photo_y, photo_w, photo_h, badge.get("employeeName"))

    text_x = 25.5 * mm
    max_w = CARD_W - text_x - margin
    name_bottom = draw_identity_text(c, clean(badge.get("employeeName")).upper(), text_x, 51.8 * mm, max_w, 10 * mm, 7.9)
    c.setStrokeColor(RED)
    c.setLineWidth(0.8)
    c.line(text_x, name_bottom - 1 * mm, CARD_W - margin, name_bottom - 1 * mm)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 4.6)
    c.drawString(text_x, name_bottom - 3.5 * mm, "FONCTION")
    draw_identity_text(c, clean(badge.get("functionTitle")) or "Intervenant en sécurité incendie", text_x, name_bottom - 4.5 * mm, max_w, 7 * mm, 5.2)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 4.6)
    c.drawString(margin, 23.0 * mm, "MATRICULE")
    fit_text(c, clean(badge.get("matricule")), margin, 20.0 * mm, 29 * mm, 6.4, 5.0, "Helvetica-Bold")

    q = 12 * mm
    qx = CARD_W - margin - q
    qy = 20.5 * mm
    c.setStrokeColor(RED)
    c.setLineWidth(0.7)
    draw_qr(c, qr, badge.get("qrUrl"), qx, qy, q)
    center_text(c, "VÉRIFICATION", qx, qy - 1.4 * mm, q, 3.0, "Helvetica-Bold", BLACK)

    c.setFillColor(colors.white)
    c.rect(0, 17.5 * mm, CARD_W, .5 * mm, stroke=0, fill=1)
    c.setStrokeColor(RED)
    c.setLineWidth(2.2)
    c.line(0, 17.5 * mm, CARD_W, 17.5 * mm)

    c.setFillColor(BLACK)
    c.rect(0, 7.5 * mm, CARD_W, 10 * mm, stroke=0, fill=1)
    icon_labels = [
        ("extinguisher", "SURVEILLANCE\nINCENDIE"),
        ("ria", "RIA /\nHYDRANTS"),
        ("flame", "INTERVENTION\nD'URGENCE"),
        ("group", "RAPPORT &\nCOMMUNICATION"),
    ]
    col_w = CARD_W / 4
    for idx, (icon, label) in enumerate(icon_labels):
        x = idx * col_w
        if idx:
            c.setStrokeColor(colors.white)
            c.setLineWidth(0.3)
            c.line(x, 8.5 * mm, x, 16.5 * mm)
        c.setFillColor(RED)
        c.circle(x + col_w / 2, 14.4 * mm, 2.4 * mm, stroke=0, fill=1)
        draw_front_badge_icon(c, icon, x + col_w / 2, 14.4 * mm, 3.5 * mm)
        c.setFont("Helvetica-Bold", 3.5)
        c.setFillColor(colors.white)
        lines = label.split("\n")
        c.drawCentredString(x + col_w / 2, 10.2 * mm, lines[0])
        c.drawCentredString(x + col_w / 2, 8.5 * mm, lines[1])

    c.setFillColor(RED)
    c.rect(0, 0, CARD_W, 7.5 * mm, stroke=0, fill=1)
    c.setStrokeColor(colors.white)
    c.setLineWidth(1.0)
    c.roundRect(2.8 * mm, 1.55 * mm, 4.3 * mm, 4.2 * mm, 0.9 * mm, stroke=1, fill=0)
    draw_shield_check_icon(c, 4.95 * mm, 3.65 * mm, 3.5 * mm, colors.white)
    c.setFont("Helvetica-Bold", 4.8)
    c.setFillColor(colors.white)
    c.drawCentredString(CARD_W / 2 + 2.2 * mm, 2.7 * mm, "SÉCURITÉ   •   CONFORMITÉ   •   RÉACTIVITÉ")


def draw_identity_text(c, text, x, top, width, height, size):
    # Wrap identity fields; never silently clip a person's name.
    while size >= 4:
        p = Paragraph(escape(text), ParagraphStyle('identity', fontName='Helvetica-Bold', fontSize=size, leading=size * 1.12, textColor=TEXT))
        _, actual = p.wrap(width, height)
        if actual <= height:
            p.drawOn(c, x, top - actual)
            return top - actual
        size -= .2
    raise ValueError('Identite trop longue pour le badge; verifier la mise en page')


def paragraph(c, text, x, y, w, h, size=6.3, leading=7.2, align=1, bold=False):
    style = ParagraphStyle(
        "badge",
        fontName="Helvetica-Bold" if bold else "Helvetica",
        fontSize=size,
        leading=leading,
        alignment=align,
        textColor=TEXT,
    )
    p = Paragraph(clean(text), style)
    p.wrapOn(c, w, h)
    p.drawOn(c, x, y)


def draw_back(c, badge, logo, wordmark, qr):
    site = clean(badge.get("siteName")) or clean(badge.get("clientName")) or "-"
    draw_card_border(c)
    draw_brand(c, logo, wordmark, 72.8 * mm, centered=True)
    c.setFillColor(RED)
    c.rect(0, 59.2 * mm, CARD_W, 5.3 * mm, stroke=0, fill=1)
    center_text(c, "INTERVENANT EN SÉCURITÉ INCENDIE", 0, 60.9 * mm, CARD_W, 5.9)
    c.setFillColor(BLACK)
    c.rect(0, 54.0 * mm, CARD_W, 5.2 * mm, stroke=0, fill=1)
    center_text(c, badge_assignment(badge)[0], 1.5 * mm, 55.6 * mm, CARD_W - 3 * mm, 5.0)

    text_x = 13 * mm
    icon_x = 8 * mm
    intro = Paragraph(escape(badge_assignment(badge)[1]),
                      ParagraphStyle('badge-intro', fontName='Helvetica', fontSize=4.7, leading=5.9, textColor=TEXT))
    _, intro_height = intro.wrap(37 * mm, 7 * mm)
    if intro_height > 7 * mm:
        raise ValueError('Nom du site trop long pour le verso du badge')
    intro.drawOn(c, text_x, 52.5 * mm - intro_height)

    draw_shield_check_icon(c, icon_x, 41 * mm, 6 * mm, RED)
    c.setFont("Helvetica-Bold", 4.6)
    c.setFillColor(RED)
    c.drawString(text_x, 42.3 * mm, "MISSIONS PRINCIPALES")
    c.setFillColor(BLACK)
    c.setFont("Helvetica", 4.1)
    bullets = [
        "Prévenir les risques d'incendie",
        "Surveiller les installations",
        "Intervenir en cas d'urgence",
        "Appliquer les consignes de sécurité",
    ]
    for i, item in enumerate(bullets):
        c.drawString(text_x, (39.7 - i * 2.1) * mm, item)

    c.setStrokeColor(RED)
    c.setLineWidth(0.65)
    c.setFillColor(RED)
    draw_phone_icon(c, icon_x, 27 * mm, 4.6 * mm, RED)
    c.setFillColor(BLACK)
    c.setFont("Helvetica-Bold", 3.45)
    c.drawString(text_x, 30.5 * mm, "CONTACT SCR / URGENCE")
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 7.0)
    c.drawString(text_x, 27.5 * mm, "+228 96 62 08 08")
    c.drawString(text_x, 24.3 * mm, "+228 70 28 88 12")

    draw_warning_icon(c, icon_x, 21 * mm, 4.4 * mm, RED)
    c.setFillColor(BLACK)
    c.setFont("Helvetica-Bold", 3.15)
    c.drawString(13 * mm, 21.2 * mm, "Badge strictement personnel.")
    c.drawString(13 * mm, 19.5 * mm, "Port obligatoire pendant le service.")
    c.drawString(13 * mm, 17.8 * mm, "En cas de perte, contactez SCR.")

    c.setFillColor(BLACK)
    c.rect(0, 5.9 * mm, CARD_W, 10.8 * mm, stroke=0, fill=1)
    c.setStrokeColor(colors.white)
    c.setLineWidth(0.35)
    c.line(18.8 * mm, 7.2 * mm, 18.8 * mm, 15.0 * mm)
    c.line(32.0 * mm, 7.2 * mm, 32.0 * mm, 15.0 * mm)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 3.8)
    c.drawString(3 * mm, 12.5 * mm, "VALABLE JUSQU'AU")
    c.setFont("Helvetica-Bold", 5.2)
    c.drawString(3 * mm, 9.3 * mm, date_fr(badge.get("expiresDate")))
    c.setFillColor(colors.white)
    c.roundRect(20.55 * mm, 6.55 * mm, 10.4 * mm, 10.4 * mm, 0.6 * mm, stroke=0, fill=1)
    draw_qr(c, qr, badge.get("qrUrl"), 21.0 * mm, 7.0 * mm, 9.5 * mm)
    c.setFont("Helvetica-Bold", 3.8)
    c.drawString(34.0 * mm, 13.1 * mm, "Rue Face TOTAL,")
    c.drawString(34.0 * mm, 11.2 * mm, "Gare du Nord")
    c.drawString(34.0 * mm, 9.3 * mm, "Agbalépédogan,")
    c.drawString(34.0 * mm, 7.4 * mm, "Lomé - TOGO")
    c.setFillColor(RED)
    c.rect(0, 0, CARD_W, 5.9 * mm, stroke=0, fill=1)
    center_text(c, "MERCI DE RESPECTER LES RÈGLES DE SÉCURITÉ INCENDIE", 0, 2.0 * mm, CARD_W, 4.2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--logo", default="")
    parser.add_argument("--wordmark", default="")
    args = parser.parse_args()

    with open(args.input, "r", encoding="utf-8") as f:
        badge = json.load(f)

    logo = image_from_path(args.logo)
    wordmark = image_from_path(args.wordmark)
    photo = image_from_data_url(badge.get("employeePhoto"))
    qr = qr_image(badge.get("qrUrl"))

    os.makedirs(os.path.dirname(args.output), exist_ok=True)
    c = canvas.Canvas(args.output, pagesize=portrait((CARD_W, CARD_H)))
    draw_front(c, badge, logo, wordmark, photo, qr)
    c.showPage()
    draw_back(c, badge, logo, wordmark, qr)
    c.save()


if __name__ == "__main__":
    main()
