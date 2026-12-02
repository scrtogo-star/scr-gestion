from pathlib import Path
from io import BytesIO
import base64
from PIL import Image, ImageDraw
import pdfplumber
from professional_report import build_report, corrective_photo_caption

assert corrective_photo_caption({'caption': 'EXT-1 · Secteur I\nExtincteur · 9 kg\nAvant intervention\nFlexible usé'}, {'code':'EXT-1','location':'Secteur I'}) == 'Extincteur · 9 kg\nAvant intervention\nFlexible usé'
assert corrective_photo_caption({'caption': 'Après intervention\nPhoto du contrôle'}, {'code':'EXT-1'}) == 'Après intervention\nPhoto du contrôle'

root = Path(__file__).resolve().parents[1]
output = root / 'output/pdf/DEMO-actions-correctives-BB.pdf'
output.parent.mkdir(parents=True, exist_ok=True)
rows = [dict(code=f'EXT-DEMO-{i:03}', site='Site DEMO', zone=f'Secteur {i}', location=f'Atelier DEMO porte {i}', type='Extincteur ABC', capacity='9 kg', status='Action corrective') for i in range(1, 4)]
findings = [dict(code=row['code'], observation='Signalisation absente - constat DEMO', intervention='Installer une signalisation - action DEMO', priority='Moyenne') for row in rows]
photos=[]
for i in range(1, 6):
    image=Image.new('RGB',(600,360),'#eeeeee')
    ImageDraw.Draw(image).text((30,150),f'PHOTO TEST DEMO {i}',fill='black')
    buffer=BytesIO(); image.save(buffer,format='PNG')
    photos.append(dict(src='data:image/png;base64,'+base64.b64encode(buffer.getvalue()).decode(), equipmentRef='EXT-DEMO-001' if i<5 else 'EXT-DEMO-002', caption=f'PHOTO TEST DEMO {i}\nConstat photographique fictif'))
build_report(output, dict(number='DEMO-ACTIONS-BB', client='CLIENT DEMO - AUCUNE DONNEE REELLE', site='Site DEMO', template='carlito', variant='client-complete', demo=True, technicians='Equipe DEMO', conclusion='DEMO - conclusion à valider.', corrective_photos=photos), rows, findings, root/'public/assets')
with pdfplumber.open(output) as pdf:
    text='\n'.join(page.extract_text() or '' for page in pdf.pages)
    actions=text.split('Actions correctives')[-1].split('Conclusion et recommandations')[0]
    assert 'Atelier DEMO porte 1' in actions
    assert 'Annexe - photos des actions correctives' in text
    for i in range(1,6): assert f'PHOTO TEST DEMO {i}' in text
    assert 'Aucune photo rattachée disponible pour cet équipement.' in text
    for page in pdf.pages:
        assert all(20 <= c['x0'] < c['x1'] <= page.width-20 for c in page.chars)
    print('PASS: location column, all 5 photos, missing photo notice, PDF bounds.',len(pdf.pages),'pages',output)
