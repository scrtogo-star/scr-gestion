"""Check actual PDF vectors and rendered pixels, not only SVG file presence."""
import tempfile
from pathlib import Path
import pdfplumber
from reportlab.graphics import renderPDF
from reportlab.pdfgen.canvas import Canvas
from report_svg_icons import ICON_ROOT, icon

with tempfile.TemporaryDirectory() as directory:
    for source in sorted(ICON_ROOT.glob('*.svg')):
        output = Path(directory) / f'{source.stem}.pdf'
        canvas = Canvas(str(output), pagesize=(80, 80))
        renderPDF.draw(icon(source.stem, 24), canvas, 28, 28)
        canvas.save()
        with pdfplumber.open(output) as pdf:
            page = pdf.pages[0]
            assert not page.images, 'Icon must remain a PDF vector'
            assert page.curves or page.lines or page.rects, source.stem
            pixels = page.to_image(resolution=144).original.convert('RGB')
            red_pixels = sum(1 for r,g,b in pixels.getdata() if r > 100 and r > 1.5*g and r > 1.25*b)
            assert red_pixels > 40, (source.stem, 'Blank or incorrect icon')
            for shape in page.curves + page.lines + page.rects:
                assert shape['x0'] >= 27 and shape['x1'] <= 53, source.stem
                assert shape['top'] >= 27 and shape['bottom'] <= 53, source.stem
        print('PASS SVG -> PDF :', source.stem)
