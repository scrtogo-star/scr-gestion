"""Isolated PDF table regression checks; no customer data is loaded."""
from io import BytesIO
from pathlib import Path
import importlib.util

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("report_pdf", ROOT / "scripts/generate_report_safety_hub_demo.py")
pdf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf)


class CheckedCanvas(pdf.canvas.Canvas):
    boundaries = []

    def drawString(self, x, y, text, *args, **kwargs):
        if self.boundaries:
            right = next(edge for edge in self.boundaries if edge > x)
            assert x + self.stringWidth(text, self._fontname, self._fontsize) <= right - 4, (text, x, right)
        super().drawString(x, y, text, *args, **kwargs)


def check_table(c, widths, callback):
    edge = pdf.MARGIN
    c.boundaries = []
    for width in widths:
        edge += width
        c.boundaries.append(edge)
    callback()
    c.boundaries = []


output = ROOT / "output/pdf/rapport-demo-colonnes-corrigees.pdf"
output.parent.mkdir(parents=True, exist_ok=True)
c = CheckedCanvas(str(output), pagesize=pdf.A4)
table_w = pdf.PAGE_W - 2 * pdf.MARGIN
item = dict(code="EXT-BBLOME-PMOB-015", qr="QR disponible", type="Extincteur poudre ABC sur chariot 50 kg", location="Atelier de maintenance", status="Action corrective", intervention="Maintenance et verification du diffuseur", observation="DEMO - remplacement a confirmer", next_due="17/09/2027", model="Modele DEMO", priority="Haute")
rows = [tuple(item[key] for key in ("code", "type", "location", "status", "intervention", "observation"))] * 18
for name, widths, draw in [
    ("Equipements", [84,104,80,76,109,table_w-453], lambda: pdf.draw_equipment_table(c, 740, rows, 18)),
    ("Anomalies", [84,96,84,76,125,table_w-465], lambda: pdf.draw_priority_table(c, 740, [item]*18)),
    ("Registre", [80,42,70,74,62,68,75,table_w-471], lambda: pdf.draw_annex_table(c, 740, [item]*24)),
]:
    c.setFont("Helvetica-Bold", 12)
    c.drawString(pdf.MARGIN, 790, "DEMO - Verification des colonnes : " + name)
    check_table(c, widths, draw)
    c.showPage()
c.save()

# Actual BB codes must remain complete across their wrapped lines.
c = pdf.canvas.Canvas(BytesIO())
c.setFont("Helvetica", 7.2)
for code in ["EXT-BBLOME-S1-011", "EXT-BBLOME-PMOB-015", "EXT-BBLOME-CLOG-039"]:
    lines = []
    c.drawString = lambda x, y, text: lines.append(text)
    pdf.draw_wrapped(c, code, 0, 50, 70, 8, max_lines=2)
    assert "".join(lines) == code, lines
print("PASS: all table text stays inside its column; BB codes remain complete.")
print(output)
