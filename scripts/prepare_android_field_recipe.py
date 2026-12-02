#!/usr/bin/env python3
"""Prepare a dedicated Android field-recipe dataset without touching Moov data."""

from __future__ import annotations

import datetime as dt
import json
import sqlite3
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "scr.sqlite"

CLIENT_ID = "client-recette-terrain-scr"
SITE_ID = "site-recette-terrain-scr"
PLANNING_ID = "planning-recette-terrain-android-001"
TECH_ID = "u-tech-1"
TECH_EMAIL = "tech@scr.local"


def today() -> str:
    return dt.date.today().isoformat()


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def add_months(date_text: str, months: int) -> str:
    year, month, day = map(int, date_text.split("-"))
    month += months
    year += (month - 1) // 12
    month = ((month - 1) % 12) + 1
    month_days = [31, 29 if year % 4 == 0 and (year % 100 != 0 or year % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    return dt.date(year, month, min(day, month_days[month - 1])).isoformat()


def execute(conn: sqlite3.Connection, sql: str, values: tuple):
    conn.execute(sql, values)


def main() -> int:
    created_at = now()
    visit_date = today()
    last_maintenance = add_months(visit_date, -6)
    next_maintenance = visit_date

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        integrity = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"Base SQLite non saine: {integrity}")

        tech = conn.execute("SELECT id, email, active FROM users WHERE id = ?", (TECH_ID,)).fetchone()
        if not tech or not tech["active"]:
            raise RuntimeError(f"Compte technicien de recette introuvable ou inactif: {TECH_EMAIL}")

        execute(conn, """
            INSERT OR REPLACE INTO clients
              (id, clientCode, name, contactName, phone, email, address, clientType, observations, history, active, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
        """, (
            CLIENT_ID,
            "RECETTE-CLI-001",
            "RECETTE TERRAIN SCR",
            "Responsable Recette SCR",
            "+228 70 28 88 12",
            "recette@scr.local",
            "Site de demonstration SCR - Lome",
            "Client test",
            "Client dedie a la recette terrain Android. Ne pas utiliser pour Moov.",
            json.dumps([{"at": created_at, "action": "Preparation recette terrain Android"}], ensure_ascii=False),
            created_at,
            created_at,
        ))

        execute(conn, """
            INSERT OR REPLACE INTO client_sites
              (id, siteCode, clientId, name, address, managerName, phone, observations, active, createdAt, updatedAt,
               sourceSiteNumber, latitude, longitude, sourceLatitude, sourceLongitude, tour, passageOrder, gpsStatus, importId)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            SITE_ID,
            "RECETTE-SITE-001",
            CLIENT_ID,
            "RECETTE TERRAIN - SITE DEMO",
            "Zone test SCR, Lome",
            "Responsable Site Recette",
            "+228 96 62 08 08",
            "Site dedie aux tests Android: photos, QR, GPS, signature, rapport PDF.",
            created_at,
            created_at,
            "RECETTE-001",
            "6.131900",
            "1.222800",
            "6.131900",
            "1.222800",
            "RECETTE",
            1,
            "valide",
            "RECETTE-ANDROID",
        ))

        assets = [
            ("RECETTE-EXT-001", "Extincteur", "SICLI", "Poudre ABC 6 kg", "Hall accueil", "Conforme attendu"),
            ("RECETTE-RIA-001", "RIA", "DESAUTEL", "DN25", "Couloir technique", "Verifier pression et accessibilite"),
            ("RECETTE-SSI-001", "Detection incendie", "ESSER", "Centrale SSI", "Local securite", "Verifier voyant defaut et essais"),
        ]
        for index, (asset_code, equipment_type, brand, capacity, location, observations) in enumerate(assets, start=1):
            execute(conn, """
                INSERT OR REPLACE INTO equipment_assets
                  (id, assetCode, clientName, siteAddress, equipmentType, brand, capacity, serialNumber, history, active, createdAt, updatedAt,
                   clientId, siteId, qrCode, qrUrl, equipmentFamily, zone, location, category, owner, frequencyMonths,
                   lastMaintenance, nextMaintenance, state, deploymentStatus, contract, lot, latitude, longitude, tour, passageOrder,
                   gpsStatus, observations, sourceSiteNumber, importId, photos, photoBefore, photoAfter, technicalData)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                        ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                f"asset-{asset_code.lower()}",
                asset_code,
                "RECETTE TERRAIN SCR",
                "RECETTE TERRAIN - SITE DEMO",
                equipment_type,
                brand,
                capacity,
                f"SN-{asset_code}",
                json.dumps([{"at": created_at, "by": "Codex", "action": "Creation equipement recette Android"}], ensure_ascii=False),
                created_at,
                created_at,
                CLIENT_ID,
                SITE_ID,
                asset_code,
                f"/scr-code/#equipment/{asset_code}",
                equipment_type,
                "Zone recette",
                location,
                equipment_type,
                "Client",
                6,
                last_maintenance,
                next_maintenance,
                "A controler",
                "En service",
                "RECETTE ANDROID",
                "LOT-RECETTE",
                "6.131900",
                "1.222800",
                "RECETTE",
                index,
                "valide",
                observations,
                "RECETTE-001",
                "RECETTE-ANDROID",
                "[]",
                "",
                "",
                json.dumps({"recette": True, "mobile": "Android"}, ensure_ascii=False),
            ))

        execute(conn, """
            INSERT OR REPLACE INTO planning_items
              (id, type, title, clientName, siteAddress, responsible, plannedDate, recurrence, priority, status, notes, sourceReportId, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            PLANNING_ID,
            "maintenance",
            "RECETTE ANDROID - Controle equipements demo",
            "RECETTE TERRAIN SCR",
            "RECETTE TERRAIN - SITE DEMO",
            TECH_EMAIL,
            visit_date,
            "none",
            "haute",
            "planifie",
            "Scenario test: scan/identification QR, controle equipement, photos, fichiers, GPS, anomalie, signature, soumission.",
            "",
            created_at,
            created_at,
        ))

        conn.commit()
        integrity_after = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        if integrity_after != "ok":
            raise RuntimeError(f"Base SQLite non saine apres preparation: {integrity_after}")

        counts = {
            "clients_recette": conn.execute("SELECT COUNT(*) FROM clients WHERE id = ?", (CLIENT_ID,)).fetchone()[0],
            "sites_recette": conn.execute("SELECT COUNT(*) FROM client_sites WHERE id = ?", (SITE_ID,)).fetchone()[0],
            "equipements_recette": conn.execute("SELECT COUNT(*) FROM equipment_assets WHERE importId = 'RECETTE-ANDROID'").fetchone()[0],
            "planning_recette": conn.execute("SELECT COUNT(*) FROM planning_items WHERE id = ?", (PLANNING_ID,)).fetchone()[0],
            "moov_sites": conn.execute("SELECT COUNT(*) FROM client_sites WHERE name LIKE '%MOOV%' OR siteCode LIKE 'MOOV%'").fetchone()[0],
            "moov_assets": conn.execute("SELECT COUNT(*) FROM equipment_assets WHERE importId LIKE '%MOOV%' OR clientName LIKE '%MOOV%'").fetchone()[0],
        }
        print(json.dumps({
            "ok": True,
            "client": "RECETTE TERRAIN SCR",
            "site": "RECETTE TERRAIN - SITE DEMO",
            "technician": TECH_EMAIL,
            "plannedDate": visit_date,
            "equipmentCodes": [asset[0] for asset in assets],
            "counts": counts,
        }, ensure_ascii=False, indent=2))
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
