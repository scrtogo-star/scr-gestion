"""Presentation regression tests using synthetic equipment only."""
import base64
import runpy
import tempfile
from pathlib import Path
from io import BytesIO
import pdfplumber
from PIL import Image
from professional_report import build_report

fixtures = runpy.run_path(str(Path(__file__).with_name('test-professional-report.py')))
root, report = fixtures['ROOT'], fixtures['REPORT']
buffer = BytesIO()
Image.new('RGB', (120, 80), 'red').save(buffer, format='PNG')
photo = dict(src='data:image/png;base64,'+base64.b64encode(buffer.getvalue()).decode(), caption='PHOTO ANNEXE TEST')
with tempfile.TemporaryDirectory() as folder:
    for template in ('carlito', 'current'):
        for count in (1, 50, 1000):
            rows = fixtures['fixtures'](count)
            for i, row in enumerate(rows):
                row['zone'] = f'Secteur {i%21+1}'
            path = Path(folder)/f'{template}-{count}.pdf'
            build_report(path, {**report, 'template': template}, rows, [], root/'public/assets')
            with pdfplumber.open(path) as pdf:
                text = '\n'.join(page.extract_text() or '' for page in pdf.pages)
                assert all(row['code'] in text for row in rows)
                fonts = {char['fontname'] for page in pdf.pages for char in page.chars}
                assert any('Carlito' in name for name in fonts) == (template == 'carlito')
                assert all(20 <= c['x0'] < c['x1'] <= page.width-20 for page in pdf.pages for c in page.chars)
            print('PASS template', template, count)
    for enabled in (False, True):
        path = Path(folder)/f'photos-{enabled}.pdf'
        build_report(path, {**report, 'template':'carlito', 'variant':'register',
                           'photo_appendix':[photo], 'include_photo_appendix':enabled},
                     fixtures['fixtures'](1), [], root/'public/assets')
        with pdfplumber.open(path) as pdf:
            assert ('PHOTO ANNEXE TEST' in '\n'.join(page.extract_text() or '' for page in pdf.pages)) == enabled
output = root/'output/pdf/rapport-carlito-demo.pdf'
build_report(output, {**report, 'template':'carlito'}, fixtures['fixtures'](50), [], root/'public/assets')
print('PASS photo appendix; preview:', output)
