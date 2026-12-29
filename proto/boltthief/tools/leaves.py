"""Leaf pictures for the jungle (race 4) and the firs (race 3), laid out from photographed CC0 leaves (Poly Haven).  python3 -I tools/leaves.py jungle|fir
Writes races/N/assets/l<i>_a.jpg (colour) and l<i>_b.jpg (R,G normal, B = where the leaf is), and squeezes the race's other scans a little. Run after ../kit/tools/assets.py."""
import json, sys, io, urllib.request, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
R = Path(__file__).resolve().parent.parent; K = R.parent / 'kit' / 'cache'; rnd = np.random.default_rng(4)
def get(u, n):
    p = K / n
    if not p.exists(): p.write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90).read())
    return p.read_bytes()
def files(i): return json.loads(get(f'https://api.polyhaven.com/files/{i}', f'{i}.json'))
def im(i, k): f = files(i)[k]['1k']; e = 'jpg' if 'jpg' in f else 'png'; return Image.open(io.BytesIO(get(f[e]['url'], f'{i}_{k}.{e}'))).resize((1024, 1024))
def box(z, r):
    for ax in (0, 1): p = np.concatenate([np.zeros_like(z.take([0], ax)), np.cumsum(np.concatenate([z.take([0] * r, ax), z, z.take([-1] * r, ax)], ax), ax, dtype='f8')], ax); n = z.shape[ax]; z = ((p.take(range(2 * r + 1, 2 * r + 1 + n), ax) - p.take(range(0, n), ax)) / (2 * r + 1)).astype('f4')
    return z
class Src:
    def __init__(s, i, d, a, n): s.c = im(i, d).convert('RGB'); s.a = im(i, a).convert('L'); s.n = im(i, n).convert('RGB')
    # one leaf, stem at the bottom: box in 0..1 of the sheet, turned by deg first
    def leaf(s, x0, y0, x1, y1, deg=0):
        b = tuple(int(v * 1024) for v in (x0, y0, x1, y1)); return tuple(q.crop(b).rotate(deg, expand=True) for q in (s.c, s.a, s.n)) + (deg,)
def turn(n, a):  # turn the slopes in a normal picture with the picture
    v = np.asarray(n).astype('f4') / 127.5 - 1; c, s = math.cos(a), math.sin(a); return np.dstack([v[..., 0] * c - v[..., 1] * s, v[..., 0] * s + v[..., 1] * c])
class Tile:
    def __init__(s, w, h, wrap=False): s.w, s.h, s.wrap = w, h, wrap; s.c = np.zeros((h, w, 3), 'f4'); s.n = np.zeros((h, w, 2), 'f4'); s.a = np.zeros((h, w), 'f4')
    # stem point x, y (0..1 of the tile, y down), length in px, direction in degrees (0 up), shade
    def put(s, L, x, y, size, deg, shade=1.0, wide=1.0, warm=0.0):
        c, a, n, d0 = L; k = size / c.height; wh = (max(2, int(c.width * k * wide)), max(2, int(size))); big = int(math.hypot(wh[0], wh[1] * 2)) + 4; q = []
        for i, im0 in enumerate((c, a, n)): t = Image.new(im0.mode, (big, big), 0 if i == 1 else (0, 0, 0) if i == 0 else (128, 128, 255)); t.paste(im0.resize(wh, Image.LANCZOS), (big // 2 - wh[0] // 2, big // 2 - wh[1])); q.append(t.rotate(-deg, Image.BICUBIC))
        A = np.asarray(q[1]).astype('f4') / 255; C = (np.asarray(q[0]).astype('f4') / 255) ** 2.2 * shade * np.array([1 + warm, 1 + warm * .35, 1 - warm]); N = turn(q[2], math.radians(d0 - deg)); X, Y = int(x * s.w) - big // 2, int(y * s.h) - big // 2
        for oy in ((-s.h, 0, s.h) if s.wrap else (0,)):
            for ox in ((-s.w, 0, s.w) if s.wrap else (0,)):
                x0, y0 = X + ox, Y + oy; a0, b0 = max(0, x0), max(0, y0); a1, b1 = min(s.w, x0 + big), min(s.h, y0 + big)
                if a1 <= a0 or b1 <= b0: continue
                u = slice(b0 - y0, b1 - y0), slice(a0 - x0, a1 - x0); v = slice(b0, b1), slice(a0, a1); w = A[u][..., None]
                sh = np.asarray(Image.fromarray((A * 255).astype('u1')).filter(ImageFilter.GaussianBlur(size * .05))).astype('f4')[u][..., None] / 255; s.c[v] *= 1 - .45 * sh; s.c[v] = s.c[v] * (1 - w) + C[u] * w; s.n[v] = s.n[v] * (1 - w) + N[u] * w; s.a[v] = np.maximum(s.a[v], w[..., 0])
def save(tiles, out, n, bg):
    c = np.zeros((1024, 1024, 3), 'f4'); m = np.zeros((1024, 1024, 2), 'f4'); a = np.zeros((1024, 1024), 'f4')
    for t, x, y in tiles: c[y:y+t.h, x:x+t.w] = t.c; m[y:y+t.h, x:x+t.w] = t.n; a[y:y+t.h, x:x+t.w] = t.a
    # colour runs out past the edge of every leaf, so that small copies of the picture stay green
    q = c * a[..., None]; w = a[..., None].copy()
    for r in (2, 4, 8, 16, 32):
        f = lambda z: box(z, r); Q, W = f(q), f(w); e = (w < .02) & (W > .001); q = np.where(e, Q / np.maximum(W, .001) * .05, q); w = np.where(e, .05, w)
    col = np.where(w > .01, q / np.maximum(w, .01), np.array(bg)); col = np.clip(col, 0, 1) ** (1 / 2.2)
    Image.fromarray((col * 255).astype('u1')).save(out / f'l{n}_a.jpg', quality=84); nb = np.clip(np.dstack([m * .5 + .5, a]), 0, 1); Image.fromarray((nb * 255).astype('u1')).save(out / f'l{n}_b.jpg', quality=80, subsampling=0)
    J = json.loads((out / 'skies.json').read_text()); J['layers'] = J['layers'][:n] + [{'id': 'leaves', 'mean': [1, 1, 1]}]; (out / 'skies.json').write_text(json.dumps(J, indent=1)); print(sum(f.stat().st_size for f in out.iterdir()) // 1024, 'KB')
def squeeze(out, n):
    for i in range(n): p = out / f'l{i}_b.jpg'; Image.open(p).save(p, quality=80, subsampling=0)
U = rnd.uniform
if sys.argv[1] == 'jungle':
    out = R / 'races/4/assets'; squeeze(out, 2)
    fern = Src('fern_02', 'Diffuse', 'Alpha', 'nor_gl'); ant = Src('anthurium_botany_01', 'Diffuse', 'Alpha', 'nor_gl'); pac = Src('pachira_aquatica_01', 'leaves_diff', 'leaves_alpha', 'leaves_nor_gl'); isl = Src('island_tree_02', 'leaves_diff', 'leaves_alpha', 'leaves_nor_gl'); cal = Src('calathea_orbifolia_01', 'Diffuse', 'Alpha', 'nor_gl')
    F = [fern.leaf(.09, .10, .235, .96), fern.leaf(.31, .015, .455, .78), fern.leaf(.70, .10, .835, .90)]; B = [ant.leaf(.03, .72, .74, .97, 90), ant.leaf(.02, .485, .70, .73, -90), ant.leaf(.23, .24, .66, .49, 90)]
    P = [pac.leaf(.02, .02, .46, .53), pac.leaf(.48, .02, .90, .47), pac.leaf(.0, .45, .46, 1.0), pac.leaf(.48, .44, .90, .87)]; I = [isl.leaf(.01, .02, .155, .41), isl.leaf(.165, .01, .345, .40), isl.leaf(.36, .01, .49, .36), isl.leaf(.21, .56, .36, .99)]; CA = [cal.leaf(.03, .02, .43, .45), cal.leaf(.45, .02, .88, .42)]
    # 1: a carpet of tree tops, repeats in both directions
    t1 = Tile(512, 512, True); L = P + I + P
    for i in range(620): d = i / 620; l = L[int(U(0, len(L)))]; t1.put(l, U(0, 1), U(0, 1), U(40, 86) * (1.15 - .4 * d), U(-70, 70), .16 + 1.0 * d ** 1.6 * U(.55, 1.1), 1, U(-.1, .28) * d)
    # 2: one spray of leaves with an open edge
    t2 = Tile(512, 512)
    for i in range(330): d = i / 330; r = math.sqrt(U(0, 1)) * (.41 - .10 * d); an = U(0, 6.283); r *= .82 + .18 * math.sin(an * 5 + 1); l = L[int(U(0, len(L)))]; t2.put(l, .5 + math.cos(an) * r, .52 + math.sin(an) * r * .92, U(48, 92), math.degrees(math.atan2(math.cos(an), -math.sin(an) + .55)) + U(-35, 35), .20 + .95 * d * U(.6, 1.1), 1, U(-.1, .25) * d)
    # 3: a fern frond that also serves as a palm's; 4: a long broad leaf; 5: round leaves on stems; 6: a hanging creeper
    t3 = Tile(200, 512); t3.put(F[1], .5, .995, 505, 0, 1.15, 1.5); t4 = Tile(200, 512); t4.put(B[1], .5, .995, 505, 0, 1.25, .92, .08); t5 = Tile(312, 512)
    for i, (x, y, z, a) in enumerate([(.3, .62, 210, -24), (.72, .60, 205, 24), (.5, .46, 215, 2), (.28, .98, 200, -14), (.74, .97, 215, 12), (.5, .80, 220, -3)]): t5.put(CA[i % 2], x, y, z, a, .7 + .1 * i, 1, .05)
    t6 = Tile(312, 512); 
    for i in range(170): y = U(0, 1); w = .30 * (1 - y) ** .7 + .05; t6.put((I + P[1:2])[int(U(0, 5))], .5 + U(-w, w), y * .93, U(34, 62), 180 + U(-60, 60), .35 + .8 * (i / 170) * U(.6, 1.1), 1, U(0, .2))
    save([(t1, 0, 0), (t2, 512, 0), (t3, 0, 512), (t4, 200, 512), (t5, 400, 512), (t6, 712, 512)], out, 2, (.02, .04, .012))
else:
    out = R / 'races/3/assets'; f = Src('fir_sapling_medium', 'twigs_diff', 'twigs_alpha', 'twigs_nor_gl'); T = [f.leaf(.31, .40, .645, .78), f.leaf(.65, .05, .945, .37), f.leaf(.64, .45, .955, .83)]
    # one drooping bough: twigs both sides of a stem that points up the picture. And a spray for the top
    def bough(w, h, n, s): 
        t = Tile(w, h)
        for i in range(n): y = 1 - (i + .5) / n; k = math.sin(min(1, (1 - y) * 1.0 + .16) * 2.7) ** .8; t.put(T[i % 3], .5 + U(-.05, .05), .08 + y * .9, s * (.55 + .55 * k) * U(.85, 1.1), (1 if i % 2 else -1) * (74 - 40 * (1 - y)) + U(-9, 9), 1.25 * U(.7, 1.15))
        for i in range(6): t.put(T[i % 3], .5, .98 - i * .155, s * .62, U(-10, 10), 1.35)
        return t
    save([(bough(512, 1024, 46, 330), 0, 0), (bough(512, 1024, 38, 300), 512, 0)], out, 3, (.012, .022, .014))
