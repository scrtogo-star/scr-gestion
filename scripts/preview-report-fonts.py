"""Generate the same approved mockup in three embedded typefaces."""
import argparse
import subprocess
import sys
import tempfile
from pathlib import Path
from pypdf import PdfWriter
import pdfplumber

parser=argparse.ArgumentParser()
parser.add_argument('--font-dir',required=True,type=Path)
args=parser.parse_args()
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output/pdf/SCR-comparatif-polices.pdf'
writer=PdfWriter()
with tempfile.TemporaryDirectory() as directory:
    for font in ['Carlito','NotoSans','NotoSerif']:
        output=Path(directory)/f'{font}.pdf'
        subprocess.run([sys.executable,str(ROOT/'scripts/preview-report-reference-layout.py'),
                        '--font',font,'--font-dir',str(args.font_dir),'--output',str(output)],check=True)
        writer.append(str(output),outline_item=font)
    writer.add_metadata({'/Title':'SCR - Comparatif de polices : Carlito, Noto Sans, Noto Serif'})
    writer.write(str(OUT))
with pdfplumber.open(OUT) as pdf:
    assert len(pdf.pages)==3
    for index,page in enumerate(pdf.pages):
        assert all(18<t['x0']<t['x1']<page.width-18 and 15<t['top']<t['bottom']<page.height-15 for t in page.chars)
        page.to_image(resolution=110).save(str(OUT.with_name(f'SCR-police-{index+1}.png')))
print(OUT)
