#!/usr/bin/env python3
"""Recette V1 des photos, fichiers et apercu PDF rapport terrain.

Le script cree des donnees temporaires prefixees TEST-V1-MEDIA,
verifie que les medias sont repris dans l'apercu imprimable, puis nettoie.
"""

from __future__ import annotations

import argparse
import http.cookiejar
import json
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "scr.sqlite"
PASSWORD_HASH = "0ecb6e9f3c949c9d1bda027549bcb4fb:3218a06696f0604f2aaca08487551d0e6c13060dbd4a55e5fa2d67a207023de1"
PASSWORD = "TempTest2026!"
TECH_EMAIL = "test-v1-media-tech@scr.local"
MANAGER_EMAIL = "test-v1-media-manager@scr.local"
PREFIX = "TEST-V1-MEDIA"

RED_PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lVQO6QAAAABJRU5ErkJggg=="
GREEN_PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
BLUE_PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/C/HwAHggJ/PchI7wAAAABJRU5ErkJggg=="


class ApiClient:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.cookie_jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookie_jar))

    def request(self, method: str, path: str, payload: dict | None = None, expect_json: bool = True):
        body = None
        headers = {}
        if payload is not None:
            body = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(f"{self.base_url}{path}", data=body, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=15) as response:
                data = response.read()
                content_type = response.headers.get("Content-Type", "")
                if expect_json and "application/json" in content_type:
                    return response.status, json.loads(data.decode("utf-8"))
                return response.status, data
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", "replace")
            raise AssertionError(f"{method} {path} -> HTTP {exc.code}: {detail}") from exc
        except urllib.error.URLError as exc:
            raise AssertionError(f"{method} {path} impossible: {exc}") from exc

    def login(self, email: str):
        status, data = self.request("POST", "/api/login", {"email": email, "password": PASSWORD})
        assert_equal(status, 200, f"login {email}")
        return data["user"]


def assert_equal(actual, expected, label: str):
    if actual != expected:
        raise AssertionError(f"{label}: attendu {expected!r}, obtenu {actual!r}")


def assert_true(condition: bool, label: str):
    if not condition:
        raise AssertionError(label)


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def insert_temp_users(conn: sqlite3.Connection):
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    rows = [
        ("u-test-v1-media-tech", "Test V1 Media Technicien", TECH_EMAIL, "technician"),
        ("u-test-v1-media-manager", "Test V1 Media Direction", MANAGER_EMAIL, "manager"),
    ]
    conn.executemany(
        """
        INSERT OR REPLACE INTO users (id, name, email, role, passwordHash, active, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?)
        """,
        [(user_id, name, email, role, PASSWORD_HASH, now, now) for user_id, name, email, role in rows],
    )
    conn.commit()


def counts(conn: sqlite3.Connection) -> dict[str, int]:
    tables = ["clients", "client_sites", "equipment_assets", "reports", "planning_items", "users", "workflow_tasks", "dossier_events"]
    return {table: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] for table in tables}


def cleanup(conn: sqlite3.Connection, report_id: str | None = None):
    if report_id:
        conn.execute("DELETE FROM workflow_tasks WHERE sourceId = ?", (report_id,))
        conn.execute("DELETE FROM environmental_aspects WHERE sourceReportId = ?", (report_id,))
        conn.execute("DELETE FROM planning_items WHERE sourceReportId = ?", (report_id,))
        conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
        conn.execute("DELETE FROM dossier_events WHERE dossierId = ?", (report_id,))
    conn.execute("DELETE FROM dossier_events WHERE userEmail IN (?, ?)", (TECH_EMAIL, MANAGER_EMAIL))
    conn.execute("DELETE FROM workflow_tasks WHERE detail LIKE ? OR title LIKE ?", (f"%{PREFIX}%", f"%{PREFIX}%"))
    conn.execute("DELETE FROM planning_items WHERE title LIKE ? OR clientName LIKE ? OR siteAddress LIKE ? OR notes LIKE ?", (f"%{PREFIX}%", f"%{PREFIX}%", f"%{PREFIX}%", f"%{PREFIX}%"))
    conn.execute("DELETE FROM equipment_assets WHERE assetCode LIKE ?", (f"{PREFIX}%",))
    conn.execute("DELETE FROM client_sites WHERE name LIKE ? OR siteCode LIKE ?", (f"{PREFIX}%", f"{PREFIX}%"))
    conn.execute("DELETE FROM clients WHERE name LIKE ? OR email IN (?, ?)", (f"{PREFIX}%", TECH_EMAIL, MANAGER_EMAIL))
    conn.execute("DELETE FROM users WHERE email IN (?, ?)", (TECH_EMAIL, MANAGER_EMAIL))
    conn.commit()


def main() -> int:
    parser = argparse.ArgumentParser(description="Recette V1 medias et apercu PDF rapport SCR")
    parser.add_argument("--base-url", default="http://127.0.0.1:4173")
    args = parser.parse_args()

    report_id = None
    conn = connect()
    before = counts(conn)

    try:
        cleanup(conn)
        insert_temp_users(conn)

        manager = ApiClient(args.base_url)
        technician = ApiClient(args.base_url)
        manager.login(MANAGER_EMAIL)
        tech_user = technician.login(TECH_EMAIL)

        _, client_data = manager.request("POST", "/api/clients", {
            "name": f"{PREFIX} Client",
            "contactName": "Responsable Media",
            "phone": "+228 00 00 00 02",
            "email": "media-v1@scr.local",
            "address": "Site media SCR",
            "clientType": "Client",
        })
        client = client_data["client"]

        _, site_data = manager.request("POST", "/api/sites", {
            "clientId": client["id"],
            "name": f"{PREFIX} Site",
            "address": "Zone media recette",
            "managerName": "Responsable Site",
            "phone": "+228 00 00 00 03",
        })
        site = site_data["site"]

        asset_code = f"{PREFIX}-EXT-001"
        _, asset_data = manager.request("POST", "/api/equipment-assets", {
            "assetCode": asset_code,
            "clientId": client["id"],
            "siteId": site["id"],
            "clientName": client["name"],
            "siteAddress": site["name"],
            "equipmentType": "Extincteur",
            "equipmentFamily": "Extincteur",
            "brand": "SCR Test",
            "capacity": "6 kg",
            "serialNumber": "SN-V1-MEDIA-001",
            "frequencyMonths": 6,
            "lastMaintenance": "2026-01-19",
            "state": "A verifier",
        })
        asset = asset_data["asset"]

        _, planning_data = manager.request("POST", "/api/planning", {
            "type": "maintenance",
            "title": f"{PREFIX} Intervention media",
            "clientName": client["name"],
            "siteAddress": site["name"],
            "responsible": tech_user["email"],
            "plannedDate": "2026-07-19",
            "recurrence": "none",
            "priority": "haute",
            "status": "planifie",
            "notes": f"{PREFIX}: controle photos fichiers PDF.",
        })
        planning = planning_data["item"]

        _, report_data = technician.request("POST", "/api/reports", {
            "sourcePlanningId": planning["id"],
            "reportType": "maintenance",
            "clientName": client["name"],
            "siteAddress": site["name"],
            "visitDate": "2026-07-19",
            "arrivalTime": "10:00",
            "departureTime": "11:10",
            "interventionStatus": "terminee",
            "summary": "Recette media V1: rapport avec photos terrain et pieces jointes.",
            "anomalies": "Manometre illisible sur un extincteur de test.",
            "recommendations": "Remplacer le manometre et conserver les photos dans le dossier client.",
            "signature": BLUE_PIXEL,
            "photos": [RED_PIXEL, GREEN_PIXEL],
            "sectionFiles": {
                "summary": [{"name": "resume-photo.png", "type": "image/png", "dataUrl": BLUE_PIXEL}],
                "anomalies": [{"name": "anomalie-photo.png", "type": "image/png", "dataUrl": RED_PIXEL}],
                "recommendations": [{"name": "recommandation-photo.png", "type": "image/png", "dataUrl": GREEN_PIXEL}],
            },
            "anomalyItems": [{
                "id": "anom-media-1",
                "equipmentRef": asset_code,
                "location": site["name"],
                "description": "Photo d'anomalie structuree visible dans le PDF.",
                "severity": "haute",
                "recommendation": "Prevoir remplacement de piece.",
                "priority": "haute",
                "status": "ouverte",
                "quoteRequired": True,
                "photo": RED_PIXEL,
            }],
            "equipmentItems": [{
                "assetId": asset["id"],
                "assetCode": asset_code,
                "reference": asset_code,
                "location": site["name"],
                "category": "Extincteur",
                "model": "SCR Test 6 kg",
                "status": "anomalie",
                "action": "devis",
                "notes": "Controle avec photo equipement.",
                "photo": GREEN_PIXEL,
                "checklist": {"pression": "NOK", "signalisation": "OK"},
            }],
        })
        report = report_data["report"]
        report_id = report["id"]

        status, html = manager.request("GET", f"/api/reports/{urllib.parse.quote(report_id)}/print?print=1", expect_json=False)
        assert_equal(status, 200, "apercu rapport media")
        text = html.decode("utf-8", "replace")
        assert_true(text.count("data:image/png;base64,") >= 7, "photos integrees dans l'apercu imprimable")
        assert_true("Galerie photos" in text, "galerie photos presente")
        assert_true("resume-photo.png" in text, "photo resume presente")
        assert_true("anomalie-photo.png" in text, "photo anomalie presente")
        assert_true("recommandation-photo.png" in text, "photo recommandation presente")
        assert_true("structuree visible dans le PDF" in text, "anomalie detaillee presente")
        assert_true("@page { size: A4 portrait" in text, "format A4 portrait present")
        assert_true("printWhenImagesReady" in text, "impression attend le chargement des images")

        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        assert_equal(integrity, "ok", "integrite SQLite pendant recette media")

        print(json.dumps({
            "ok": True,
            "reportNumber": report["reportNumber"],
            "checks": [
                "rapport temporaire avec photos cree",
                "pieces jointes image resume/anomalies/recommandations reprises",
                "photo anomalie structuree reprise",
                "photo equipement reprise",
                "apercu imprimable A4 disponible",
                "impression attend le chargement des images",
            ],
        }, ensure_ascii=False, indent=2))
        return 0
    finally:
        cleanup(conn, report_id)
        after = counts(conn)
        conn.close()
        if before != after:
            print(json.dumps({"warning": "compteurs differents apres nettoyage", "before": before, "after": after}, ensure_ascii=False, indent=2), file=sys.stderr)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AssertionError as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False, indent=2), file=sys.stderr)
        raise SystemExit(1)
