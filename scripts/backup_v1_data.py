#!/usr/bin/env python3
"""Create a restorable SCR V1 backup before data migrations."""

from __future__ import annotations

import datetime as _dt
import gzip
import json
import os
import shutil
import sqlite3
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
SQLITE_FILE = DATA_DIR / "scr.sqlite"
JSON_FILE = DATA_DIR / "db.json"
MOOV_FILE = ROOT / "public" / "scr-code" / "imports" / "Road_Book_Deploiement_Extincteurs_MOOV.xlsx"
BACKUP_ROOT = ROOT / "backups"


def copy_if_exists(source: Path, destination: Path, manifest: dict) -> None:
    if not source.exists():
        manifest["missing"].append(str(source.relative_to(ROOT)))
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, destination)
    manifest["files"].append({
        "source": str(source.relative_to(ROOT)),
        "backup": str(destination.relative_to(ROOT)),
        "bytes": destination.stat().st_size,
    })


def sqlite_integrity(path: Path) -> str:
    with sqlite3.connect(path) as conn:
        return conn.execute("PRAGMA integrity_check;").fetchone()[0]


def sqlite_counts(path: Path) -> dict[str, int]:
    tables = [
        "app_settings",
        "catalog_items",
        "clients",
        "client_sites",
        "dossier_events",
        "equipment_assets",
        "environmental_aspects",
        "expenses",
        "opportunities",
        "planning_items",
        "reports",
        "quotes",
        "spare_parts",
        "suppliers",
        "invoices",
        "workflow_tasks",
        "workshop_items",
        "users",
    ]
    counts: dict[str, int] = {}
    with sqlite3.connect(path) as conn:
        existing = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table';")}
        for table in tables:
            counts[table] = conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()[0] if table in existing else 0
    return counts


def write_sql_dump(source: Path, destination: Path) -> None:
    with sqlite3.connect(source) as conn, gzip.open(destination, "wt", encoding="utf-8") as handle:
        for line in conn.iterdump():
            handle.write(f"{line}\n")


def main() -> int:
    stamp = _dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    label = re_safe_label(os.environ.get("BACKUP_LABEL", "v1-data-backup"))
    target = BACKUP_ROOT / f"{stamp}-{label}"
    manifest = {
        "createdAt": _dt.datetime.now(_dt.timezone.utc).isoformat(),
        "purpose": os.environ.get("BACKUP_PURPOSE", "SCR V1 data backup"),
        "files": [],
        "missing": [],
        "checks": {},
    }

    copy_if_exists(SQLITE_FILE, target / "data" / "scr.sqlite", manifest)
    copy_if_exists(JSON_FILE, target / "data" / "db.json", manifest)
    copy_if_exists(MOOV_FILE, target / "public" / "scr-code" / "imports" / MOOV_FILE.name, manifest)

    sqlite_backup = target / "data" / "scr.sqlite"
    if sqlite_backup.exists():
        manifest["checks"]["sqliteIntegrity"] = sqlite_integrity(sqlite_backup)
        manifest["checks"]["counts"] = sqlite_counts(sqlite_backup)
        dump_file = target / "data" / "scr.sqlite.dump.sql.gz"
        write_sql_dump(sqlite_backup, dump_file)
        manifest["files"].append({
            "source": "data/scr.sqlite dump",
            "backup": str(dump_file.relative_to(ROOT)),
            "bytes": dump_file.stat().st_size,
        })

        restore_check = target / "data" / "restore-check.sqlite"
        with gzip.open(dump_file, "rt", encoding="utf-8") as dump, sqlite3.connect(restore_check) as conn:
            conn.executescript(dump.read())
            manifest["checks"]["restoreIntegrity"] = conn.execute("PRAGMA integrity_check;").fetchone()[0]
            manifest["checks"]["restoreCounts"] = sqlite_counts(restore_check)
        restore_check.unlink()

    (target / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    ok = (
        manifest["checks"].get("sqliteIntegrity") == "ok"
        and manifest["checks"].get("restoreIntegrity") == "ok"
        and manifest["checks"].get("counts") == manifest["checks"].get("restoreCounts")
    )
    print(json.dumps({
        "backup": str(target.relative_to(ROOT)),
        "restorable": ok,
        "manifest": str((target / "manifest.json").relative_to(ROOT)),
        "counts": manifest["checks"].get("counts", {}),
        "missing": manifest["missing"],
    }, indent=2, ensure_ascii=False))
    return 0 if ok else 1


def re_safe_label(value: str) -> str:
    cleaned = "".join(char if char.isalnum() or char in "-_" else "-" for char in value.lower()).strip("-")
    return cleaned or "v1-data-backup"


if __name__ == "__main__":
    sys.exit(main())
