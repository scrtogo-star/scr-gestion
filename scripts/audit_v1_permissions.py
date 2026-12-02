#!/usr/bin/env python3
"""Audit V1 des droits d'accès par role SCR."""

from __future__ import annotations

import argparse
import http.cookiejar
import json
import sqlite3
import time
import urllib.error
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "scr.sqlite"
PASSWORD_HASH = "0ecb6e9f3c949c9d1bda027549bcb4fb:3218a06696f0604f2aaca08487551d0e6c13060dbd4a55e5fa2d67a207023de1"
PASSWORD = "TempTest2026!"
PREFIX = "audit-v1-role"

USERS = {
    "technician": ("u-audit-v1-tech", "Audit V1 Technicien", f"{PREFIX}-tech@scr.local"),
    "sales": ("u-audit-v1-sales", "Audit V1 Commercial", f"{PREFIX}-sales@scr.local"),
    "accountant": ("u-audit-v1-accountant", "Audit V1 Comptabilite", f"{PREFIX}-accounting@scr.local"),
    "manager": ("u-audit-v1-manager", "Audit V1 Direction", f"{PREFIX}-manager@scr.local"),
}


class Client:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def request(self, method: str, path: str, payload: dict | None = None) -> tuple[int, str]:
        body = None
        headers = {}
        if payload is not None:
            body = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(f"{self.base_url}{path}", data=body, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=15) as response:
                return response.status, response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            return exc.code, exc.read().decode("utf-8", "replace")
        except urllib.error.URLError as exc:
            raise AssertionError(f"{method} {path} impossible: {exc}") from exc

    def login(self, email: str):
        status, body = self.request("POST", "/api/login", {"email": email, "password": PASSWORD})
        if status != 200:
            raise AssertionError(f"login {email}: HTTP {status} {body}")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def insert_users(conn: sqlite3.Connection):
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    rows = [
        (user_id, name, email, role, PASSWORD_HASH, now, now)
        for role, (user_id, name, email) in USERS.items()
    ]
    conn.executemany(
        """
        INSERT OR REPLACE INTO users (id, name, email, role, passwordHash, active, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?)
        """,
        rows,
    )
    conn.commit()


def cleanup(conn: sqlite3.Connection):
    conn.execute("DELETE FROM users WHERE email LIKE ?", (f"{PREFIX}-%",))
    conn.commit()


def expect(status: int, allowed: set[int], label: str):
    if status not in allowed:
        raise AssertionError(f"{label}: statut HTTP {status}, attendu {sorted(allowed)}")


def run_audit(base_url: str) -> dict:
    routes = [
        ("GET", "/api/reports"),
        ("GET", "/api/planning"),
        ("GET", "/api/equipment-assets"),
        ("GET", "/api/workshop"),
        ("GET", "/api/commercial"),
        ("GET", "/api/quotes"),
        ("GET", "/api/invoices"),
        ("GET", "/api/suppliers"),
        ("GET", "/api/expenses"),
        ("GET", "/api/dossier-events"),
        ("GET", "/api/users"),
    ]
    expected = {
        "technician": {
            "/api/reports": {200},
            "/api/planning": {200},
            "/api/equipment-assets": {200},
            "/api/workshop": {200},
            "/api/commercial": {403},
            "/api/quotes": {403},
            "/api/invoices": {403},
            "/api/suppliers": {403},
            "/api/expenses": {403},
            "/api/dossier-events": {403},
            "/api/users": {403},
        },
        "sales": {
            "/api/reports": {200},
            "/api/planning": {200},
            "/api/equipment-assets": {200},
            "/api/workshop": {200},
            "/api/commercial": {200},
            "/api/quotes": {200},
            "/api/invoices": {403},
            "/api/suppliers": {403},
            "/api/expenses": {403},
            "/api/dossier-events": {200},
            "/api/users": {403},
        },
        "accountant": {
            "/api/reports": {200},
            "/api/planning": {403},
            "/api/equipment-assets": {200},
            "/api/workshop": {200},
            "/api/commercial": {403},
            "/api/quotes": {200},
            "/api/invoices": {200},
            "/api/suppliers": {200},
            "/api/expenses": {200},
            "/api/dossier-events": {200},
            "/api/users": {403},
        },
        "manager": {
            "/api/reports": {200},
            "/api/planning": {200},
            "/api/equipment-assets": {200},
            "/api/workshop": {200},
            "/api/commercial": {200},
            "/api/quotes": {200},
            "/api/invoices": {200},
            "/api/suppliers": {200},
            "/api/expenses": {200},
            "/api/dossier-events": {200},
            "/api/users": {200},
        },
    }
    results = {}
    for role, (_, _, email) in USERS.items():
        client = Client(base_url)
        client.login(email)
        role_results = {}
        for method, path in routes:
            status, _ = client.request(method, path)
            expect(status, expected[role][path], f"{role} {method} {path}")
            role_results[path] = status
        results[role] = role_results
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit V1 des permissions SCR")
    parser.add_argument("--base-url", default="http://127.0.0.1:4173")
    args = parser.parse_args()

    conn = connect()
    try:
        cleanup(conn)
        insert_users(conn)
        results = run_audit(args.base_url)
        integrity = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        if integrity != "ok":
            raise AssertionError(f"integrite SQLite: {integrity}")
        print(json.dumps({"ok": True, "roles": results}, ensure_ascii=False, indent=2))
        return 0
    finally:
        cleanup(conn)
        conn.close()


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except AssertionError as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False, indent=2))
        raise SystemExit(1)
