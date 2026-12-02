#!/usr/bin/env python3
"""Import prepared extinguisher assets into SCR Gestion SQLite.

The script is intentionally defensive: it refuses to overwrite existing
equipment and only inserts rows from a previously reviewed JSON payload.
"""

from __future__ import annotations

import json
import sqlite3
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path


DB_PATH = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/app/data/scr.sqlite")
DATA_PATH = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("/app/data/imports/parc_extincteurs_equipements_individuels.json")
EXPECTED_COUNT = int(sys.argv[3]) if len(sys.argv) > 3 else 434


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def one(conn: sqlite3.Connection, sql: str, params=()):
    return conn.execute(sql, params).fetchone()


def main() -> int:
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    assets = payload.get("assets", [])
    if len(assets) != EXPECTED_COUNT:
        raise RuntimeError(f"Import refused: expected {EXPECTED_COUNT} assets, got {len(assets)}")

    codes = [item["assetCode"] for item in assets]
    if len(set(codes)) != len(codes):
        raise RuntimeError("Import refused: duplicate asset codes in source payload")

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("BEGIN IMMEDIATE")

        placeholders = ",".join("?" for _ in codes)
        existing = one(conn, f"SELECT COUNT(*) AS n FROM equipment_assets WHERE assetCode IN ({placeholders})", codes)
        if existing and existing["n"]:
            raise RuntimeError(f"Import refused: {existing['n']} proposed asset codes already exist")

        inserted = 0
        touched_clients: dict[str, int] = {}
        for asset in assets:
            client_name = asset["clientName"]
            site_name = asset["siteAddress"]
            client = one(conn, "SELECT * FROM clients WHERE name = ? AND active = 1", (client_name,))
            if client is None:
                raise RuntimeError(f"Import refused: client not found: {client_name}")

            site = one(
                conn,
                "SELECT * FROM client_sites WHERE clientId = ? AND name = ? AND active = 1",
                (client["id"], site_name),
            )
            if site is None:
                sites = conn.execute(
                    "SELECT * FROM client_sites WHERE clientId = ? AND active = 1 ORDER BY name",
                    (client["id"],),
                ).fetchall()
                if len(sites) != 1:
                    raise RuntimeError(f"Import refused: site not found or ambiguous for {client_name}: {site_name}")
                site = sites[0]

            technical_data = {
                "source": "Import parc extincteurs logistique",
                "sourceDocument": asset.get("sourceDocument", ""),
                "sourceEquipmentType": asset.get("sourceEquipmentType", ""),
                "agent": asset.get("agent", ""),
                "capacity": asset.get("capacity", ""),
                "controlTemplate": "extincteur",
                "importId": asset.get("importId", ""),
            }
            history = [
                {
                    "date": now(),
                    "type": "import",
                    "title": "Import initial parc extincteurs",
                    "detail": f"Équipement créé depuis {asset.get('sourceDocument', 'document source')}.",
                    "source": "SCR Gestion",
                }
            ]
            conn.execute(
                """
                INSERT INTO equipment_assets (
                    id, assetCode, clientName, siteAddress, equipmentType, brand, capacity,
                    serialNumber, history, active, createdAt, updatedAt, clientId, siteId,
                    qrCode, qrUrl, equipmentFamily, zone, location, category, owner,
                    frequencyMonths, lastMaintenance, nextMaintenance, state, deploymentStatus,
                    contract, lot, latitude, longitude, tour, gpsStatus, observations, importId,
                    photos, photoBefore, photoAfter, technicalData
                ) VALUES (
                    ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, '',
                    ?, '', '', ?, ?,
                    '', '', '', '', '', '', ?, ?,
                    '[]', '', '', ?
                )
                """,
                (
                    asset["id"] or str(uuid.uuid4()),
                    asset["assetCode"],
                    client_name,
                    site["name"],
                    asset.get("equipmentType", "Extincteur"),
                    asset.get("brand", ""),
                    asset.get("capacity", ""),
                    asset.get("serialNumber", ""),
                    json.dumps(history, ensure_ascii=False),
                    now(),
                    now(),
                    client["id"],
                    site["id"],
                    asset.get("qrCode", asset["assetCode"]),
                    asset.get("qrUrl", f"/scr-code/#equipment/{asset['assetCode']}"),
                    asset.get("equipmentFamily", "Extincteur"),
                    asset.get("zone", ""),
                    asset.get("location", ""),
                    asset.get("category", "Extincteurs"),
                    int(asset.get("frequencyMonths") or 12),
                    asset.get("state", "À vérifier"),
                    asset.get("deploymentStatus", "inventaire_importe"),
                    asset.get("observations", ""),
                    asset.get("importId", ""),
                    json.dumps(technical_data, ensure_ascii=False),
                ),
            )
            inserted += 1
            touched_clients[client["id"]] = touched_clients.get(client["id"], 0) + 1

        event_time = now()
        for client_id, count in touched_clients.items():
            conn.execute(
                """
                INSERT INTO dossier_events (
                    id, dossierType, dossierId, eventAt, userId, userEmail, action, detail, createdAt
                ) VALUES (?, 'client', ?, ?, '', 'codex', 'import_parc_extincteurs', ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    client_id,
                    event_time,
                    json.dumps({"equipmentInserted": count, "importId": "parc-extincteurs-logistique-2026-09-13"}, ensure_ascii=False),
                    event_time,
                ),
            )

        conn.commit()
        print(json.dumps({"ok": True, "equipmentInserted": inserted, "clientsTouched": len(touched_clients)}, ensure_ascii=False))
        return 0
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
