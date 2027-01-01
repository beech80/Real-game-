"""Branches, ferns and grass drawn needle by needle (our own, nothing scanned): python3 -I tools/needles.py <out dir>
Two pictures, 4 x 2 cells of 384 x 768:  needles_a = light and dark, tint, green or wood     needles_b = slope x, slope y, cover
row 0: spruce bough, spruce bough (ragged), larch branch, dead twig   row 1: hanging twigs, fern, dry grass, blueberry"""
import sys; import numpy as np; from pathlib import Path; from PIL import Image, ImageDraw, ImageFilter
O = Path(sys.argv[1]); CW, CH, SS = 384, 768, 3; W, H = CW * SS, CH * SS
class Cell:
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.L = []
    # a line: x in -.5...5 of the cell height units (so that lengths are true), y 0..1, z = height above the card
    def line(s, a, b, z, w, sh, tint, green, n): s.L.append((z, a, b, w, sh, tint, green, n))
    def draw(s):
        mx = max(max(abs(q[1][0]), abs(q[2][0])) for q in s.L); f = min(1, .243 / mx); s.L = [(z, (a[0] * f, a[1]), (b[0] * f, b[1]), *o) for z, a, b, *o in s.L]
        A = Image.new('RGB', (W, H), (70, 128, 200)); B = Image.new('RGB', (W, H), (128, 128, 0)); da, db = ImageDraw.Draw(A), ImageDraw.Draw(B); c = lambda v: int(max(0, min(255, v * 255))); z0 = [q[0] for q in s.L]; lo, hi = np.percentile(z0, 5), np.percentile(z0, 97) + 1e-6
        for z, a, b, w, sh, t, g, n in sorted(s.L, key=lambda q: q[0]):
            k = .42 + .58 * min(1, max(0, (z - lo) / (hi - lo))); pa, pb = (W / 2 + a[0] * H, H - a[1] * H), (W / 2 + b[0] * H, H - b[1] * H); m = ((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2); wd = max(1, round(w * H))
            da.line([pa, m], (c(sh * k * (.78 if w < .002 and g > .5 else .96)), c(t), c(g)), wd); da.line([m, pb], (c(sh * k * (1.12 if w < .002 and g > .5 else .96)), c(t), c(g)), wd); db.line([pa, pb], (c(.5 + .5 * n[0]), c(.5 + .5 * n[1]), 255), wd)
        cov = (np.asarray(B)[..., 2:] > 127).astype('u1') * 255; pm = lambda X: Image.fromarray((np.asarray(X).astype('f4') * (cov / 255) + .5).astype('u1')).resize((CW, CH), Image.BOX); cv = Image.fromarray(cov[..., 0]).resize((CW, CH), Image.BOX); return fill(pm(A), cv), np.dstack([np.asarray(fill(pm(B), cv))[..., :2], np.asarray(cv)])
def fill(P, C):   # colour runs on under the edge, so that no dark rim appears in the small mips
    a, w = np.asarray(P).astype('f4'), np.asarray(C).astype('f4')[..., None]; out = a * 255 / np.maximum(w, 1); ok = w > 60
    for rad in (2, 6, 18, 60): pa, pw = np.asarray(P.filter(ImageFilter.BoxBlur(rad))).astype('f4'), np.asarray(C.filter(ImageFilter.BoxBlur(rad))).astype('f4')[..., None]; g = pw > 6; out = np.where(ok, out, np.where(g, pa * 255 / np.maximum(pw, 1), out)); ok = ok | g
    return Image.fromarray(np.clip(out, 0, 255).astype('u1'))
def twig(c, p, d, L, nl, dens, z, wob=.15, w=.0022, tint=.5, side=1., up=.0, sh=.9, droop=0, taper=1):
    """a shoot with needles both sides and on top"""
    r = c.r; n = max(3, int(L / .006)); q = np.array(p, float); a = np.arctan2(d[0], d[1]); pts = [q.copy()]; aa = [a]
    for i in range(n): a += r.normal(0, wob * .12) + droop / n * np.sign(np.pi - abs(a)) * (1 if a > 0 else -1); q = q + np.array([np.sin(a), np.cos(a)]) * L / n; pts.append(q.copy()); aa.append(a)
    for i in range(n): u = i / n; c.line(pts[i], pts[i + 1], z + .001, w * (1 - .6 * u), .62, .3, 0., (0, 0))
    m = int(L * dens); 
    for j in range(m):
        u = r.random(); i = min(n - 1, int(u * n)); f = u * n - i; b = pts[i] * (1 - f) + pts[i + 1] * f; s = r.choice([-1, 1]); th = aa[i] + s * r.uniform(.45, 1.05) * side + r.normal(0, .12); l = nl * r.uniform(.7, 1.1) * (1 - .45 * u ** 4) * taper; lay = r.random(); e = b + np.array([np.sin(th), np.cos(th)]) * l * (1 - .35 * lay); k = np.sin(th - aa[i])
        c.line(b, e, z + lay * .02, .00135, sh * r.uniform(.72, 1.12) * (.8 + .25 * lay), np.clip(tint + .28 * (u - .4) + r.normal(0, .07), 0, 1), 1., (np.cos(aa[i]) * k * .75, -np.sin(aa[i]) * k * .75))
    return pts, aa
def spruce(seed, ragged=0):
    c = Cell(seed); r = c.r; pts, aa = twig(c, (0, 0), (0, 1), .97, .016, 2200, .002, wob=.18, w=.011, tint=.45)
    n = 23 if not ragged else 20
    for i in range(n):
        u = .05 + .90 * i / n + r.normal(0, .008); j = int(u * (len(pts) - 1)); s = 1 if i % 2 else -1; L = .245 * min(1, (u / .16) ** .7) * (1 - u) ** .62 * r.uniform(.55, 1.2) * 1.25 * (1 if not ragged else r.uniform(.45, 1.15)); 
        if r.random() < (.16 if ragged else .05): continue
        th = aa[j] + s * r.uniform(.62, 1.02); z = -.02 * r.random(); P, Q = twig(c, pts[j], (np.sin(th), np.cos(th)), L, .0155, 2700, z, w=.0042, droop=-.45)
        m = int(L / .030)
        for k in range(1, m):
            if r.random() < .15: continue
            v = k / m; jj = int(v * (len(P) - 1)); s2 = 1 if k % 2 else -1; l2 = L * .42 * (1 - v) ** .6 * r.uniform(.45, 1.25) + .012; t2 = Q[jj] + s2 * r.uniform(.7, 1.); twig(c, P[jj], (np.sin(t2), np.cos(t2)), l2, .014, 2700, z - .02 + .015 * r.random(), w=.0024, tint=.5 + .15 * v)
    return c.draw()
def larch(seed):
    c = Cell(seed); r = c.r
    def shoot(p, d, L, w, dens, z, droop):
        n = max(4, int(L / .01)); q = np.array(p, float); a = np.arctan2(d[0], d[1]); P = [q.copy()]; A = [a]
        for i in range(n): a += r.normal(0, .05) + droop * (1 if a > 0 else -1) / n; q = q + np.array([np.sin(a), np.cos(a)]) * L / n; P.append(q.copy()); A.append(a)
        for i in range(n): c.line(P[i], P[i + 1], z, w * (1 - .65 * i / n), .55, .3, 0., (0, 0))
        for i in range(int(L / .0125)):
            u = (i + .5) / max(1, int(L / .0125)); k = min(n - 1, int(u * n)); b = P[k] + r.normal(0, .0015, 2); tt = r.uniform(.2, .85); m = int(26 * dens)
            if r.random() < .10: continue
            c.line(b - .003, b + .003, z + .001, .005, .4, .2, 0., (0, 0))
            for _ in range(m): th = r.random() * 6.283; l = .0165 * r.uniform(.5, 1.1); e = b + np.array([np.sin(th), np.cos(th)]) * l; c.line(b, e, z + .02 * r.random(), .0014, r.uniform(.7, 1.15), np.clip(tt + r.normal(0, .08), 0, 1), 1., (np.sin(th) * .6, np.cos(th) * .6))
        return P, A
    P, A = shoot((0, 0), (0, 1), .96, .010, .8, .003, 0)
    for i in range(22):
        u = .07 + .88 * i / 22 + r.normal(0, .01); j = int(u * (len(P) - 1)); s = 1 if i % 2 else -1; L = .23 * (1 - u) ** .5 * r.uniform(.5, 1.25) * min(1, (u / .1)); th = A[j] + s * r.uniform(.7, 1.15); Q, B = shoot(P[j], (np.sin(th), np.cos(th)), L, .0035, 1, -.01 * r.random(), -.3)
        for k in range(1, int(L / .05)): jj = int(k / (L / .05) * (len(Q) - 1)); t2 = B[jj] + (1 if k % 2 else -1) * r.uniform(.6, 1.1); shoot(Q[jj], (np.sin(t2), np.cos(t2)), L * .38 * r.uniform(.5, 1.1), .0022, 1, -.02, -.2)
    return c.draw()
def dead(seed):
    c = Cell(seed); r = c.r
    def go(p, a, L, w, lev):
        n = max(3, int(L / .018)); q = np.array(p, float)
        for i in range(n):
            a += r.normal(0, .10) - (.10 if lev == 0 else .03) * a; e = q + np.array([np.sin(a), np.cos(a)]) * L / n; c.line(q, e, .01 * lev + r.random() * .01, w * (1 - .7 * i / n) + .0012, r.uniform(.6, 1.), .4, 0., (np.cos(a) * .4, 0)); q = e
            if lev < 3 and i and r.random() < (.62 if lev < 1 else .5): go(q, a + r.choice([-1, 1]) * r.uniform(.6, 1.2), L * (1 - i / n) * r.uniform(.25, .6) + .03, w * .5, lev + 1)
            if r.random() < .5: th = r.random() * 6.28; go_l = .012 * r.random(); c.line(q, q + np.array([np.sin(th), np.cos(th)]) * go_l, .03, .0016, .8, .9, .35, (0, 0))   # lichen
    go((0, 0), 0, .95, .009, 0); return c.draw()
def fringe(seed):   # twigs hanging from a bough: seen from the side, bough along the top
    c = Cell(seed); r = c.r
    for i in range(30):
        x = (i / 29 - .5) * .46 + r.normal(0, .004); L = r.uniform(.35, .95); P, Q = twig(c, (x, 1.0), (r.normal(0, .10), -1), L, .0150, 2600, r.random() * .05, w=.0035, wob=.5)
        for k in range(1, int(L / .07)): j = int(k / (L / .07) * (len(P) - 1)); th = Q[j] + (1 if k % 2 else -1) * r.uniform(.35, .75); twig(c, P[j], (np.sin(th), np.cos(th)), .085 * r.uniform(.5, 1.2), .014, 2500, r.random() * .05 - .01, w=.002)
    return c.draw()
def fern(seed):
    c = Cell(seed); r = c.r; n = 46; c.line((0, 0), (0, .5), .05, .007, .7, .2, .25, (0, 0)); c.line((0, .5), (0, .98), .05, .004, .7, .2, .25, (0, 0))
    for i in range(n):
        u = .12 + .86 * i / n
        for s in (-1, 1):
            L = .235 * np.sin(np.pi * min(1, (u + .10) ** .8)) ** .8 * r.uniform(.9, 1.05) + .004; a = s * 1.22; m = int(L / .007)
            for k in range(m):
                v = k / m; b = np.array([np.sin(a) * L * v, u + np.cos(a) * L * v - .03 * v * v]); l = .0155 * (1 - v) ** .6 + .002
                for q in (-1, 1): c.line(b, b + np.array([s * l * .5, q * l]), r.random() * .02 + .01 * (q > 0), .0052 * (1 - .5 * v), r.uniform(.75, 1.05) * (.95 if q > 0 else .78), np.clip(.45 + .3 * v + r.normal(0, .05), 0, 1), 1., (s * .2, q * .5))
            c.line((0, u), (np.sin(a) * L, u + np.cos(a) * L - .03), .045, .0016, .6, .2, .5, (0, 0))
    return c.draw()
def grass(seed):
    c = Cell(seed); r = c.r
    for i in range(150):
        x = r.normal(0, .035); a = r.normal(0, .20); L = r.uniform(.35, .98) * (1 - min(.5, abs(a))); q = np.array([x, 0.]); n = 14; bend = r.normal(0, .55) + np.sign(a) * .35; w = r.uniform(.0035, .0075); sh = r.uniform(.6, 1.1); t = r.random(); z = r.random()
        for k in range(n): a += bend / n * (k / n) * 2; e = q + np.array([np.sin(a), np.cos(a)]) * L / n; c.line(q, e, z, max(.0014, w * (1 - (k / n) ** 2)), sh * (.55 + .5 * k / n), t, 1., (r.normal(0, .1) + np.cos(a) * .3 * (1 if i % 2 else -1), 0)); q = e
        if i % 9 == 0:
            for _ in range(26): th = a + r.normal(0, .5); b = q - np.array([np.sin(a), np.cos(a)]) * r.random() * .10; c.line(b, b + np.array([np.sin(th), np.cos(th)]) * .014, z, .003, 1., .9, 1., (0, 0))
    return c.draw()
def shrub(seed):
    c = Cell(seed); r = c.r
    def go(p, a, L, lev):
        n = max(4, int(L / .03)); q = np.array(p, float); z = r.random() * .2
        for i in range(n):
            a += r.normal(0, .16); e = q + np.array([np.sin(a), np.cos(a)]) * L / n; c.line(q, e, z, .006 * (1 - .6 * i / n) / (lev + 1) + .0015, .7, .2, .1, (0, 0)); q = e
            if lev < 2 and i > 1 and r.random() < .45: go(q, a + r.choice([-1, 1]) * r.uniform(.3, .9), L * .55 * r.uniform(.5, 1.1), lev + 1)
            if lev or i > 2:
                for _ in range(2):
                    th = a + r.normal(0, 1.1); l = .030 * r.uniform(.6, 1.1); t = r.random(); s = r.uniform(.65, 1.1); nx = (r.normal(0, .5), r.normal(0, .5))
                    for k in range(7): v = (k + .5) / 7; b0 = q + np.array([np.sin(th), np.cos(th)]) * l * k / 7; b1 = q + np.array([np.sin(th), np.cos(th)]) * l * (k + 1.2) / 7; c.line(b0, b1, z + .05 + .1 * r.random() * 0, (.0125) * np.sin(np.pi * v ** .8) + .001, s, t, 1., nx)
    for i in range(7): go((r.normal(0, .03), 0), r.normal(0, .42), r.uniform(.5, .9), 0)
    return c.draw()
cells = [[spruce(1), spruce(2, 1), larch(3), dead(4)], [fringe(5), fern(6), grass(7), shrub(8)]]
for k, n in ((0, 'a'), (1, 'b')):
    I = Image.new('RGB', (CW * 4, CH * 2))
    for y in range(2):
        for x in range(4): q = cells[y][x][k]; I.paste(q if k == 0 else Image.fromarray(q), (x * CW, y * CH))
    I.save(O / f'needles_{n}.jpg', quality=84 if k == 0 else 86, subsampling=0); print(n, (O / f'needles_{n}.jpg').stat().st_size // 1024, 'KB')
