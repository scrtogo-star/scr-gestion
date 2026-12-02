"""PDF layout regressions; fictional data only, no application writes."""
from pathlib import Path
import importlib.util
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("financial", ROOT / "scripts/generate_financial_pdf.py")
pdf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf)
out = ROOT / "output/pdf/pagination-check"
out.mkdir(parents=True, exist_ok=True)
logo = pdf.load_image(str(ROOT / "public/assets/1.scr-logo-officiel.webp"))

for kind in ("quote", "invoice"):
    for scenario in ("court", "8-lignes", "9-lignes", "45-lignes", "designation-longue", "objet-long"):
        count = {"45-lignes": 45, "8-lignes": 8, "9-lignes": 9}.get(scenario, 3)
        description = "DEMO Maintenance préventive des équipements incendie"
        if scenario == "designation-longue":
            description = " ".join(f"controle{i:03d}" for i in range(750)) + " FIN-DESIGNATION"
        subject = "DEMO Maintenance des équipements de sécurité incendie"
        if scenario == "objet-long":
            subject = " ".join(f"objet{i:03d}" for i in range(300)) + " FIN-OBJET"
        notes = "Informations complémentaires DEMO."
        if scenario == "45-lignes":
            notes = "\n".join(f"Note {i:03d} : intervention sur site, accès et équipements concernés." for i in range(90)) + " FIN-NOTES"
        doc = dict(client="DEMO BOISSONS RAFRAICHISSANTES BB LOMÉ S.A", siteAddress="Site de démonstration",
                   clientReference="BON DE COMMANDE DEMO 2026", subject=subject, quoteNumber="S-DEMO",
                   quoteDate="2026-09-22", issueDate="2026-09-22", validUntil="2026-10-22", dueDate="2026-10-22",
                   lines=[dict(description=description, quantity=1, unitPrice=3500, total=3500, unit="U") for _ in range(count)],
                   subtotal=3500*count, taxRate=0.18, tax=630*count, total=4130*count, paidAmount=0, balance=4130*count,
                   preparedByName="Responsable DEMO", preparedByFunction="Service technique SCR", notes=notes)
        if kind == "invoice":
            doc["invoiceNumber"] = "26FA-DEMO"
        file = out / f"{kind}-{scenario}.pdf"
        c = pdf.FinancialPdfCanvas(str(file), pagesize=pdf.A4)
        pdf.draw_document(c, doc, logo, None, kind)
        c.save()
        with pdfplumber.open(file) as document:
            texts = [page.extract_text() or "" for page in document.pages]
            text = "\n".join(texts)
            assert sum(line.startswith("Total HT ") for line in text.splitlines()) == 1, file
            assert "Total TTC" in texts[-1], file
            assert all("Total TTC" not in part for part in texts[:-1]), file
            assert pdf.money(doc["total"]) in texts[-1], file
            assert "TVA 18%" in texts[-1], file
            if scenario in ("8-lignes", "9-lignes"):
                assert len(texts) <= 2, file
                for index in range(1, count + 1):
                    assert f"{index} DEMO Maintenance" in text, (file, "Missing article", index)
            if scenario == "designation-longue":
                assert text.count("FIN-DESIGNATION") == count, file
                for i in range(750):
                    assert text.count(f"controle{i:03d}") == count, (file, i)
            if scenario == "objet-long":
                assert "FIN-OBJET" in text, file
            if scenario == "45-lignes":
                assert "FIN-NOTES" in text, file
                for i in range(90):
                    assert f"Note {i:03d}" in text, (file, i)
            for page in document.pages:
                assert all(-1 <= ch["x0"] < ch["x1"] <= page.width + 1 and 0 <= ch["top"] < ch["bottom"] <= page.height for ch in page.chars), file
                # Footer is an image plus pagination; body text must not enter its reserved area.
                low = [ch for ch in page.chars if page.height - pdf.OFFICIAL_FOOTER_RESERVED + 4 < ch["top"] < page.height - 30]
                assert not low, (file, "Body overlaps footer", low[:2])
            if scenario in ("court", "45-lignes"):
                document.pages[-1].to_image(resolution=110).save(out / f"{kind}-{scenario}-last.png")
            print(f"PASS {kind} {scenario}: {len(document.pages)} pages")
