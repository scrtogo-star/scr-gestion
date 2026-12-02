#!/usr/bin/env python3
"""Recette V1 SCR: Client -> Site -> Equipement -> QR -> Rapport -> Validation -> Historique -> PDF.

Le script cree uniquement des donnees temporaires prefixees TEST-V1-E2E,
verifie le parcours via l'API locale, puis nettoie les donnees de test.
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
TECH_EMAIL = "test-v1-e2e-tech@scr.local"
MANAGER_EMAIL = "test-v1-e2e-manager@scr.local"
PREFIX = "TEST-V1-E2E"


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


def db_connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def counts(conn: sqlite3.Connection) -> dict[str, int]:
    tables = ["clients", "client_sites", "equipment_assets", "reports", "planning_items", "users", "workflow_tasks", "dossier_events", "environmental_aspects"]
    return {table: conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] for table in tables}


def insert_temp_users(conn: sqlite3.Connection):
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    rows = [
        ("u-test-v1-e2e-tech", "Test V1 E2E Technicien", TECH_EMAIL, "technician"),
        ("u-test-v1-e2e-manager", "Test V1 E2E Direction", MANAGER_EMAIL, "manager"),
    ]
    conn.executemany(
        """
        INSERT OR REPLACE INTO users (id, name, email, role, passwordHash, active, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?)
        """,
        [(user_id, name, email, role, PASSWORD_HASH, now, now) for user_id, name, email, role in rows],
    )
    conn.commit()


def cleanup(conn: sqlite3.Connection, report_id: str | None = None):
    report_filter = [report_id] if report_id else []
    if report_filter:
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
    parser = argparse.ArgumentParser(description="Recette V1 bout en bout SCR")
    parser.add_argument("--base-url", default="http://127.0.0.1:4173", help="URL de l'application SCR")
    args = parser.parse_args()

    report_id = None
    conn = db_connect()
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
          "contactName": "Responsable Recette",
          "phone": "+228 00 00 00 00",
          "email": "recette-v1@scr.local",
          "address": "Site recette SCR",
          "clientType": "Client",
      })
      client = client_data["client"]

      _, site_data = manager.request("POST", "/api/sites", {
          "clientId": client["id"],
          "name": f"{PREFIX} Site",
          "address": "Zone technique recette",
          "managerName": "Responsable Site",
          "phone": "+228 00 00 00 01",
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
          "serialNumber": "SN-V1-E2E-001",
          "frequencyMonths": 6,
          "lastMaintenance": "2026-01-19",
          "latitude": "6.131900",
          "longitude": "1.222800",
          "state": "A verifier",
      })
      asset = asset_data["asset"]
      assert_equal(asset["nextMaintenance"], "2026-07-19", "prochaine maintenance initiale")

      _, lookup_data = technician.request("GET", f"/api/equipment-assets/lookup?code={urllib.parse.quote(asset_code)}")
      assert_equal(lookup_data["asset"]["assetCode"], asset_code, "lookup QR equipement")

      _, planning_data = manager.request("POST", "/api/planning", {
          "type": "maintenance",
          "title": f"{PREFIX} Bon execution maintenance",
          "clientName": client["name"],
          "siteAddress": site["name"],
          "responsible": tech_user["email"],
          "plannedDate": "2026-07-19",
          "recurrence": "none",
          "priority": "haute",
          "status": "planifie",
          "notes": f"{PREFIX}: intervention planifiee pour recette V1.",
      })
      planning = planning_data["item"]
      assert_equal(planning["status"], "planifie", "planning initial")

      _, report_data = technician.request("POST", "/api/reports", {
          "sourcePlanningId": planning["id"],
          "reportType": "maintenance",
          "clientName": client["name"],
          "siteAddress": site["name"],
          "visitDate": "2026-07-19",
          "arrivalTime": "08:00",
          "departureTime": "09:15",
          "interventionStatus": "terminee",
          "gpsLatitude": "6.131900",
          "gpsLongitude": "1.222800",
          "summary": "Recette V1: controle terrain depuis QR et dossier equipement.",
          "recommendations": "Maintenir la frequence semestrielle.",
          "signature": "data:image/png;base64,AAA",
          "equipmentItems": [{
              "assetId": asset["id"],
              "assetCode": asset_code,
              "reference": asset_code,
              "location": site["name"],
              "category": "Extincteur",
              "model": "SCR Test 6 kg",
              "status": "conforme",
              "action": "aucune",
              "notes": "Controle conforme durant la recette V1.",
              "checklist": {"pression": "OK", "signalisation": "OK"},
          }],
      })
      report = report_data["report"]
      report_id = report["id"]
      assert_equal(report["status"], "Brouillon", "statut initial rapport")

      _, updated_asset_data = technician.request("GET", f"/api/equipment-assets/{urllib.parse.quote(asset_code)}")
      updated_asset = updated_asset_data["asset"]
      assert_equal(updated_asset["lastMaintenance"], "2026-07-19", "derniere maintenance apres rapport")
      assert_equal(updated_asset["nextMaintenance"], "2027-01-19", "prochaine maintenance apres rapport")
      assert_true(any(item.get("reportId") == report_id for item in updated_asset["history"]), "historique equipement lie au rapport")

      _, submitted = technician.request("PATCH", f"/api/reports/{report_id}/status", {"status": "Soumis validation"})
      assert_equal(submitted["report"]["status"], "Soumis validation", "soumission rapport")

      task_rows = conn.execute(
          "SELECT status FROM workflow_tasks WHERE sourceId = ? AND createdByRule = 'report_validation_manager'",
          (report_id,),
      ).fetchall()
      assert_true(len(task_rows) == 1 and task_rows[0]["status"] == "ouverte", "tache validation Direction ouverte")

      status, report_html = manager.request("GET", f"/api/reports/{report_id}/print?print=1", expect_json=False)
      assert_equal(status, 200, "apercu PDF/HTML rapport")
      report_html_text = report_html.decode("utf-8", "replace")
      assert_true("Fiche qualite V1" in report_html_text, "fiche qualite presente dans le rapport")
      assert_true(asset_code in report_html_text, "code equipement present dans le rapport")
      assert_true("Validation interne" in report_html_text, "statut de validation present dans le rapport")
      assert_true("Historique" not in report_html_text or "Rapport" in report_html_text, "contenu rapport coherent")

      _, validated = manager.request("PATCH", f"/api/reports/{report_id}/status", {"status": "Valide"})
      assert_equal(validated["report"]["status"], "Valide", "validation Direction")

      planning_after = conn.execute(
          "SELECT status, sourceReportId, notes FROM planning_items WHERE id = ?",
          (planning["id"],),
      ).fetchone()
      assert_true(planning_after is not None, "planning lie retrouve apres validation")
      assert_equal(planning_after["status"], "realise", "planning realise apres validation rapport")
      assert_equal(planning_after["sourceReportId"], report_id, "planning lie au rapport valide")
      assert_true(report["reportNumber"] in planning_after["notes"], "note planning contient le rapport valide")

      task_status = conn.execute(
          "SELECT status FROM workflow_tasks WHERE sourceId = ? AND createdByRule = 'report_validation_manager'",
          (report_id,),
      ).fetchone()
      assert_true(task_status and task_status["status"] == "cloturee", "tache validation cloturee")

      integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
      assert_equal(integrity, "ok", "integrite SQLite pendant recette")

      return_payload = {
          "ok": True,
          "reportNumber": report["reportNumber"],
          "assetCode": asset_code,
          "checks": [
              "client cree",
              "site cree",
              "equipement cree",
              "lookup QR valide",
              "rapport cree",
              "historique equipement mis a jour",
              "rapport soumis",
              "apercu rapport disponible",
              "contenu rapport verifie",
              "rapport valide",
              "planning realise automatiquement",
              "tache validation cloturee",
          ],
      }
      print(json.dumps(return_payload, ensure_ascii=False, indent=2))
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
