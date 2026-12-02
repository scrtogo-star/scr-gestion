#!/usr/bin/env python3
from __future__ import annotations

import argparse
import base64
import json
from datetime import datetime
from io import BytesIO
from pathlib import Path

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "demo" / "rapport-intervention-safety-hub-demo.pdf"
ASSETS = ROOT / "public" / "assets"

PAGE_W, PAGE_H = A4
MARGIN = 28
RED = colors.HexColor("#C8102E")
NAVY = colors.HexColor("#101820")
INK = colors.HexColor("#1F2937")
MUTED = colors.HexColor("#6B7280")
LINE = colors.HexColor("#E5E7EB")
SOFT = colors.HexColor("#F8F9FA")
SOFTER = colors.HexColor("#F9FAFB")
GREEN = colors.HexColor("#16A34A")
ORANGE = colors.HexColor("#F59E0B")
AMBER_BG = colors.HexColor("#FFFBEB")
GREEN_BG = colors.HexColor("#ECFDF5")
RED_BG = colors.HexColor("#FDF2F2")
ORANGE_BG = colors.HexColor("#FFF7ED")


REPORT = {
    "number": "RPT-DEMO-2026-000123",
    "date": "06/05/2026",
    "generated": "07/05/2026 08:30",
    "client_ref": "DEMO-AGL-LOM-2026-05-06",
    "client": "CLIENT DEMO - AGL TOGO",
    "site": "Terminal à Conteneurs de Lomé",
    "address": "Zone Portuaire, Lomé - Togo",
    "type": "Maintenance préventive",
    "technicians": "Evariste MOUVI",
    "time": "08h30 - 12h45",
    "vehicle": "Véhicule SCR - Duster Pickup",
    "weather": "Ensoleillé - 30 C",
    "status": "INTERVENTION TERMINÉE",
    "verify_url": "https://app.scrtogo.com/reports/demo",
    "demo": True,
    "technician_signature": "",
    "client_signature": "",
    "recommendations": "",
    "summary_status": "",
    "variant": "client-complete",
    "photos": [],
    "summary": (
        "Contrôle, vérification et maintenance des équipements de lutte contre l'incendie. "
        "Les contrôles ont porté sur l'état général, l'accessibilité, la signalisation, "
        "la pression, les organes de sécurité et la traçabilité numérique des équipements."
    ),
}


EQUIPMENT_SUMMARY = [
    ("Extincteurs", 150, "extinguisher"),
    ("RIA", 20, "hose"),
    ("Hydrants", 10, "hydrant"),
    ("Détecteurs / Alarmes", 15, "alarm"),
    ("BAES / Éclairage", 5, "exit"),
]


EQUIPMENTS = []
ANOMALIES = []


def build_demo_equipment() -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    zones = ["Atelier", "Magasin", "Production", "Administration", "Local électrique", "Entrepôt", "Quai", "Parking"]
    specs = [
        ("EXT", "Extincteur ABC 9 kg", 150, "extinguisher"),
        ("RIA", "RIA DN33", 20, "hose"),
        ("HYD", "Hydrant", 10, "hydrant"),
        ("DET", "Détecteur incendie", 15, "alarm"),
        ("BAES", "Bloc BAES", 5, "exit"),
    ]
    for prefix, label, count, icon in specs:
        for index in range(1, count + 1):
            code = f"{prefix}-{index:03d}"
            status = "Conforme"
            observation = "-"
            action = "Contrôle réalisé"
            priority = ""
            if code in {"RIA-014", "EXT-087", "DET-021"}:
                status = "Action corrective"
                observation = {
                    "RIA-014": "Manomètre à remplacer",
                    "EXT-087": "Flexible usé",
                    "DET-021": "Vérification technique requise",
                }[code]
                action = {
                    "RIA-014": "Remplacer manomètre",
                    "EXT-087": "Remplacer flexible",
                    "DET-021": "Contrôle technique SSI",
                }[code]
                priority = "Haute"
            elif code in {"EXT-024", "EXT-031", "EXT-052", "EXT-074", "EXT-105", "EXT-126", "RIA-004", "HYD-006", "BAES-003"}:
                status = "À surveiller"
                observation = "Recontrôle recommandé"
                action = "Programmer maintenance"
                priority = "Moyenne"
            zone = zones[(index - 1) % len(zones)]
            rows.append({
                "code": code,
                "qr": f"QR-{code}",
                "type": label,
                "location": f"{zone} - Zone {(index - 1) % 6 + 1}",
                "model": "SCR DEMO",
                "status": status,
                "intervention": action if status != "Conforme" else "Contrôle visuel et fonctionnel OK",
                "observation": observation,
                "next_due": "06/11/2026",
                "priority": priority,
                "icon": icon,
            })
    return rows


EQUIPMENTS = build_demo_equipment()
ANOMALIES = [item for item in EQUIPMENTS if item["status"] != "Conforme"]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Générateur PDF SCR - rapport d'intervention")
    parser.add_argument("--input", help="Fichier JSON contenant le rapport réel")
    parser.add_argument("--output", default=str(OUTPUT), help="Fichier PDF de sortie")
    return parser.parse_args()


def load_payload(input_path: str | None) -> None:
    if not input_path:
        return
    payload = json.loads(Path(input_path).read_text(encoding="utf-8"))
    report = payload.get("report") or {}
    REPORT.update({
        "number": report.get("number") or "RPT-SCR",
        "date": report.get("date") or "-",
        "generated": report.get("generated") or datetime.now().strftime("%d/%m/%Y %H:%M"),
        "client_ref": report.get("client_ref") or report.get("number") or "-",
        "client": report.get("client") or "-",
        "site": report.get("site") or "-",
        "address": report.get("address") or "-",
        "type": report.get("type") or "Intervention sécurité incendie",
        "technicians": report.get("technicians") or "-",
        "time": report.get("time") or "-",
        "vehicle": report.get("vehicle") or "-",
        "weather": report.get("weather") or "-",
        "status": report.get("status") or "INTERVENTION TERMINÉE",
        "summary": report.get("summary") or "-",
        "verify_url": report.get("verify_url") or "https://app.scrtogo.com",
        "demo": bool(report.get("demo", False)),
        "technician_signature": report.get("technician_signature") or "",
        "client_signature": report.get("client_signature") or "",
        "client_validation_note": report.get("client_validation_note") or "",
        "audience": report.get("audience") or "internal",
        "variant": report.get("variant") or "client-complete",
        "recommendations": report.get("recommendations") or "",
        "pressure_survey": report.get("pressure_survey"),
        "conclusion": report.get("conclusion") or "",
        "observations": report.get("observations") or "",
        "summary_status": report.get("summary_status") or "",
        "photos": report.get("photos") or [],
        "photo_appendix": report.get("photo_appendix") or [],
        "corrective_photos": report.get("corrective_photos") or [],
        "period": report.get("period") or report.get("date") or "-",
        "validation_status": report.get("validation_status") or "Brouillon",
        "technical_validator": report.get("technical_validator") or "",
        "technical_validation_date": report.get("technical_validation_date") or "",
        "template": report.get("template") or "current",
        "include_photo_appendix": report.get("include_photo_appendix", report.get("variant") in ("internal", "client-photos")),
    })
    global EQUIPMENTS, ANOMALIES, EQUIPMENT_SUMMARY
    EQUIPMENTS = payload.get("equipments") or []
    ANOMALIES = payload.get("anomalies") if isinstance(payload.get("anomalies"), list) else [item for item in EQUIPMENTS if item.get("status") in ("Action corrective", "À surveiller", "Non retrouvé")]
    EQUIPMENT_SUMMARY = payload.get("equipment_summary") or build_equipment_summary(EQUIPMENTS)


def equipment_icon_for_label(label: str) -> str:
    text = (label or "").lower()
    if "ria" in text or "robinet" in text or "tuyau" in text:
        return "hose"
    if "hydrant" in text or "poteau" in text or "bouche" in text:
        return "hydrant"
    if "detect" in text or "détect" in text or "alarme" in text or "ssi" in text:
        return "alarm"
    if "baes" in text or "eclairage" in text or "éclairage" in text:
        return "exit"
    return "extinguisher"


def build_equipment_summary(items: list[dict[str, str]]) -> list[tuple[str, int, str]]:
    order = [
        ("Extincteurs", ["extincteur"]),
        ("RIA", ["ria", "robinet"]),
        ("Hydrants", ["hydrant", "poteau", "bouche"]),
        ("Détecteurs / Alarmes", ["detect", "détect", "alarme", "ssi"]),
        ("BAES / Éclairage", ["baes", "eclairage", "éclairage"]),
    ]
    counts = {label: 0 for label, _ in order}
    for item in items:
        text = f"{item.get('type', '')} {item.get('category', '')}".lower()
        matched = False
        for label, terms in order:
            if any(term in text for term in terms):
                counts[label] += 1
                matched = True
                break
        if not matched:
            counts.setdefault("Autres équipements", 0)
            counts["Autres équipements"] += 1
    summary = [(label, count, equipment_icon_for_label(label)) for label, count in counts.items() if count]
    return summary or [("Équipements", 0, "extinguisher")]


def equipment_stats() -> dict[str, int]:
    total = len(EQUIPMENTS)
    corrective = sum(1 for item in EQUIPMENTS if item.get("status") == "Action corrective")
    watch = sum(1 for item in EQUIPMENTS if item.get("status") == "À surveiller")
    conform = sum(1 for item in EQUIPMENTS if item.get("status") == "Conforme")
    return {"total": total, "conform": conform, "watch": watch, "corrective": corrective}


def main() -> None:
    args = parse_args()
    load_payload(args.input)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    from professional_report import build_report
    build_report(output, REPORT, EQUIPMENTS, ANOMALIES, ASSETS)
    print(output)


def draw_page_one(c: canvas.Canvas, total_pages: int) -> None:
    prepare_page(c)
    draw_header(c, 1, total_pages=total_pages)
    draw_demo_watermark(c)
    y = PAGE_H - 140
    draw_hero(c, y)
    y -= 112
    y -= draw_client_intervention(c, y) + 16
    draw_status_and_summary(c, y)
    y -= 104
    draw_equipment_summary(c, y)
    y -= 96
    draw_executive_figures(c, y)
    draw_footer(c, 1, total_pages)


def draw_page_two(c: canvas.Canvas, total_pages: int) -> None:
    prepare_page(c)
    draw_header(c, 2, compact=True, total_pages=total_pages)
    draw_demo_watermark(c)
    y = PAGE_H - 112
    section_title(c, MARGIN, y, "ANOMALIES ET ACTIONS PRIORITAIRES", "Équipements non conformes ou à surveiller")
    y -= 24
    draw_priority_table(c, y, ANOMALIES)
    draw_footer(c, 2, total_pages)


def draw_page_three(c: canvas.Canvas, total_pages: int) -> None:
    prepare_page(c)
    draw_header(c, 3, compact=True, total_pages=total_pages)
    draw_demo_watermark(c)
    y = PAGE_H - 112
    section_title(c, MARGIN, y, "CONCLUSION, RECOMMANDATIONS ET VALIDATION", "Synthèse avant annexe détaillée")
    y -= 34
    y = draw_conclusion_cards(c, y)
    y -= 18
    section_title(c, MARGIN, y, "PHOTOS SIGNIFICATIVES", "Seules les photos utiles au suivi des anomalies sont intégrées au PDF")
    y -= 30
    draw_photo_placeholders(c, y)
    y -= 118
    draw_validation_block(c, y)
    draw_footer(c, 3, total_pages)


def draw_header(c: canvas.Canvas, page: int, compact: bool = False, total_pages: int = 3) -> None:
    height = 76 if compact else 104
    c.setFillColor(colors.white)
    c.rect(0, PAGE_H - height, PAGE_W, height, fill=1, stroke=0)
    logo = ASSETS / "1.scr-logo-officiel.webp"
    logo_width = 132 if compact else 174
    logo_height = 62 if compact else 82
    draw_image(c, logo, MARGIN, PAGE_H - height + (height - logo_height) / 2,
               logo_width, logo_height, fit="contain")

    if not compact:
        x = PAGE_W - 360
        meta = [
            ("RAPPORT N°", REPORT["number"]),
            ("DATE D'INTERVENTION", REPORT["date"]),
            ("DATE DE GÉNÉRATION", REPORT["generated"]),
            ("RÉFÉRENCE CLIENT", REPORT["client_ref"]),
        ]
        c.setFont("Helvetica-Bold", 7.5)
        for i, (label, value) in enumerate(meta):
            yy = PAGE_H - 28 - i * 15
            c.setFillColor(INK)
            c.drawString(x, yy, label)
            c.setFillColor(INK)
            c.drawString(x + 93, yy, value)
        draw_qr(c, PAGE_W - 74, PAGE_H - 72, 46, REPORT["verify_url"])
        c.setFont("Helvetica", 6.5)
        c.setFillColor(MUTED)
        c.drawCentredString(PAGE_W - 51, PAGE_H - 82, "Vérification")
    else:
        c.setFont("Helvetica-Bold", 8)
        c.setFillColor(RED)
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - height + 48, REPORT["number"])
        c.setFont("Helvetica", 7.5)
        c.setFillColor(MUTED)
        c.drawRightString(PAGE_W - MARGIN, PAGE_H - height + 34, f"Page {page} sur {total_pages}")
    c.setStrokeColor(LINE)
    c.line(MARGIN, PAGE_H - height, PAGE_W - MARGIN, PAGE_H - height)


def draw_hero(c: canvas.Canvas, y: float) -> None:
    h = 70
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(MARGIN, y - h, PAGE_W - 2 * MARGIN, h, 4, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(MARGIN + 16, y - 29, "RAPPORT D'INTERVENTION")
    c.setFont("Helvetica-Bold", 8)
    c.setFillColor(RED)
    c.drawString(MARGIN + 16, y - 48, str(REPORT.get("type", "Intervention")).upper()[:58])
    c.setFont("Helvetica", 7.8)
    c.setFillColor(MUTED)
    c.drawString(MARGIN + 16, y - 61, "Document officiel généré depuis les données contrôlées de SCR Gestion")
    status_fill, status_color = status_palette(REPORT["status"])
    c.setFillColor(status_fill)
    c.setStrokeColor(status_color)
    c.roundRect(PAGE_W - MARGIN - 200, y - 48, 176, 24, 12, fill=1, stroke=1)
    c.setFillColor(status_color)
    c.setFont("Helvetica-Bold", 9)
    c.drawCentredString(PAGE_W - MARGIN - 112, y - 39, REPORT["status"])


def draw_client_intervention(c: canvas.Canvas, y: float) -> float:
    col_w = (PAGE_W - 2 * MARGIN - 20) / 2
    client_height = draw_info_panel(c, MARGIN, y, col_w, "CLIENT", [
        ("Nom du client", REPORT["client"]),
        ("Site / installation", REPORT["site"]),
        ("Adresse", REPORT["address"]),
    ], height=116)
    intervention_height = draw_info_panel(c, MARGIN + col_w + 20, y, col_w, "INTERVENTION", [
        ("Type d'intervention", REPORT["type"]),
        ("Date", REPORT["date"]),
        ("Technicien(s)", REPORT["technicians"]),
        ("Heure début / fin", REPORT["time"]),
        ("Moyen de déplacement", REPORT["vehicle"]),
        ("Conditions météo", REPORT["weather"]),
    ], height=116)
    return max(client_height, intervention_height)


def draw_status_and_summary(c: canvas.Canvas, y: float) -> None:
    stats = equipment_stats()
    summary_status = REPORT.get("summary_status") or f"{stats['conform']} conformes - {stats['watch']} à surveiller - {stats['corrective']} actions correctives requises."
    left_w = 222
    right_w = PAGE_W - 2 * MARGIN - left_w - 10
    status_fill, status_color = status_palette(REPORT["status"])
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(MARGIN, y - 88, left_w, 88, 5, fill=1, stroke=1)
    c.setFillColor(status_fill)
    c.roundRect(MARGIN + 12, y - 74, 48, 48, 24, fill=1, stroke=0)
    c.setFillColor(status_color)
    c.setFont("Helvetica-Bold", 17)
    c.drawCentredString(MARGIN + 36, y - 55, str(stats["total"]))
    c.setFillColor(colors.white)
    c.setStrokeColor(status_color)
    c.line(MARGIN, y - 88, MARGIN, y)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 9.5)
    c.drawString(MARGIN + 72, y - 31, "RÉSULTAT GLOBAL")
    c.setFillColor(status_color)
    c.setFont("Helvetica-Bold", 9)
    draw_wrapped(c, REPORT["status"], MARGIN + 72, y - 45, left_w - 86, 10, max_lines=1)
    c.setFillColor(INK)
    c.setFont("Helvetica", 8.2)
    draw_wrapped(c, summary_status, MARGIN + 72, y - 61, left_w - 86, 9)

    c.setFillColor(colors.white)
    c.roundRect(MARGIN + left_w + 10, y - 88, right_w, 88, 5, fill=1, stroke=1)
    c.setFont("Helvetica-Bold", 10)
    c.setFillColor(RED)
    c.drawString(MARGIN + left_w + 24, y - 24, "SYNTHÈSE DES TRAVAUX RÉALISÉS")
    c.setFillColor(INK)
    c.setFont("Helvetica", 9)
    draw_wrapped(c, REPORT["summary"], MARGIN + left_w + 24, y - 43, right_w - 30, 12)


def draw_equipment_summary(c: canvas.Canvas, y: float) -> None:
    section_title(c, MARGIN, y, "RÉSUMÉ DES ÉQUIPEMENTS CONTRÔLÉS")
    y -= 22
    items = list(EQUIPMENT_SUMMARY)[:5]
    card_w = (PAGE_W - 2 * MARGIN) / max(1, len(items))
    for i, (label, count, icon) in enumerate(items):
        x = MARGIN + i * card_w
        c.setStrokeColor(LINE)
        if i:
            c.line(x, y - 5, x, y - 54)
        c.setFillColor(RED_BG)
        c.circle(x + 25, y - 28, 20, fill=1, stroke=0)
        draw_equipment_icon(c, icon, x + 25, y - 28, 22)
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 20)
        c.drawString(x + 54, y - 22, f"{count:02d}")
        c.setFillColor(INK)
        c.setFont("Helvetica-Bold", 7.5)
        draw_wrapped(c, label, x + 54, y - 34, card_w - 62, 8)


def draw_executive_figures(c: canvas.Canvas, y: float) -> None:
    stats = equipment_stats()
    cards = [
        ("Équipements contrôlés", str(stats["total"]), INK),
        ("Conformes", str(stats["conform"]), GREEN),
        ("À surveiller", str(stats["watch"]), ORANGE),
        ("Actions correctives", str(stats["corrective"]), RED),
    ]
    w = (PAGE_W - 2 * MARGIN - 24) / 4
    for i, (label, value, color) in enumerate(cards):
        x = MARGIN + i * (w + 8)
        c.setFillColor(colors.white)
        c.setStrokeColor(LINE)
        c.roundRect(x, y - 58, w, 58, 5, fill=1, stroke=1)
        c.setFillColor(color)
        c.setFont("Helvetica-Bold", 17)
        c.drawString(x + 12, y - 25, value)
        c.setFillColor(MUTED)
        c.setFont("Helvetica-Bold", 7.5)
        draw_wrapped(c, label, x + 12, y - 40, w - 24, 8, max_lines=2)


def draw_priority_table(c: canvas.Canvas, y: float, items: list[dict[str, str]]) -> None:
    x = MARGIN
    table_w = PAGE_W - 2 * MARGIN
    widths = [84, 96, 84, 76, 125, table_w - 465]
    headers = ["SCR CODE", "ÉQUIPEMENT", "LOCALISATION", "ÉTAT", "ACTION RECOMMANDÉE", "PRIORITÉ"]
    draw_table_header(c, x, y, widths, headers)
    y -= 20
    c.setFont("Helvetica", 7.3)
    for item in items[:18]:
        row = [
            item.get("code", "-"),
            item.get("type", "-"),
            item.get("location", "-"),
            item.get("status", "-"),
            item.get("intervention", item.get("action", "-")),
            item.get("priority") or "Moyenne",
        ]
        draw_table_row(c, x, y, widths, row, row_height=28)
        y -= 28
    if len(items) > 18:
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 8)
        c.drawRightString(PAGE_W - MARGIN, y - 10, f"{len(items) - 18} autre(s) point(s) dans l'annexe détaillée")


def draw_conclusion_cards(c: canvas.Canvas, y: float) -> float:
    stats = equipment_stats()
    recommendation = REPORT.get("recommendations") or "Maintenir le programme de maintenance préventive et traiter les actions listées par priorité."
    cards = [
        ("Résumé de l'état du parc", f"Le contrôle couvre {stats['total']} équipement(s). {stats['corrective'] + stats['watch']} point(s) nécessitent un suivi formalisé."),
        ("Actions recommandées", recommendation),
        ("Prochaine échéance", "Planifier la prochaine visite préventive selon la périodicité contractuelle et les priorités HSE du site."),
    ]
    for title, text in cards:
        c.setFillColor(colors.white)
        c.setStrokeColor(LINE)
        c.roundRect(MARGIN, y - 68, PAGE_W - 2 * MARGIN, 68, 5, fill=1, stroke=1)
        c.setFillColor(RED)
        c.setFont("Helvetica-Bold", 9.5)
        c.drawString(MARGIN + 12, y - 19, title.upper())
        c.setFillColor(INK)
        c.setFont("Helvetica", 8.5)
        draw_wrapped(c, text, MARGIN + 12, y - 38, PAGE_W - 2 * MARGIN - 24, 10, max_lines=2)
        y -= 78
    return y


def draw_equipment_icon(c: canvas.Canvas, icon: str, cx: float, cy: float, size: float) -> None:
    c.saveState()
    c.setStrokeColor(RED)
    c.setFillColor(RED)
    c.setLineWidth(1.55)
    c.setLineCap(1)
    c.setLineJoin(1)
    s = size / 24
    def xx(value: float) -> float:
        return cx + (value - 12) * s
    def yy(value: float) -> float:
        return cy + (12 - value) * s
    if icon == "extinguisher":
        c.roundRect(xx(8), yy(18), 8 * s, 10 * s, 2 * s, fill=0, stroke=1)
        c.line(xx(12), yy(8), xx(12), yy(6))
        c.line(xx(10), yy(6), xx(14), yy(6))
        c.line(xx(14), yy(7), xx(18), yy(5))
        c.line(xx(16), yy(10), xx(20), yy(10))
        c.line(xx(16), yy(10), xx(18), yy(13))
        c.line(xx(10), yy(20), xx(14), yy(20))
    elif icon == "hose":
        c.circle(xx(12), yy(12), 6 * s, fill=0, stroke=1)
        c.circle(xx(12), yy(12), 3.4 * s, fill=0, stroke=1)
        c.line(xx(18), yy(12), xx(21), yy(12))
        c.line(xx(21), yy(12), xx(21), yy(16))
        c.line(xx(21), yy(16), xx(18), yy(16))
        c.line(xx(8), yy(19), xx(16), yy(19))
    elif icon == "hydrant":
        c.roundRect(xx(9), yy(18), 6 * s, 9 * s, 1.5 * s, fill=0, stroke=1)
        c.line(xx(12), yy(9), xx(12), yy(5))
        c.line(xx(9), yy(5), xx(15), yy(5))
        c.line(xx(7), yy(11), xx(9), yy(11))
        c.line(xx(15), yy(11), xx(17), yy(11))
        c.line(xx(6), yy(8), xx(18), yy(8))
        c.arc(xx(8), yy(7), xx(16), yy(-1), 0, 180)
    elif icon == "alarm":
        c.circle(xx(12), yy(12), 5.2 * s, fill=0, stroke=1)
        c.circle(xx(12), yy(12), 1.6 * s, fill=0, stroke=1)
        c.line(xx(12), yy(4), xx(12), yy(7))
        c.line(xx(12), yy(17), xx(12), yy(20))
        c.line(xx(4), yy(12), xx(7), yy(12))
        c.line(xx(17), yy(12), xx(20), yy(12))
        c.line(xx(6.5), yy(6.5), xx(8.5), yy(8.5))
        c.line(xx(15.5), yy(15.5), xx(17.5), yy(17.5))
        c.line(xx(17.5), yy(6.5), xx(15.5), yy(8.5))
        c.line(xx(8.5), yy(15.5), xx(6.5), yy(17.5))
    elif icon == "exit":
        c.rect(xx(7), yy(18), 8 * s, 12 * s, fill=0, stroke=1)
        c.line(xx(15), yy(12), xx(21), yy(12))
        c.line(xx(18), yy(9), xx(21), yy(12))
        c.line(xx(18), yy(15), xx(21), yy(12))
        c.line(xx(11), yy(10), xx(13), yy(12))
        c.line(xx(13), yy(12), xx(11), yy(14))
        c.circle(xx(10), yy(8), 1.2 * s, fill=0, stroke=1)
    c.restoreState()


def draw_equipment_table(c: canvas.Canvas, y: float, rows: list[tuple[str, ...]], max_rows: int, row_height: float = 25) -> None:
    x = MARGIN
    table_w = PAGE_W - 2 * MARGIN
    widths = [84, 104, 80, 76, 109, table_w - 453]
    headers = ["SCR CODE", "ÉQUIPEMENT", "LOCALISATION", "ÉTAT", "INTERVENTION RÉALISÉE", "OBSERVATION"]
    draw_table_header(c, x, y, widths, headers)
    y -= 20
    c.setFont("Helvetica", 7.2)
    for row in rows[:max_rows]:
        draw_table_row(c, x, y, widths, list(row), row_height)
        y -= row_height


def draw_table_header(c: canvas.Canvas, x: float, y: float, widths: list[float], headers: list[str]) -> None:
    c.setFillColor(SOFTER)
    c.setStrokeColor(LINE)
    c.rect(x, y - 20, sum(widths), 20, fill=1, stroke=1)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 6.2)
    xx = x
    for header, width in zip(headers, widths):
        draw_wrapped(c, header, xx + 5, y - 8, width - 10, 7, max_lines=2)
        xx += width


def draw_table_row(c: canvas.Canvas, x: float, y: float, widths: list[float], row: list[str], row_height: float = 25) -> None:
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.rect(x, y - row_height, sum(widths), row_height, fill=1, stroke=1)
    xx = x
    for value, width in zip(row, widths):
        if value in ("Conforme", "À surveiller", "Action corrective"):
            c.setFillColor(GREEN if value == "Conforme" else ORANGE if value == "À surveiller" else RED)
            c.circle(xx + 8, y - 7, 2.5, fill=1, stroke=0)
            c.setFillColor(INK)
            draw_wrapped(c, value, xx + 15, y - 9, width - 20, 8, max_lines=2)
        else:
            c.setFillColor(INK)
            draw_wrapped(c, value, xx + 5, y - 9, width - 10, 8, max_lines=2)
        xx += width


def draw_signatures(c: canvas.Canvas, y: float) -> None:
    box_w = (PAGE_W - 2 * MARGIN - 10) / 2
    draw_signature_box(c, MARGIN, y, box_w, "VALIDATION TECHNICIEN SCR", ["Nom : Evariste MOUVI", "Fonction : Chef d'equipe technique", "Date : 06/05/2026"])
    draw_signature_box(c, MARGIN + box_w + 10, y, box_w, "VALIDATION CLIENT (SI DISPONIBLE)", ["Nom :", "Fonction :", "Date :", "Signature & cachet :"])


def annex_page_count(items: list[dict[str, str]]) -> int:
    rows_per_page = 24
    return max(1, (len(items) + rows_per_page - 1) // rows_per_page)


def anomaly_page_count(items: list[dict[str, str]]) -> int:
    rows_per_page = 18
    return max(1, (len(items) + rows_per_page - 1) // rows_per_page)


def draw_register_only_pages(c: canvas.Canvas, total_pages: int) -> None:
    rows_per_page = 24
    if not EQUIPMENTS:
        prepare_page(c)
        draw_header(c, 1, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "REGISTRE DÉTAILLÉ DES ÉQUIPEMENTS CONTRÔLÉS", "Aucun équipement structuré enregistré")
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 9)
        c.drawString(MARGIN, y - 40, "Aucun équipement détaillé n'a été associé à ce rapport.")
        draw_footer(c, 1, total_pages)
        return
    page = 1
    for start in range(0, len(EQUIPMENTS), rows_per_page):
        prepare_page(c)
        draw_header(c, page, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "REGISTRE DÉTAILLÉ DES ÉQUIPEMENTS CONTRÔLÉS", f"Lignes {start + 1} à {min(start + rows_per_page, len(EQUIPMENTS))} sur {len(EQUIPMENTS)}")
        y -= 24
        draw_annex_table(c, y, EQUIPMENTS[start:start + rows_per_page])
        draw_footer(c, page, total_pages)
        page += 1
        if start + rows_per_page < len(EQUIPMENTS):
            c.showPage()


def draw_anomaly_only_pages(c: canvas.Canvas, total_pages: int) -> None:
    rows_per_page = 18
    items = ANOMALIES or []
    if not items:
        prepare_page(c)
        draw_header(c, 1, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "ANOMALIES ET ACTIONS PRIORITAIRES", "Aucune anomalie structurée enregistrée")
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 9)
        c.drawString(MARGIN, y - 40, "Aucun équipement à corriger ou à surveiller n'a été relevé dans ce rapport.")
        draw_footer(c, 1, total_pages)
        return
    page = 1
    for start in range(0, len(items), rows_per_page):
        prepare_page(c)
        draw_header(c, page, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "ANOMALIES ET ACTIONS PRIORITAIRES", f"Lignes {start + 1} à {min(start + rows_per_page, len(items))} sur {len(items)}")
        y -= 24
        draw_priority_table(c, y, items[start:start + rows_per_page])
        draw_footer(c, page, total_pages)
        page += 1
        if start + rows_per_page < len(items):
            c.showPage()


def draw_annex_pages(c: canvas.Canvas, total_pages: int) -> None:
    rows_per_page = 24
    page = 4
    if not EQUIPMENTS:
        prepare_page(c)
        draw_header(c, page, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "ANNEXE - REGISTRE DÉTAILLÉ DES ÉQUIPEMENTS CONTRÔLÉS", "Aucun équipement structuré enregistré")
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 9)
        c.drawString(MARGIN, y - 40, "Aucun équipement détaillé n'a été associé à ce rapport.")
        draw_footer(c, page, total_pages)
        return
    for start in range(0, len(EQUIPMENTS), rows_per_page):
        prepare_page(c)
        draw_header(c, page, compact=True, total_pages=total_pages)
        y = PAGE_H - 112
        section_title(c, MARGIN, y, "ANNEXE - REGISTRE DÉTAILLÉ DES ÉQUIPEMENTS CONTRÔLÉS", f"Lignes {start + 1} à {min(start + rows_per_page, len(EQUIPMENTS))} sur {len(EQUIPMENTS)}")
        y -= 24
        draw_annex_table(c, y, EQUIPMENTS[start:start + rows_per_page])
        draw_footer(c, page, total_pages)
        page += 1
        if start + rows_per_page < len(EQUIPMENTS):
            c.showPage()


def draw_annex_table(c: canvas.Canvas, y: float, items: list[dict[str, str]]) -> None:
    x = MARGIN
    table_w = PAGE_W - 2 * MARGIN
    widths = [80, 42, 70, 74, 62, 68, 75, table_w - 471]
    headers = ["SCR CODE", "QR", "TYPE", "LOCALISATION", "MARQUE / MODÈLE", "ÉTAT", "INTERVENTION", "OBSERVATION / ÉCHÉANCE"]
    draw_table_header(c, x, y, widths, headers)
    y -= 20
    c.setFont("Helvetica", 6.7)
    for item in items:
        row = [
            item.get("code", "-"),
            item.get("qr", "-"),
            item.get("type", "-"),
            item.get("location", "-"),
            item.get("model", "-"),
            item.get("status", "-"),
            item.get("intervention", "-"),
            f"{item.get('observation', '-')} | {item.get('next_due', '-')}",
        ]
        draw_table_row(c, x, y, widths, row, row_height=26)
        y -= 26


def draw_page_footer_bar(c: canvas.Canvas) -> None:
    c.setFillColor(NAVY)
    c.rect(PAGE_W - 155, 30, 155, 52, fill=1, stroke=0)
    c.setFillColor(RED)
    c.roundRect(PAGE_W - 132, 45, 32, 25, 4, fill=0, stroke=1)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 7.5)
    c.drawString(PAGE_W - 92, 62, "TRAÇABILITÉ NUMÉRIQUE")
    c.setFont("Helvetica", 6.5)
    c.drawString(PAGE_W - 92, 50, "Rapport disponible dans")
    c.drawString(PAGE_W - 92, 41, "SCR Sécurité Incendie.")


def draw_footer(c: canvas.Canvas, page: int, total_pages: int = 3) -> None:
    y = 24
    c.setStrokeColor(LINE)
    c.line(MARGIN, y + 16, PAGE_W - MARGIN, y + 16)
    c.setFont("Helvetica", 6.8)
    c.setFillColor(MUTED)
    c.drawString(MARGIN, y + 4, "SCR SARL - Sécurité Incendie | Service Commercial et Représentation - administration@scrtogo.com")
    c.drawRightString(PAGE_W - MARGIN, y + 4, f"Page {page} sur {total_pages}")


def draw_info_panel(c: canvas.Canvas, x: float, y: float, w: float, title: str, rows: list[tuple[str, str]], height: float = 96) -> float:
    c.setFont("Helvetica", 7.6)
    row_heights = [max(13, len(wrapped_lines(c, value, w - 116)) * 9 + 4) for _, value in rows]
    height = max(height, 34 + sum(row_heights))
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(x, y - height, w, height, 5, fill=1, stroke=1)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(x + 12, y - 20, title)
    c.setFont("Helvetica-Bold", 7)
    yy = y - 38
    for (label, value), row_height in zip(rows, row_heights):
        c.setFillColor(INK)
        c.drawString(x + 12, yy, label.upper())
        c.setFillColor(INK)
        c.setFont("Helvetica", 7.6)
        draw_wrapped(c, value, x + 104, yy, w - 116, 9)
        c.setFont("Helvetica-Bold", 7)
        yy -= row_height
    return height


def draw_signature_box(c: canvas.Canvas, x: float, y: float, w: float, title: str, rows: list[str]) -> None:
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(x, y - 96, w, 96, 5, fill=1, stroke=1)
    c.setFillColor(RED if "TECHNICIEN" in title else INK)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(x + 12, y - 19, title)
    c.setFillColor(INK)
    c.setFont("Helvetica", 7.5)
    yy = y - 40
    for row in rows:
        next_y = draw_wrapped(c, row, x + 14, yy, w - 28, 9)
        if row.endswith(":"):
            c.setStrokeColor(MUTED)
            c.line(x + 72, yy - 1, x + w - 20, yy - 1)
        yy = next_y - 4


def draw_anomaly_card(c: canvas.Canvas, x: float, y: float, w: float, item: dict[str, str]) -> float:
    h = 92
    c.setFillColor(colors.white)
    c.setStrokeColor(LINE)
    c.roundRect(x, y - h, w, h, 6, fill=1, stroke=1)
    c.setFillColor(RED if item["priority"] == "Haute" else ORANGE)
    c.roundRect(x + 12, y - 29, 68, 18, 8, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 7.5)
    c.drawCentredString(x + 46, y - 23, item["priority"].upper())
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(x + 92, y - 22, item["equipment"])
    c.setFont("Helvetica", 8)
    draw_wrapped(c, f"Constat : {item['finding']}", x + 92, y - 40, w - 116, 10, max_lines=2)
    c.setFillColor(RED)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(x + 92, y - 70, "Action recommandée")
    c.setFillColor(INK)
    c.setFont("Helvetica", 8)
    draw_wrapped(c, item["action"], x + 200, y - 70, w - 222, 10, max_lines=2)
    return y - h


def draw_photo_placeholders(c: canvas.Canvas, y: float) -> None:
    w = (PAGE_W - 2 * MARGIN - 20) / 3
    photos = list(REPORT.get("photos") or [])[:3]
    labels = ["Photo avant", "Point contrôle", "Photo après"]
    for i, label in enumerate(labels):
        x = MARGIN + i * (w + 10)
        c.setFillColor(SOFT)
        c.setStrokeColor(LINE)
        c.roundRect(x, y - 88, w, 88, 5, fill=1, stroke=1)
        if i < len(photos) and draw_image_source(c, photos[i].get("src") or "", x + 4, y - 84, w - 8, 70):
            c.setFillColor(MUTED)
            c.setFont("Helvetica", 6.5)
            c.drawCentredString(x + w / 2, y - 82, (photos[i].get("caption") or label)[:34])
        else:
            c.setFillColor(MUTED)
            c.setFont("Helvetica-Bold", 8)
            c.drawCentredString(x + w / 2, y - 46, label)
            c.setFont("Helvetica", 7)
            c.drawCentredString(x + w / 2, y - 59, "Emplacement réservé aux photos terrain")


def draw_validation_block(c: canvas.Canvas, y: float) -> None:
    section_title(c, MARGIN, y, "VALIDATION FINALE")
    y -= 28
    box_w = (PAGE_W - 2 * MARGIN - 10) / 2
    draw_signature_box(c, MARGIN, y, box_w, "TECHNICIEN SCR", [f"Nom : {REPORT['technicians']}", "Fonction :", "Signature :"])
    client_rows = [f"Nom : {REPORT['client']}", "Fonction :", "Signature & cachet :"] if REPORT.get("client_signature") else [
        f"Client : {REPORT['client']}",
        REPORT.get("client_validation_note") or "Signature client non recueillie sur site.",
        "Validation client globale possible après transmission."
    ]
    draw_signature_box(c, PAGE_W / 2 + 5, y, box_w, "CLIENT", client_rows)
    draw_image_source(c, REPORT.get("technician_signature") or "", MARGIN + 84, y - 84, 118, 34)
    if REPORT.get("client_signature"):
        draw_image_source(c, REPORT.get("client_signature") or "", PAGE_W / 2 + 90, y - 84, 118, 34)


def section_title(c: canvas.Canvas, x: float, y: float, title: str, subtitle: str | None = None) -> None:
    c.setFillColor(RED)
    c.rect(x, y - 2, 18, 2, fill=1, stroke=0)
    c.setFillColor(INK)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(x + 24, y, title)
    if subtitle:
        c.setFillColor(MUTED)
        c.setFont("Helvetica", 7.5)
        c.drawRightString(PAGE_W - MARGIN, y, subtitle)


def draw_qr(c: canvas.Canvas, x: float, y: float, size: float, value: str) -> None:
    qr = QrCodeWidget(value)
    bounds = qr.getBounds()
    drawing = Drawing(size, size, transform=[size / (bounds[2] - bounds[0]), 0, 0, size / (bounds[3] - bounds[1]), 0, 0])
    drawing.add(qr)
    renderPDF.draw(drawing, c, x, y)


def draw_demo_watermark(c: canvas.Canvas) -> None:
    if not REPORT.get("demo"):
        return
    c.setFillColor(SOFTER)
    c.setStrokeColor(LINE)
    c.roundRect(PAGE_W - MARGIN - 150, 48, 150, 18, 9, fill=1, stroke=1)
    c.setFillColor(MUTED)
    c.setFont("Helvetica-Bold", 6.8)
    c.drawCentredString(PAGE_W - MARGIN - 75, 54, "DOCUMENT DE DÉMONSTRATION")


def status_palette(status: str):
    normalized = str(status or "").lower()
    if "corrective" in normalized or "non" in normalized or "requise" in normalized:
        return RED_BG, RED
    if "partielle" in normalized or "surveiller" in normalized:
        return ORANGE_BG, ORANGE
    return GREEN_BG, GREEN


def prepare_page(c: canvas.Canvas) -> None:
    c.setFillColor(colors.white)
    c.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)


def draw_image(c: canvas.Canvas, path: Path, x: float, y: float, w: float, h: float, fit: str = "contain") -> None:
    if not path.exists():
        return
    reader = ImageReader(str(path))
    iw, ih = reader.getSize()
    if fit == "cover":
        scale = max(w / iw, h / ih)
    else:
        scale = min(w / iw, h / ih)
    nw, nh = iw * scale, ih * scale
    nx = x + (w - nw) / 2
    ny = y + (h - nh) / 2
    c.saveState()
    clip = c.beginPath()
    clip.rect(x, y, w, h)
    c.clipPath(clip, stroke=0)
    c.drawImage(reader, nx, ny, nw, nh, preserveAspectRatio=True, mask="auto")
    c.restoreState()


def draw_image_source(c: canvas.Canvas, source: str, x: float, y: float, w: float, h: float, fit: str = "contain") -> bool:
    try:
        if not source:
            return False
        if str(source).startswith("data:image/"):
            _, data = source.split(",", 1)
            reader = ImageReader(BytesIO(base64.b64decode(data)))
        else:
            path = Path(source)
            if not path.exists():
                return False
            reader = ImageReader(str(path))
        iw, ih = reader.getSize()
        scale = max(w / iw, h / ih) if fit == "cover" else min(w / iw, h / ih)
        nw, nh = iw * scale, ih * scale
        nx = x + (w - nw) / 2
        ny = y + (h - nh) / 2
        c.saveState()
        clip = c.beginPath()
        clip.rect(x, y, w, h)
        c.clipPath(clip, stroke=0)
        c.drawImage(reader, nx, ny, nw, nh, preserveAspectRatio=True, mask="auto")
        c.restoreState()
        return True
    except Exception:
        return False


def wrapped_lines(c: canvas.Canvas, text: str, width: float, max_lines: int | None = None) -> list[str]:
    words = str(text or "").split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if c.stringWidth(candidate, c._fontname, c._fontsize) <= width:
            current = candidate
        else:
            if current:
                lines.append(current)
            # Codes and URLs have no spaces: split them at the available width.
            while c.stringWidth(word, c._fontname, c._fontsize) > width and len(word) > 1:
                cut = 1
                while cut < len(word) and c.stringWidth(word[:cut + 1], c._fontname, c._fontsize) <= width:
                    cut += 1
                lines.append(word[:cut])
                word = word[cut:]
            current = word
    if current:
        lines.append(current)
    if max_lines is not None and len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines and c.stringWidth(lines[-1] + "...", c._fontname, c._fontsize) > width:
            lines[-1] = lines[-1][:-1]
        if lines:
            lines[-1] += "..."
    return lines


def draw_wrapped(c: canvas.Canvas, text: str, x: float, y: float, width: float, leading: float, max_lines: int | None = None) -> float:
    lines = wrapped_lines(c, text, width, max_lines)
    yy = y
    for line in lines:
        c.drawString(x, yy, line)
        yy -= leading
    return yy


if __name__ == "__main__":
    main()
