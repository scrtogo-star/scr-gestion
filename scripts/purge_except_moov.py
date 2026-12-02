#!/usr/bin/env python3
"""Purge SCR data while preserving Moov core records.

Default mode is a dry run. Destructive execution requires:

  --apply --confirm PURGE_EXCEPT_MOOV

The script preserves:
- users, roles, settings and security events;
- the Moov client record(s);
- sites linked to Moov;
- equipment linked to Moov, including permanent QR/equipment codes.

It clears operational/test records so SCR can restart cleanly around the
Moov referential. Physical uploaded files are not deleted by default.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path


CLEAR_TABLES = [
    "portal_publications",
    "client_requests",
    "client_portal_access",
    "personnel_badges",
    "workflow_tasks",
    "planning_items",
    "environmental_aspects",
    "expenses",
    "suppliers",
    "invoices",
    "quotes",
    "opportunities",
    "workshop_order_items",
    "workshop_orders",
    "workshop_items",
    "reports",
    "dossier_events",
    "uploaded_files",
    "public_inquiries",
]

KEEP_TABLES = [
    "users",
    "user_roles",
    "app_settings",
    "catalog_items",
    "spare_parts",
    "security_events",
]


def rows(conn: sqlite3.Connection, sql: str, params: tuple = ()) -> list[sqlite3.Row]:
    return list(conn.execute(sql, params))


def scalar(conn: sqlite3.Connection, sql: str, params: tuple = ()) -> int:
    value = conn.execute(sql, params).fetchone()
    return int(value[0] or 0) if value else 0


def table_exists(conn: sqlite3.Connection, table: str) -> bool:
    return bool(conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        (table,),
    ).fetchone())


def column_exists(conn: sqlite3.Connection, table: str, column: str) -> bool:
    if not table_exists(conn, table):
        return False
    return any(row[1] == column for row in conn.execute(f"PRAGMA table_info({table})"))


def placeholders(values: set[str]) -> str:
    return ",".join("?" for _ in values) or "''"


def moov_ids(conn: sqlite3.Connection) -> tuple[set[str], set[str], set[str]]:
    client_ids = {
        row["id"]
        for row in rows(conn, """
            SELECT id FROM clients
            WHERE lower(coalesce(name, '') || ' ' || coalesce(clientCode, '') || ' ' || coalesce(email, '') || ' ' || coalesce(address, '')) LIKE '%moov%'
        """)
    } if table_exists(conn, "clients") else set()

    site_ids: set[str] = set()
    if table_exists(conn, "client_sites"):
      if client_ids:
          site_ids.update(row["id"] for row in rows(
              conn,
              f"SELECT id FROM client_sites WHERE clientId IN ({placeholders(client_ids)})",
              tuple(client_ids),
          ))
      site_ids.update(row["id"] for row in rows(conn, """
          SELECT id FROM client_sites
          WHERE lower(coalesce(name, '') || ' ' || coalesce(siteCode, '') || ' ' || coalesce(address, '')) LIKE '%moov%'
      """))

    asset_ids: set[str] = set()
    if table_exists(conn, "equipment_assets"):
        clauses = ["lower(coalesce(assetCode, '') || ' ' || coalesce(clientName, '') || ' ' || coalesce(siteAddress, '')) LIKE '%moov%'"]
        params: list[str] = []
        if client_ids and column_exists(conn, "equipment_assets", "clientId"):
            clauses.append(f"clientId IN ({placeholders(client_ids)})")
            params.extend(client_ids)
        if site_ids and column_exists(conn, "equipment_assets", "siteId"):
            clauses.append(f"siteId IN ({placeholders(site_ids)})")
            params.extend(site_ids)
        asset_ids.update(row["id"] for row in rows(
            conn,
            f"SELECT id FROM equipment_assets WHERE {' OR '.join(clauses)}",
            tuple(params),
        ))

    return client_ids, site_ids, asset_ids


def count_deletions(conn: sqlite3.Connection, client_ids: set[str], site_ids: set[str], asset_ids: set[str]) -> dict:
    summary: dict[str, dict] = {}
    for table in CLEAR_TABLES:
        if table_exists(conn, table):
            summary[table] = {"action": "clear", "delete": scalar(conn, f"SELECT COUNT(*) FROM {table}"), "keep": 0}

    if table_exists(conn, "equipment_assets"):
        total = scalar(conn, "SELECT COUNT(*) FROM equipment_assets")
        keep = len(asset_ids)
        summary["equipment_assets"] = {"action": "delete_non_moov", "delete": max(total - keep, 0), "keep": keep}

    if table_exists(conn, "client_sites"):
        total = scalar(conn, "SELECT COUNT(*) FROM client_sites")
        keep = len(site_ids)
        summary["client_sites"] = {"action": "delete_non_moov", "delete": max(total - keep, 0), "keep": keep}

    if table_exists(conn, "clients"):
        total = scalar(conn, "SELECT COUNT(*) FROM clients")
        keep = len(client_ids)
        summary["clients"] = {"action": "delete_non_moov", "delete": max(total - keep, 0), "keep": keep}

    for table in KEEP_TABLES:
        if table_exists(conn, table):
            summary[table] = {"action": "keep", "delete": 0, "keep": scalar(conn, f"SELECT COUNT(*) FROM {table}")}

    return summary


def delete_non_moov(conn: sqlite3.Connection, table: str, id_set: set[str]) -> None:
    if not table_exists(conn, table):
        return
    if id_set:
        conn.execute(f"DELETE FROM {table} WHERE id NOT IN ({placeholders(id_set)})", tuple(id_set))
    else:
        conn.execute(f"DELETE FROM {table}")


def apply_purge(conn: sqlite3.Connection, client_ids: set[str], site_ids: set[str], asset_ids: set[str]) -> None:
    conn.execute("PRAGMA foreign_keys = OFF")
    for table in CLEAR_TABLES:
        if table_exists(conn, table):
            conn.execute(f"DELETE FROM {table}")
    delete_non_moov(conn, "equipment_assets", asset_ids)
    delete_non_moov(conn, "client_sites", site_ids)
    delete_non_moov(conn, "clients", client_ids)
    conn.execute("PRAGMA foreign_keys = ON")


def main() -> int:
    parser = argparse.ArgumentParser(description="Dry-run or apply purge while preserving Moov core data.")
    parser.add_argument("--db", required=True, help="Path to scr.sqlite")
    parser.add_argument("--apply", action="store_true", help="Actually purge data")
    parser.add_argument("--confirm", default="", help="Must be PURGE_EXCEPT_MOOV when --apply is used")
    parser.add_argument("--backup-dir", default="", help="Backup directory for apply mode")
    args = parser.parse_args()

    db_path = Path(args.db)
    if not db_path.exists():
        raise SystemExit(f"Database not found: {db_path}")
    if args.apply and args.confirm != "PURGE_EXCEPT_MOOV":
        raise SystemExit("Refusing to apply without --confirm PURGE_EXCEPT_MOOV")

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    client_ids, site_ids, asset_ids = moov_ids(conn)
    summary = count_deletions(conn, client_ids, site_ids, asset_ids)

    result = {
        "mode": "apply" if args.apply else "dry-run",
        "database": str(db_path),
        "moov_preserved": {
            "clients": len(client_ids),
            "sites": len(site_ids),
            "equipment_assets": len(asset_ids),
        },
        "tables": summary,
        "note": "Physical files under data/uploads are not deleted by this script.",
    }

    if args.apply:
        backup_dir = Path(args.backup_dir or db_path.parent / "purge-backups")
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
        backup_path = backup_dir / f"scr-before-purge-except-moov-{stamp}.sqlite"
        shutil.copy2(db_path, backup_path)
        conn.execute("BEGIN")
        apply_purge(conn, client_ids, site_ids, asset_ids)
        conn.commit()
        result["backup"] = str(backup_path)
        result["after"] = {
            "clients": scalar(conn, "SELECT COUNT(*) FROM clients") if table_exists(conn, "clients") else 0,
            "sites": scalar(conn, "SELECT COUNT(*) FROM client_sites") if table_exists(conn, "client_sites") else 0,
            "equipment_assets": scalar(conn, "SELECT COUNT(*) FROM equipment_assets") if table_exists(conn, "equipment_assets") else 0,
        }

    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
