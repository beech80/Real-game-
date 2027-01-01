# The kit's make.py with three kinds of hair this game needs on top: a cloud of curls, a full beard, handlebars.   make.py <recipe.json> <work dir>
#   cloud {r, up, n, color}   beard {long, chin, dense, side}   bars {long}
import sys, os, runpy, numpy as np
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kit/people/tools'); sys.path.insert(0, K)
import hair
norm, ss = hair.norm, hair.ss; kit = hair.comb
def put(g, nm, q, near, far, ex=0.):
    V, NN, TT, uv, f, t = q; bi = g['bi']; w = np.zeros((len(V), len(g['BN']))); eye = g['LM']['eye']; k = ss(eye[1] - .13, eye[1] - .20, V[:, 1]); w[:, bi['hea']] = 1 - k; w[:, bi['nec']] = k
    a = g['part'](nm, 'hair', V, f, f, uv, w, np.zeros((5, len(V), 3)), near, far); s = a['src']; a.update(n=NN[s], tg=TT[s], ex=np.clip(ex + t[s] * (1 - ex), 0, 1)); return a
def strips(Ps, N, w, col, tip, v1=1.):
    Ps, N = np.array(Ps), np.array(N); T = np.zeros_like(Ps); T[:, 1:-1] = Ps[:, 2:] - Ps[:, :-2]; T[:, 0] = Ps[:, 1] - Ps[:, 0]; T[:, -1] = Ps[:, -1] - Ps[:, -2]; T = norm(T); N = norm(N); return hair.ribbons(Ps, T, N, norm(np.cross(T, N)), np.array(w), np.array(col), tip, v1)
def cloud(g, C, rng):  # curls stand off the head in layers: a soft round outline, open at the face
    s = g['skull']; H = g['R']['hair']; eye = g['LM']['eye']; c = s.C + np.array([0, C.get('up', .012), C.get('back', .018)])
    def layer(n, lo, hi, seg, wid, cols, big):
        P, N, W, L = [], [], [], []
        while len(P) < n:
            d = norm(rng.normal(size=3)); p = s.C + d * s.R(d[None])[0]; o = s.over(p[None], H)[0]; az = abs(np.degrees(np.arctan2(d[0], -d[2])))
            if o < .002 or p[1] > eye[1] + C.get('max', 9): continue
            q = ss(.0, .035, o); h = (lo + (hi - lo) * rng.random()) * (.22 + .78 * q) * (1 + C.get('low', .2) * ss(.03, -.05, p[1] - eye[1])); r0 = p + d * h; u = norm(np.cross(d, rng.normal(size=3))); v = np.cross(d, u); R_ = big * (.7 + .6 * rng.random()); a0 = rng.random() * 6.28; tw = (2.2 + 1.6 * rng.random()) * (1 if rng.random() > .5 else -1); dr = norm(d * .9 + u * .5 + np.array([0, -.25 - C.get('hang', .5) * ss(.04, -.05, p[1] - eye[1]), .20 * (az < 70)])); pts = []
            for k in range(seg + 1): t = k / seg; a = a0 + tw * t; pts.append(r0 + (u * np.cos(a) + v * np.sin(a)) * R_ * (1 - .25 * t) + dr * R_ * 1.5 * (t - .5))
            pts = np.array(pts); rad = np.linalg.norm(pts - s.C, axis=1); mn = s.R(norm(pts - s.C)) + .003; pts = s.C + norm(pts - s.C) * np.maximum(rad, mn)[:, None]; P.append(pts); N.append(norm(pts - c)); W.append(wid * (.75 + .5 * rng.random())); L.append(int(rng.choice(cols)))
        return strips(P, N, W, L, .12)
    r = C.get('r', .050); n = C.get('n', 900)
    for nm, k, lo, hi, sg, wd, cs, big, e in (('cloudA', .30, .004, r * .5, 3, .021, [0, 1, 2], .012, 0.), ('cloudB', .42, r * .35, r * .85, 4, .0115, [1, 2, 3, 4], .0095, .15), ('cloudC', .28, r * .7, r * 1.12, 4, .0075, [4, 5, 6], .0085, .3)): q = layer(int(n * k), lo, hi, sg, wd, cs, big); put(g, nm, q, len(q[4]) * 2, 0, e)
    q = layer(150, .006, r * .95, 2, .046, [0, 1, 2], .017); put(g, 'hairfar', q, 0, len(q[4]) * 2)
    print('cloud of', n)
def locks(g, L_, rng):  # hair that falls: from the scalp over the skull, aside from the face, down to the jaw or the shoulder.  len, vol, pin [y0, y1] = where a band or a cap holds it flat
    s = g['skull']; H = g['R']['hair']; eye = g['LM']['eye']; lo, pin = L_.get('len', .20), L_.get('pin', [9, 9]); vol = L_.get('vol', .018); az0 = np.radians(L_.get('open', 64)); wv, wl = L_.get('wave', .005), L_.get('waveLen', .04)
    def one(p, seg, wid, big):
        sx = 1. if p[0] > L_.get('part', .018) else -1.; off = rng.random(); ph = rng.random() * 6.28; end = eye[1] - lo * (.80 + .28 * rng.random()); h = max(.03, (p[1] - end) * 1.12 + .03) / seg; x = p.copy(); pts = [x - s.R(norm(x - s.C)[None])[0] * 0]; c = []
        for k in range(seg):
            r = x - s.C; n = norm(r); fr = np.exp(-(np.degrees(np.arctan2(abs(x[0]), -r[2])) / 48) ** 2) * ss(eye[1] + .01, eye[1] + .05, x[1]); v = np.array([sx * 1.5 * fr, -1., .55 * fr + .10]); t = v - n * (v @ n) if x[1] > eye[1] - .05 else v * [1, 1, .2]; x = x + norm(t) * h; r = x - s.C; n = norm(r); y = x[1] - eye[1]; held = ss(pin[0] - .035, pin[0], y) * (1 - ss(pin[1], pin[1] + .025, y)) if pin[1] < 1 else ss(pin[0] - .035, pin[0], y)
            o = .003 + (vol * (.35 + .75 * off) * (1 + .9 * ss(.02, -.09, y))) * (1 - held); want = (s.R(n[None])[0] + o) if y > -.075 else None
            if want: x = s.C + n * max(want, .0)
            else:
                q = np.array([x[0], 0, x[2] - s.C[2]]); m = np.linalg.norm(q); w = .066 + o * 1.3; x = x + norm(q) * (w - m) * .5 if m > 1e-4 else x
            if y < .045:
                a = np.arctan2(abs(x[0]), -(x[2] - s.C[2])); m = np.hypot(x[0], x[2] - s.C[2])
                if a < az0: a = a + (az0 - a) * ss(.045, .01, y); x = np.array([np.sign(x[0] or sx) * np.sin(a) * m, x[1], s.C[2] - np.cos(a) * m])
            pts.append(x.copy())
        pts = np.array(pts); pts[1:-1] = pts[1:-1] * .5 + (pts[:-2] + pts[2:]) * .25; pts[1:-1] = pts[1:-1] * .5 + (pts[:-2] + pts[2:]) * .25; N = norm(pts - s.C - np.array([0, -.06, 0])); T = norm(np.gradient(pts, axis=0)); B_ = np.cross(T, N); k = np.arange(len(pts)); am = wv * np.minimum(1, k / 2.5) * (.7 + .6 * rng.random()); a = ph + k * h / wl * 6.28; pts = pts + B_ * (am * np.cos(a))[:, None] + N * (am * .7 * (1 + np.sin(a)))[:, None]; return pts, N, wid * (.7 + .6 * rng.random())
    def many(n, seg, wid, cols, big):
        P, N, W, C = [], [], [], []
        while len(P) < n:
            d = norm(rng.normal(size=3)); p = s.C + d * s.R(d[None])[0]; o = s.over(p[None], H)[0]
            if o < .001 or p[1] < eye[1] - .045: continue
            a, b, w = one(p, seg, wid, big); P.append(a); N.append(b); W.append(w); C.append(int(rng.choice(cols)))
        return strips(P, N, W, C, .35, .9)
    n = L_.get('n', 460); sg = L_.get('seg', 9); q = many(int(n * .45), sg, .019, [0, 1, 2], 0); put(g, 'locksA', q, len(q[4]) * 2, 0, .05); q = many(int(n * .55), sg, .0105, [2, 3, 4, 5], 1); put(g, 'locksB', q, len(q[4]) * 2, 0, .2); q = many(110, 4, .040, [0, 1, 2], 0); put(g, 'hairfar', q, 0, len(q[4]) * 2); print('locks', n)
def beard(g, B, rng):  # from ear to ear along the jaw, longest at the chin
    P, LM = g['Pp'], g['LM']; F = g['F'][g['hf']]; eye, mc, mw = LM['eye'], LM['mouth'], LM['mw']; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = P[tri]; cr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(cr, axis=1); fn = cr / np.maximum(ar, 1e-12)[:, None]; s = g['skull']; ok = ar > 0
    i = rng.choice(len(T), 60000, p=ar / ar.sum()); a, b = rng.random((2, 60000)); k = a + b > 1; a[k], b[k] = 1 - a[k], 1 - b[k]; p = T[i, 0] + (T[i, 1] - T[i, 0]) * a[:, None] + (T[i, 2] - T[i, 0]) * b[:, None]; n = fn[i]; n = n * np.sign((n * (p - s.C)).sum(1))[:, None]; ax = np.abs(p[:, 0]); er = 0.066
    top = np.interp(ax, [0, mw, mw + .012, .045, .060, .075], [mc[1] - .012, mc[1] - .006, mc[1] + .004, mc[1] + .020, eye[1] - .020, eye[1] - .010]); low = mc[1] - .062 - .012 * ss(.0, .05, ax); k = (p[:, 1] < top) & (p[:, 1] > low) & (p[:, 2] < s.C[2] + .004 - .02 * (p[:, 1] < mc[1] - .03)) & (np.linalg.norm((p - mc) * [1 / (mw * 1.02), 1 / .0105, 0], axis=1) > 1) & (n[:, 1] < .7)
    if B.get('side'): k &= ax > .030 - .016 * ss(mc[1] - .02, mc[1] - .05, p[:, 1])
    p, n, ax, j = p[k], n[k], ax[k], tri[i[k]][:, 0]
    for nm, cnt, seg, wd, cs, nr in (('beard', int(620 * B.get('dense', 1.)), 4, .0085, [2, 3, 4, 4, 5], 1), ('beardfar', 90, 2, .024, [0, 1, 2], 0)):
        q = rng.choice(len(p), min(cnt, len(p)), replace=False); Ps, Ns, W, L, J = [], [], [], [], []
        for e in q:
            ch = np.exp(-(ax[e] / .030) ** 2) * ss(mc[1] + .004, mc[1] - .03, p[e, 1]); ln = (B.get('long', .02) * (1 - ch) + B.get('chin', .04) * ch) * (.65 + .6 * rng.random()); d = norm(n[e] * .55 + np.array([np.sign(p[e, 0]) * .10 * (1 - ch) - p[e, 0] * 5 * ch, -.95, .10 * (1 - ch)]) + rng.normal(size=3) * .13); x = p[e] - n[e] * .001; pts = [x]; up = .006 * (1 + rng.random())
            for k_ in range(seg): t = (k_ + 1) / seg; d = norm(d + np.array([-x[0] * 2.5 * ch, -.35, 0]) + rng.normal(size=3) * .05); x = x + d * ln / seg; pts.append(x + n[e] * up * np.sin(np.pi * min(1, t * .8)) * .6)
            Ps.append(pts); Ns.append(norm(np.array(pts) - p[e] + n[e] * .03)); W.append(wd * (.7 + .6 * rng.random())); L.append(int(rng.choice(cs))); J.append(j[e])
        q = strips(Ps, Ns, W, L, .5, .8); a = put(g, nm, q, len(q[4]) * 2 if nr else 0, 0 if nr else len(q[4]) * 2, .1)
        if nr: M = g['Mp'][:, np.repeat(np.array(J), (seg + 1) * 2)]; a['m'] = M[:, a['src']] if 'm' in a and np.shape(a['m'])[0] == 5 else a.get('m')
def bars(g, B, rng):  # waxed handlebars
    LM = g['LM']; mc, mw, wing = LM['mouth'], LM['mw'], LM['wing']; P = g['Pp'][np.unique(g['F'][g['hf']])]; top = wing[1] - .0095; L = B.get('long', .05); Ps, Ns, W, C = [], [], [], []
    z = lambda x, y: (lambda d: P[d.argmin(), 2])(np.hypot(P[:, 0] - x, P[:, 1] - y) + 9 * (P[:, 2] > mc[2] + .05))
    for s in (1, -1):
        for i in range(70):
            a = rng.random(); u0 = .002 + a * .012; r = rng.normal(size=2) * [.0022, .0026]; cv = np.array([[u0, top - .001], [mw * .62, top - .0075], [mw * 1.08, top - .0115], [mw * 1.08 + L * .42, top - .004], [mw * 1.08 + L * .66, top + L * .30], [mw * 1.08 + L * .52, top + L * .52]]); th = np.array([1., 1.15, .8, .42, .22, .10]); pts = []
            for k, (x, y) in enumerate(cv): zz = z(min(x, mw * 1.05) * s, y); zz = min(zz, z(mw * .6 * s, top - .008) + .012) if k > 2 else zz; pts.append([s * (x + r[0] * th[k]), y + r[1] * th[k] * 1.9, zz - .0042 - .003 * th[k] - rng.random() * .002 + .004 * max(0, k - 2)])
            Ps.append(pts); Ns.append([[s * .35, .35, -1]] * 6); W.append(.0052 * (.7 + .5 * rng.random())); C.append(int(rng.choice([0, 1, 2, 3])))
    q = strips(Ps, Ns, W, C, .75, .95); put(g, 'bars', q, len(q[4]) * 2, 160, .15)
def comb(g):
    kit(g); R = g['R']; rng = np.random.default_rng(R.get('seed', 1) + 77)
    for k, f in (('cloud', cloud), ('locks', locks), ('beard', beard), ('bars', bars)):
        if R.get(k): f(g, R[k], rng)
hair.comb = comb; sys.argv[0] = K + '/make.py'; runpy.run_path(sys.argv[0], run_name='__main__')
