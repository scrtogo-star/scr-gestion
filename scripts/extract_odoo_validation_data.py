from __future__ import annotations

import json
import re
import sqlite3
from collections import Counter, defaultdict
from datetime import date, datetime
from pathlib import Path

from openpyxl import load_workbook


ROOT = Path("/Users/josias/Documents/SCR - GESTION")
ODOO_DIR = Path("/Users/josias/Documents/Codex/EXPORT ODOO/FICHIER_PREPARES_IMPORT_SCR")
DB_PATH = ROOT / "data" / "scr.sqlite"
OUT_DIR = ROOT / "outputs" / "odoo-validation"
OUT_JSON = OUT_DIR / "odoo-validation-data.json"


ORG_HINTS = [
    "africa",
    "agence",
    "agl",
    "arcep",
    "asecna",
    "association",
    "bank",
    "banque",
    "batiment",
    "bb",
    "boulangerie",
    "cabinet",
    "caisse",
    "centre",
    "chambre",
    "china",
    "clinique",
    "compagnie",
    "comptoir",
    "corlay",
    "coton",
    "direction",
    "energie",
    "energy",
    "global",
    "groupe",
    "hotel",
    "industrie",
    "industries",
    "logistics",
    "lome",
    "lomé",
    "mall",
    "marketing",
    "ministere",
    "ministère",
    "office",
    "pia",
    "port",
    "s.a",
    "sa",
    "sarl",
    "school",
    "sivop",
    "sotral",
    "stsl",
    "terminal",
    "togo",
    "total",
    "transport",
    "universite",
    "université",
]
PERSON_HINTS = ["commandant", "madame", "monsieur", "mme", "m.", "mr", "mrs", "mlle", "dr", "docteur"]
SUPPLIER_HINTS = ["atelier", "boutique", "electricien", "électricien", "ferraillage", "garage", "soudure", "tapissier", "fournisseur"]


def norm(value) -> str:
    text = "" if value is None else str(value).strip()
    return re.sub(r"\s+", " ", text)


def key(value) -> str:
    text = norm(value).lower()
    replacements = str.maketrans("éèêëàâäôöîïùûüç", "eeeeaaaooiiuuuc")
    text = text.translate(replacements)
    text = re.sub(r"\b(sarl|sa|s a|sas|sasu|togo|lome|lomé)\b", " ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def has_hint(value: str, hints: list[str]) -> bool:
    lower = norm(value).lower()
    return any(hint in lower for hint in hints)


def classify_contact(name: str) -> str:
    if not norm(name):
        return "Incomplet"
    if "," in norm(name):
        return "Contact / site secondaire"
    if has_hint(name, SUPPLIER_HINTS):
        return "Fournisseur probable"
    if has_hint(name, PERSON_HINTS):
        return "Personne / employé probable"
    words = norm(name).lower().split()
    is_org = has_hint(name, ORG_HINTS)
    if 2 <= len(words) <= 4 and not is_org and not re.search(r"[().&/-]", norm(name)):
        return "Personne / employé probable"
    if is_org:
        return "Client potentiel"
    return "À classer"


def to_money(value) -> float:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    text = norm(value).replace("\u00a0", "").replace("\u202f", "").replace(" ", "")
    text = re.sub(r"[^0-9,.-]", "", text)
    text = re.sub(r",(?=\d{1,2}$)", ".", text).replace(",", "")
    try:
        return float(text) if text else 0.0
    except ValueError:
        return 0.0


def to_date(value) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = norm(value)
    if not text:
        return ""
    return text[:10]


def read_xlsx(name: str) -> tuple[list[str], list[dict]]:
    workbook = load_workbook(ODOO_DIR / name, read_only=True, data_only=True)
    sheet = workbook.active
    raw_rows = list(sheet.iter_rows(values_only=True))
    headers = [norm(cell) for cell in raw_rows[0]]
    rows = []
    for raw in raw_rows[1:]:
        if not any(cell not in (None, "") for cell in raw):
            continue
        row = {}
        seen = Counter()
        for index, value in enumerate(raw):
            base = headers[index] if index < len(headers) and headers[index] else f"col_{index + 1}"
            seen[base] += 1
            column = base if seen[base] == 1 else f"{base}__{seen[base]}"
            row[column] = value
        rows.append(row)
    return headers, rows


def load_scr_clients() -> list[dict]:
    if not DB_PATH.exists():
        return []
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        return [dict(row) for row in con.execute("select id, clientCode, name, phone, email, nif from clients order by name")]
    finally:
        con.close()


def build_clients_validation() -> list[list]:
    _, contacts = read_xlsx("Contact (res.partner)-2.xlsx")
    scr_clients = load_scr_clients()
    scr_by_key = {key(client["name"]): client for client in scr_clients}
    odoo_name_counts = Counter(key(row.get("name")) for row in contacts if key(row.get("name")))
    seen_odoo_keys = Counter()

    output = []
    for row in contacts:
        name = norm(row.get("name"))
        external_id = norm(row.get("id"))
        contact_key = key(name)
        seen_odoo_keys[contact_key] += 1
        classification = classify_contact(name)
        scr_match = scr_by_key.get(contact_key)

        if scr_match:
            action = "Fusionner"
            reason = f"Correspondance exacte avec {scr_match['name']} ({scr_match['clientCode']})."
        elif odoo_name_counts[contact_key] > 1 and seen_odoo_keys[contact_key] > 1:
            action = "Fusionner"
            reason = "Doublon interne Odoo : fusionner avec la première occurrence validée."
        elif classification == "Client potentiel":
            action = "Créer"
            reason = "Organisation identifiée comme client potentiel."
        elif classification == "À classer":
            action = "Ignorer"
            reason = "Nom ambigu : validation manuelle requise avant import client."
        else:
            action = "Ignorer"
            reason = f"{classification} : ne pas créer comme client sans validation."

        city_country = " / ".join(part for part in [norm(row.get("city")), norm(row.get("country_id"))] if part)
        address = " - ".join(part for part in [norm(row.get("street")), city_country] if part)
        phones = " / ".join(part for part in [norm(row.get("phone")), norm(row.get("mobile"))] if part)
        coords = " | ".join(part for part in [phones, norm(row.get("email")), address] if part)

        output.append(
            [
                name,
                external_id,
                f"{scr_match['name']} ({scr_match['clientCode']})" if scr_match else "",
                coords,
                norm(row.get("vat")),
                classification,
                action,
                reason,
                "",
            ]
        )
    return output


def iter_quote_lines() -> list[dict]:
    _, rows = read_xlsx("Bon de commande (sale.order)-2.xlsx")
    current = {"document": "", "client": "", "date": "", "source": "devis"}
    lines = []
    for row in rows:
        current["document"] = norm(row.get("name")) or current["document"]
        current["client"] = norm(row.get("partner_id")) or current["client"]
        current["date"] = to_date(row.get("date_order")) or current["date"]
        product = norm(row.get("order_line/product_id")) or norm(row.get("order_line/name"))
        label = norm(row.get("order_line/name")) or product
        price = to_money(row.get("order_line/price_unit"))
        if current["client"] and label and price > 0:
            lines.append({**current, "product": product or label, "label": label, "price": price})
    return lines


def iter_invoice_lines() -> tuple[list[dict], dict[str, dict]]:
    _, rows = read_xlsx("Pièce comptable (account.move)-4.xlsx")
    current = {"document": "", "client": "", "date": "", "due": "", "source": "facture"}
    lines = []
    invoices: dict[str, dict] = {}
    for row in rows:
        current["document"] = norm(row.get("name")) or current["document"]
        current["client"] = norm(row.get("partner_id")) or current["client"]
        current["date"] = to_date(row.get("invoice_date")) or current["date"]
        current["due"] = to_date(row.get("invoice_date_due")) or current["due"]
        document = current["document"]
        if document and document != "/":
            invoice = invoices.setdefault(
                document,
                {
                    "Facture": document,
                    "Client": current["client"],
                    "Date facture": current["date"],
                    "Échéance": current["due"],
                    "Total HT lignes": 0.0,
                    "Paiement Odoo indiqué": "",
                    "Paiements rapprochés": "",
                    "Statut rapprochement": "À vérifier - ne pas classer impayée",
                    "Commentaire": "",
                },
            )
            invoice["Client"] = invoice["Client"] or current["client"]
            invoice["Date facture"] = invoice["Date facture"] or current["date"]
            invoice["Échéance"] = invoice["Échéance"] or current["due"]
            payment_hint = norm(row.get("payment_id")) or norm(row.get("payment_ids"))
            if payment_hint:
                invoice["Paiement Odoo indiqué"] = payment_hint

        product = norm(row.get("invoice_line_ids/product_id")) or norm(row.get("invoice_line_ids/name"))
        label = norm(row.get("invoice_line_ids/name")) or product
        price = to_money(row.get("invoice_line_ids/price_unit"))
        qty = to_money(row.get("invoice_line_ids/quantity"))
        amount = to_money(row.get("invoice_line_ids/amount_currency"))
        if document and document != "/":
            invoices[document]["Total HT lignes"] += amount if amount else price * (qty or 1)
        if current["client"] and label and price > 0:
            lines.append({**current, "product": product or label, "label": label, "price": price})
    return lines, invoices


def build_tariffs_validation() -> tuple[list[list], list[list], dict]:
    quote_lines = iter_quote_lines()
    invoice_lines, _ = iter_invoice_lines()
    groups = defaultdict(list)
    for item in quote_lines + invoice_lines:
        groups[(key(item["client"]), key(item["product"] or item["label"]))].append(item)

    output = []
    conflict_count = 0
    for (_, _), items in sorted(groups.items(), key=lambda pair: (norm(pair[1][0]["client"]).lower(), norm(pair[1][0]["label"]).lower())):
        prices = defaultdict(list)
        for item in items:
            rounded = round(float(item["price"]), 2)
            prices[rounded].append(item)
        price_values = sorted(prices)
        conflict = len(price_values) > 1
        if conflict:
            conflict_count += 1
        latest_item = max(items, key=lambda item: item["date"] or "0000-00-00")
        sources = " + ".join(sorted(set(item["source"] for item in items)))
        price_details = []
        for price in price_values:
            related = sorted(prices[price], key=lambda item: item["date"] or "")
            last = related[-1]
            price_details.append(f"{format_price(price)}: {last['date']} ({last['source']} {last['document']})")
        output.append(
            [
                norm(items[0]["client"]),
                norm(items[0]["label"]),
                " | ".join(format_price(price) for price in price_values),
                "; ".join(price_details),
                format_price(latest_item["price"]),
                len(items),
                sources,
                "" if conflict else format_price(latest_item["price"]),
                "À valider" if conflict else "Sans conflit",
                "",
            ]
        )

    _, pricelists = read_xlsx("Liste de prix (product.pricelist).xlsx")
    price_list_rows = []
    for row in pricelists:
        price_list_rows.append(
            [
                norm(row.get("id")),
                norm(row.get("name")),
                norm(row.get("item_ids/product_id")),
                norm(row.get("item_ids/applied_on")),
                norm(row.get("item_ids/percent_price")),
                norm(row.get("item_ids/price_discount")),
                to_date(row.get("item_ids/date_start")),
                to_date(row.get("item_ids/date_end")),
                "Aucun prix fixe exploitable détecté dans les colonnes exportées.",
            ]
        )
    return output, price_list_rows, {"conflicts": conflict_count, "pairs": len(output)}


def format_price(value) -> str:
    amount = round(float(value), 2)
    if amount.is_integer():
        return str(int(amount))
    return f"{amount:.2f}"


def build_payment_validation() -> tuple[list[list], list[list], dict]:
    _, payments = read_xlsx("Paiements (account.payment).xlsx")
    _, invoices = iter_invoice_lines()
    invoice_names = set(invoices)
    matched_invoice_to_payments = defaultdict(list)
    unmatched_payments = []

    for row in payments:
        ref = norm(row.get("ref"))
        matched = [name for name in invoice_names if name and name in ref]
        payment_info = {
            "Paiement Odoo": norm(row.get("name")),
            "Client/Fournisseur": norm(row.get("partner_id")),
            "Date paiement": to_date(row.get("date")),
            "Journal": norm(row.get("journal_id")),
            "Montant": to_money(row.get("amount")),
            "Référence Odoo": ref,
            "Commentaire": "Paiement non rapproché automatiquement.",
        }
        if matched:
            for invoice_name in matched:
                matched_invoice_to_payments[invoice_name].append(f"{payment_info['Paiement Odoo']} ({format_price(payment_info['Montant'])} FCFA)")
        else:
            unmatched_payments.append(
                [
                    payment_info["Paiement Odoo"],
                    payment_info["Client/Fournisseur"],
                    payment_info["Date paiement"],
                    payment_info["Journal"],
                    payment_info["Montant"],
                    payment_info["Référence Odoo"],
                    payment_info["Commentaire"],
                ]
            )

    unmatched_invoices = []
    for name, invoice in sorted(invoices.items(), key=lambda pair: (pair[1]["Client"], pair[0])):
        matches = matched_invoice_to_payments.get(name, [])
        hinted = bool(invoice["Paiement Odoo indiqué"])
        if matches:
            continue
        if hinted:
            invoice["Statut rapprochement"] = "Paiement indiqué dans Odoo - à confirmer"
        unmatched_invoices.append(
            [
                invoice["Facture"],
                invoice["Client"],
                invoice["Date facture"],
                invoice["Échéance"],
                round(invoice["Total HT lignes"], 2),
                invoice["Paiement Odoo indiqué"],
                invoice["Statut rapprochement"],
                "Ne pas classer cette facture comme impayée avant validation du rapprochement.",
            ]
        )

    return unmatched_invoices, unmatched_payments, {
        "invoices_unmatched": len(unmatched_invoices),
        "payments_unmatched": len(unmatched_payments),
        "payment_matches": sum(len(v) for v in matched_invoice_to_payments.values()),
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    clients = build_clients_validation()
    tariffs, pricelists, tariff_summary = build_tariffs_validation()
    invoices_unmatched, payments_unmatched, payment_summary = build_payment_validation()

    data = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "clients": clients,
        "tariffs": tariffs,
        "pricelists": pricelists,
        "invoices_unmatched": invoices_unmatched,
        "payments_unmatched": payments_unmatched,
        "summary": {
            "clients_rows": len(clients),
            "tariff_rows": len(tariffs),
            **tariff_summary,
            **payment_summary,
        },
    }
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(OUT_JSON)
    print(json.dumps(data["summary"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
