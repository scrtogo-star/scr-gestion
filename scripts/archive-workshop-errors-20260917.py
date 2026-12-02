"""Archive only the five audited erroneous lots; no deletes or automatic merges."""
import argparse
import datetime
import json
import sqlite3

MARKER = "archive-workshop-errors-20260917"
TARGETS = {
    "AT-2026-001": {"RAS": "be11ef77-9d6e-409a-8282-415396891c7d"},
    "AT-2026-002": {
        "EXT---PAT---SIT---007": "0437cc86-db34-4390-b4e7-880e8732f8ff",
        "EXT---PAT---SIT---001": "56d78421-b974-4aba-9efb-7575809f96ac",
        "EXT---PAT---SIT---002": "91c675aa-407d-4273-8514-a1e34a4a6dfc",
    },
    "AT-2026-003": {"EXT---BBLOME---CLOG---017": "48d03a10-a535-4def-ae24-3c0e53d74e9a"},
    "AT-2026-004": {"EXT---BBLOME---DIR---001": "140a5824-d344-4c6c-836b-3a8cc8a88dec"},
    "AT-2026-005": {"EXT---BBLOME---CLOG---018": "f48612b3-980c-4089-98a2-a7c078bc5430"},
}


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(db, apply):
    db.row_factory = sqlite3.Row
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    if apply:
        db.execute("BEGIN IMMEDIATE")
    orders = db.execute("SELECT * FROM workshop_orders WHERE orderNumber IN (?,?,?,?,?)", tuple(TARGETS)).fetchall()
    require(len(orders) == 5, "Les cinq lots attendus ne sont pas presents")
    if all(MARKER in order["history"] for order in orders):
        require(all(order["archived"] == 1 for order in orders), "Etat archive incoherent")
        if apply:
            db.rollback()
        return {"status": "already_applied"}
    require(all(MARKER not in order["history"] for order in orders), "Archivage partiel detecte")
    plan = []
    counts = {table: db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] for table in ["clients", "equipment_assets", "reports", "workshop_orders", "workshop_order_items", "workshop_pickups"]}
    for order in orders:
        number = order["orderNumber"]
        require(order["status"] == "reception", f"Statut modifie : {number}")
        items = db.execute("SELECT * FROM workshop_order_items WHERE orderId=?", (order["id"],)).fetchall()
        require({item["equipmentCode"]: item["equipmentAssetId"] for item in items} == TARGETS[number], f"Contenu du lot modifie : {number}")
        for item in items:
            require(item["status"] == "reception", f"Statut modifie : {item['equipmentCode']}")
            require(not any(item[key] for key in ["diagnostic", "operations", "partsUsed", "testsDone", "finalControl"]), f"Travaux ajoutes depuis audit : {item['equipmentCode']}")
            asset = db.execute("SELECT * FROM equipment_assets WHERE id=?", (item["equipmentAssetId"],)).fetchone()
            require(asset and asset["assetCode"] == item["equipmentCode"] and asset["active"] == 1, "Fiche source modifiee")
            require(not asset["clientId"] and not asset["siteId"] and asset["createdAt"].startswith("2026-09-16"), "Fiche source modifiee depuis audit")
            require(db.execute("SELECT count(*) FROM workshop_order_items WHERE equipmentAssetId=?", (asset["id"],)).fetchone()[0] == 1, "Source utilisee dans plusieurs lots")
            require(db.execute("SELECT count(*) FROM workshop_items WHERE equipmentAssetId=?", (asset["id"],)).fetchone()[0] == 0, "Source utilisee dans une ancienne fiche")
            require(db.execute("SELECT count(*) FROM reports WHERE instr(equipmentItems,?)>0 OR instr(equipmentItems,?)>0", (asset["id"], json.dumps(asset["assetCode"], ensure_ascii=False))).fetchone()[0] == 0, "Source utilisee dans un rapport")
            require(not any(entry.get("reportId") for entry in json.loads(asset["history"] or "[]")), "Historique terrain ajoute depuis audit")
            plan.append({"lot": number, "code": asset["assetCode"], "id": asset["id"], "action": "archiver fiche erronee et conserver toutes les donnees"})
            if apply:
                event = {"at": now, "by": "Archivage autorise par SCR", "auditId": MARKER, "action": "Archivage saisie atelier erronee", "workOrderNumber": number, "previousActive": 1, "notes": "Reprise propre des receptions demandee. Fiche conservee, aucune fusion ni suppression."}
                db.execute("UPDATE equipment_assets SET active=0,history=?,updatedAt=? WHERE id=?", (json.dumps(json.loads(asset["history"] or "[]") + [event], ensure_ascii=False), now, asset["id"]))
        if apply:
            event = {"at": now, "by": "Archivage autorise par SCR", "auditId": MARKER, "action": "Archivage lot errone pour reprise propre", "previousArchived": order["archived"], "notes": "Contenu original conserve. Les equipements existants du registre ne sont pas modifies."}
            db.execute("UPDATE workshop_orders SET archived=1,history=?,updatedAt=? WHERE id=?", (json.dumps(json.loads(order["history"] or "[]") + [event], ensure_ascii=False), now, order["id"]))
    if apply:
        for table, count in counts.items():
            require(db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == count, f"Nombre de lignes modifie : {table}")
        require(db.execute("PRAGMA quick_check").fetchone()[0] == "ok", "Integrite SQLite invalide")
        db.commit()
    return {"status": "applied" if apply else "simulation", "lots": 5, "equipment": 7, "deleted_rows": 0, "actions": plan, "counts": counts}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", required=True)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    connection = sqlite3.connect(f"file:{args.db}?mode={'rw' if args.apply else 'ro'}", uri=True, timeout=20)
    try:
        print(json.dumps(run(connection, args.apply), ensure_ascii=False, indent=2))
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()
