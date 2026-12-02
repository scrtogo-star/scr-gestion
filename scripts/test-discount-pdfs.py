"""Synthetic quotes and invoices with combined discounts; no database access."""
import importlib.util
import json
from pathlib import Path
import pdfplumber

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("financial", root / "scripts/generate_financial_pdf.py")
pdf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf)
base = json.loads((root / "tmp/pdfs/discount-demo.json").read_text())
out = root / "output/pdf/remises-demo"
out.mkdir(parents=True, exist_ok=True)
logo = pdf.load_image(str(root / "public/assets/1.scr-logo-officiel.webp"))
for kind in ("quote", "invoice"):
    for count in (1, 45):
        doc = dict(base)
        doc["lines"] = [dict(base["lines"][0], description=f"DEMO Prestation {i+1} - Maintenance extincteurs") for i in range(count)]
        for key in ("subtotal", "tax", "total", "balance"):
            doc[key] = base[key] * count
        doc["globalDiscount"] = dict(base["globalDiscount"], amount=base["globalDiscount"]["amount"] * count)
        target = out / f"{kind}-{count}-lignes.pdf"
        canvas = pdf.FinancialPdfCanvas(str(target), pagesize=pdf.A4)
        pdf.draw_document(canvas, doc, logo, None, kind)
        canvas.save()
        with pdfplumber.open(target) as document:
            texts = [page.extract_text() or "" for page in document.pages]
            text = "\n".join(texts)
            for label in ("Avant remises HT", "Remises lignes", "Remise globale 5%", "Total TTC"):
                assert text.count(label) == 1, (target, label)
                assert label in texts[-1], (target, "totals must be on last page")
            assert "7.5 %" in text
            assert pdf.money(doc["total"]) in texts[-1]
            for page in document.pages:
                assert not [ch for ch in page.chars if page.height-pdf.OFFICIAL_FOOTER_RESERVED+4 < ch["top"] < page.height-30], target
                assert all(0 <= ch["x0"] < ch["x1"] <= page.width+1 for ch in page.chars), target
            print(f"PASS {target.name}: {len(texts)} page(s)")
