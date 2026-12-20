"""Trace the hand-drawn Crazy Bricks Mayhem title (testimage/) into 2D outlines
for the 3D title draft (title-draft.html).

Each part is found by its flat fill colour.  For every part it writes:
  face  - the coloured fill (outline polygons with holes)
  rim   - the fill grown by the drawn outline width (the dark ink line)
and a depth order worked out from which fill shows where two parts overlap.
Arrows have gaps where letters cover them, so their straight shafts are drawn
back in before tracing.  The bricks become rotated boxes, the ball a circle.

    python title-art/trace_title.py          -> title-art/title.json
    python title-art/trace_title.py --preview -> also title-art/trace_preview.png
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import contourpy

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'testimage' / 'crazy bricks 800x600 size.bmp'
OUT = ROOT / 'title-art' / 'title.json'
W, H = 800, 600
SCALE = 40.0          # px per world unit -> 20 x 15 units
INK = 4               # outline width in px

im = np.array(Image.open(SRC).convert('RGB')).astype(int)


def colour_mask(rgb, tol=20):
    return np.abs(im - np.array(rgb)).sum(2) < tol


def comps(mask, xr=None, yr=None, min_area=150):
    """Connected pieces of a mask, kept if their bbox centre is in xr/yr."""
    lab, _ = nd.label(mask)
    out = np.zeros_like(mask)
    for i, s in enumerate(nd.find_objects(lab)):
        piece = lab[s] == i + 1
        if piece.sum() < min_area:
            continue
        cx = (s[1].start + s[1].stop) / 2
        cy = (s[0].start + s[0].stop) / 2
        if xr and not (xr[0] <= cx <= xr[1]):
            continue
        if yr and not (yr[0] <= cy <= yr[1]):
            continue
        out[s] |= piece
    return out


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    ab = b - a
    n = np.hypot(*ab)
    if n == 0:
        d = np.hypot(*(pts - a).T)
    else:
        d = np.abs(np.cross(ab, pts - a)) / n
    i = int(np.argmax(d))
    if d[i] > eps:
        return np.vstack([rdp(pts[:i + 1], eps)[:-1], rdp(pts[i:], eps)])
    return np.array([a, b])


def trace(mask, eps=0.7):
    """Mask -> list of {outer:[...], holes:[[...]]} in world units."""
    z = nd.gaussian_filter(mask.astype(float), 1.0)
    z = np.pad(z, 1)
    gen = contourpy.contour_generator(z=z, fill_type=contourpy.FillType.OuterOffset)
    polys, offsets = gen.filled(0.5, 2.0)
    shapes = []
    for pts, offs in zip(polys, offsets):
        rings = []
        for a, b in zip(offs[:-1], offs[1:]):
            ring = pts[a:b] - 1  # undo pad
            ring = rdp(np.vstack([ring, ring[:1]]), eps)[:-1]
            if len(ring) < 3:
                continue
            world = [[round((x - W / 2) / SCALE, 4), round((H / 2 - y) / SCALE, 4)] for x, y in ring]
            rings.append(world)
        if rings and abs(area(rings[0])) > 0.01:
            shapes.append({'outer': rings[0], 'holes': [r for r in rings[1:] if abs(area(r)) > 0.004]})
    return shapes


def area(r):
    a = np.array(r)
    return 0.5 * np.sum(a[:, 0] * np.roll(a[:, 1], -1) - np.roll(a[:, 0], -1) * a[:, 1])


def hexc(rgb):
    return '#%02x%02x%02x' % tuple(rgb)


def line_mask(p0, p1, width):
    img = Image.new('L', (W, H), 0)
    ImageDraw.Draw(img).line([tuple(p0), tuple(p1)], fill=255, width=int(width))
    return np.array(img) > 0


# --- letters & script -------------------------------------------------------
PARTS = [
    # name, fill colour, keep-region (x range, y range)
    ('C',  (254, 0, 0),     None, None),
    ('R',  (207, 179, 7),   None, None),
    ('A',  (107, 151, 235), (150, 280), None),
    ('Z',  (179, 103, 183), None, None),
    ('Y',  (103, 163, 83),  (300, 450), (100, 220)),
    ('bar', (103, 163, 83), (100, 400), (220, 330)),
    ('B',  (235, 99, 0),    None, None),
    ('R2', (163, 87, 141),  None, None),
    ('I',  (35, 155, 31),   None, None),
    ('C2', (83, 175, 227),  None, None),
    ('K',  (255, 75, 75),   None, None),
    ('S',  (239, 227, 0),   None, None),
    ('mayhem', (207, 143, 211), None, None),
    ('underline', (139, 55, 143), None, None),
]

parts = {}
for name, rgb, xr, yr in PARTS:
    m = comps(colour_mask(rgb), xr, yr, min_area=150 if name != 'underline' else 100)
    m = nd.binary_closing(m, disk(2))
    parts[name] = {'color': hexc(rgb), 'fill': m}

# --- arrows: draw the hidden shaft back in, then trace ----------------------
peach = colour_mask((255, 195, 147))
yy, xx = np.nonzero(comps(peach, (0, 600), None, 150))
# shaft line through the visible pieces (exclude the tail fletching for the fit)
sel = xx > 300
k, c0 = np.polyfit(xx[sel], yy[sel], 1)
p_tail = np.array([140, k * 140 + c0])
p_tip = np.array([600, k * 600 + c0])
big = comps(peach, (0, 600), None, 150) | line_mask(p_tail, p_tip, 21)
parts['arrow'] = {'color': hexc((255, 195, 147)), 'fill': nd.binary_closing(big, disk(2))}

small_pieces = comps(peach, (600, 800), None, 150)
p_a = np.array([636, 198])
p_b = np.array([705, 300])
small = small_pieces | line_mask(p_a, p_b, 20)
parts['arrow2'] = {'color': hexc((255, 195, 147)), 'fill': nd.binary_closing(small, disk(2))}

# --- depth order from overlaps ---------------------------------------------
names = list(parts)
for n in names:
    parts[n]['rim'] = nd.binary_dilation(parts[n]['fill'], disk(INK))
above = {n: set() for n in names}   # above[a] = parts that a sits on top of
for i, a in enumerate(names):
    for b in names[i + 1:]:
        ov = parts[a]['rim'] & parts[b]['rim']
        if ov.sum() < 30 or abs(int((parts[a]['fill'] & parts[b]['rim']).sum()) - int((parts[b]['fill'] & parts[a]['rim']).sum())) < 25:
            continue
        av = (parts[a]['fill'] & parts[b]['rim']).sum()
        bv = (parts[b]['fill'] & parts[a]['rim']).sum()
        if av > bv:
            above[a].add(b)
        elif bv > av:
            above[b].add(a)
# layer = longest chain of parts beneath
layer = {}
def depth(n, seen=()):
    if n in layer:
        return layer[n]
    if n in seen:
        return 0
    d = 0 if not above[n] else 1 + max(depth(m, seen + (n,)) for m in above[n])
    layer[n] = d
    return d
for n in names:
    depth(n)
# the arrows run behind everything (their shafts were drawn in under the letters)
layer['arrow'] = layer['arrow2'] = -1

# --- bricks: rotated boxes from their fill ----------------------------------
def box_of(mask):
    yy, xx = np.nonzero(mask)
    pts = np.c_[xx, yy].astype(float)
    c = pts.mean(0)
    cov = np.cov((pts - c).T)
    w, v = np.linalg.eigh(cov)
    ax = v[:, 1]
    ang = np.arctan2(ax[1], ax[0])
    proj = (pts - c) @ v
    size = proj.max(0) - proj.min(0)
    return c, ang, size[::-1]  # long, short

bricks = []
for name, rgb, xr in [('red', (255, 35, 35), (470, 600)), ('blue', (107, 151, 235), (560, 700)), ('yellow', (223, 203, 0), (540, 660))]:
    m = comps(colour_mask(rgb), xr, (20, 200), 500)
    m = nd.binary_fill_holes(nd.binary_closing(m, disk(6)))
    c, ang, size = box_of(m)
    if ang > np.pi / 2: ang -= np.pi
    if ang < -np.pi / 2: ang += np.pi
    bricks.append({'color': hexc(rgb), 'x': round((c[0] - W / 2) / SCALE, 3), 'y': round((H / 2 - c[1]) / SCALE, 3),
                   'angle': round(-ang, 4), 'w': round((size[0] + 2 * INK) / SCALE, 3), 'h': round((size[1] + 2 * INK) / SCALE, 3)})

# --- ball ------------------------------------------------------------------
g = np.abs(im - np.array([187, 187, 187])).sum(2) < 12
ball = comps(g, (640, 720), (200, 290), 300)
yy, xx = np.nonzero(nd.binary_fill_holes(nd.binary_closing(ball, disk(3))))
bc = np.array([xx.mean(), yy.mean()])
br = np.sqrt(len(xx) / np.pi) + INK

out = {
    'source': 'testimage/crazy bricks 800x600 size.bmp', 'scale': SCALE, 'ink': INK / SCALE,
    'parts': [{'name': n, 'color': parts[n]['color'], 'layer': layer[n],
               'face': trace(parts[n]['fill']), 'rim': trace(parts[n]['rim'], 0.9)} for n in names],
    'bricks': bricks,
    'ball': {'x': round((bc[0] - W / 2) / SCALE, 3), 'y': round((H / 2 - bc[1]) / SCALE, 3), 'r': round(br / SCALE, 3)},
    'arrow': {'tail': [round((p_tail[0] - W / 2) / SCALE, 3), round((H / 2 - p_tail[1]) / SCALE, 3)],
              'tip': [round((p_tip[0] - W / 2) / SCALE, 3), round((H / 2 - p_tip[1]) / SCALE, 3)],
              'a': [round((p_a[0] - W / 2) / SCALE, 3), round((H / 2 - p_a[1]) / SCALE, 3)],
              'b': [round((728 - W / 2) / SCALE, 3), round((H / 2 - 350) / SCALE, 3)]},
}
OUT.write_text(json.dumps(out))
print('wrote', OUT, {p['name']: (p['layer'], len(p['face'])) for p in out['parts']})
print('bricks', bricks)
print('ball', out['ball'])

if '--preview' in sys.argv:
    img = Image.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(img)
    def px(p): return ((p[0] * SCALE + W / 2), (H / 2 - p[1] * SCALE))
    for p in sorted(out['parts'], key=lambda p: p['layer']):
        for s in p['rim']:
            d.polygon([px(q) for q in s['outer']], fill=(40, 40, 40))
        for s in p['face']:
            d.polygon([px(q) for q in s['outer']], fill=p['color'])
            for h in s['holes']:
                d.polygon([px(q) for q in h], fill=(40, 40, 40))
    img.save(ROOT / 'title-art' / 'trace_preview.png')
    print('preview written')
