"""Render the vendored Lucide SVG subset as PDF vectors using ReportLab."""
from functools import lru_cache
from pathlib import Path
from xml.etree import ElementTree

from reportlab.graphics.shapes import Drawing, Group, Circle, Rect
from reportlab.graphics.svgpath import SvgPath
from reportlab.lib.colors import HexColor

ICON_ROOT = Path(__file__).resolve().parents[1] / 'public/assets/icons/reports'


@lru_cache(maxsize=32)
def _nodes(name):
    if not name.isalnum():
        raise ValueError('Invalid report icon name')
    root = ElementTree.parse(ICON_ROOT / f'{name}.svg').getroot()
    return [(node.tag.rsplit('}', 1)[-1], dict(node.attrib)) for node in root]


def icon(name, size=18):
    drawing = Drawing(size, size)
    group = Group()
    scale = size / 24
    group.transform = (scale, 0, 0, -scale, 0, size)
    style = dict(strokeColor=HexColor('#C8102E'), strokeWidth=1.8,
                 strokeLineCap=1, strokeLineJoin=1, fillColor=None)
    for tag, attrs in _nodes(name):
        if tag == 'path':
            shape = SvgPath(attrs['d'], **style)
        elif tag == 'circle':
            shape = Circle(float(attrs['cx']), float(attrs['cy']), float(attrs['r']), **style)
        elif tag == 'rect':
            shape = Rect(float(attrs.get('x', 0)), float(attrs.get('y', 0)), float(attrs['width']), float(attrs['height']),
                         rx=float(attrs.get('rx', 0)), ry=float(attrs.get('ry', attrs.get('rx', 0))), **style)
        else:
            raise ValueError(f'Unsupported report SVG element: {tag}')
        group.add(shape)
    drawing.add(group)
    return drawing
