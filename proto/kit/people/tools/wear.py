# What makes a costume tell who somebody is: seams, buttons, braces, a cardigan's band ... painted by place on the body (metres), with their relief; and small solid things (spectacles, bow tie, cap, book).
import numpy as np
from PIL import Image
from ras import raster, slope, noise
norm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def blur(a, s):
    k = np.exp(-.5 * (np.arange(-2 * s, 2 * s + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): a = sum(w * np.roll(a, i - 2 * s, ax) for i, w in enumerate(k))
    return a.astype(np.float32)
def islands(p):
    n = len(p['p']); q = np.arange(n); t = p['t'].astype(int)
    while True:
        m = q[t].min(1); o = q.copy()
        for c in range(3): np.minimum.at(q, t[:, c], m)
        q = q[q]
        if (o == q).all(): return q
def folds(p, amp):  # creases of worn cloth, metres: soft backs, sharp valleys; they start where the cloth is held (armpit, elbow, button, knee) and die away
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); d = (ax - .165) * np.sin(.6632) + (1.375 - y) * np.cos(.6632); arm = np.clip((ax - .19) / .05, 0, 1) * (y > .85); leg = np.clip((.86 - y) / .08, 0, 1)
    n = noise(p * np.array([1, .45, 1]), 17, 1) - .5; n2 = noise(p, 38, 2) - .5; n3 = noise(p, 9, 3) - .5; w = n * 2.6 + n2 * .7; rd = lambda q: np.abs(np.sin(q)) ** .75 - .7; amp2 = .55 + 1.1 * (n3 + .5)
    inner = .55 + .45 * np.clip(-z / .04, -1, 1); el = np.exp(-((d - .275) / .075) ** 2) * arm * inner; cu = np.exp(-((d - .45) / .05) ** 2) * arm; top = np.exp(-((d - .05) / .07) ** 2) * np.clip((ax - .13) / .05, 0, 1)
    h = el * .0042 * rd(d * 118 + x * 30 * np.sign(x) + w * 2.2) + cu * .0022 * rd(d * 105 + w * 2.4) + top * .0022 * rd(d * 70 + z * 45 + w * 1.6)
    ay = 1.275; r = np.hypot(ax - .165, y - ay); th = np.arctan2(y - ay, .165 - ax); pit = np.exp(-(r / .085) ** 1.5) * (1 - arm * .6) * ss(.012, .04, r); h = h + pit * .0040 * rd(th * 5.5 + w * 1.3 + r * 10)  # pulled towards the armpit
    kn = np.exp(-((y - .47) / .09) ** 2) * leg; an = np.exp(-((y - .13) / .07) ** 2) * leg; h = h + kn * .0034 * rd(y * 85 + w * 2.4 + z * 30) + an * .0042 * rd(y * 80 + w * 2.4)
    body = (1 - arm) * (1 - leg); r2 = np.hypot(ax, (y - 1.05) * 1.0); th2 = np.arctan2(y - 1.05, ax + .02); wa = np.exp(-((y - 1.07) / .075) ** 2) * body * ss(.02, .07, r2); return (h + wa * .0024 * rd(th2 * 5 + w * 1.7 + r2 * 8) * np.exp(-(r2 / .16) ** 2) + (.0030 * n + .0012 * n2) * (1 + .5 * arm + .5 * leg)) * amp * amp2
def relief(g):
    R, AT, NRM = g['R'], g['AT'], g['NRM']; at = np.array(g['atlas'], np.float32) / 255; yn = g['Q']['nec'][1]
    for i, it, amp, scan in g['HGT']:
        p = g['parts'][i]; isl = islands(p); val = np.concatenate([p['p'], p['n'], isl[:, None]], 1); q, m, core = raster(p['uv'], p['t'], val, AT); pos = q[..., :3]; x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; ax = np.abs(x); nz = q[..., 5]; front = np.clip(-nz * 4 + .3, 0, 1) * (z < .02); idm = np.round(q[..., 6]).astype(int); h = (folds(pos, amp) if scan else ((noise(pos * np.array([1, .25, 1], np.float32), 22, 4) - .5) * .006)).astype(np.float32); low = blur(h, 7); dk = np.clip((low - h) / .0016, -.6, 1.4) * .13
        gr = at.mean(2); hp = gr - blur(gr, 5); h += np.clip(hp / np.maximum(gr, .06), -.5, .5) * .0016 * scan; n1 = noise(pos, 150, 5) - .5; mul = np.ones((AT, AT, 1), np.float32) * (1 - dk[..., None]) * (1 + .06 * n1[..., None]); paint = lambda k, c: at * (1 - k[..., None]) + k[..., None] * (np.array(c, np.float32) * (.9 + .2 * np.random.default_rng(1).random((AT, AT))[..., None].astype(np.float32)))
        box = {int(k): (p['p'][isl == k].min(0), p['p'][isl == k].max(0)) for k in np.unique(isl)}; edge = lambda d, w: np.exp(-(d / w) ** 2)
        def button(bx, by, r, c, back=0):
            nonlocal at, h
            d = np.hypot(x - bx, y - by); f = (front if not back else 1 - front) * m; k = ss(r + .0006, r - .0006, d) * f; at = paint(k, c); h += k * (.0022 + .0008 * np.sin(np.clip(d / r, 0, 1) * np.pi)); hole = sum(edge(np.hypot(x - bx - u * r * .28, y - by - v * r * .28), r * .16) for u, v in ((1, 1), (-1, 1), (1, -1), (-1, -1))) * f; at = at * (1 - .7 * np.clip(hole, 0, 1))[..., None]; at = at * (1 - .45 * edge(d - r - .0012, .0012) * f)[..., None]
        for o in it.get('paint', []):
            t = o['t']; c = o.get('color', [.5, .5, .5])
            if t == 'collar':  # islands that lie wholly round the neck
                for k, (a, b) in box.items():
                    if a[1] > yn - .03 and b[0] - a[0] < .24: at = paint((idm == k).astype(np.float32) * m, c)
            if t == 'cardigan':
                yv, w0, band = o.get('v', 1.20), o.get('open', .36), o.get('band', .020); w = np.maximum(0, y - yv) * w0; low_ = [k for k, (a, b) in box.items() if not (a[1] > yn - .03 and b[0] - a[0] < .24)]; bod = np.isin(idm, low_) & (ax < .16); f = front * bod * m; ins = ss(w + .001, w - .001, ax) * (y > yv) * f; at = paint(ins, c); tuck = np.sin(x * 700) * ins; h += tuck * .0004 - ins * .0016
                e = np.where(y > yv, ax - w, ax - .001); bd = ss(-.0012, 0., e) * ss(band + .001, band - .001, e) * f * (1 - ins); ec = o.get('edge', c); at = at * (1 - bd[..., None]) + bd[..., None] * np.array(ec, np.float32); h += bd * (.0012 + .0005 * np.sin((y + ax * .4) * 1500)); at = at * (1 - .5 * edge(e - band, .0014) * f - .5 * edge(e, .0012) * f * (ins < .5))[..., None]
                for k in range(o.get('n', 5)): button(.0085, yv - .012 - k * .056, .0058, o.get('button', [.75, .7, .6]))
            if t == 'rib':  # knitted cuffs and hem
                arm = (ax > .2) & (y > .8); s = (ax - .165) * np.sin(.6632) + (1.375 - y) * np.cos(.6632); lo = box and min(a[1] for a, b in box.values() if b[0] - a[0] > .2 or True); ang = np.arctan2(x, -z); cu = ss(.440, .444, s) * arm; hm = ss(.045, .042, y - lo) * ~arm; h += (cu * np.sin(np.arctan2(z, (ax - .4) * .7 + (y - 1.05)) * 26) + hm * np.sin(ang * 90)) * .0009; mul *= (1 - .30 * edge(s - .441, .003) * arm - .30 * edge(y - lo - .044, .003) * ~arm)[..., None]
            if t == 'pullover':  # over the shirt, under the jacket
                for k, (a, b) in box.items():
                    if a[1] > 1.12 and b[1] > yn and b[0] - a[0] < .2 and a[2] < -.1:
                        e = o.get('y', 1.33) + ax * o.get('v', .9) - y; f = (idm == k) * m; kk = ss(-.001, .001, e) * f; at = paint(kk, c); h += kk * (.0018 + .0006 * np.sin(x * 1500) * np.sin(y * 1100)); rb = kk * ss(.012, .011, e); h += rb * .0009; at = at * (1 - .45 * edge(e, .0016) * f - .22 * edge(e - .012, .0012) * f)[..., None]
            if t == 'braces':
                bx = o.get('x', .080); w = o.get('w', .016); cx = np.where(front > .5, bx + (y - 1.2) * .10, np.abs((y - 1.02) * .30)); k = ss(w + .0008, w - .0008, np.abs(ax - cx)) * (y > .98) * (ax < .17) * m; at = paint(k, c); h += k * .0018 + k * .0003 * np.sin(y * 3000); at = at * (1 - .5 * edge(np.abs(ax - cx) - w - .001, .0016) * (y > .98) * (ax < .17))[..., None]; b = ss(.0014, .0008, np.abs(y - 1.115)) * 0; clip = k * ss(.012, .010, np.abs(y - (1.12))) * front; at = paint(clip, [.75, .66, .42]); h += clip * .0008
            if t == 'placket':  # shirt front with buttons
                f = front * m * (y < yn + .01) * (y > .96); at = at * (1 - .35 * (edge(ax - .015, .0010)) * f)[..., None]; h += ss(.0155, .0145, ax) * f * .0008
                for k in range(6): button(0, 1.32 - k * .075, .0050, o.get('button', [.8, .78, .7]))
            if t == 'pin': button(o.get('x', 0), o.get('y', 1.36), o.get('r', .0045), c)
            if t == 'armband': s = (ax - .165) * np.sin(.6632) + (1.375 - y) * np.cos(.6632); k = (x * o.get('side', -1) > 0) * (ax > .2) * ss(.031, .030, np.abs(s - .155)) * m; at = paint(k, c); h += k * .0014; at = at * (1 - .3 * edge(np.abs(s - .155) - .031, .002) * (x * o.get('side', -1) > .2))[..., None]
            if t == 'square': u, v = x - o.get('x', -.088), y - o.get('y', 1.262); k = ss(.001, -.001, np.maximum(np.abs(u) - .021 + v * .2, np.abs(v - .006 - .004 * np.abs(np.sin(u * 150))) - .0085)) * front * m * (ax < .16); at = paint(k, c); h += k * (.0022 + .0008 * np.sin(u * 420 + v * 200)); at = at * (1 - .5 * edge(v + .003, .0014) * (np.abs(u) < .026) * front)[..., None]
            if t == 'pocket': u, v = ax - .125, y - o.get('y', 1.0) - (ax - .125) * .12; e = np.maximum(np.abs(u) - .034, np.abs(v) - .011); f = front * m * (ax < .2); at = at * (1 - .4 * edge(e, .0014) * f)[..., None]; h += ss(.001, -.001, e) * f * .0016
            if t == 'buttons':
                for by in o['y']: button(o.get('x', 0), by, o.get('r', .0095), c)
            if t == 'apron':  # a nurse's bib with straps
                f = front * m * (ax < .17); k = np.maximum(ss(.001, -.001, np.maximum(ax - .098, y - 1.315)), ss(.001, -.001, np.abs(ax - .078 + (y - 1.3) * .12) - .014) * (y > 1.3) * (y < yn + .02)) * f; at = paint(k, c); h += k * .0014; at = at * (1 - .4 * edge(np.maximum(ax - .098, y - 1.315), .0015) * f * (y < 1.33))[..., None]; at = at * (1 - .25 * edge(np.abs(y - 1.300) - 0, .0010) * k)[..., None]
        keep = m[..., None]; at = np.where(keep, np.clip(at * mul, 0, 1), at); nn = slope(pos, h); bad = np.abs(nn).max(2) > 1.45; nn[bad] = np.clip(nn[bad], -.6, .6); NRM[core] = NRM[core] + nn[core]
    g['atlas'].paste(Image.fromarray((np.clip(at, 0, 1) * 255).astype(np.uint8)))
def solids(g):  # small solid things; colours lie in the place the painted eye used to have
    R, AT, BN, bi = g['R'], g['AT'], g['BN'], g['bi']; X, Y, Wd, Hh = g['RECT']['eye']; pal = []; bones = len(BN)
    def add(name, mat, vs, fs, col, bone, near, far, ex=0., nrm=None):
        k = len(pal); pal.append(col); u = ((X + 12 + 24 * k) / AT, (Y + Hh / 2) / AT); vs = np.array(vs, float); fs = np.array([f if len(f) == 4 else (*f, f[0]) for f in fs]); w = np.zeros((len(vs), bones)); w[:, bi[bone]] = 1; a = g['part'](name, mat, vs, fs, fs, np.repeat([u], len(vs), 0), w, np.zeros((5, len(vs), 3)), near, far, np.full(len(vs), ex)); a['two'] = 1; return a
    def tube(path, r, n=5, close=False):
        P = np.array(path, float); k = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if close else np.gradient(P, axis=0); T = norm(T); a = norm(np.cross(T, [.13, .2, 1.])); b = np.cross(T, a); r = np.broadcast_to(r, (k,)); vs = [P[i] + r[i] * (np.cos(t) * a[i] + np.sin(t) * b[i]) for i in range(k) for t in np.arange(n) / n * 2 * np.pi]; fs = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j) for i in range(k if close else k - 1) for j in range(n)]; return vs, fs
    def join(L): vs, fs = [], []; [(fs.extend([tuple(q + len(vs) for q in f) for f in F_]), vs.extend(V_)) for V_, F_ in L]; return vs, fs
    ec = g['ec']; hd = g['Pp'][np.unique(g['F'][g['hf']])]
    if 'glasses' in R:
        o = R['glasses']; r = o.get('r', .0215); L = []; z0 = min(ec['R'][2], ec['L'][2]) - .0185; br = []
        for s in 'RL': c = ec[s] + np.array([(1 if s == 'R' else -1) * .001, -.003, 0]); t = np.arange(20) / 20 * 2 * np.pi; L.append(tube(np.stack([c[0] + r * np.cos(t), c[1] + r * o.get('flat', .94) * np.sin(t), z0 + .0045 * (np.cos(t) * (1 if s == 'R' else -1) > .3) * np.abs(np.cos(t)) + 0 * t], 1), .0011, 5, True)); br.append(c)
        sk = g['skull']; ey_ = br[0][1] + .004; L.append(tube([(br[0][0] - r, br[0][1] + .003, z0), (br[0][0] - r - .003, br[0][1] + .0065, z0 - .003), (br[1][0] + r + .003, br[1][1] + .0065, z0 - .003), (br[1][0] + r, br[1][1] + .003, z0)], .0010, 5))
        for s in (1, -1):
            pt = [(s * (abs(br[0][0]) + r), ey_, z0 + .004)]
            for az in np.radians([48, 66, 84, 98]): d = np.array([np.sin(az) * s, 0, -np.cos(az)]); q = sk.C + d * (sk.R(norm(d + np.array([0, (ey_ - sk.C[1]) / .09, 0]))) + .0035); pt.append((q[0], ey_ - (.004 if az > 1.6 else 0), q[2]))
            L.append(tube(pt, .0010, 4))
        add('glasses', 'leather', *join(L), o.get('color', [.62, .50, .28]), 'hea', 420, 60)
    if 'bow' in R:
        o = R['bow']; sh = next(p for p in g['parts'] if p['name'].startswith('male_')); q = sh['p']; k = (np.abs(q[:, 0]) < .012) & (q[:, 2] < -.05) & (q[:, 1] > 1.36); c = q[k][np.argmax(q[k][:, 1])] + np.array([0, -.010, -.012]); c[0] = 0; vs, fs = [], []; m_, n_ = 9, 5
        for s in (1, -1):
            b = len(vs)
            for i in range(m_):
                t = i / (m_ - 1)
                for j in range(n_): v = j / (n_ - 1) * 2 - 1; hh = .0065 + .0125 * ss(0, .75, t) ** 1.0; vs.append((c[0] + s * (.004 + .040 * t), c[1] + v * hh - .0015 * t, c[2] - .0055 * np.sin(np.pi * min(1, t * 1.15)) * (1 - .35 * v * v) + .012 * t * t + .0016 * np.sin(v * 7) * (1 - t)))
            fs += [(b + i * n_ + j, b + i * n_ + j + 1, b + (i + 1) * n_ + j + 1, b + (i + 1) * n_ + j) for i in range(m_ - 1) for j in range(n_ - 1)]
        b = len(vs); vs += [(c[0] + x_ * .0065, c[1] + y_ * .0085, c[2] - .006 + .005 * (abs(x_) > .6)) for x_ in (-1, -.5, .5, 1) for y_ in (-1, 1)]; fs += [(b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2) for i in range(3)]; a = add('bow', 'cloth', vs, fs, o.get('color', [.9, .88, .82]), 'che', 200, 70, .75); a['n'] = np.where((a['n'][:, 2] > 0)[:, None], -a['n'], a['n'])
    if 'cap' in R:  # a nurse's folded cap, pinned to the crown
        sk = g['skull']; o = R['cap']; n = 24; rows = [(50, .006), (49, .021), (58, .0275), (70, .027), (84, .024), (98, .020), (110, .008)]; vs = []
        for el, up in rows:
            for i in range(n + 1): a = np.radians(-100 + 200 * i / n); lean = el + 10 * (1 - np.cos(a)) * .5 * (1 if el > 40 else .6); e = np.radians(lean); q = np.array([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)]); wing = .010 * np.abs(np.sin(a)) ** 3 * (el < 50); vs.append(sk.C + q * (sk.R(q) + up + wing) + np.array([0, .0, .012]))
        fs = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(len(rows) - 1) for i in range(n)]; a = add('cap', 'cloth', vs, fs, o.get('color', [.86, .86, .84]), 'hea', 300, 90, .25); q = a['p'] - sk.C; k = (a['n'] * q).sum(1) < 0; a['n'][k] *= -1
    if 'book' in R:  # carried in the left hand
        o = R['book']; T = g['T_']['haL']; f = g['RIG']['fingers']['L']; k1 = np.array(f['k1']); axd = norm(np.array(f['ax'])); hw = g['Q']['haL']; dn = norm(k1 - np.array(hw)); pn = norm(np.cross(dn, axd)); pn = pn * (1 if pn[0] > 0 else -1); c = k1 + dn * .020 + pn * .026; H = np.array([.058, .088, .011]); cr = lambda s, m_: [c + axd * i * s[0] * m_ + dn * j * s[1] * m_ + pn * k * s[2] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; bx = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        cov = [([c + axd * i * H[0] + dn * j * H[1] + pn * (H[2] * s + k * .0014) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], bx) for s in (1, -1)]; add('bookcover', 'leather', *join(cov + [([c - axd * (H[0] + i * .0015) + dn * j * H[1] + pn * k * H[2] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], bx)]), o.get('color', [.09, .06, .06]), 'haL', 60, 24); add('bookpages', 'cloth', [c + axd * i * H[0] * .95 + dn * j * H[1] * .96 + pn * k * H[2] * .92 for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], bx, o.get('pages', [.62, .16, .12]), 'haL', 12, 12, .25)
    for k, c in enumerate(pal): g['atlas'].paste(tuple(int(q * 255) for q in c), (X + 24 * k, Y, X + 24 * k + 24, Y + Hh))
