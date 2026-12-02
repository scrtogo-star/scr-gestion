#!/usr/bin/env python3
"""Reset SCR demo/test accounts to known credentials for field recipe."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import datetime as dt
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "scr.sqlite"

ACCOUNTS = [
    ("u-tech-1", "Nadia Martin", "tech@scr.local", "technician", "terrain123"),
    ("u-sales-1", "Commercial SCR", "commercial@scr.local", "sales", "vente123"),
    ("u-accounting-1", "Comptabilite SCR", "comptable@scr.local", "accountant", "finance123"),
    ("u-manager-1", "Direction SCR", "direction@scr.local", "manager", "admin123"),
]


def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000, dklen=32).hex()
    return f"{salt}:{digest}"


def main() -> int:
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    conn = sqlite3.connect(DB_PATH)
    try:
        integrity = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        if integrity != "ok":
            raise RuntimeError(f"Base SQLite non saine: {integrity}")

        for user_id, name, email, role, password in ACCOUNTS:
            existing = conn.execute("SELECT id, name FROM users WHERE id = ? OR email = ?", (user_id, email)).fetchone()
            display_name = existing[1] if existing and existing[1] else name
            conn.execute(
                """
                INSERT OR REPLACE INTO users (id, name, email, role, passwordHash, active, createdAt, updatedAt)
                VALUES (?, ?, ?, ?, ?, 1, COALESCE((SELECT createdAt FROM users WHERE id = ?), ?), ?)
                """,
                (user_id, display_name, email, role, hash_password(password), user_id, now, now),
            )

        conn.commit()
        integrity_after = conn.execute("PRAGMA integrity_check;").fetchone()[0]
        if integrity_after != "ok":
            raise RuntimeError(f"Base SQLite non saine apres reset: {integrity_after}")

        print(json.dumps({
            "ok": True,
            "accounts": [
                {"email": email, "role": role, "password": password}
                for _, _, email, role, password in ACCOUNTS
            ],
        }, ensure_ascii=False, indent=2))
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
