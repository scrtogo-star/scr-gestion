#!/usr/bin/env python3
"""Prepare extinguisher park documents for SCR Gestion import review.

This script reads the Word documents contained in the ZIP supplied by SCR,
extracts extinguisher quantities, expands them into individual equipment rows,
and writes review files. It does not touch any database.
"""

from __future__ import annotations

import csv
import json
import re
import sys
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile


NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}

CLIENTS = {
    "PARC EXTINCTEUR DE AFRICA GLOBAL LOGISTICS TOGO.docx": {
        "client": "AFRICA GLOBAL LOGISTICS TOGO S.A.",
        "prefix": "AGL",
        "site": "Africa Global Logistics Togo - Parc extincteurs",
    },
    "PARC EXTINCTEUR DE SAGA TOGO.docx": {
        "client": "SAGA TOGO S.A.",
        "prefix": "SAGA",
        "site": "SAGA Togo - Parc extincteurs",
    },
    "PARC EXTINCTEUR LOME MULTIPURPOSE TERMINAL.docx": {
        "client": "LOMÉ MULTIPURPOSE TERMINAL S.A.",
        "prefix": "LMT",
        "site": "Lome Multipurpose Terminal et TCL - Parc extincteurs",
    },
    "PARC EXTINCTEUR TOGO TERMINAL.docx": {
        "client": "TOGO TERMINAL S.A.",
        "prefix": "TT",
        "site": "Togo Terminal - Parc extincteurs",
    },
}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", (value or "").replace("\xa0", " ")).strip()


def cell_paragraphs(cell: ET.Element) -> list[str]:
    parts: list[str] = []
    for paragraph in cell.findall(".//w:p", NS):
        text = "".join(node.text or "" for node in paragraph.findall(".//w:t", NS))
        text = clean(text)
        if text:
            parts.append(text)
    return parts


def normalize_type(value: str) -> str:
    text = clean(value)
    text = text.replace("CO2", "CO₂").replace("CO ₂", "CO₂")
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(\d+)\s*kg", r"\1 kg", text, flags=re.I)
    text = re.sub(r"(\d+)\s*l", r"\1 L", text, flags=re.I)
    text = text.replace("poudre ABC  ", "poudre ABC ")
    return text


def parse_family_and_capacity(equipment_type: str) -> tuple[str, str, str]:
    text = equipment_type.lower()
    capacity_match = re.search(r"(\d+)\s*(kg|l)", equipment_type, flags=re.I)
    capacity = ""
    if capacity_match:
        unit = "L" if capacity_match.group(2).lower() == "l" else "kg"
        capacity = f"{capacity_match.group(1)} {unit}"
    if "co₂" in text or "co2" in text:
        return "Extincteur CO₂", capacity, "CO₂"
    if "eau" in text:
        return "Extincteur eau pulvérisée", capacity, "Eau pulvérisée"
    if "poudre" in text:
        return "Extincteur poudre ABC", capacity, "Poudre ABC"
    return "Extincteur", capacity, ""


def extract_rows(docx_name: str, docx_bytes: bytes) -> list[dict]:
    with ZipFile(BytesIO(docx_bytes)) as archive:
        root = ET.fromstring(archive.read("word/document.xml"))

    rows: list[dict] = []
    current_zone = ""
    for table in root.findall(".//w:tbl", NS):
        for tr in table.findall("./w:tr", NS):
            raw_cells = [cell_paragraphs(tc) for tc in tr.findall("./w:tc", NS)]
            cells = [clean(" / ".join(cell)) for cell in raw_cells]
            if not cells:
                continue

            header_text = " ".join(cells).upper()
            if "LIEU" in header_text and "QUANT" in header_text:
                continue
            if cells[0].upper() == "TOTAL":
                continue

            first = cells[0] if len(cells) > 0 else ""
            second = cells[1] if len(cells) > 1 else ""
            third = cells[2] if len(cells) > 2 else ""
            fourth = cells[3] if len(cells) > 3 else ""
            fifth = cells[4] if len(cells) > 4 else ""

            zone = ""
            location = ""
            equipment_type = ""
            quantity_text = ""
            observation = ""

            if len(cells) == 1 and first:
                current_zone = first
                continue

            if len(cells) >= 5 and re.search(r"extincteur", third, re.I) and fourth.isdigit():
                base = clean(first) or current_zone
                sub = clean(second)
                zone = clean(f"{base} - {sub}") if sub else base
                equipment_type = third
                quantity_text = fourth
                observation = fifth
                current_zone = base or current_zone
            elif len(cells) >= 4 and re.search(r"extincteur", second, re.I) and third.isdigit():
                if first:
                    if first.isdigit() and current_zone:
                        zone = current_zone
                        location = first
                    else:
                        zone = first
                        current_zone = first
                else:
                    zone = current_zone
                equipment_type = second
                quantity_text = third
                observation = fourth
            else:
                if first and not re.search(r"extincteur", first, re.I):
                    current_zone = first
                continue

            if not zone or not equipment_type or not quantity_text.isdigit():
                continue

            rows.append(
                {
                    "source_document": docx_name,
                    "zone": clean(zone),
                    "location": clean(location),
                    "equipment_type": normalize_type(equipment_type),
                    "quantity": int(quantity_text),
                    "observation": clean(observation),
                }
            )
    return rows


def prepare(zip_path: Path, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    extracted: list[dict] = []
    assets: list[dict] = []
    counters: defaultdict[str, int] = defaultdict(int)

    with ZipFile(zip_path) as archive:
        for info in archive.infolist():
            if not info.filename.lower().endswith(".docx"):
                continue
            config = CLIENTS.get(info.filename)
            if not config:
                continue
            for row in extract_rows(info.filename, archive.read(info.filename)):
                record = {
                    "client": config["client"],
                    "site": config["site"],
                    **row,
                }
                extracted.append(record)
                family, capacity, agent = parse_family_and_capacity(row["equipment_type"])
                for _ in range(row["quantity"]):
                    counters[config["prefix"]] += 1
                    asset_code = f"EXT-{config['prefix']}-{counters[config['prefix']]:04d}"
                    assets.append(
                        {
                            "id": str(uuid.uuid4()),
                            "assetCode": asset_code,
                            "qrCode": asset_code,
                            "qrUrl": f"/scr-code/#equipment/{asset_code}",
                            "clientName": config["client"],
                            "siteAddress": config["site"],
                            "equipmentFamily": "Extincteur",
                            "equipmentType": family,
                            "category": "Extincteurs",
                            "capacity": capacity,
                            "agent": agent,
                            "zone": row["zone"],
                            "location": row["location"],
                            "state": "À vérifier",
                            "deploymentStatus": "inventaire_importe",
                            "brand": "",
                            "serialNumber": "",
                            "observations": row["observation"],
                            "frequencyMonths": 12,
                            "sourceDocument": row["source_document"],
                            "sourceEquipmentType": row["equipment_type"],
                            "importId": "parc-extincteurs-logistique-2026-09-13",
                            "createdAt": now_iso(),
                        }
                    )

    summary: dict[str, dict] = {}
    for row in extracted:
        client = row["client"]
        summary.setdefault(client, {"lines": 0, "quantity": 0, "zones": set(), "types": defaultdict(int)})
        summary[client]["lines"] += 1
        summary[client]["quantity"] += row["quantity"]
        summary[client]["zones"].add(row["zone"])
        summary[client]["types"][row["equipment_type"]] += row["quantity"]

    clean_summary = {
        client: {
            "lines": data["lines"],
            "quantity": data["quantity"],
            "zones": sorted(data["zones"]),
            "types": dict(sorted(data["types"].items())),
        }
        for client, data in sorted(summary.items())
    }

    with (out_dir / "parc_extincteurs_lignes_sources.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=["client", "site", "zone", "location", "equipment_type", "quantity", "observation", "source_document"],
        )
        writer.writeheader()
        writer.writerows(extracted)

    with (out_dir / "parc_extincteurs_equipements_individuels.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(assets[0].keys()) if assets else [])
        writer.writeheader()
        writer.writerows(assets)

    (out_dir / "parc_extincteurs_equipements_individuels.json").write_text(
        json.dumps({"summary": clean_summary, "assets": assets}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (out_dir / "summary.json").write_text(json.dumps(clean_summary, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"source lines: {len(extracted)}")
    print(f"equipment assets: {len(assets)}")
    for client, data in clean_summary.items():
        print(f"- {client}: {data['quantity']} équipements, {len(data['zones'])} secteurs")


def main() -> int:
    if len(sys.argv) != 3:
        print("Usage: prepare_parc_extincteurs_zip.py SOURCE.zip OUTPUT_DIR", file=sys.stderr)
        return 2
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
