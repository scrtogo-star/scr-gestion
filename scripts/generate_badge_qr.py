"""Generate a self-contained badge QR with the existing ReportLab dependency."""
import json
import sys
from reportlab.graphics import renderSVG
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing, Rect
from reportlab.lib.colors import white

data = json.load(sys.stdin)
value = str(data['url']).strip()
if not value or len(value) > 4096:
    raise ValueError('Invalid badge URL')
size = max(100, min(600, int(data.get('size', 220))))
qr = QrCodeWidget(value, barLevel='M', barBorder=4)
x0, y0, x1, y1 = qr.getBounds()
scale = size / (x1 - x0)
drawing = Drawing(size, size, transform=[scale, 0, 0, scale, -x0 * scale, -y0 * scale])
drawing.add(Rect(x0, y0, x1-x0, y1-y0, fillColor=white, strokeColor=None))
drawing.add(qr)
sys.stdout.write(renderSVG.drawToString(drawing))
