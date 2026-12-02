"""Check the shared preview/print renderer and the back's phone block."""
import pathlib
import subprocess
import sys
import tempfile

from pypdf import PdfReader

root = pathlib.Path(__file__).resolve().parents[1]
source = (root / 'server.js').read_text()
for suffix in ('print', 'pdf'):
    route = source.split(f'pathname.endsWith("/{suffix}") && req.method === "GET") {{')
    badge_routes = [part.split('\n    }', 1)[0] for part in route[1:]
                    if 'const badgeId' in part.split('\n    }', 1)[0]]
    assert len(badge_routes) == 1
    assert 'sendPdf(res, renderPersonnelBadgePdf(badge)' in badge_routes[0]
    assert 'canAdminUsers(user)' in badge_routes[0]

with tempfile.TemporaryDirectory() as directory:
    output = pathlib.Path(directory) / 'badge.pdf'
    subprocess.run([sys.executable, str(root / 'scripts/generate_personnel_badge_pdf.py'),
                    '--input', str(root / 'tmp/pdfs/badge-test.json'),
                    '--output', str(output), '--logo',
                    str(root / 'public/assets/1.scr-logo-officiel.webp')], check=True)
    pdf = PdfReader(output)
    assert len(pdf.pages) == 2
    for page in pdf.pages:
        assert abs(float(page.mediabox.width) - 54 * 72 / 25.4) < .01
        assert abs(float(page.mediabox.height) - 86 * 72 / 25.4) < .01
    back = pdf.pages[1].extract_text()
    for phone in ('+228 96 62 08 08', '+228 70 28 88 12'):
        assert back.count(phone) == 1
    assert 'MOUVI EVARISTE' in pdf.pages[0].extract_text()
print('PASS: protected preview/PDF share renderer, two faces 54x86 mm, two phones')
