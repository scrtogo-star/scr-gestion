#!/usr/bin/env python3
import argparse
import json
from pathlib import Path

from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.lib.utils import ImageReader


PAGE_WIDTH, PAGE_HEIGHT = letter
LABEL_WIDTH = 4 * inch
LABEL_HEIGHT = 2 * inch
LEFT_MARGIN = 0.18 * inch
TOP_MARGIN = 0.5 * inch
HORIZONTAL_GAP = 0.14 * inch
ROWS = 5
COLS = 2
RED = HexColor("#C62828")
DARK = HexColor("#171717")
MUTED = HexColor("#5F6673")
LIGHT = HexColor("#F6F7F9")
LINE = HexColor("#D7DBE2")


def clean(value, fallback=""):
  return str(value or fallback).strip()


def fit_text(c, text, x, y, max_width, font_name, max_size, min_size=5, color=black):
  text = clean(text)
  size = max_size
  while size > min_size and c.stringWidth(text, font_name, size) > max_width:
    size -= 0.5
  c.setFillColor(color)
  c.setFont(font_name, size)
  c.drawString(x, y, text)
  return size


def draw_centered(c, text, x, y, width, font_name, size, color=black):
  text = clean(text)
  c.setFillColor(color)
  c.setFont(font_name, size)
  c.drawCentredString(x + width / 2, y, text)


def draw_qr(c, value, x, y, size):
  widget = qr.QrCodeWidget(value)
  bounds = widget.getBounds()
  width = bounds[2] - bounds[0]
  height = bounds[3] - bounds[1]
  drawing = Drawing(size, size, transform=[size / width, 0, 0, size / height, 0, 0])
  drawing.add(widget)
  renderPDF.draw(drawing, c, x, y)


def draw_image_fit(c, image_path, x, y, max_width, max_height, anchor="w"):
  image = ImageReader(image_path)
  iw, ih = image.getSize()
  scale = min(max_width / iw, max_height / ih)
  w = iw * scale
  h = ih * scale
  if anchor == "c":
    image_x = x + (max_width - w) / 2
  else:
    image_x = x
  c.drawImage(image, image_x, y + (max_height - h) / 2, width=w, height=h, mask="auto")


def draw_logo(c, logo_path, wordmark_path, x, y, max_width, max_height):
  shield_ok = logo_path and Path(logo_path).exists()
  wordmark_ok = wordmark_path and Path(wordmark_path).exists()
  if not shield_ok and not wordmark_ok:
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 15)
    c.drawString(x, y + max_height - 13, "SCR")
    c.setFillColor(DARK)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(x, y + max_height - 23, "SECURITE INCENDIE")
    return
  shield_w = max_height * 0.62
  if shield_ok:
    draw_image_fit(c, logo_path, x, y + max_height * 0.14, shield_w, max_height * 0.68)
  if wordmark_ok:
    draw_image_fit(c, wordmark_path, x + shield_w + 0.05 * inch, y + max_height * 0.2, max_width - shield_w - 0.05 * inch, max_height * 0.56)


def draw_label(c, asset, x, y, logo_path, wordmark_path):
  pad = 0.115 * inch
  c.saveState()
  c.setStrokeColor(LINE)
  c.setLineWidth(0.35)
  c.roundRect(x + 1, y + 1, LABEL_WIDTH - 2, LABEL_HEIGHT - 2, 7, stroke=1, fill=0)

  header_h = 0.38 * inch
  code_h = 0.31 * inch
  qr_size = 0.98 * inch
  left_x = x + pad
  top_y = y + LABEL_HEIGHT - pad

  draw_logo(c, logo_path, wordmark_path, left_x, top_y - header_h + 0.02 * inch, 1.38 * inch, header_h)
  equipment_type = clean(asset.get("equipmentType"), "EQUIPEMENT").upper()
  c.setFillColor(DARK)
  c.setFont("Helvetica-Bold", 9)
  c.drawRightString(x + LABEL_WIDTH - pad, top_y - 0.12 * inch, equipment_type)
  capacity = clean(asset.get("capacity"))
  c.setFillColor(DARK if capacity else MUTED)
  c.setFont("Helvetica-Bold" if capacity else "Helvetica", 8 if capacity else 5.7)
  c.drawRightString(x + LABEL_WIDTH - pad, top_y - 0.26 * inch,
                    "CAPACITÉ : " + capacity if capacity else "DOSSIER DE VIE NUMÉRIQUE")

  code_y = y + LABEL_HEIGHT - header_h - code_h - 0.03 * inch
  c.setFillColor(RED)
  c.roundRect(x + pad, code_y, LABEL_WIDTH - 2 * pad, code_h, 4, stroke=0, fill=1)
  code = clean(asset.get("assetCode"), "CODE-EQUIPEMENT")
  site_name = clean(asset.get("siteAddress"))
  sector_name = clean(asset.get("sectorName") or asset.get("sector") or asset.get("zone"))
  site_sector = " - ".join([part for part in [site_name, sector_name] if part])
  c.setFillColor(white)
  c.setFont("Helvetica-Bold", 13)
  if c.stringWidth(code, "Helvetica-Bold", 13) > LABEL_WIDTH - 2 * pad - 0.08 * inch:
    fit_text(c, code, x + pad + 0.05 * inch, code_y + 0.105 * inch, LABEL_WIDTH - 2 * pad - 0.1 * inch, "Helvetica-Bold", 12, 7, white)
  else:
    c.drawCentredString(x + LABEL_WIDTH / 2, code_y + 0.105 * inch, code)

  body_top = code_y - 0.09 * inch
  qr_x = x + LABEL_WIDTH - pad - qr_size
  qr_y = y + 0.23 * inch
  c.setFillColor(white)
  c.rect(qr_x - 0.03 * inch, qr_y - 0.03 * inch, qr_size + 0.06 * inch, qr_size + 0.06 * inch, stroke=0, fill=1)
  draw_qr(c, clean(asset.get("qrUrl"), code), qr_x, qr_y, qr_size)

  text_x = left_x
  text_w = qr_x - text_x - 0.12 * inch
  c.setFont("Helvetica-Bold", 8)
  c.setFillColor(DARK)
  c.drawString(text_x, body_top - 0.02 * inch, "CLIENT")
  fit_text(c, clean(asset.get("clientName")).upper(), text_x, body_top - 0.18 * inch, text_w, "Helvetica-Bold", 9, 5.5, DARK)
  c.setFont("Helvetica-Bold", 8)
  c.drawString(text_x, body_top - 0.40 * inch, "SITE / SECTEUR")
  fit_text(c, clean(site_sector, "-").upper(), text_x, body_top - 0.56 * inch, text_w, "Helvetica-Bold", 8.5, 5.2, DARK)

  location = clean(asset.get("location"))
  if location:
    c.setFillColor(MUTED)
    c.setFont("Helvetica-Bold", 7)
    c.drawString(text_x, y + 0.43 * inch, "EMPLACEMENT")
    fit_text(c, location, text_x, y + 0.23 * inch, text_w, "Helvetica-Bold", 11, 6, DARK)
  else:
    c.setFillColor(LIGHT)
    c.roundRect(text_x, y + 0.26 * inch, text_w, 0.30 * inch, 5, stroke=0, fill=1)
    draw_centered(c, "SCANNER L'ÉQUIPEMENT", text_x, y + 0.445 * inch, text_w, "Helvetica-Bold", 7.2, RED)
    draw_centered(c, "ACCÉDEZ AU DOSSIER DE VIE NUMÉRIQUE", text_x, y + 0.33 * inch, text_w, "Helvetica-Bold", 5.2, MUTED)
  c.restoreState()


def draw_sheet(c, assets, logo_path, wordmark_path):
  for index, asset in enumerate(assets):
    col = index % COLS
    row = index // COLS
    x = LEFT_MARGIN + col * (LABEL_WIDTH + HORIZONTAL_GAP)
    y = PAGE_HEIGHT - TOP_MARGIN - LABEL_HEIGHT - row * LABEL_HEIGHT
    draw_label(c, asset, x, y, logo_path, wordmark_path)


def main():
  parser = argparse.ArgumentParser()
  parser.add_argument("--input", required=True)
  parser.add_argument("--output", required=True)
  parser.add_argument("--logo", default="")
  parser.add_argument("--wordmark", default="")
  args = parser.parse_args()
  data = json.loads(Path(args.input).read_text(encoding="utf-8"))
  assets = data.get("assets", [])
  output = Path(args.output)
  output.parent.mkdir(parents=True, exist_ok=True)
  c = canvas.Canvas(str(output), pagesize=letter)
  for start in range(0, len(assets), 10):
    if start:
      c.showPage()
    draw_sheet(c, assets[start:start + 10], args.logo, args.wordmark)
  c.save()


if __name__ == "__main__":
  main()
