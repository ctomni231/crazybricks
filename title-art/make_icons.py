"""Draw the home-screen app icons from the title logo's ball, bricks and arrows (title.json).

    python title-art/make_icons.py

Writes icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png (extra margin, for
Android's round / squircle masks) and icons/apple-touch-icon.png (180 px, for iPhone / iPad).
"""
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'icons'
data = json.loads((HERE / 'title.json').read_text(encoding='utf-8'))
INK = (58, 58, 58)
BOARD = (59, 59, 143)
SS = 4  # supersampling


def bounds():
    # The bricks, the ball and both arrowheads; the long arrow's tail runs off the bottom-left.
    pts = [(1.0, -2.2)]
    for p in data['parts']:
        if p['name'] == 'arrow2':
            pts += [q for s in p['rim'] for q in s['outer']]
    for b in data['bricks']:
        r = math.hypot(b['w'], b['h']) / 2
        pts += [(b['x'] - r, b['y'] - r), (b['x'] + r, b['y'] + r)]
    bl = data['ball']
    pts += [(bl['x'] - bl['r'], bl['y'] - bl['r']), (bl['x'] + bl['r'], bl['y'] + bl['r'])]
    xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    return min(xs), max(xs), min(ys), max(ys)


def draw(size, margin):
    S = size * SS
    img = Image.new('RGB', (S, S), BOARD)
    g = ImageDraw.Draw(img)
    rnd = random.Random(7)  # the title's speckled board
    for _ in range(S * S // 900):
        x, y = rnd.randrange(S), rnd.randrange(S)
        c = (120, 80, 170) if rnd.random() < 0.5 else (40, 40, 110)
        g.rectangle([x, y, x + SS, y + SS], fill=c)
    x0, x1, y0, y1 = bounds()
    k = S * (1 - 2 * margin) / max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    P = lambda x, y: (S / 2 + (x - cx) * k, S / 2 - (y - cy) * k)

    def poly(shapes, fill):
        for s in shapes:
            g.polygon([P(*q) for q in s['outer']], fill=fill)
            for h in s.get('holes', []):
                g.polygon([P(*q) for q in h], fill=BOARD)

    for p in data['parts']:  # the arrows (behind)
        if p['name'].startswith('arrow'):
            poly(p['rim'], INK)
            poly(p['face'], p['color'])

    def rect(b, w, h, fill):
        a = b['angle']
        corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
        g.polygon([P(b['x'] + x * math.cos(a) - y * math.sin(a), b['y'] + x * math.sin(a) + y * math.cos(a))
                   for x, y in corners], fill=fill)

    ink2 = data['ink'] * 2
    for b in data['bricks']:  # bricks, with the drawn inner panel line
        rect(b, b['w'], b['h'], INK)
        rect(b, b['w'] - ink2, b['h'] - ink2, b['color'])
        iw, ih = b['w'] * 0.62, b['h'] * 0.42
        rect(b, iw, ih, INK)
        rect(b, iw - ink2 * 1.1, ih - ink2 * 1.1, b['color'])

    bl = data['ball']  # the ball, with its little drilled dot
    bx, by = P(bl['x'], bl['y'])
    r = bl['r'] * k
    g.ellipse([bx - r, by - r, bx + r, by + r], fill=INK)
    r2 = (bl['r'] - data['ink']) * k
    g.ellipse([bx - r2, by - r2, bx + r2, by + r2], fill=(196, 196, 196))
    dx, dy, dr = bx - r2 * 0.05, by - r2 * 0.45, r2 * 0.22
    g.ellipse([dx - dr, dy - dr, dx + dr, dy + dr], fill=INK)
    g.ellipse([dx - dr * 0.6, dy - dr * 0.6, dx + dr * 0.6, dy + dr * 0.6], fill=(255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(exist_ok=True)
draw(192, 0.06).save(OUT / 'icon-192.png')
draw(512, 0.06).save(OUT / 'icon-512.png')
draw(512, 0.16).save(OUT / 'icon-maskable-512.png')
draw(180, 0.06).save(OUT / 'apple-touch-icon.png')
print('icons written to', OUT)
