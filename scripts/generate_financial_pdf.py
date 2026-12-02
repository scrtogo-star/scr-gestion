#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import math
import os
from datetime import datetime
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

try:
    from PIL import Image
except Exception:  # pragma: no cover - optional runtime fallback
    Image = None


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "assets"
PAGE_W, PAGE_H = A4
OFFICIAL_FOOTER_IMAGE = ASSETS / "2scr-basdepage.webp"
OFFICIAL_FOOTER_RESERVED = 132

RED = colors.HexColor("#C8102E")
RED_DARK = colors.HexColor("#9F0D24")
INK = colors.HexColor("#111827")
ANTHRACITE = colors.HexColor("#1F2937")
MUTED = colors.HexColor("#6B7280")
LINE = colors.HexColor("#E5E7EB")
SOFT = colors.HexColor("#F8F9FA")
SOFT_RED = colors.HexColor("#FDECEE")
BLACK = colors.HexColor("#050709")
WHITE = colors.white

COMPANY = {
    "legalName": "SCR SARL",
    "address": "Rue face TOTAL de la Gare du Nord, Agbalépédogan - Lomé, Togo",
    "bp": "B.P. : 06 BP 6009",
    "phone": "+228 70 28 88 12  •  +228 96 62 08 08",
    "email": "administration@scrtogo.com",
    "website": "www.scrtogo.com",
    "nif": "1000118494",
    "rccm": "TG-LOM 2011 B 2064",
    "bank": "TG024 01030 021072100101 35",
    "service": "Service Commercial et Représentation",
    "motto": "Sécurité - Conformité - Réactivité",
}
STANDARD_PAYMENT_TERMS = (
    "Pour vos règlements, veuillez libeller les chèques à l'ordre de SCR s.a.r.l. "
    "Vous avez également la possibilité de payer par virement bancaire. "
    "Pour tout paiement effectué après la date d'échéance, une pénalité de un pour cent (1%) "
    "par mois sera appliquée sur le montant dû. Merci pour votre confiance."
)


def clean(value) -> str:
    return str(value if value is not None else "").strip()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Générateur PDF financier SCR")
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--kind", choices=["quote", "invoice"], required=True)
    parser.add_argument("--logo", default=str(ASSETS / "1.scr-logo-officiel.webp"))
    parser.add_argument("--wordmark", default=str(ASSETS / "scr-wordmark.png"))
    return parser.parse_args()


def load_image(path: str):
    if path and os.path.exists(path):
        return ImageReader(path)
    return None


def load_cropped_footer_image(path: Path):
    if not path.exists():
        return None
    if Image is None:
        return ImageReader(str(path))
    img = Image.open(path).convert("RGB")
    pixels = img.load()
    width, height = img.size
    top = 0
    bottom = height - 1

    def row_has_content(y: int) -> bool:
        for x in range(0, width, max(1, width // 240)):
            r, g, b = pixels[x, y]
            if min(r, g, b) < 238 or abs(r - g) > 12 or abs(g - b) > 12:
                return True
        return False

    for y in range(height):
        if row_has_content(y):
            top = max(0, y - 18)
            break
    for y in range(height - 1, -1, -1):
        if row_has_content(y):
            bottom = min(height - 1, y + 18)
            break

    if bottom <= top:
        return ImageReader(img)
    return ImageReader(img.crop((0, top, width, bottom + 1)))


def money(value) -> str:
    amount = round(float(value or 0), 2)
    formatted = f"{amount:,.2f}".rstrip("0").rstrip(".")
    return formatted.replace(",", " ").replace(".", ",") + " FCFA"


def date_fr(value) -> str:
    text = clean(value)
    if not text:
        return "-"
    try:
        return datetime.strptime(text[:10], "%Y-%m-%d").strftime("%d/%m/%Y")
    except Exception:
        return text


def tax_label(rate) -> str:
    try:
        percent = round(float(rate or 0) * 100)
    except Exception:
        percent = 0
    return f"TVA {percent}%" if percent else "Sans TVA"


def draw_fit_text(c: canvas.Canvas, text: str, x: float, y: float, max_width: float, size: float,
                  font: str = "Helvetica-Bold", color=INK, min_size: float = 6) -> None:
    text = clean(text) or "-"
    while size > min_size and stringWidth(text, font, size) > max_width:
        size -= 0.35
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawString(x, y, text)


def draw_fit_right(c: canvas.Canvas, text: str, right_x: float, y: float, max_width: float, size: float,
                   font: str = "Helvetica", color=INK, min_size: float = 6) -> None:
    text = clean(text) or "-"
    while size > min_size and stringWidth(text, font, size) > max_width:
        size -= 0.35
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawRightString(right_x, y, text)


def draw_fit_center(c: canvas.Canvas, text: str, center_x: float, y: float, max_width: float, size: float,
                    font: str = "Helvetica", color=INK, min_size: float = 6) -> None:
    text = clean(text) or "-"
    while size > min_size and stringWidth(text, font, size) > max_width:
        size -= 0.35
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawCentredString(center_x, y, text)


def ellipsize_text(text: str, max_width: float, font: str, size: float) -> str:
    text = clean(text) or "-"
    if stringWidth(text, font, size) <= max_width:
        return text
    suffix = "..."
    while len(text) > 1 and stringWidth(text + suffix, font, size) > max_width:
        text = text[:-1]
    return (text + suffix) if text else suffix


def wrap_text(text: str, max_width: float, font: str, size: float, max_lines: int | None = None) -> list[str]:
    words = clean(text).split()
    if not words:
        return ["-"]
    lines: list[str] = []
    current = ""
    truncated = False
    for index, word in enumerate(words):
        trial = f"{current} {word}".strip()
        if stringWidth(trial, font, size) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
            while stringWidth(current, font, size) > max_width and len(current) > 4:
                cut = max(4, len(current) - 3)
                while cut > 4 and stringWidth(current[:cut] + "-", font, size) > max_width:
                    cut -= 1
                lines.append(current[:cut] + "-")
                current = current[cut:]
        if max_lines and len(lines) >= max_lines:
            truncated = index < len(words) - 1 or bool(current)
            break
    if current and (not max_lines or len(lines) < max_lines):
        lines.append(current)
    elif current and max_lines and len(lines) >= max_lines:
        truncated = True
    if max_lines and len(lines) > max_lines:
        lines = lines[:max_lines]
        truncated = True
    if max_lines and truncated and len(lines) == max_lines:
        last = lines[-1]
        if stringWidth(last + "...", font, size) <= max_width:
            lines[-1] = last + "..."
    return lines or ["-"]


def wrap_paragraph_text(text: str, max_width: float, font: str, size: float,
                        max_lines: int | None = None) -> list[str]:
    paragraphs = [paragraph.strip() for paragraph in clean(text).splitlines()]
    if not paragraphs:
        return ["-"]
    lines: list[str] = []
    for paragraph in paragraphs:
        if not paragraph:
            if lines and (not max_lines or len(lines) < max_lines):
                lines.append("")
            continue
        for line in wrap_text(paragraph, max_width, font, size):
            if max_lines and len(lines) >= max_lines:
                break
            lines.append(line)
        if max_lines and len(lines) >= max_lines:
            break
    return lines or ["-"]


def draw_wrapped(c: canvas.Canvas, text: str, x: float, y: float, max_width: float, size: float,
                 leading: float, font: str = "Helvetica", color=INK, max_lines: int | None = None) -> float:
    c.setFillColor(color)
    c.setFont(font, size)
    for line in wrap_text(text, max_width, font, size, max_lines):
        c.drawString(x, y, line)
        y -= leading
    return y


def draw_wrapped_lines(c: canvas.Canvas, lines: list[str], x: float, y: float, size: float,
                       leading: float, font: str = "Helvetica", color=INK) -> float:
    c.setFillColor(color)
    c.setFont(font, size)
    for line in lines:
        if line:
            c.drawString(x, y, line)
        y -= leading
    return y


def draw_image(c: canvas.Canvas, image, x: float, y: float, w: float, h: float) -> None:
    if image:
        c.drawImage(image, x, y, w, h, preserveAspectRatio=True, anchor="c", mask="auto")


def draw_simple_icon(c: canvas.Canvas, kind: str, cx: float, cy: float, size: float, color=INK) -> None:
    c.saveState()
    c.setStrokeColor(color)
    c.setFillColor(color)
    c.setLineWidth(max(1.0, size * 0.08))
    c.setLineCap(1)
    s = size / 24.0

    def xx(v: float) -> float:
        return cx + (v - 12) * s

    def yy(v: float) -> float:
        return cy + (12 - v) * s

    if kind == "shield":
        p = c.beginPath()
        p.moveTo(xx(12), yy(3))
        p.lineTo(xx(5), yy(6))
        p.lineTo(xx(6), yy(15))
        p.curveTo(xx(7), yy(19), xx(10), yy(21), xx(12), yy(22))
        p.curveTo(xx(14), yy(21), xx(17), yy(19), xx(18), yy(15))
        p.lineTo(xx(19), yy(6))
        p.close()
        c.drawPath(p, stroke=1, fill=0)
        c.line(xx(8.5), yy(12.5), xx(11), yy(15))
        c.line(xx(11), yy(15), xx(15.8), yy(9.8))
    elif kind == "wrench":
        c.circle(xx(8), yy(8), 3.0 * s, stroke=1, fill=0)
        c.line(xx(10.4), yy(10.4), xx(18), yy(18))
        c.line(xx(17), yy(19), xx(20), yy(22))
    elif kind == "audit":
        c.roundRect(xx(6), yy(20), 12 * s, 15 * s, 2 * s, stroke=1, fill=0)
        for row in [9, 13, 17]:
            c.line(xx(9), yy(row), xx(15), yy(row))
        c.circle(xx(17), yy(17), 4 * s, stroke=1, fill=0)
        c.line(xx(19.6), yy(19.6), xx(22), yy(22))
    elif kind == "phone":
        c.arc(xx(3), yy(20), xx(21), yy(2), 25, 130)
        c.arc(xx(3), yy(20), xx(21), yy(2), 205, 310)
        c.setFont("Helvetica-Bold", size * 0.42)
        c.drawCentredString(cx, cy - size * 0.13, "24/7")
    elif kind == "location":
        c.circle(xx(12), yy(10), 2.2 * s, stroke=1, fill=0)
        p = c.beginPath()
        p.moveTo(xx(12), yy(22))
        p.curveTo(xx(5), yy(14), xx(6), yy(5), xx(12), yy(3))
        p.curveTo(xx(18), yy(5), xx(19), yy(14), xx(12), yy(22))
        c.drawPath(p, stroke=1, fill=0)
    elif kind == "bag":
        c.roundRect(xx(6), yy(20), 12 * s, 11 * s, 2 * s, stroke=1, fill=0)
        c.arc(xx(9), yy(11), xx(15), yy(5), 0, 180)
    elif kind == "mail":
        c.roundRect(xx(4), yy(18), 16 * s, 10 * s, 1 * s, stroke=1, fill=0)
        c.line(xx(4), yy(8), xx(12), yy(14))
        c.line(xx(20), yy(8), xx(12), yy(14))
    elif kind == "web":
        c.circle(cx, cy, size * 0.38, stroke=1, fill=0)
        c.line(cx - size * 0.38, cy, cx + size * 0.38, cy)
        c.arc(cx - size * 0.20, cy - size * 0.38, cx + size * 0.20, cy + size * 0.38, 90, 180)
        c.arc(cx - size * 0.20, cy - size * 0.38, cx + size * 0.20, cy + size * 0.38, -90, 180)
    c.restoreState()


def draw_top_brand(c: canvas.Canvas, logo, wordmark, kind: str, document: dict, template: str) -> None:
    c.setFillColor(WHITE)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    title = "FACTURE" if kind == "invoice" else "DEVIS"
    number = document.get("invoiceNumber") if kind == "invoice" else document.get("quoteNumber")
    display_date = document.get("issueDate") if kind == "invoice" else document.get("quoteDate")
    if template == "standard":
        draw_image(c, logo, 30, PAGE_H - 70, 48, 48)
        draw_image(c, wordmark, 82, PAGE_H - 60, 104, 29)
        c.setFont("Helvetica-Bold", 8)
        c.setFillColor(INK)
        c.drawString(84, PAGE_H - 74, "SÉCURITÉ INCENDIE")
        c.setFont("Helvetica", 7)
        c.setFillColor(MUTED)
        c.drawString(84, PAGE_H - 85, COMPANY["motto"])
        c.setFont("Helvetica-Bold", 25)
        c.setFillColor(INK)
        c.drawRightString(PAGE_W - 34, PAGE_H - 61, title)
        c.setFont("Helvetica-Bold", 9)
        c.setFillColor(RED)
        c.drawRightString(PAGE_W - 34, PAGE_H - 78, clean(number) or "-")
        c.setStrokeColor(RED)
        c.setLineWidth(1.4)
        c.line(32, PAGE_H - 105, PAGE_W - 32, PAGE_H - 105)
        return

    # Institutional and services templates.
    c.setFillColor(WHITE)
    c.rect(0, PAGE_H - 112, PAGE_W, 112, stroke=0, fill=1)
    draw_image(c, logo, 27, PAGE_H - 72, 60, 60)
    draw_image(c, wordmark, 91, PAGE_H - 58, 140, 39)
    c.setFont("Helvetica-Bold", 7.8)
    c.setFillColor(INK)
    c.drawString(94, PAGE_H - 78, COMPANY["service"])
    c.setFont("Helvetica-Bold", 7.4)
    c.setFillColor(RED)
    c.drawString(94, PAGE_H - 92, COMPANY["motto"])

    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.line(238, PAGE_H - 94, 238, PAGE_H - 34)

    x = 252
    c.setFont("Helvetica", 6.4)
    c.setFillColor(INK)
    c.drawString(x, PAGE_H - 42, "Rue face TOTAL Gare du Nord, Agbalépédogan")
    c.drawString(x, PAGE_H - 56, f"Lomé - Togo  •  {COMPANY['bp']}")
    c.drawString(x, PAGE_H - 70, COMPANY["phone"])
    c.drawString(x, PAGE_H - 84, f"{COMPANY['email']}  •  {COMPANY['website']}")

    c.setFillColor(RED)
    c.roundRect(PAGE_W - 142, PAGE_H - 92, 110, 58, 2, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", 22 if title == "FACTURE" else 24)
    c.drawCentredString(PAGE_W - 87, PAGE_H - 68, title)
    c.setFillColor(RED_DARK)
    c.rect(PAGE_W - 142, PAGE_H - 102, 110, 10, stroke=0, fill=1)

    c.setFillColor(ANTHRACITE)
    c.rect(0, PAGE_H - 132, 170, 20, stroke=0, fill=1)
    c.setFillColor(RED)
    c.rect(170, PAGE_H - 132, PAGE_W - 170, 20, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(34, PAGE_H - 125, f"{title} N°")
    c.drawString(186, PAGE_H - 125, clean(number) or "-")
    c.drawRightString(PAGE_W - 34, PAGE_H - 125, f"Date : {date_fr(display_date)}")


def draw_footer(c: canvas.Canvas, page: int, template: str, number: str) -> None:
    if template == "standard":
        c.setStrokeColor(LINE)
        c.setLineWidth(0.7)
        c.line(32, 52, PAGE_W - 32, 52)
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7)
        c.drawString(32, 37, f"{COMPANY['legalName']} - {COMPANY['service']}")
        c.drawString(32, 26, f"{COMPANY['address']} - {COMPANY['phone']}")
        c.drawRightString(PAGE_W - 32, 31, f"{number or '-'} - Page {page}")
        return

    if template == "services":
        c.setFillColor(BLACK)
        c.roundRect(24, 80, PAGE_W - 48, 48, 6, fill=1, stroke=0)
        services = [
            ("shield", "SÉCURITÉ INCENDIE", "Extincteurs, RIA, sprinklers"),
            ("wrench", "MAINTENANCE", "Pompes, hydrants, réseaux"),
            ("audit", "AUDIT & CONSEIL", "Conformité, études, rapports"),
            ("phone", "RÉACTIVITÉ 24/7", "Intervention rapide"),
        ]
        col_w = (PAGE_W - 48) / 4
        for idx, (icon, title, detail) in enumerate(services):
            x = 24 + idx * col_w
            if idx:
                c.setStrokeColor(colors.HexColor("#6B7280"))
                c.setLineWidth(0.5)
                c.line(x, 90, x, 119)
            c.setFillColor(RED)
            c.circle(x + 22, 104, 13, fill=1, stroke=0)
            draw_simple_icon(c, icon, x + 22, 104, 15, WHITE)
            c.setFillColor(WHITE)
            c.setFont("Helvetica-Bold", 6.5)
            c.drawString(x + 40, 110, title)
            c.setFont("Helvetica", 6.2)
            draw_wrapped(c, detail, x + 40, 100, col_w - 46, 5.8, 6.5, color=WHITE, max_lines=2)
        y = 62
    else:
        y = 73

    c.setStrokeColor(LINE)
    c.setLineWidth(0.6)
    c.line(34, y + 13, PAGE_W - 34, y + 13)

    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.2)
    c.drawString(34, y, "Agbalépédogan - Lomé, Togo")
    c.drawCentredString(PAGE_W / 2, y, COMPANY["phone"])
    c.drawRightString(PAGE_W - 34, y, COMPANY["email"])

    c.setFont("Helvetica-Bold", 6.8)
    c.drawString(34, y - 18, COMPANY["bp"])
    c.drawCentredString(PAGE_W / 2 - 20, y - 18, f"NIF : {COMPANY['nif']}")
    c.drawCentredString(PAGE_W / 2 + 118, y - 18, f"RCCM : {COMPANY['rccm']}")
    c.drawRightString(PAGE_W - 34, y - 18, COMPANY["website"])

    c.setFont("Helvetica", 6.6)
    c.setFillColor(MUTED)
    c.drawCentredString(PAGE_W / 2, y - 34, f"Compte IB Bank : {COMPANY['bank']}")

    c.setFillColor(RED)
    c.rect(0, 12, PAGE_W, 18, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", 9)
    c.drawCentredString(PAGE_W / 2, 18, "SCR, votre partenaire sécurité et performance industrielle.")
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 6.5)
    c.drawRightString(PAGE_W - 28, 5, f"{number or '-'} - Page {page}")


def info_box(c: canvas.Canvas, x: float, y: float, w: float, h: float, title: str, rows: list[tuple[str, str]]) -> None:
    c.setFillColor(SOFT)
    c.setStrokeColor(LINE)
    c.roundRect(x, y - h, w, h, 6, fill=1, stroke=1)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(x + 12, y - 18, title.upper())
    row_y = y - 34
    for label, value in rows:
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 6.2)
        c.drawString(x + 12, row_y, label.upper())
        c.setFillColor(INK)
        c.setFont("Helvetica", 7.5)
        draw_wrapped(c, value or "-", x + 92, row_y, w - 104, 7.5, 8.4, max_lines=2)
        row_y -= 18


def draw_table_header(c: canvas.Canvas, x: float, y: float, widths: list[float]) -> None:
    headers = ["N°", "DÉSIGNATION", "QTÉ", "UNITÉ", "PU HT", "REMISE", "TOTAL HT"]
    c.setFillColor(ANTHRACITE)
    c.rect(x, y - 22, sum(widths), 22, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont("Helvetica-Bold", 7)
    cursor = x
    for i, header in enumerate(headers):
        if i in {2, 4, 5, 6}:
            c.drawRightString(cursor + widths[i] - 6, y - 14, header)
        else:
            c.drawString(cursor + 6, y - 14, header)
        cursor += widths[i]


def draw_line_item(c: canvas.Canvas, x: float, y: float, widths: list[float], line: dict, index: int) -> float:
    desc = clean(line.get("description")) or "-"
    desc_lines = wrap_text(desc, widths[1] - 12, "Helvetica-Bold", 8.2, max_lines=3)
    desc_h = len(desc_lines) * 10
    row_h = max(28, desc_h + 16)
    if index % 2:
        c.setFillColor(colors.HexColor("#FCFCFD"))
        c.rect(x, y - row_h, sum(widths), row_h, stroke=0, fill=1)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.5)
    c.line(x, y - row_h, x + sum(widths), y - row_h)

    cursor = x
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.8)
    c.drawString(cursor + 6, y - 17, str(index + 1))
    cursor += widths[0]

    c.setFont("Helvetica-Bold", 8.2)
    text_y = y - 15
    for row in desc_lines:
        c.drawString(cursor + 6, text_y, row)
        text_y -= 10
    if line.get("contractRef"):
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 6.8)
        c.drawString(cursor + 6, y - row_h + 7, "Réf. " + clean(line.get("contractRef")))
    cursor += widths[1]

    values = [
        clean(line.get("quantity") or 0),
        clean(line.get("unit") or "-"),
        money(line.get("unitPrice")),
        money(line.get("discount")),
        money(line.get("total")),
    ]
    for pos, value in enumerate(values):
        w = widths[pos + 2]
        c.setFillColor(INK if pos != 3 else MUTED)
        c.setFont("Helvetica-Bold" if pos == 4 else "Helvetica", 7.6)
        if pos in {0, 2, 3, 4}:
            c.drawRightString(cursor + w - 6, y - 17, value)
        else:
            c.drawString(cursor + 6, y - 17, value)
        cursor += w
    return row_h


def new_page(c: canvas.Canvas, logo, wordmark, kind: str, doc: dict, template: str, page: int, number: str) -> float:
    c.showPage()
    draw_top_brand(c, logo, wordmark, kind, doc, template)
    draw_footer(c, page, template, number)
    return PAGE_H - (142 if template != "standard" else 128)


def draw_official_financial_header(c: canvas.Canvas, logo, kind: str, doc: dict) -> float:
    is_invoice = kind == "invoice"
    title = "FACTURE" if is_invoice else "DEVIS"
    number = clean(doc.get("invoiceNumber") if is_invoice else doc.get("quoteNumber")) or "-"
    display_date = clean(doc.get("issueDate") if is_invoice else doc.get("quoteDate"))
    margin = 34

    c.setFillColor(WHITE)
    c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)

    draw_image(c, logo, margin, PAGE_H - 104, 192, 90)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.8)
    c.line(250, PAGE_H - 94, 250, PAGE_H - 32)

    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 27 if is_invoice else 28)
    c.drawRightString(PAGE_W - margin, PAGE_H - 47, title)

    meta_w = 208
    meta_h = 34
    meta_x = PAGE_W - margin - meta_w
    meta_y = PAGE_H - 88
    c.setFillColor(SOFT)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.roundRect(meta_x, meta_y, meta_w, meta_h, 4, stroke=1, fill=1)
    c.setFillColor(MUTED)
    c.setFont("Helvetica-Bold", 6.8)
    c.drawString(meta_x + 11, meta_y + 20, "NUMÉRO")
    c.drawString(meta_x + 116, meta_y + 20, "DATE")
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8.8)
    c.drawString(meta_x + 11, meta_y + 7, number)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 8.8)
    c.drawString(meta_x + 116, meta_y + 7, date_fr(display_date))

    c.setStrokeColor(RED)
    c.setLineWidth(1.2)
    c.line(margin, PAGE_H - 116, PAGE_W - margin, PAGE_H - 116)
    return PAGE_H - 142


def draw_official_subject_block(c: canvas.Canvas, doc: dict, kind: str, y: float, next_page=None) -> float:
    subject = clean(doc.get("subject")) or ("Facture sécurité incendie" if kind == "invoice" else "Devis sécurité incendie")
    margin = 34
    max_width = PAGE_W - 118
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 14.8)
    line_y = y
    for row in wrap_text(subject, max_width, "Helvetica-Bold", 14.8):
        if next_page and line_y < OFFICIAL_FOOTER_RESERVED + 35:
            line_y = next_page()
            c.setFillColor(INK)
            c.setFont("Helvetica-Bold", 14.8)
        c.drawCentredString(PAGE_W / 2, line_y, row)
        line_y -= 17
    return line_y - 16


def draw_financial_meta_icon(c: canvas.Canvas, kind: str, x: float, y: float, size: float = 18) -> None:
    c.saveState()
    c.setStrokeColor(RED)
    c.setLineWidth(1.45)
    c.setLineCap(1)
    c.setLineJoin(1)
    s = size / 24

    def px(value: float) -> float:
        return x + value * s

    def py(value: float) -> float:
        return y - value * s

    if kind == "client":
        path = c.beginPath()
        path.moveTo(px(4), py(21))
        path.lineTo(px(4), py(8))
        path.lineTo(px(12), py(3))
        path.lineTo(px(20), py(8))
        path.lineTo(px(20), py(21))
        c.drawPath(path, stroke=1, fill=0)
        c.rect(px(9), py(21), 6 * s, 6 * s, stroke=1, fill=0)
        for wx, wy in [(8, 10), (12, 10), (16, 10), (8, 13), (16, 13)]:
            c.line(px(wx), py(wy), px(wx + 1), py(wy))
    elif kind == "site":
        path = c.beginPath()
        path.moveTo(px(12), py(21))
        path.curveTo(px(16.5), py(16.5), px(19), py(12.7), px(19), py(8.8))
        path.curveTo(px(19), py(4.6), px(15.9), py(2.5), px(12), py(2.5))
        path.curveTo(px(8.1), py(2.5), px(5), py(4.6), px(5), py(8.8))
        path.curveTo(px(5), py(12.7), px(7.5), py(16.5), px(12), py(21))
        c.drawPath(path, stroke=1, fill=0)
        c.circle(px(12), py(9), 2.3 * s, stroke=1, fill=0)
    elif kind == "reference":
        path = c.beginPath()
        path.moveTo(px(6), py(3))
        path.lineTo(px(14), py(3))
        path.lineTo(px(18), py(7))
        path.lineTo(px(18), py(21))
        path.lineTo(px(6), py(21))
        path.close()
        c.drawPath(path, stroke=1, fill=0)
        c.line(px(14), py(3), px(14), py(8))
        c.line(px(14), py(8), px(18), py(8))
        c.line(px(9), py(12), px(15), py(12))
        c.line(px(9), py(16), px(15), py(16))
    elif kind == "calendar":
        c.roundRect(px(4), py(21), 16 * s, 16 * s, 2 * s, stroke=1, fill=0)
        c.line(px(8), py(3), px(8), py(7))
        c.line(px(16), py(3), px(16), py(7))
        c.line(px(4), py(10), px(20), py(10))
        c.line(px(8), py(14), px(11), py(14))
        c.line(px(13), py(14), px(16), py(14))
    c.restoreState()


def draw_official_client_strip(c: canvas.Canvas, doc: dict, y: float, next_page=None) -> float:
    margin = 34
    w = PAGE_W - 2 * margin
    is_invoice = bool(doc.get("invoiceNumber"))
    band_h = 58
    date_label = "ÉCHÉANCE" if is_invoice else "VALIDITÉ"
    ref_label = "RÉFÉRENCE" if is_invoice else "RÉFÉRENCE"
    date_value = date_fr(doc.get("dueDate") if is_invoice else doc.get("validUntil"))

    col_widths = [w * 0.23, w * 0.25, w * 0.34, w * 0.18]
    items = [
        ("client", "CLIENT", clean(doc.get("client")) or "-", "Helvetica-Bold"),
        ("site", "SITE / PROJET", clean(doc.get("siteAddress")) or "-", "Helvetica-Bold"),
        ("reference", ref_label, clean(doc.get("clientReference")) or "-", "Helvetica-Bold"),
        ("calendar", date_label, date_value or "-", "Helvetica-Bold"),
    ]

    wrapped_values = [wrap_text(value, width - 38, font, 7.7 if icon == "reference" else 8.1)
                      for (icon, label, value, font), width in zip(items, col_widths)]
    band_h = max(band_h, 34 + max(len(lines) for lines in wrapped_values) * 9)
    if next_page and y - band_h - 80 < OFFICIAL_FOOTER_RESERVED:
        y = next_page()

    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.line(margin, y, margin + w, y)
    c.line(margin, y - band_h, margin + w, y - band_h)

    def compact_lines(value: str, max_width: float, font: str, size: float, max_lines: int = 2) -> list[str]:
        raw_words = clean(value).split()
        words: list[str] = []
        for raw_word in raw_words:
            if "-" not in raw_word:
                words.append(raw_word)
                continue
            parts = [part for part in raw_word.split("-") if part]
            if not parts:
                continue
            words.extend([f"{part}-" for part in parts[:-1]])
            words.append(parts[-1])
        if not words:
            return ["-"]
        lines: list[str] = []
        current = ""
        for word in words:
            trial = f"{current} {word}".strip()
            if stringWidth(trial, font, size) <= max_width:
                current = trial
                continue
            if current:
                lines.append(current)
                current = word
            else:
                lines.append(ellipsize_text(word, max_width, font, size))
                current = ""
            if len(lines) >= max_lines:
                break
        if current and len(lines) < max_lines:
            lines.append(current)
        if len(lines) == max_lines and current:
            lines[-1] = ellipsize_text(lines[-1], max_width, font, size)
        return lines[:max_lines] or ["-"]

    x = margin
    for idx, ((icon, label, value, value_font), col_w) in enumerate(zip(items, col_widths)):
        if idx:
            c.setStrokeColor(LINE)
            c.setLineWidth(0.6)
            c.line(x, y - 8, x, y - band_h + 8)
        icon_size = 15
        draw_financial_meta_icon(c, icon, x + 10, y - 20, icon_size)
        content_x = x + 30
        content_w = col_w - 38
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 6.4)
        c.drawString(content_x, y - 16, label)
        c.setFillColor(INK)
        c.setFont(value_font, 8.1)
        value_size = 7.7 if icon == "reference" else 8.1
        value_lines = 3 if icon == "reference" else 2
        c.setFont(value_font, value_size)
        lines = wrapped_values[idx]
        text_y = y - 31
        for row in lines:
            c.drawString(content_x, text_y, row)
            text_y -= 9
        x += col_w

    return y - band_h - 18


def official_line_code(line: dict, index: int) -> str:
    for key in ("code", "reference", "catalogCode", "catalogItemId", "productCode"):
        value = clean(line.get(key))
        if value:
            return value[:18]
    return f"L-{index + 1:03d}"


def official_line_description(line: dict) -> str:
    description = clean(line.get("description")) or "-"
    unit = clean(line.get("unit"))
    discount = float(line.get("discount") or 0)
    details = []
    if unit and unit.lower() not in {"-", "u", "unite", "unité", "forfait", "f"}:
        details.append(f"Unité : {unit}")
    if discount:
        rate = f"{float(line.get('discountValue') or 0):g} % - " if line.get("discountMode") == "percent" else ""
        details.append(f"Remise : {rate}{money(discount)}")
    if details:
        return f"{description} ({' - '.join(details)})"
    return description


def discount_summary_rows(doc: dict) -> list:
    lines = doc.get("lines") or []
    line_discount = sum(float(line.get("discount") or 0) for line in lines)
    global_discount = doc.get("globalDiscount") or {}
    amount = float(global_discount.get("amount") or 0)
    if not line_discount and not amount:
        return []
    gross = sum(float(line.get("total") or 0) + float(line.get("discount") or 0) for line in lines)
    rows = [("Avant remises HT", money(gross))]
    if line_discount:
        rows.append(("Remises lignes", "- " + money(line_discount)))
    if amount:
        rate = f" {float(global_discount.get('value') or 0):g}%" if global_discount.get("mode") == "percent" else ""
        rows.append(("Remise globale" + rate, "- " + money(amount)))
    return rows


def draw_official_table_header(c: canvas.Canvas, x: float, y: float, widths: list[float]) -> None:
    headers = ["N°", "Désignation", "Unité", "Qté", "P.U. HT", "Total HT"]
    total_w = sum(widths)
    c.setFillColor(colors.HexColor("#F5F6F8"))
    c.roundRect(x, y - 24, total_w, 24, 2.5, stroke=0, fill=1)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.45)
    cursor = x
    for col_w in widths[:-1]:
        cursor += col_w
        c.line(cursor, y - 3, cursor, y - 21)
    c.setStrokeColor(RED)
    c.setLineWidth(0.75)
    c.line(x, y - 24, x + total_w, y - 24)
    c.setFillColor(ANTHRACITE)
    c.setFont("Helvetica-Bold", 7.4)
    cursor = x
    for index, header in enumerate(headers):
        if index in {0, 2, 3, 4, 5}:
            c.drawCentredString(cursor + widths[index] / 2, y - 15.5, header)
        else:
            c.drawString(cursor + 8, y - 15.5, header)
        cursor += widths[index]


def description_rows(line: dict, width: float) -> list:
    description = official_line_description(line)
    runs = line.get("descriptionRuns") or []
    plain = clean(line.get("description"))
    if not runs or "".join(str(run.get("text", "")) for run in runs) != plain:
        return [[(text, False, "#20242B")] for text in wrap_text(description, width, "Helvetica", 8.6)]
    def safe_color(run):
        value = str(run.get("color", "")).upper()
        return value if value in {"#20242B", "#59636E", "#C8102E"} else "#20242B"
    chars = [(char, run.get("bold") is True, safe_color(run)) for run in runs for char in str(run.get("text", ""))]
    chars.extend((char, False, "#20242B") for char in description[len(plain):])
    rows, row, used = [], [], 0

    def flush():
        nonlocal row, used
        grouped = []
        for char, bold, color in row:
            if grouped and grouped[-1][1:] == (bold, color):
                grouped[-1] = (grouped[-1][0] + char, bold, color)
            else:
                grouped.append((char, bold, color))
        rows.append(grouped)
        row, used = [], 0

    def char_width(item):
        return stringWidth(item[0], "Helvetica-Bold" if item[1] else "Helvetica", 8.6)

    # Wrap whole words first; split only words wider than the designation column.
    tokens, token = [], []
    for item in chars:
        if item[0].isspace():
            if token:
                tokens.append(token)
                token = []
            tokens.append([item])
        else:
            token.append(item)
    if token:
        tokens.append(token)
    for token in tokens:
        if token[0][0] == "\n":
            flush()
            continue
        size = sum(char_width(item) for item in token)
        if row and used + size > width:
            flush()
            if len(token) == 1 and token[0][0].isspace():
                continue
        for item in token:
            size = char_width(item)
            if row and used + size > width:
                flush()
            row.append(item)
            used += size
    if row or not rows:
        flush()
    return rows


def official_line_height(line: dict, widths: list[float]) -> float:
    desc_lines = description_rows(line, widths[1] - 16)
    return max(26, 14 + len(desc_lines) * 12)


def draw_official_line_item(c: canvas.Canvas, x: float, y: float, widths: list[float], line: dict, index: int,
                            description_lines=None, continuation=False) -> float:
    desc_lines = description_lines if description_lines is not None else description_rows(line, widths[1] - 16)
    row_h = max(26, 14 + len(desc_lines) * 12)
    c.setFillColor(WHITE if index % 2 == 0 else SOFT)
    c.rect(x, y - row_h, sum(widths), row_h, stroke=0, fill=1)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.5)
    c.line(x, y - row_h, x + sum(widths), y - row_h)
    cursor = x
    for col_w in widths[:-1]:
        cursor += col_w
        c.line(cursor, y, cursor, y - row_h)

    cursor = x
    c.setFillColor(INK)
    draw_fit_center(c, str(index + 1), cursor + widths[0] / 2, y - 19, widths[0] - 6, 8, "Helvetica", INK, min_size=6)
    cursor += widths[0]

    text_y = y - 18
    c.setFont("Helvetica", 8.6)
    for row in desc_lines:
        text_x = cursor + 8
        for text, bold, color in row:
            font = "Helvetica-Bold" if bold else "Helvetica"
            c.setFont(font, 8.6)
            c.setFillColor(colors.HexColor(color))
            c.drawString(text_x, text_y, text)
            text_x += stringWidth(text, font, 8.6)
        text_y -= 12
    cursor += widths[1]

    c.setFillColor(INK)
    quantity = clean(line.get("quantity") or 0)
    unit = clean(line.get("unit") or "U")
    unit_price = money(line.get("unitPrice"))
    total = money(line.get("total"))
    values = ["", "", "", ""] if continuation else [unit, quantity, unit_price, total]
    for value, col_w in zip(values, widths[2:]):
        draw_fit_center(c, value, cursor + col_w / 2, y - 19, col_w - 8, 8.2, "Helvetica", INK, min_size=5.8)
        cursor += col_w
    return row_h


def draw_financial_condition_icon(c: canvas.Canvas, kind: str, x: float, y: float, size: float = 14) -> None:
    c.saveState()
    c.setStrokeColor(RED)
    c.setFillColor(RED)
    c.setLineWidth(1.25)
    c.setLineCap(1)
    c.setLineJoin(1)
    s = size / 24

    def px(value: float) -> float:
        return x + value * s

    def py(value: float) -> float:
        return y - value * s

    if kind == "calendar":
        c.roundRect(px(4), py(20), 16 * s, 14 * s, 2 * s, stroke=1, fill=0)
        c.line(px(4), py(9), px(20), py(9))
        c.line(px(8), py(3), px(8), py(7))
        c.line(px(16), py(3), px(16), py(7))
    elif kind == "clock":
        c.circle(px(12), py(12), 8 * s, stroke=1, fill=0)
        c.line(px(12), py(12), px(12), py(7))
        c.line(px(12), py(12), px(16), py(14))
    elif kind == "payment":
        c.roundRect(px(3), py(18), 18 * s, 12 * s, 2 * s, stroke=1, fill=0)
        c.line(px(3), py(9), px(21), py(9))
        c.line(px(7), py(14), px(12), py(14))
    elif kind in {"file", "note"}:
        path = c.beginPath()
        path.moveTo(px(6), py(3))
        path.lineTo(px(15), py(3))
        path.lineTo(px(20), py(8))
        path.lineTo(px(20), py(21))
        path.lineTo(px(6), py(21))
        path.close()
        c.drawPath(path, stroke=1, fill=0)
        c.line(px(15), py(3), px(15), py(8))
        c.line(px(15), py(8), px(20), py(8))
        c.line(px(9), py(12), px(17), py(12))
        c.line(px(9), py(16), px(17), py(16))
    elif kind == "percent":
        c.circle(px(8), py(8), 2 * s, stroke=1, fill=0)
        c.circle(px(16), py(16), 2 * s, stroke=1, fill=0)
        c.line(px(17.5), py(5.5), px(6.5), py(18.5))
    elif kind == "user":
        c.circle(px(12), py(8), 4 * s, stroke=1, fill=0)
        c.arc(px(5), py(22), px(19), py(10), 20, 140)
    else:
        c.circle(px(12), py(12), 8 * s, stroke=1, fill=0)
        c.line(px(12), py(7), px(12), py(13))
        c.circle(px(12), py(17), 0.9 * s, stroke=1, fill=1)
    c.restoreState()


def financial_condition_items(doc: dict, is_invoice: bool) -> list[tuple[str, str, str]]:
    terms = clean(doc.get("terms")) or STANDARD_PAYMENT_TERMS
    notes = clean(doc.get("notes"))
    if is_invoice:
        items = [
            ("payment", "RÈGLEMENT", terms),
        ]
    else:
        execution_delay = clean(doc.get("executionDelay"))
        items = [
            ("payment", "CONDITIONS DE PAIEMENT", terms),
        ]
        if execution_delay:
            items.append(("clock", "DÉLAI D'EXÉCUTION", execution_delay))
        items.extend([
            ("file", "PÉRIMÈTRE DU DEVIS", "Le devis couvre uniquement les prestations, quantités et conditions indiquées dans le présent document."),
        ])
    if notes:
        items.append(("note", "NOTE AU CLIENT", notes))
    return items


def official_condition_rows(doc: dict, w: float, is_invoice: bool) -> list:
    rows = []
    for icon, title, body in financial_condition_items(doc, is_invoice):
        rows.append(("heading", title, icon, 18))
        rows.extend(("body", line, "", 11) for line in wrap_paragraph_text(body, w - 52, "Helvetica", 8))
        rows.append(("space", "", "", 8))
    name = clean(doc.get("preparedByName"))
    if name:
        rows.append(("heading", "PRÉPARÉ PAR", "user", 18))
        contact = " - ".join(filter(None, [name, clean(doc.get("preparedByFunction"))]))
        rows.extend(("body", line, "", 11) for line in wrap_paragraph_text(contact, w - 52, "Helvetica", 8))
    return rows


def draw_official_conditions_box(c: canvas.Canvas, x: float, y: float, w: float, h: float, doc: dict, is_invoice: bool, rows=None) -> None:
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.roundRect(x, y - h, w, h, 5, stroke=1, fill=1)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(x + 12, y - 17, "CONDITIONS DE PAIEMENT" if is_invoice else "CONDITIONS DE L'OFFRE")
    c.setStrokeColor(RED)
    c.setLineWidth(0.8)
    c.line(x + 12, y - 22, x + 45, y - 22)
    row_y = y - 40
    for kind, text, icon, height in rows if rows is not None else official_condition_rows(doc, w, is_invoice):
        if kind == "heading":
            draw_financial_condition_icon(c, icon, x + 12, row_y + 3, 14)
        if kind != "space":
            c.setFillColor(INK)
            c.setFont("Helvetica-Bold" if kind == "heading" else "Helvetica", 8)
            c.drawString(x + 36, row_y, text)
        row_y -= height


def official_conditions_height(doc: dict, w: float, is_invoice: bool) -> float:
    return max(92, 48 + sum(row[3] for row in official_condition_rows(doc, w, is_invoice)))


def draw_official_signature_box(c: canvas.Canvas, x: float, y: float, w: float, h: float, title: str, subtitle: str) -> None:
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.roundRect(x, y - h, w, h, 4, stroke=1, fill=1)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8.2)
    c.drawString(x + 12, y - 17, title.upper())
    c.setFillColor(MUTED)
    c.setStrokeColor(colors.HexColor("#D1D5DB"))
    c.setLineWidth(0.8)
    c.line(x + 12, y - h + 24, x + w - 12, y - h + 24)
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 7.5)
    c.drawString(x + 12, y - h + 11, "Nom, date, signature et cachet")


def draw_official_preparer_contact_box(c: canvas.Canvas, x: float, y: float, w: float, h: float, doc: dict) -> None:
    prepared_name = clean(doc.get("preparedByName"))
    prepared_function = clean(doc.get("preparedByFunction"))
    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.7)
    c.roundRect(x, y - h, w, h, 4, stroke=1, fill=1)
    draw_financial_condition_icon(c, "user", x + 12, y - 17, 14)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 7.6)
    c.drawString(x + 36, y - 18, "VOTRE INTERLOCUTEUR SCR")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 8.2)
    draw_fit_text(c, f"Préparé par : {prepared_name or '-'}", x + 36, y - 36, w - 48, 8.2, "Helvetica-Bold", INK, min_size=6.4)
    if prepared_function:
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7)
        draw_fit_text(c, prepared_function, x + 36, y - 49, w - 48, 7, "Helvetica", MUTED, min_size=5.8)


def draw_footer_pictogram(c: canvas.Canvas, kind: str, cx: float, cy: float) -> None:
    c.saveState()
    c.setFillColor(RED)
    c.circle(cx, cy, 9, stroke=0, fill=1)
    c.setStrokeColor(WHITE)
    c.setFillColor(WHITE)
    c.setLineWidth(1.15)

    if kind == "fire":
        p = c.beginPath()
        p.moveTo(cx - 3.2, cy - 5.2)
        p.curveTo(cx - 8, cy - 0.8, cx - 1.4, cy + 3.1, cx - 1.0, cy + 6.1)
        p.curveTo(cx + 2.4, cy + 3.1, cx + 5.5, cy - 0.1, cx + 3.4, cy - 4.7)
        p.curveTo(cx + 1.7, cy - 7.3, cx - 1.4, cy - 7.6, cx - 3.2, cy - 5.2)
        c.drawPath(p, stroke=0, fill=1)
        c.setFillColor(RED)
        p = c.beginPath()
        p.moveTo(cx - 0.9, cy - 5.9)
        p.curveTo(cx - 3.2, cy - 3.0, cx + 0.7, cy - 1.2, cx + 0.3, cy + 2.4)
        p.curveTo(cx + 3.2, cy - 0.4, cx + 3.6, cy - 4.6, cx - 0.9, cy - 5.9)
        c.drawPath(p, stroke=0, fill=1)
    elif kind == "maintenance":
        c.line(cx - 4.8, cy - 4.8, cx + 4.7, cy + 4.7)
        c.line(cx - 4.4, cy + 4.4, cx + 4.4, cy - 4.4)
        c.circle(cx - 5.2, cy - 5.2, 1.4, stroke=1, fill=0)
        c.circle(cx + 5.0, cy + 5.0, 1.4, stroke=1, fill=0)
    elif kind == "audit":
        c.roundRect(cx - 5.4, cy - 5.8, 10.8, 11.6, 1.2, stroke=1, fill=0)
        c.line(cx - 2.8, cy + 2.1, cx + 3.2, cy + 2.1)
        c.line(cx - 2.8, cy - 1.0, cx + 3.2, cy - 1.0)
        c.line(cx - 2.8, cy - 4.1, cx + 1.3, cy - 4.1)
        c.line(cx - 3.5, cy + 5.8, cx + 3.5, cy + 5.8)
    elif kind == "reactivity":
        c.arc(cx - 5.7, cy - 5.7, cx + 5.7, cy + 5.7, 28, 258)
        c.line(cx - 5.5, cy - 1.4, cx - 6.8, cy - 3.1)
        c.line(cx + 5.5, cy - 1.4, cx + 6.8, cy - 3.1)
        c.line(cx - 2.7, cy - 1.3, cx + 0.7, cy - 1.3)
        c.circle(cx + 3.8, cy - 4.6, 1.1, stroke=1, fill=0)
    c.restoreState()


def draw_footer_service_strip(c: canvas.Canvas, margin: float, y: float) -> None:
    services = [
        ("fire", "SÉCURITÉ INCENDIE", "Extincteurs, RIA, détection"),
        ("maintenance", "MAINTENANCE", "Pompes, hydrants, réseaux"),
        ("audit", "AUDIT & CONSEIL", "Conformité, études, rapports"),
        ("reactivity", "RÉACTIVITÉ 24/7", "Intervention rapide"),
    ]
    width = PAGE_W - 2 * margin
    c.saveState()
    c.setFillColor(BLACK)
    c.roundRect(margin, y, width, 35, 3, stroke=0, fill=1)
    col_w = width / len(services)
    for index, (icon, title, subtitle) in enumerate(services):
        x = margin + index * col_w
        if index:
            c.setStrokeColor(colors.HexColor("#4B5563"))
            c.setLineWidth(0.35)
            c.line(x, y + 6, x, y + 29)
        draw_footer_pictogram(c, icon, x + 18, y + 17.5)
        c.setFillColor(WHITE)
        c.setFont("Helvetica-Bold", 6.8)
        c.drawString(x + 33, y + 21, title)
        c.setFont("Helvetica", 5.8)
        c.drawString(x + 33, y + 11, subtitle)
    c.restoreState()


def draw_official_footer(c: canvas.Canvas, page: int, number: str) -> None:
    margin = 34
    footer_image = load_cropped_footer_image(OFFICIAL_FOOTER_IMAGE)
    if footer_image:
        img_w, img_h = footer_image.getSize()
        footer_w = PAGE_W - 2 * margin
        footer_h = min(86, footer_w * img_h / img_w)
        c.drawImage(footer_image, margin, 22, footer_w, footer_h, preserveAspectRatio=False, mask="auto")
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 6.8)
        c.drawRightString(PAGE_W - margin, 10, f"Page {page}")
        return

    y = 62
    draw_footer_service_strip(c, margin, y + 45)
    c.setStrokeColor(RED)
    c.setLineWidth(0.9)
    c.line(margin, y + 36, PAGE_W - margin, y + 36)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 8.6)
    c.drawString(margin, y + 20, f"{COMPANY['legalName']} - {COMPANY['service']}")
    c.setFont("Helvetica", 7.4)
    c.drawString(margin, y + 7, "Agbalépédogan, Lomé - Togo")
    c.drawString(margin, y - 6, COMPANY["email"])
    c.drawString(margin, y - 19, COMPANY["website"])

    c.setFillColor(INK)
    c.setFont("Helvetica", 7.4)
    c.drawString(210, y + 7, COMPANY["phone"])

    c.setStrokeColor(LINE)
    c.line(405, y + 13, 405, y - 21)
    c.setFont("Helvetica", 7.4)
    c.drawString(430, y + 7, f"NIF : {COMPANY['nif']}")
    c.drawString(430, y - 6, f"RCCM : {COMPANY['rccm']}")
    c.setFillColor(INK)
    c.setFont("Helvetica", 7)
    c.drawRightString(PAGE_W - margin, 20, f"Page {page}")


def draw_official_mini_header(
    c: canvas.Canvas,
    doc: dict,
    number: str,
    kind: str,
    page: int,
    total_pages: int | None = None,
) -> float:
    margin = 34
    top_y = PAGE_H - 25
    line_y = PAGE_H - 49
    client_lines = wrap_text("Client : " + (clean(doc.get("client")) or "-"), 220, "Helvetica-Bold", 7.2)
    line_y = min(line_y, top_y - len(client_lines) * 9 - 6)
    page_text = f"Page {page}/{total_pages}" if total_pages else ""

    c.setFillColor(WHITE)
    c.rect(0, line_y - 3, PAGE_W, PAGE_H - line_y + 3, stroke=0, fill=1)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.4)
    c.drawString(margin, top_y, "SCR SARL")
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 7.2)
    c.drawString(margin + 52, top_y, "|")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.2)
    document_label = "Facture" if kind == "invoice" else "Devis"
    c.drawString(margin + 62, top_y, f"{document_label} n° {number}")
    c.setFillColor(MUTED)
    c.setFont("Helvetica", 7.2)
    c.drawString(margin + 175, top_y, "|")
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 7.2)
    for index, line in enumerate(client_lines):
        c.drawString(margin + 185, top_y - index * 9, line)
    if page_text:
        draw_fit_right(c, page_text, PAGE_W - margin, top_y, 70, 7.2, "Helvetica-Bold", INK, min_size=6.2)
    c.setStrokeColor(RED)
    c.setLineWidth(0.8)
    c.line(margin, line_y, PAGE_W - margin, line_y)
    return line_y - 24


class FinancialPdfCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []
        self._scr_mini_header_pages: dict[int, tuple[dict, str, str]] = {}

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        self._saved_page_states.append(dict(self.__dict__))
        total_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            overlay = self._scr_mini_header_pages.get(self._pageNumber)
            if overlay:
                doc, number, kind = overlay
                draw_official_mini_header(self, doc, number, kind, self._pageNumber, total_pages)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)


def draw_official_financial_document(c: canvas.Canvas, payload: dict, logo, kind: str) -> None:
    doc = payload.get("document") or payload
    is_invoice = kind == "invoice"
    title = "FACTURE" if is_invoice else "DEVIS"
    number = clean(doc.get("invoiceNumber") if is_invoice else doc.get("quoteNumber")) or "-"
    c.setTitle(f"{title} {number}")

    def start_continuation_page() -> float:
        if hasattr(c, "_scr_mini_header_pages"):
            c._scr_mini_header_pages[page] = (doc, number, kind)
        page_y = draw_official_mini_header(c, doc, number, kind, page)
        draw_official_footer(c, page, number)
        return page_y

    page = c.getPageNumber()
    def next_sheet():
        nonlocal page
        c.showPage()
        page += 1
        return start_continuation_page()

    y = draw_official_financial_header(c, logo, kind, doc)
    draw_official_footer(c, page, number)
    y = draw_official_subject_block(c, doc, kind, y, next_sheet)
    y = draw_official_client_strip(c, doc, y, next_sheet)

    margin = 34
    widths = [28, 270, 42, 38, 72, 77]
    total_w = 168
    total_x = PAGE_W - margin - total_w
    conditions_w = total_x - margin - 18
    totals_h = (82 if not is_invoice else 128) + 22 * len(discount_summary_rows(doc))
    condition_h = official_conditions_height(doc, conditions_w, is_invoice)
    signature_h = 90
    bottom_blocks_h = max(totals_h, condition_h) if is_invoice else max(condition_h, totals_h + 18 + signature_h)
    draw_official_table_header(c, margin, y, widths)
    y -= 23
    lines = doc.get("lines") or []
    # Avoid a lone article on the next page without moving rows for the totals.
    client_header_lines = wrap_text("Client : " + (clean(doc.get("client")) or "-"), 220, "Helvetica-Bold", 7.2)
    continuation_top = min(PAGE_H - 49, PAGE_H - 25 - len(client_header_lines) * 9 - 6) - 47
    continuation_room = continuation_top - OFFICIAL_FOOTER_RESERVED
    closing_start, closing_height = None, 0
    for count in range(min(2, max(0, len(lines) - 1)), 0, -1):
        group_height = sum(official_line_height(item, widths) for item in lines[-count:])
        if group_height <= continuation_room:
            closing_start, closing_height = len(lines) - count, group_height
            break
    for index, line in enumerate(lines):
        needed = official_line_height(line, widths)
        if index == closing_start:
            needed = closing_height
        if y - needed < OFFICIAL_FOOTER_RESERVED and needed <= PAGE_H - 96 - OFFICIAL_FOOTER_RESERVED:
            c.showPage()
            page += 1
            y = start_continuation_page()
            draw_official_table_header(c, margin, y, widths)
            y -= 23
        remaining = description_rows(line, widths[1] - 16) or [[]]
        continuation = False
        while remaining:
            capacity = int((y - OFFICIAL_FOOTER_RESERVED - 14) // 12)
            if capacity < 1 or y - 26 < OFFICIAL_FOOTER_RESERVED:
                c.showPage()
                page += 1
                y = start_continuation_page()
                draw_official_table_header(c, margin, y, widths)
                y -= 23
                continue
            fragment, remaining = remaining[:capacity], remaining[capacity:]
            y -= draw_official_line_item(c, margin, y, widths, line, index, fragment, continuation)
            continuation = True

    y -= 24
    top_y = y
    if y - min(bottom_blocks_h, 110) < OFFICIAL_FOOTER_RESERVED:
        c.showPage()
        page += 1
        y = start_continuation_page()
        top_y = y

    rows = official_condition_rows(doc, conditions_w, is_invoice)
    closing_h = totals_h if is_invoice else totals_h + 18 + signature_h
    wide_conditions = max(condition_h, closing_h) > top_y - OFFICIAL_FOOTER_RESERVED
    if wide_conditions:
        conditions_w = PAGE_W - 2 * margin
        rows = official_condition_rows(doc, conditions_w, is_invoice)
        closing_h = max(totals_h, signature_h if not is_invoice else 0)
    while True:
        condition_h = max(92, 48 + sum(row[3] for row in rows))
        available = top_y - OFFICIAL_FOOTER_RESERVED
        needed = condition_h + 18 + closing_h if wide_conditions else max(condition_h, closing_h)
        if needed <= available:
            draw_official_conditions_box(c, margin, top_y, conditions_w, condition_h, doc, is_invoice, rows)
            if wide_conditions:
                top_y -= condition_h + 18
            break
        if available >= 110:
            used, count = 48, 0
            for row in rows:
                required = row[3] + (11 if row[0] == "heading" else 0)
                if used + required > available:
                    break
                used += row[3]
                count += 1
            # Keep a little condition content with the final totals/signature.
            if count == len(rows):
                count = max(0, count - 2)
            if count and rows[count - 1][0] == "heading":
                count -= 1
            used = 48 + sum(row[3] for row in rows[:count])
            if count:
                draw_official_conditions_box(c, margin, top_y, conditions_w, used, doc, is_invoice, rows[:count])
                rows = rows[count:]
        c.showPage()
        page += 1
        top_y = start_continuation_page()

    c.setStrokeColor(LINE)
    c.setFillColor(WHITE)
    c.roundRect(total_x, top_y - totals_h, total_w, totals_h, 4, stroke=1, fill=1)
    total_rows = discount_summary_rows(doc) + [
        ("Total HT", money(doc.get("subtotal"))),
        (tax_label(doc.get("taxRate")), money(doc.get("tax"))),
        ("Total TTC", money(doc.get("total"))),
    ]
    if is_invoice:
        total_rows.append(("Payé", money(doc.get("paidAmount"))))
        total_rows.append(("Solde", money(doc.get("balance"))))
    row_y = top_y - 20
    for label, value in total_rows:
        is_total = label in {"Total TTC", "Solde"}
        if is_total:
            c.setFillColor(RED)
            c.rect(total_x, row_y - 11, total_w, 22, stroke=0, fill=1)
            c.setFillColor(WHITE)
        else:
            c.setFillColor(INK)
        font = "Helvetica-Bold" if is_total else "Helvetica"
        width = stringWidth(label, font, 9) + stringWidth(value, "Helvetica-Bold", 9)
        size = min(9, 9 * (total_w - 32) / max(width, 1))
        c.setFont(font, size)
        c.drawString(total_x + 12, row_y - 3, label)
        c.setFont("Helvetica-Bold", size)
        c.drawRightString(total_x + total_w - 12, row_y - 3, value)
        row_y -= 24 if is_total else 22

    if not is_invoice:
        sig_y = top_y if wide_conditions else top_y - totals_h - 18
        draw_official_signature_box(
            c,
            margin if wide_conditions else total_x,
            sig_y,
            250 if wide_conditions else total_w,
            signature_h,
            "Bon pour accord client",
            "Nom, qualité et signature du client",
        )


def draw_document(c: canvas.Canvas, payload: dict, logo, wordmark, kind: str) -> None:
    draw_official_financial_document(c, payload, logo, kind)
    return

    doc = payload.get("document") or payload
    template = clean(doc.get("pdfTemplate") or payload.get("template") or "standard")
    if template not in {"standard", "institutionnel", "services"}:
        template = "standard"
    is_invoice = kind == "invoice"
    number = clean(doc.get("invoiceNumber") if is_invoice else doc.get("quoteNumber"))
    title = "FACTURE" if is_invoice else "DEVIS"
    date_label = "Date facture" if is_invoice else "Date devis"
    display_date = clean(doc.get("issueDate") if is_invoice else doc.get("quoteDate"))

    c.setTitle(f"{title} {number}")
    draw_top_brand(c, logo, wordmark, kind, doc, template)
    page = 1
    draw_footer(c, page, template, number)

    y = PAGE_H - (142 if template != "standard" else 128)
    c.setFont("Helvetica-Bold", 8)
    c.setFillColor(RED)
    c.drawString(34, y, "DOCUMENT COMMERCIAL" if not is_invoice else "DOCUMENT COMPTABLE")
    c.setFont("Helvetica-Bold", 23)
    c.setFillColor(INK)
    c.drawString(34, y - 28, title)
    c.setFont("Helvetica-Bold", 9)
    c.setFillColor(RED)
    c.drawString(34, y - 44, number or "-")

    c.setFillColor(SOFT_RED)
    c.roundRect(PAGE_W - 196, y - 52, 162, 46, 8, fill=1, stroke=0)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(PAGE_W - 182, y - 22, date_label.upper())
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(PAGE_W - 182, y - 39, date_fr(display_date))
    y -= 72

    left_w = 254
    right_w = PAGE_W - 68 - left_w - 14
    client_rows = [
        ("Client", clean(doc.get("client")) or "-"),
        ("Email", clean(doc.get("contactEmail")) or "-"),
        ("Site / adresse", clean(doc.get("siteAddress")) or "-"),
    ]
    document_rows = [
        ("Statut", clean(doc.get("status")) or "-"),
        (date_label, date_fr(display_date)),
        ("Échéance" if is_invoice else "Validité", date_fr(doc.get("dueDate") if is_invoice else doc.get("validUntil"))),
        ("Source devis" if is_invoice else "Délai", clean(doc.get("quoteId") if is_invoice else doc.get("executionDelay")) or "-"),
    ]
    info_box(c, 34, y, left_w, 92, "Client", client_rows)
    info_box(c, 34 + left_w + 14, y, right_w, 92, "Informations", document_rows)
    y -= 108

    c.setFillColor(WHITE)
    c.setStrokeColor(LINE)
    c.roundRect(34, y - 48, PAGE_W - 68, 48, 6, fill=1, stroke=1)
    c.setFillColor(RED)
    c.rect(34, y - 48, 4, 48, stroke=0, fill=1)
    draw_wrapped(
        c,
        clean(doc.get("subject")) or ("Facture sécurité incendie" if is_invoice else "Devis sécurité incendie"),
        48,
        y - 23,
        PAGE_W - 100,
        10.2,
        12,
        font="Helvetica-Bold",
        color=INK,
        max_lines=2,
    )
    y -= 64

    widths = [28, 216, 36, 46, 70, 63, 72]
    draw_table_header(c, 34, y, widths)
    y -= 22
    lines = doc.get("lines") or []
    for idx, line in enumerate(lines):
        needed = max(32, len(wrap_text(clean(line.get("description")), widths[1] - 12, "Helvetica-Bold", 8.2, 3)) * 10 + 16)
        footer_space = 92 if template == "services" else 132
        if y - needed < footer_space:
            page += 1
            y = new_page(c, logo, wordmark, kind, doc, template, page, number)
            draw_table_header(c, 34, y, widths)
            y -= 22
        y -= draw_line_item(c, 34, y, widths, line, idx)

    y -= 18
    totals_h = (116 if is_invoice else 82) + 17 * len(discount_summary_rows(doc))
    if y - totals_h < (92 if template == "services" else 122):
        page += 1
        y = new_page(c, logo, wordmark, kind, doc, template, page, number)

    total_x = PAGE_W - 220
    c.setFillColor(SOFT)
    c.setStrokeColor(LINE)
    c.roundRect(total_x, y - totals_h, 186, totals_h, 6, fill=1, stroke=1)
    total_rows = discount_summary_rows(doc) + [
        ("Total HT", money(doc.get("subtotal"))),
        (tax_label(doc.get("taxRate")), money(doc.get("tax"))),
        ("Total TTC", money(doc.get("total"))),
    ]
    if is_invoice:
        total_rows.append(("Montant payé", money(doc.get("paidAmount"))))
        total_rows.append(("Solde restant", money(doc.get("balance"))))
    row_y = y - 21
    for label, value in total_rows:
        is_total = label in {"Total TTC", "Solde restant"}
        if is_total:
            c.setFillColor(RED)
            c.roundRect(total_x + 8, row_y - 8, 170, 20, 5, fill=1, stroke=0)
            c.setFillColor(WHITE)
        else:
            c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold" if is_total else "Helvetica", 8.5)
        c.drawString(total_x + 16, row_y, label)
        c.setFont("Helvetica-Bold", 9.2 if is_total else 8.4)
        c.drawRightString(total_x + 170, row_y, value)
        row_y -= 19 if is_total else 17

    notes_w = total_x - 46
    terms = clean(doc.get("terms")) or STANDARD_PAYMENT_TERMS
    notes = clean(doc.get("notes"))
    c.setStrokeColor(LINE)
    c.setFillColor(WHITE)
    c.roundRect(34, y - totals_h, notes_w, totals_h, 6, fill=1, stroke=1)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(46, y - 20, "CONDITIONS")
    draw_wrapped(c, terms, 46, y - 38, notes_w - 24, 8, 10, color=INK, max_lines=4)
    if notes:
        c.setFillColor(RED)
        c.setFont("Helvetica-Bold", 8)
        c.drawString(46, y - 82, "OBSERVATIONS")
        draw_wrapped(c, notes, 46, y - 99, notes_w - 24, 7.3, 8.5, color=INK, max_lines=2)
    y -= totals_h + 24

    signature_h = 52
    if not is_invoice:
        if y - signature_h < (92 if template == "services" else 72):
            page += 1
            y = new_page(c, logo, wordmark, kind, doc, template, page, number)
        sig_w = 186
        x = PAGE_W - 34 - sig_w
        c.setStrokeColor(LINE)
        c.setFillColor(WHITE)
        c.roundRect(x, y - signature_h, sig_w, signature_h, 6, fill=1, stroke=1)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 8.5)
        c.drawString(x + 12, y - 20, "BON POUR ACCORD CLIENT")
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7.3)
        c.drawString(x + 12, y - 34, "Nom, qualité, signature et cachet")
        c.line(x + 12, y - 44, x + sig_w - 12, y - 44)


def main() -> None:
    args = parse_args()
    payload = json.loads(Path(args.input).read_text(encoding="utf-8"))
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    logo = load_image(args.logo)
    wordmark = load_image(args.wordmark)
    c = FinancialPdfCanvas(str(output), pagesize=A4)
    doc = payload.get('document', {})
    variants = doc.get('variantTotals', []) if args.kind == 'quote' else []
    if variants:
        for index, variant in enumerate(variants):
            if index:
                c.showPage()
            name = variant['name']
            choice = 'Variante retenue.' if doc.get('selectedVariant') == name else ''
            section = {**doc, **variant,
                       'lines': [line for line in doc['lines'] if not line.get('variant') or line.get('variant') == name],
                       'subject': f"{doc.get('subject', '')} - {name}",
                       'notes': '\n'.join(filter(None, ['Propositions alternatives, non cumulatives. Une seule variante est à retenir.', choice, variant.get('notes', doc.get('notes', ''))]))}
            draw_document(c, {**payload, 'document': section}, logo, wordmark, args.kind)
    else:
        draw_document(c, payload, logo, wordmark, args.kind)
    c.save()
    print(output)


if __name__ == "__main__":
    main()
