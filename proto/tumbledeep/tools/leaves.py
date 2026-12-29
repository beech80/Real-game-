"""Leaf cards from Poly Haven CC0 plant scans, composed into one sheet: colour on top, mask below.  python3 -I tools/leaves.py"""
import json, math, os, random, urllib.request
from PIL import Image, ImageFilter, ImageChops, ImageEnhance
H = os.path.dirname(os.path.abspath(__file__)); K = os.path.join(H, '../../kit/cache/'); R = random.Random(7)
def get(u, n):
    p = K + n
    if not os.path.exists(p): open(p, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60).read())
    return p
def plant(i, a='Alpha', d='Diffuse'):
    f = json.load(open(get('https://api.polyhaven.com/files/' + i, i + '.json'))); g = lambda k: Image.open(get(f[k]['1k'].get('jpg', f[k]['1k'].get('png'))['url'], f'{i}_{k}.jpg'))
    im = g(d).convert('RGB').resize((1024, 1024)); im.putalpha(g(a).convert('L').resize((1024, 1024))); return im
q = 1024 / 380; crop = lambda im, x, y, w, h: im.crop([int(v * q) for v in (x, y, x + w, y + h)])
isl, jac, fir, pac, fern, grs, ber, cel = plant('island_tree_01', 'leaves_alpha', 'leaves_diff'), plant('jacaranda_tree', 'leaves_alpha', 'leaves_diff'), plant('fir_tree_01', 'twig_alpha', 'twig_diff'), plant('pachira_aquatica_01', 'leaves_alpha', 'leaves_diff'), plant('fern_02'), plant('grass_medium_01'), plant('grass_bermuda_01'), plant('celandine_01')
S = Image.new('RGBA', (1024, 1024))
def put(dst, im, x, y, size, ang, br, base=(.5, 1.0)):
    # base: the point of the piece that sits at x,y ; ang: degrees, 0 = pointing up
    s = size / im.height; im = im.resize((max(2, int(im.width * s)), int(size)), Image.LANCZOS); c = Image.new('RGBA', (int(size * 3), int(size * 3))); c.paste(im, (int(size * 1.5 - im.width * base[0]), int(size * 1.5 - im.height * base[1]))); c = c.rotate(ang, Image.BICUBIC); a = c.getchannel('A'); rgb = ImageEnhance.Brightness(c.convert('RGB')).enhance(br); rgb.putalpha(a); dst.alpha_composite(rgb, (0, 0), (0, 0)) if False else paste(dst, rgb, int(x - size * 1.5), int(y - size * 1.5))
def paste(dst, im, x, y):
    t = Image.new('RGBA', dst.size); t.paste(im, (x, y)); dst.alpha_composite(t)
def tile(w, h, f, x, y): t = Image.new('RGBA', (w, h)); f(t); S.paste(t, (x, y))
leaf = [crop(isl, *b) for b in [(385-380, 5, 52, 150), (443-380, 5, 64, 145), (576-380, 5, 52, 145), (643-380, 5, 52, 150), (386-380, 238, 64, 135), (462-380, 218, 58, 155), (540-380, 228, 58, 150)]]
fr = [crop(jac, 60, 5, 320, 175).rotate(90, expand=True), crop(jac, 95, 225, 285, 148).rotate(90, expand=True)]; fr[0] = fr[0].rotate(180, expand=True) if False else crop(jac, 60, 5, 320, 175).rotate(90, expand=True)
def bough(t, L, n, size, spread, tw):
    W, HH = t.size; from PIL import ImageDraw
    for lay in range(3):
        d = ImageDraw.Draw(t); d.line([(W / 2, HH), (W / 2 + R.uniform(-20, 20), HH * .35)], fill=(66, 52, 38, 255), width=5)
        for i in range(n):
            u = (i + R.random()) / n; y = HH * (.94 - .74 * u); s = 1 if i % 2 else -1; ang = -s * R.uniform(18, 78) * (1 - .5 * u); l = spread * W * (.35 + .65 * math.sin(math.pi * min(1, .25 + u * .8))) * R.uniform(.3, 1); x = W / 2 + s * l * .62; yy = y - l * .30
            d.line([(W / 2, y), (x, yy)], fill=(70, 58, 40, 255), width=2)
            for k in range(tw): v = (k + .5) / tw; put(t, R.choice(L), W / 2 + (x - W / 2) * v, y + (yy - y) * v, size * R.uniform(.7, 1.1), ang + R.uniform(-38, 38), .52 + .24 * lay + R.uniform(-.08, .10))
        put(t, R.choice(L), W / 2, HH * .30, size * 1.1, R.uniform(-15, 15), .6 + .22 * lay)
tile(512, 512, lambda t: bough(t, leaf, 11, 118, .60, 3), 0, 0)
j0 = crop(jac, 60, 5, 320, 175); j1 = crop(jac, 95, 225, 285, 148)
J = [j0.rotate(90, expand=True), j1.rotate(-90, expand=True)]
tile(512, 512, lambda t: bough(t, J, 8, 225, .42, 1), 512, 0)
l1 = leaf[1].resize((56, 124), Image.LANCZOS); S.paste(Image.new('RGBA', (72, 132)), (952, 380)); S.paste(l1, (960, 384))
for i, b in enumerate([(30, 40, 62, 325), (118, 8, 60, 285), (270, 38, 52, 305), (205, 8, 42, 180)]): f = crop(fern, *b); f = f.resize((124, 508), Image.LANCZOS); S.paste(f, (128 * i + 2, 514))
g = [crop(ber, *b) for b in [(0 + 0, 262, 40, 112), (75, 240, 48, 135), (150, 260, 52, 115), (245, 250, 62, 125), (120, 10, 45, 108)]]; g2 = [crop(grs, 80, 290, 105, 45), crop(grs, 90, 335, 100, 42), crop(grs, 220, 335, 82, 42)]
blade = crop(plant('grass_medium_02'), 14, 14, 50, 355)
def tuft(t, dry):
    W, HH = t.size
    for i in range(46): a = R.gauss(0, 24); put(t, R.choice([blade, blade.transpose(Image.FLIP_LEFT_RIGHT)]), W / 2 + R.gauss(0, 34), HH + 4, HH * R.uniform(.45, .96), a, .55 + .5 * i / 46)
    for i in range(3): put(t, R.choice(g2), W / 2 + (i - 1) * 60, HH, 92, R.uniform(-8, 8), 1.1)
tile(256, 256, lambda t: tuft(t, 0), 512, 512); 
def flowers(t):
    W, HH = t.size
    for i in range(9): put(t, crop(cel, *R.choice([(5, 5, 78, 85), (165, 15, 60, 78), (285, 45, 82, 90)])), W / 2 + R.uniform(-90, 90), HH - R.uniform(-20, 90), R.uniform(60, 105), R.uniform(-50, 50), R.uniform(.7, 1.1))
    for i in range(5): put(t, crop(cel, 107, 280, 48, 50), 40 + i * 44 + R.uniform(-10, 10), R.uniform(70, 150), 46, 0, 1.15, (.5, .5))
tile(256, 256, flowers, 768, 512)
wh = [crop(pac, 12, 15, 165, 170), crop(pac, 186, 12, 160, 162), crop(pac, 8, 172, 170, 170), crop(pac, 188, 172, 155, 155)]
def broad(t):
    W, HH = t.size
    for i, (x, y, s) in enumerate([(70, 80, 150), (186, 74, 150), (66, 190, 140), (190, 186, 140), (128, 128, 176)]): put(t, wh[i % 4], x, y, s, R.uniform(0, 360), .6 + .1 * i, (.5, .5))
tile(256, 256, broad, 512, 768)
fi = [crop(fir, 118, 155, 125, 140), crop(fir, 242, 172, 122, 143), crop(fir, 248, 15, 108, 124)]
def firb(t):
    W, HH = t.size
    for i in range(9): u = i / 9; s = 1 if i % 2 else -1; put(t, R.choice(fi), W / 2, HH * (.95 - .55 * u), 120 * (1.05 - .3 * u), -s * (62 - 26 * u), .75 + .5 * u)
    put(t, fi[0], W / 2, HH * .45, 118, 0, 1.3)
tile(256, 256, firb, 768, 768)
A = S.getchannel('A'); rgb = S.convert('RGB'); m = A.point(lambda v: 255 if v > 90 else 0); base = Image.composite(rgb, Image.new('RGB', S.size, (52, 66, 28)), m)
for r in (2, 4, 8): b = Image.composite(rgb, base, m).filter(ImageFilter.GaussianBlur(r)); base = Image.composite(rgb, b, m) if r == 2 else Image.composite(base, b, m.filter(ImageFilter.MaxFilter(2 * r // 2 * 2 + 1)))
o = Image.new('RGB', (1024, 2048)); o.paste(base, (0, 0)); o.paste(Image.merge('RGB', [A] * 3), (0, 1024)); o.save(os.path.join(H, '../assets/leaf.jpg'), quality=84); print(os.path.getsize(os.path.join(H, '../assets/leaf.jpg')) // 1024, 'KB')
P = Image.new('RGB', S.size, (120, 130, 170)); P.paste(base, (0, 0), A); P.save('/tmp/claude-0/s/822713017708/scratchpad/lf/p.jpg')
