# Paints the backdrops with thousands of brush strokes. Our own pictures from nothing.   python3 -I tools/paint.py [arena ...]  -> assets/<arena>_sky.webp, _far.webp, _mid.webp, floor and brush maps
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = G + '/assets'; os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7); H = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(w, h, f, seed, oct=5, wrap=True):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); a = .5; fx, fy = f
    for _ in range(oct):
        g = r.random((fy + 2, fx)); x = np.arange(w) / w * fx; y = np.arange(h) / h * fy; i = x.astype(int); j = y.astype(int); u = x - i; v = (y - j)[:, None]; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); i1 = (i + 1) % fx if wrap else np.minimum(i + 1, fx - 1); i %= fx
        o += a * ((g[j][:, i] * (1 - u) + g[j][:, i1] * u) * (1 - v) + (g[j + 1][:, i] * (1 - u) + g[j + 1][:, i1] * u) * v); a *= .5; fx *= 2; fy *= 2
    return o / .97
# brushes: bristles drawn along x
def brush(L, W, seed):
    r = np.random.default_rng(seed); y = np.linspace(-1, 1, W)[:, None]; x = np.linspace(0, 1, L)[None]; b = np.interp(np.linspace(0, 1, W), np.linspace(0, 1, max(4, W // 2)), r.random(max(4, W // 2)))[:, None]; st = r.random((W, 1)) * .10; en = 1 - r.random((W, 1)) ** 2 * .35; a = ss(st, st + .06, x) * (1 - ss(en - .16, en, x)) * (1 - ss(.72, 1, abs(y) + .12 * np.sin(x * 9 + seed))); return (a * (.62 + .38 * b)).astype(np.float32), (b * 2 - 1).astype(np.float32)
def paint(ref, alpha=None, sizes=((46, 1.1), (24, 1.2), (12, 1.0)), ang=None, seed=1, jit=.045, keep=.25, edge=True):
    r = np.random.default_rng(seed); h, w, _ = ref.shape; can = ref.copy() * 1.; A = np.ones((h, w)) if alpha is None else alpha.copy(); im = np.concatenate([ref, A[..., None]], 2).astype(np.float32); out = im.copy(); out[..., 3] *= keep if alpha is not None else 1
    lum = np.asarray(Image.fromarray((np.clip(ref @ [.3, .6, .1], 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), float); gy, gx = np.gradient(lum); det = np.hypot(gx, gy); det /= det.max() + 1e-6; th = np.arctan2(gx, -gy)
    for si, (s, dens) in enumerate(sizes):
        L, W = int(s * 3.2), max(3, int(s * .62)); n = int(w * h / (L * W) * 3.2 * dens); br = [brush(L, W, k + si * 9) for k in range(5)]; bl = np.asarray(Image.fromarray((np.clip(ref, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s * .22)), float) / 255; cache = {}
        px = r.integers(0, w, n); py = r.integers(0, h, n); k0 = r.random(n)
        for q in range(n):
            x, y = px[q], py[q]; d = det[y, x]
            if si and k0[q] > .22 + d * 5: continue
            if A[y, x] < .5: continue
            a = ang(x / w, y / h) if ang is not None else 0.
            if d > .03: a = th[y, x] if d > .08 else a
            a = round((a + r.normal(0, .16)) / (np.pi / 24)) % 48; key = (a, r.integers(5))
            if key not in cache:
                b, t = br[key[1]]; I = lambda z: np.asarray(Image.fromarray(z).rotate(-a * 180 / 24, expand=True, resample=Image.BILINEAR)); cache[key] = (I(b), I(np.broadcast_to(t, b.shape).copy()))
            b, t = cache[key]; bh, bw = b.shape; x0, y0 = x - bw // 2, y - bh // 2; X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(w, x0 + bw), min(h, y0 + bh)
            if X1 <= X0 or Y1 <= Y0: continue
            m = b[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None] * .92; tt = t[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None]; c = bl[y, x] * (1 + r.normal(0, jit)) + r.normal(0, jit * .35, 3); S = out[Y0:Y1, X0:X1]; S[..., :3] = S[..., :3] * (1 - m) + (c + tt * .022) * m; S[..., 3:] = np.maximum(S[..., 3:], m)
    return np.clip(out, 0, 1)
def save(a, name, q=86, alpha=False):
    im = Image.fromarray((np.clip(a if alpha else a[..., :3], 0, 1) * 255).astype(np.uint8)); im.save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, im.size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def grad(h, w, stops):
    y = np.linspace(0, 1, h); c = np.stack([np.interp(y, [s[0] for s in stops], [H(s[1])[k] for s in stops]) for k in range(3)], 1); return np.repeat(c[:, None], w, 1)
def puffs(img, A, base, n, size, lit, mid, dark, seed, sun=(-.5, -.8), spread=1., wrapw=True):  # a bank of heaped clouds, drawn from small round shapes with a light top
    r = np.random.default_rng(seed); h, w, _ = img.shape; Y, X = np.mgrid[0:h, 0:w]
    xs = np.sort(r.random(n)) * w
    for cx in xs:
        s = size * r.uniform(.6, 1.35); cs = [(cx + r.normal(0, s * 1.3), base - abs(r.normal(0, s * .55)) * spread, s * r.uniform(.45, .95)) for _ in range(9)]; cs.sort(key=lambda c: c[1])
        for (x, y, R) in cs:
            for o in ((-w, 0, w) if wrapw else (0,)):
                x0, x1, y0, y1 = int(max(0, x + o - R - 2)), int(min(w, x + o + R + 2)), int(max(0, y - R - 2)), int(min(h, base + s * 1.2))
                if x1 <= x0 or y1 <= y0: continue
                xx, yy = X[y0:y1, x0:x1] - x - o, Y[y0:y1, x0:x1] - y; wob = R * (.035 * np.sin(np.arctan2(yy, xx) * 7 + x)); d = np.hypot(xx, yy) - wob; inn = d < R; l = -(xx * sun[0] + yy * sun[1]) / R * -1; l = (xx * sun[0] + yy * sun[1]) / R; c = np.where((l > .52)[..., None], lit, np.where((l > -.05)[..., None], mid, dark)); S = img[y0:y1, x0:x1]; S[inn] = c[inn]; A[y0:y1, x0:x1][inn] = 1
    img[base:] = np.where((A[base:] > 2)[..., None], img[base:], dark * (1 - ss(0, h - base, np.arange(h - base))[:, None, None]) + mid * ss(0, h - base, np.arange(h - base))[:, None, None] * .0 + dark * ss(0, h - base, np.arange(h - base))[:, None, None]); A[base:] = 1
def ridge(w, base, amp, f, seed, sharp=1.): n = noise(w, 1, (f, 1), seed, 6)[0]; n2 = noise(w, 1, (f * 2, 1), seed + 5, 5)[0]; return base - amp * (np.abs(n - .5) * -2 + 1) ** sharp - amp * .25 * n2
def pines(d, w, yb, seed, n, s, col, col2):
    r = np.random.default_rng(seed)
    for x in np.sort(r.random(n)) * w:
        y = yb(int(x) % w) + s * .1; h = s * r.uniform(.6, 1.3); pts = []
        for k in range(6): t = k / 5; ww = h * .24 * (1 - t) + 1; yy = y - h * t; pts.append((x, yy, ww))
        for (x1, yy, ww) in pts: d.polygon([(x1 - ww, yy), (x1 + r.normal(0, 1), yy - h * .34), (x1 + ww, yy)], fill=col); d.polygon([(x1 - ww, yy), (x1 + r.normal(0, 1), yy - h * .34), (x1 - ww * .25, yy - h * .05)], fill=col2)
RGBA = lambda h, a=255: tuple(int(x * 255) for x in H(h)) + (a,)
def hall(d, x, y, s, wall, roof, edge, light, tiers=1, lit=1):  # steep timber houses of our own: one long roof leaning to one side, a chimney, round windows; tiers 3 = a watch tower with a cone
    if tiers == 3:
        w = s * .26; d.polygon([(x - w * .8, y), (x - w * .55, y - s * 1.5), (x + w * .55, y - s * 1.5), (x + w * .8, y)], fill=wall); d.polygon([(x - w * .8, y), (x - w * .55, y - s * 1.5), (x - w * .3, y - s * 1.5), (x - w * .45, y)], fill=edge); d.rectangle([x - w * .85, y - s * 1.72, x + w * .85, y - s * 1.48], fill=edge); d.rectangle([x - w * .7, y - s * 1.69, x + w * .7, y - s * 1.52], fill=light); [d.rectangle([x + c * w * .45 - 2, y - s * 1.72, x + c * w * .45 + 2, y - s * 1.48], fill=wall) for c in (-1, 0, 1)]; d.polygon([(x - w * 1.25, y - s * 1.68), (x + w * .15, y - s * 2.55), (x + w * 1.25, y - s * 1.68)], fill=roof); d.polygon([(x - w * 1.25, y - s * 1.68), (x + w * .15, y - s * 2.55), (x - w * .3, y - s * 1.68)], fill=edge); [d.ellipse([x - w * .2, y - s * q, x + w * .2, y - s * q + w * .4], fill=light) for q in (1.2, .75)]; return
    q = 1 if tiers == 2 else -1; w = s * .62; d.polygon([(x - w, y), (x - w, y - s * .3), (x + q * w * .3, y - s * .86), (x + w, y - s * .3), (x + w, y)], fill=wall); [d.rectangle([x + c * w * .48 - s * .014, y - s * .42, x + c * w * .48 + s * .014, y], fill=edge) for c in (-2, -1, 0, 1, 2)]
    for c in (-1.5, -.5, .5, 1.5): d.ellipse([x + c * w * .48 - s * .06, y - s * .27, x + c * w * .48 + s * .06, y - s * .15], fill=light)
    d.ellipse([x + q * w * .2 - s * .07, y - s * .58, x + q * w * .2 + s * .07, y - s * .44], fill=light); px = x + q * w * .3; d.rectangle([x - q * w * .5 - s * .05, y - s * .92, x - q * w * .5 + s * .05, y - s * .4], fill=edge); d.polygon([(x - w * 1.25, y - s * .2), (px - s * .03, y - s * 1.0), (px + s * .03, y - s * .9), (x - w * 1.1, y - s * .14)], fill=edge); d.polygon([(x + w * 1.25, y - s * .2), (px + s * .03, y - s * 1.0), (px - s * .06, y - s * .86), (x + w * 1.08, y - s * .12)], fill=roof); d.polygon([(px - s * .1, y - s * 1.12), (px, y - s * .94), (px + s * .02, y - s * .9), (px + s * .12, y - s * 1.1), (px, y - s * .99)], fill=roof)
ARENA = {
 'lantern': dict(sky=[(0, '#0b1238'), (.35, '#1b2f6e'), (.62, '#3f63a8'), (.8, '#8f9fd0'), (1, '#e7b9b0')], moon=(.63, .34, .075, '#fff6dc', '#9fc4ff'), cl=('#f4ecff', '#8fa0da', '#4a5aa6'), stars=260, mt=('#31498f', '#22336f', '#182353', '#6f86c8'), tree=('#131c45', '#2c4384'), hall=('#3a2547', '#141a3e', '#4a3a66', '#ffc45e'), seed=3),
 'ledge': dict(sky=[(0, '#2a2f6b'), (.3, '#6a4f9a'), (.55, '#d77a8e'), (.75, '#ffb37a'), (1, '#ffe3a8')], moon=(.3, .62, .06, '#fff3c8', '#ffd08a'), cl=('#fff0d2', '#f0a08c', '#a8638f'), stars=0, mt=('#9a6a9c', '#6c4a86', '#43306a', '#f2a48c'), tree=('#2c2352', '#8a5a80'), hall=None, seed=11),
 'bell': dict(sky=[(0, '#0a2030'), (.4, '#12455a'), (.7, '#2b8a8c'), (1, '#b9e6c8')], moon=(.5, .3, .05, '#eafff2', '#8ff0d8'), cl=('#dffbe9', '#5fb5ae', '#256f7c'), stars=160, mt=('#1f6673', '#164a5a', '#0e3040', '#62c0b4'), tree=('#0a2531', '#1f6a70'), hall=('#26343a', '#0c1f2a', '#39585c', '#ffd27a'), seed=23),
}
def arena(k):
    P = ARENA[k]; W, HH = 2048, 1024; sd = P['seed']; img = grad(HH, W, P['sky']); A = np.zeros((HH, W)); Y, X = np.mgrid[0:HH, 0:W]
    n = noise(W, HH, (6, 9), sd, 5); img += ((n - .5) * .10)[..., None]
    mx, my, mr, mc, mg = P['moon']; d = np.hypot((X - mx * W), (Y - my * HH)) / HH; img += (H(mg) * .55)[None, None] * (np.exp(-d * 5.5)[..., None]) ; img = np.where((d < mr * 1.55)[..., None], img * .72 + H(mg) * .28, img); img = np.where((d < mr)[..., None], H(mc), img); cr = noise(W, HH, (22, 11), sd + 2, 3); img = np.where(((d < mr * .96) & (cr > .56))[..., None], H(mc) * .93, img)
    rr = np.random.default_rng(sd)
    L, M, D = [H(c) for c in P['cl']]; hi = img.copy(); B = np.zeros((HH, W)); sun = (mx - .5, -.8)
    for q, (yb, s, nn, mixk) in enumerate([(.5, 22, 20, .5), (.62, 34, 22, .3)]): t = img.copy(); B[:] = 0; puffs(t, B, int(yb * HH), nn, s, L, M, D, sd + q, sun); band = (B > 0) & (Y < yb * HH + s * .2); fade = (1 - ss(yb * HH - s * .6, yb * HH + s * .2, Y)) * (1 - mixk); img = np.where(band[..., None], img * (1 - fade[..., None]) + t * fade[..., None], img)
    o = paint(img, None, sizes=((70, 1.2), (36, 1.1), (16, .9)), ang=lambda x, y: .12 * np.sin(x * 9 + y * 7), seed=sd)
    for _ in range(P['stars']):
        x, y = rr.integers(4, W - 4), int(rr.random() ** 1.4 * HH * .5); b = rr.uniform(.3, 1); o[y, x, :3] += b * .8
        if b > .86: o[y - 2:y + 3, x, :3] += .3; o[y, x - 2:x + 3, :3] += .3
    save(o, k + '_sky', 84)
    # far: peaks above a sea of cloud
    W2, H2 = 2048, 640; f = np.zeros((H2, W2, 3)); A = np.zeros((H2, W2)); Y, X = np.mgrid[0:H2, 0:W2]; c0, c1, c2, cl = [H(c) for c in P['mt']]
    for q, (bs, am, fr, col) in enumerate([(330, 300, 5, c0), (400, 230, 7, c1)]):
        rd = ridge(W2, bs, am, fr, sd + 31 + q * 3, 1.7); dep = Y - rd[None]; m = dep > 0; sl = np.gradient(ridge(W2, bs, am, fr, sd + 31 + q * 3, 1.7)); nn = noise(W2, H2, (40, 16), sd + 40 + q, 5); face = (np.roll(nn, 6, 1) - nn) * 16 + sl[None] * -.5 * (1 if mx > .5 else -1); snow = (dep < 46 + 60 * nn) & (face > -.25); c = np.where((face > .05)[..., None], col * 1.0 + .07, col * .82); c = np.where((snow & (q < 2))[..., None], np.where((face > .05)[..., None], cl * 1.18, cl * .75), c); mist = ss(bs - 130, bs + 30, Y)[..., None]; c = c * (1 - mist * .75) + M * mist * .75; f = np.where(m[..., None], c, f); A = np.where(m, 1, A)
    puffs(f, A, 400, 34, 32, L * .96, M, D, sd + 51, sun); puffs(f, A, 465, 26, 50, L, M * .96, D * .95, sd + 52, sun); puffs(f, A, 585, 18, 66, L * .92, M * .86, D * .82, sd + 53, sun)
    o = paint(f, A, sizes=((40, 1.3), (20, 1.3), (10, 1.0)), ang=lambda x, y: .1 * np.sin(x * 20), seed=sd + 1); o[..., 3] = np.where(A > 0, np.maximum(o[..., 3], .96), o[..., 3] * 0); save(o, k + '_far', 82, True)
    # mid: near ridge with trees and halls
    W3, H3 = 2048, 512; im = Image.new('RGBA', (W3, H3), (0, 0, 0, 0)); dr = ImageDraw.Draw(im); rd = ridge(W3, 440, 130, 4, sd + 71, 1.2); yb = lambda x: rd[x % W3]; pines(dr, W3, yb, sd + 1, 150, 62, RGBA(P['tree'][1]), RGBA(P['tree'][1])); dr.polygon([(0, H3)] + [(x, rd[x]) for x in range(0, W3, 4)] + [(W3, H3)], fill=RGBA(P['tree'][1]))
    if P['hall']:
        w_, r_, e_, l_ = [RGBA(c) for c in P['hall']]; r2 = np.random.default_rng(sd + 9)
        for x, s, t in [(260, 120, 2), (420, 84, 1), (980, 92, 2), (1130, 140, 3), (1330, 80, 1), (1800, 110, 2)]: hall(dr, x, yb(int(x)) + 26, s, w_, r_, e_, l_, t)
    rd2 = rd * .5 + 275; pines(dr, W3, lambda x: rd2[x % W3], sd + 2, 110, 96, RGBA(P['tree'][0]), tuple(int(a * .6 + b * .4) for a, b in zip(RGBA(P['tree'][0]), RGBA(P['tree'][1])))); dr.polygon([(0, H3)] + [(x, rd2[x]) for x in range(0, W3, 4)] + [(W3, H3)], fill=RGBA(P['tree'][0])); a = np.asarray(im, float) / 255; rgb, A = a[..., :3], a[..., 3]; yy = np.mgrid[0:H3, 0:W3][0]; mist = ss(250, 500, yy)[..., None] * .55 * (.5 + noise(W3, H3, (7, 4), sd + 77, 4))[..., None]; rgb = rgb * (1 - mist) + M * mist
    o = paint(rgb, A, sizes=((22, 1.2), (11, 1.2)), ang=lambda x, y: np.pi / 2 * .9, seed=sd + 2); o[..., 3] = A; save(o, k + '_mid', 82, True)
def maps():
    n = 1024; r = np.random.default_rng(5); im = Image.new('L', (n, n), 60); d = ImageDraw.Draw(im); tone = Image.new('L', (n, n), 128); td = ImageDraw.Draw(tone) # flagstones of uneven cut, seamless
    rows = [0, 190, 350, 560, 720, 900, n]
    for q in range(len(rows) - 1):
        y0, y1 = rows[q], rows[q + 1]; x = int(r.integers(0, 200)); xs = [x]
        while xs[-1] < x + n - 190: xs.append(xs[-1] + int(r.integers(150, 330)))
        xs = [v for v in xs if v < x + n - 110] + [x + n]
        for a, b in zip(xs[:-1], xs[1:]):
            t = int(r.integers(96, 168)); j = r.integers(-7, 8, 8)
            for o in (-n, 0): p = [(a + 6 + j[0] + o, y0 + 6 + j[1] * .4), (b - 6 + j[2] + o, y0 + 6 + j[3] * .4), (b - 6 + j[4] + o, y1 - 6 + j[5] * .4), (a + 6 + j[6] + o, y1 - 6 + j[7] * .4)]; d.polygon(p, fill=255); td.polygon(p, fill=t); td.line([p[3], p[0], p[1]], fill=min(255, t + 46), width=7); td.line([p[1], p[2], p[3]], fill=max(0, t - 34), width=7)
            if r.random() < .5: cx, cy = r.integers(a + 30, b - 20), r.integers(y0 + 30, y1 - 20); q2 = [(cx, cy)]; [q2.append((q2[-1][0] + int(r.integers(-34, 35)), q2[-1][1] + int(r.integers(8, 40)))) for _ in range(4)]; td.line(q2, fill=max(0, t - 50), width=3)
    g = np.asarray(im, float)[..., None] / 255; t = np.asarray(tone, float)[..., None] / 255 * (g > .5) + .16 * (g <= .5); wet = noise(n, n, (5, 5), 3, 5)[..., None]; big = np.repeat(t, 3, 2); o = paint(big, None, sizes=((40, 1.1), (20, 1.1), (9, 1.0)), ang=lambda x, y: .2, seed=3, jit=.06); res = np.concatenate([o[..., :1], g, ss(.5, .62, wet) * 1.], 2); save(res, 'floor', 88)
    b = np.repeat(noise(n // 2, n // 2, (4, 4), 9, 3)[..., None], 3, 2) * .3 + .35; o = paint(b, None, sizes=((40, 1.6), (22, 2.4)), ang=lambda x, y: .15 * np.sin(x * 12), seed=9, jit=.16); m = o[..., :1]; o2 = paint(b[:, ::-1], None, sizes=((26, 2.2), (12, 2.4)), ang=lambda x, y: np.pi / 2, seed=10, jit=.16)[..., :1]; save(np.concatenate([m, o2, m], 2), 'brush', 85)
if __name__ == '__main__':
    a = sys.argv[1:] or ['maps', *ARENA]
    for k in a: maps() if k == 'maps' else arena(k)
