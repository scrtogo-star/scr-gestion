#!/usr/bin/env python3
"""Import the Moov road book into the central SQLite database without overwriting existing data."""

from __future__ import annotations

import datetime as _dt
import json
import posixpath
import re
import sqlite3
import sys
import uuid
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_FILE = ROOT / "data" / "scr.sqlite"
MOOV_FILE = ROOT / "public" / "scr-code" / "imports" / "Road_Book_Deploiement_Extincteurs_MOOV.xlsx"
REPORT_DIR = ROOT / "data" / "import-reports"

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_DOCREL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def sql_has_column(conn: sqlite3.Connection, table: str, column: str) -> bool:
    return any(row[1] == column for row in conn.execute(f"PRAGMA table_info({table});"))


def ensure_columns(conn: sqlite3.Connection) -> None:
    site_columns = {
        "sourceSiteNumber": "TEXT NOT NULL DEFAULT ''",
        "latitude": "TEXT NOT NULL DEFAULT ''",
        "longitude": "TEXT NOT NULL DEFAULT ''",
        "sourceLatitude": "TEXT NOT NULL DEFAULT ''",
        "sourceLongitude": "TEXT NOT NULL DEFAULT ''",
        "tour": "TEXT NOT NULL DEFAULT ''",
        "passageOrder": "INTEGER",
        "gpsStatus": "TEXT NOT NULL DEFAULT ''",
        "importId": "TEXT NOT NULL DEFAULT ''",
    }
    asset_columns = {
        "clientId": "TEXT NOT NULL DEFAULT ''",
        "siteId": "TEXT NOT NULL DEFAULT ''",
        "qrCode": "TEXT NOT NULL DEFAULT ''",
        "qrUrl": "TEXT NOT NULL DEFAULT ''",
        "equipmentFamily": "TEXT NOT NULL DEFAULT ''",
        "zone": "TEXT NOT NULL DEFAULT ''",
        "location": "TEXT NOT NULL DEFAULT ''",
        "category": "TEXT NOT NULL DEFAULT ''",
        "owner": "TEXT NOT NULL DEFAULT ''",
        "frequencyMonths": "INTEGER NOT NULL DEFAULT 12",
        "lastMaintenance": "TEXT NOT NULL DEFAULT ''",
        "nextMaintenance": "TEXT NOT NULL DEFAULT ''",
        "state": "TEXT NOT NULL DEFAULT ''",
        "deploymentStatus": "TEXT NOT NULL DEFAULT ''",
        "contract": "TEXT NOT NULL DEFAULT ''",
        "lot": "TEXT NOT NULL DEFAULT ''",
        "latitude": "TEXT NOT NULL DEFAULT ''",
        "longitude": "TEXT NOT NULL DEFAULT ''",
        "tour": "TEXT NOT NULL DEFAULT ''",
        "passageOrder": "INTEGER",
        "gpsStatus": "TEXT NOT NULL DEFAULT ''",
        "observations": "TEXT NOT NULL DEFAULT ''",
        "sourceSiteNumber": "TEXT NOT NULL DEFAULT ''",
        "importId": "TEXT NOT NULL DEFAULT ''",
        "photos": "TEXT NOT NULL DEFAULT '[]'",
        "photoBefore": "TEXT NOT NULL DEFAULT ''",
        "photoAfter": "TEXT NOT NULL DEFAULT ''",
        "technicalData": "TEXT NOT NULL DEFAULT '{}'",
    }
    for name, definition in site_columns.items():
        if not sql_has_column(conn, "client_sites", name):
            conn.execute(f"ALTER TABLE client_sites ADD COLUMN {name} {definition};")
    for name, definition in asset_columns.items():
        if not sql_has_column(conn, "equipment_assets", name):
            conn.execute(f"ALTER TABLE equipment_assets ADD COLUMN {name} {definition};")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_sites_import ON client_sites(importId);")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_sites_source_number ON client_sites(clientId, sourceSiteNumber);")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_equipment_site ON equipment_assets(siteId);")
    conn.execute("CREATE INDEX IF NOT EXISTS idx_equipment_import ON equipment_assets(importId);")


def normalize_header(value: object) -> str:
    text = str(value or "").strip().lower()
    text = text.replace("°", "").replace("’", "'")
    text = re.sub(r"[^a-z0-9àâäçéèêëîïôöùûüÿñæœ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def find_header(headers: list[str], candidates: list[str]) -> int:
    normalized = [normalize_header(item) for item in candidates]
    for index, header in enumerate(headers):
        if header in normalized:
            return index
    for index, header in enumerate(headers):
        if any(candidate in header for candidate in normalized):
            return index
    return -1


def read_workbook_rows(path: Path) -> dict[str, list[list[object]]]:
    with zipfile.ZipFile(path) as archive:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            for si in root.findall(f"{{{NS_MAIN}}}si"):
                shared.append("".join(t.text or "" for t in si.findall(f".//{{{NS_MAIN}}}t")))
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        rid_to_target = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels}
        sheets: dict[str, list[list[object]]] = {}
        for sheet in workbook.findall(f".//{{{NS_MAIN}}}sheet"):
            name = sheet.attrib["name"]
            rid = sheet.attrib[f"{{{NS_DOCREL}}}id"]
            target = rid_to_target[rid]
            sheet_path = target[1:] if target.startswith("/") else posixpath.normpath(posixpath.join("xl", target))
            root = ET.fromstring(archive.read(sheet_path))
            rows: list[list[object]] = []
            for row in root.findall(f".//{{{NS_MAIN}}}sheetData/{{{NS_MAIN}}}row"):
                values: list[object] = []
                for cell in row.findall(f"{{{NS_MAIN}}}c"):
                    value = ""
                    if cell.attrib.get("t") == "inlineStr":
                        value = "".join(t.text or "" for t in cell.findall(f".//{{{NS_MAIN}}}t"))
                    else:
                        node = cell.find(f"{{{NS_MAIN}}}v")
                        if node is not None:
                            value = node.text or ""
                            if cell.attrib.get("t") == "s" and value.isdigit() and int(value) < len(shared):
                                value = shared[int(value)]
                    values.append(value)
                rows.append(values)
            sheets[name] = rows
        return sheets


def parse_moov_rows(path: Path) -> tuple[str, list[dict]]:
    workbook = read_workbook_rows(path)
    selected_name = ""
    selected_matrix: list[list[object]] = []
    selected_header = -1
    selected_headers: list[str] = []
    for sheet_name, matrix in workbook.items():
        for index, row in enumerate(matrix[:20]):
            headers = [normalize_header(value) for value in row]
            site_index = find_header(headers, ["nom du site", "site"])
            lat_index = find_header(headers, ["latitude utilisée", "latitude"])
            lon_index = find_header(headers, ["longitude utilisée", "longitude"])
            if site_index >= 0 and (lat_index >= 0 or lon_index >= 0):
                selected_name = sheet_name
                selected_matrix = matrix
                selected_header = index
                selected_headers = headers
                break
        if selected_name:
            break
    if not selected_name:
        raise RuntimeError("Aucune feuille Road Book exploitable detectee")

    indexes = {
        "number": find_header(selected_headers, ["n site", "numero du site", "numéro du site", "numero", "#"]),
        "site": find_header(selected_headers, ["nom du site", "site"]),
        "source_lon": find_header(selected_headers, ["longitude source"]),
        "source_lat": find_header(selected_headers, ["latitude source"]),
        "lon": find_header(selected_headers, ["longitude utilisee", "longitude utilisée", "longitude proposee", "longitude proposée", "longitude"]),
        "lat": find_header(selected_headers, ["latitude utilisee", "latitude utilisée", "latitude proposee", "latitude proposée", "latitude"]),
        "assignment": find_header(selected_headers, ["affectation", "tournee", "tournée"]),
        "order": find_header(selected_headers, ["ordre de passage", "ordre"]),
        "gps": find_header(selected_headers, ["statut gps", "traitement road book"]),
        "observations": find_header(selected_headers, ["observations", "observation"]),
        "status": find_header(selected_headers, ["statut"]),
    }
    rows: list[dict] = []
    for row_number, source in enumerate(selected_matrix[selected_header + 1 :], start=selected_header + 2):
        site = str(source[indexes["site"]] if indexes["site"] < len(source) else "").strip()
        if not site:
            continue
        site_number_raw = source[indexes["number"]] if indexes["number"] >= 0 and indexes["number"] < len(source) else ""
        try:
            site_number = int(float(str(site_number_raw)))
        except ValueError:
            continue
        assignment = str(source[indexes["assignment"]] if indexes["assignment"] >= 0 and indexes["assignment"] < len(source) else "")
        tour_match = re.search(r"(T\d{1,2})", assignment, re.I)
        order_match = re.search(r"ordre\s*(\d+)", assignment, re.I)
        explicit_order = source[indexes["order"]] if indexes["order"] >= 0 and indexes["order"] < len(source) else ""
        latitude = source[indexes["lat"]] if indexes["lat"] >= 0 and indexes["lat"] < len(source) else ""
        longitude = source[indexes["lon"]] if indexes["lon"] >= 0 and indexes["lon"] < len(source) else ""
        source_lat = source[indexes["source_lat"]] if indexes["source_lat"] >= 0 and indexes["source_lat"] < len(source) else latitude
        source_lon = source[indexes["source_lon"]] if indexes["source_lon"] >= 0 and indexes["source_lon"] < len(source) else longitude
        gps_parts = []
        for key in ("gps", "status"):
            value = source[indexes[key]] if indexes[key] >= 0 and indexes[key] < len(source) else ""
            if value:
                gps_parts.append(str(value))
        gps_text = " · ".join(dict.fromkeys(gps_parts))
        has_gps = str(latitude).strip() and str(longitude).strip()
        doubtful = bool(re.search(r"invers|confirmer|doute", gps_text, re.I))
        gps_status = "Coordonnées GPS à vérifier" if not has_gps else "À confirmer" if doubtful else "Validé"
        try:
            passage_order = int(float(str(explicit_order))) if str(explicit_order).strip() else int(order_match.group(1)) if order_match else None
        except ValueError:
            passage_order = None
        observations = source[indexes["observations"]] if indexes["observations"] >= 0 and indexes["observations"] < len(source) else ""
        tour = ""
        if tour_match:
            tour = "T" + re.sub(r"\D", "", tour_match.group(1)).zfill(2)
        rows.append({
            "sourceRow": row_number,
            "siteNumber": site_number,
            "site": site,
            "sourceLatitude": str(source_lat or "").strip(),
            "sourceLongitude": str(source_lon or "").strip(),
            "latitude": str(latitude or "").strip(),
            "longitude": str(longitude or "").strip(),
            "tour": tour,
            "passageOrder": passage_order,
            "gpsStatus": gps_status,
            "observations": " · ".join(str(item).strip() for item in [observations, gps_text] if str(item).strip()),
        })
    return selected_name, rows


def code_segment(value: object, limit: int = 8) -> str:
    text = str(value or "").upper()
    replacements = str.maketrans("ÀÂÄÁÃÅÇÉÈÊËÎÏÍÔÖÓÙÛÜÚÑ", "AAAAAACEEEEIIIOOOUUUUN")
    text = text.translate(replacements)
    text = re.sub(r"[^A-Z0-9]+", "", text)
    return text[:limit]


def site_code_for_import(site_name: str) -> str:
    compact = code_segment(site_name, 20)
    if compact.startswith("ATAKPAME"):
        return "ATKP"
    if compact.startswith("KPALIME"):
        return "KPAL"
    if compact.startswith("ANIE"):
        return "ANIE"
    return (compact[:4] or "SITE").ljust(4, "X")


def next_asset_code(row: dict, reserved: set[str]) -> str:
    base = f"EXT-MOOV-{site_code_for_import(row['site'])}"
    for sequence in range(1, 1000):
        candidate = f"{base}-{sequence:03d}"
        if candidate not in reserved:
            reserved.add(candidate)
            return candidate
    raise RuntimeError(f"Serie complete pour {base}")


def add_months(value: _dt.date, months: int) -> str:
    month = value.month - 1 + months
    year = value.year + month // 12
    month = month % 12 + 1
    days_in_month = [31, 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    day = min(value.day, days_in_month[month - 1])
    return _dt.date(year, month, day).isoformat()


def count_table(conn: sqlite3.Connection, table: str) -> int:
    return conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()[0]


def find_or_create_client(conn: sqlite3.Connection, now: str) -> str:
    row = conn.execute("SELECT id FROM clients WHERE lower(name)=lower(?) OR clientCode=? LIMIT 1;", ("Moov Africa Togo", "MOOV")).fetchone()
    if row:
        return row[0]
    client_id = str(uuid.uuid4())
    conn.execute(
        """
        INSERT INTO clients (id, clientCode, name, contactName, phone, email, address, clientType, observations, history, active, createdAt, updatedAt)
        VALUES (?, ?, ?, '', '', '', '', 'Client', ?, ?, 1, ?, ?);
        """,
        (
            client_id,
            "MOOV",
            "Moov Africa Togo",
            "Client créé automatiquement depuis le Road Book Moov.",
            json.dumps([{"at": now, "by": "migration", "action": "Import Moov Road Book"}], ensure_ascii=False),
            now,
            now,
        ),
    )
    return client_id


def main() -> int:
    if not DB_FILE.exists():
        raise SystemExit(f"Base introuvable: {DB_FILE}")
    if not MOOV_FILE.exists():
        raise SystemExit(f"Fichier Moov introuvable: {MOOV_FILE}")

    sheet_name, rows = parse_moov_rows(MOOV_FILE)
    now = _dt.datetime.now(_dt.timezone.utc).isoformat()
    today_date = _dt.date.today()
    today = today_date.isoformat()
    next_maintenance = add_months(today_date, 6)
    import_id = f"IMP-MOOV-{_dt.datetime.now().strftime('%Y%m%d-%H%M%S')}"

    report = {
        "importId": import_id,
        "sourceFile": str(MOOV_FILE.relative_to(ROOT)),
        "sheet": sheet_name,
        "detectedRows": len(rows),
        "before": {},
        "after": {},
        "createdSites": 0,
        "createdAssets": 0,
        "skippedSites": 0,
        "skippedAssets": 0,
        "gpsMissing": sum(1 for row in rows if row["gpsStatus"] == "Coordonnées GPS à vérifier"),
        "gpsDoubtful": sum(1 for row in rows if row["gpsStatus"] == "À confirmer"),
        "createdAt": now,
    }

    with sqlite3.connect(DB_FILE) as conn:
        conn.execute("PRAGMA foreign_keys = ON;")
        ensure_columns(conn)
        report["before"] = {
            "clients": count_table(conn, "clients"),
            "sites": count_table(conn, "client_sites"),
            "equipment_assets": count_table(conn, "equipment_assets"),
        }
        client_id = find_or_create_client(conn, now)
        reserved_assets = {row[0] for row in conn.execute("SELECT assetCode FROM equipment_assets;")}
        with conn:
            for row in rows:
                site_code = f"MOOV-SITE-{row['siteNumber']:03d}"
                existing_site = conn.execute(
                    "SELECT id FROM client_sites WHERE clientId=? AND (siteCode=? OR sourceSiteNumber=? OR lower(name)=lower(?)) LIMIT 1;",
                    (client_id, site_code, str(row["siteNumber"]), row["site"]),
                ).fetchone()
                if existing_site:
                    site_id = existing_site[0]
                    report["skippedSites"] += 1
                else:
                    site_id = str(uuid.uuid4())
                    conn.execute(
                        """
                        INSERT INTO client_sites (
                          id, siteCode, clientId, name, address, managerName, phone, observations, active, createdAt, updatedAt,
                          sourceSiteNumber, latitude, longitude, sourceLatitude, sourceLongitude, tour, passageOrder, gpsStatus, importId
                        )
                        VALUES (?, ?, ?, ?, ?, '', '', ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                        """,
                        (
                            site_id,
                            site_code,
                            client_id,
                            row["site"],
                            row["site"],
                            row["observations"],
                            now,
                            now,
                            str(row["siteNumber"]),
                            row["latitude"],
                            row["longitude"],
                            row["sourceLatitude"],
                            row["sourceLongitude"],
                            row["tour"],
                            row["passageOrder"],
                            row["gpsStatus"],
                            import_id,
                        ),
                    )
                    report["createdSites"] += 1

                existing_asset = conn.execute(
                    """
                    SELECT id FROM equipment_assets
                    WHERE clientId=? AND siteId=? AND lower(equipmentType)=lower('Extincteur') LIMIT 1;
                    """,
                    (client_id, site_id),
                ).fetchone()
                if existing_asset:
                    report["skippedAssets"] += 1
                    continue

                asset_code = next_asset_code(row, reserved_assets)
                history = [{
                    "at": now,
                    "by": "migration",
                    "action": "Création depuis Road Book Moov",
                    "importId": import_id,
                }]
                conn.execute(
                    """
                    INSERT INTO equipment_assets (
                      id, assetCode, clientName, siteAddress, equipmentType, brand, capacity, serialNumber, history, active, createdAt, updatedAt,
                      clientId, siteId, qrCode, qrUrl, equipmentFamily, zone, location, category, owner, frequencyMonths,
                      lastMaintenance, nextMaintenance, state, deploymentStatus, contract, lot, latitude, longitude, tour,
                      passageOrder, gpsStatus, observations, sourceSiteNumber, importId, photos, technicalData
                    )
                    VALUES (?, ?, 'Moov Africa Togo', ?, 'Extincteur', '', 'À confirmer', '', ?, 1, ?, ?,
                      ?, ?, ?, ?, 'Extincteur', '', 'À confirmer sur site', 'Extincteur portatif', 'Client', 6,
                      ?, ?, 'À déployer', 'À déployer', 'MOOV', '', ?, ?, ?, ?, ?, ?, ?, ?, '[]', '{}');
                    """,
                    (
                        str(uuid.uuid4()),
                        asset_code,
                        row["site"],
                        json.dumps(history, ensure_ascii=False),
                        now,
                        now,
                        client_id,
                        site_id,
                        f"QR-{asset_code}",
                        f"/scr-code/#equipment/{asset_code}",
                        today,
                        next_maintenance,
                        row["latitude"],
                        row["longitude"],
                        row["tour"],
                        row["passageOrder"],
                        row["gpsStatus"],
                        row["observations"],
                        str(row["siteNumber"]),
                        import_id,
                    ),
                )
                report["createdAssets"] += 1
        report["after"] = {
            "clients": count_table(conn, "clients"),
            "sites": count_table(conn, "client_sites"),
            "equipment_assets": count_table(conn, "equipment_assets"),
        }
        report["moovAfter"] = {
            "sites": conn.execute("SELECT COUNT(*) FROM client_sites WHERE clientId=?;", (client_id,)).fetchone()[0],
            "equipment_assets": conn.execute("SELECT COUNT(*) FROM equipment_assets WHERE clientId=?;", (client_id,)).fetchone()[0],
            "gpsMissing": conn.execute("SELECT COUNT(*) FROM client_sites WHERE clientId=? AND gpsStatus='Coordonnées GPS à vérifier';", (client_id,)).fetchone()[0],
            "gpsDoubtful": conn.execute("SELECT COUNT(*) FROM client_sites WHERE clientId=? AND gpsStatus='À confirmer';", (client_id,)).fetchone()[0],
        }

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    report_path = REPORT_DIR / f"{import_id}.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({**report, "report": str(report_path.relative_to(ROOT))}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
