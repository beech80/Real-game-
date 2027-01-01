# The kit's make.py with one kind of hair this game needs on top: locks that fall free of the skull, aside from the face (method of proto/boltthief/tools/make.py), and waves set in rows, as 1930s hair was (`set`).   make.py <recipe.json> <work dir>
import sys, os, runpy, numpy as np
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../kit/people/tools'); sys.path.insert(0, K)
import hair
norm, ss = hair.norm, hair.ss; kit = hair.comb
def put(g, nm, q, near, far, ex=0.):
    V, NN, TT, uv, f, t = q; bi = g['bi']; w = np.zeros((len(V), len(g['BN']))); eye = g['LM']['eye']; k = ss(eye[1] - .13, eye[1] - .20, V[:, 1]); w[:, bi['hea']] = 1 - k; w[:, bi['nec']] = k
    a = g['part'](nm, 'hair', V, f, f, uv, w, np.zeros((5, len(V), 3)), near, far); s = a['src']; a.update(n=NN[s], tg=TT[s], ex=np.clip(ex + t[s] * (1 - ex), 0, 1)); return a
def strips(Ps, N, w, col, tip, v1=1.):
    Ps, N = np.array(Ps), np.array(N); T = np.zeros_like(Ps); T[:, 1:-1] = Ps[:, 2:] - Ps[:, :-2]; T[:, 0] = Ps[:, 1] - Ps[:, 0]; T[:, -1] = Ps[:, -1] - Ps[:, -2]; T = norm(T); N = norm(N); return hair.ribbons(Ps, T, N, norm(np.cross(T, N)), np.array(w), np.array(col), tip, v1)
def locks(g, L_, rng):  # hair that falls: from the scalp over the skull, aside from the face, down to the jaw or the shoulder.  len, vol, pin [y0, y1] = where a band or a cap holds it flat
    s = g['skull']; H = g['R']['hair']; eye = g['LM']['eye']; lo, pin = L_.get('len', .20), L_.get('pin', [9, 9]); vol = L_.get('vol', .018); az0 = np.radians(L_.get('open', 64)); wv, wl = L_.get('wave', .005), L_.get('waveLen', .04)
    def one(p, seg, wid, big):
        sx = 1. if p[0] > L_.get('part', .018) else -1.; off = rng.random(); ph = rng.random() * 6.28; end = eye[1] - lo * (.80 + .28 * rng.random()); h = max(.03, (p[1] - end) * 1.12 + .03) / seg; x = p.copy(); pts = [x - s.R(norm(x - s.C)[None])[0] * 0]; c = []
        for k in range(seg):
            r = x - s.C; n = norm(r); fr = np.exp(-(np.degrees(np.arctan2(abs(x[0]), -r[2])) / 48) ** 2) * ss(eye[1] + .01, eye[1] + .05, x[1]); v = np.array([sx * 1.5 * fr, -1., .55 * fr + .10]); t = v - n * (v @ n) if x[1] > eye[1] - .05 else v * [1, 1, .2]; x = x + norm(t) * h; r = x - s.C; n = norm(r); y = x[1] - eye[1]; held = ss(pin[0] - .035, pin[0], y) * (1 - ss(pin[1], pin[1] + .025, y)) if pin[1] < 1 else ss(pin[0] - .035, pin[0], y)
            o = .003 + min(1., (k + 1) / 4.5) * (vol * (.35 + .75 * off) * (1 + .9 * ss(.02, -.09, y))) * (1 - held); want = (s.R(n[None])[0] + o) if y > -.075 else None
            if want: x = s.C + n * max(want, .0)
            else:
                q = np.array([x[0], 0, x[2] - s.C[2]]); m = np.linalg.norm(q); w = .066 + o * 1.3; x = x + norm(q) * (w - m) * .5 if m > 1e-4 else x
            if y < .045:
                a = np.arctan2(abs(x[0]), -(x[2] - s.C[2])); m = np.hypot(x[0], x[2] - s.C[2])
                if a < az0: a = a + (az0 - a) * ss(.045, .01, y); x = np.array([np.sign(x[0] or sx) * np.sin(a) * m, x[1], s.C[2] - np.cos(a) * m])
            pts.append(x.copy())
        pts = np.array(pts); pts[1:-1] = pts[1:-1] * .5 + (pts[:-2] + pts[2:]) * .25; pts[1:-1] = pts[1:-1] * .5 + (pts[:-2] + pts[2:]) * .25; N = norm(pts - s.C - np.array([0, -.06, 0])); T = norm(np.gradient(pts, axis=0)); B_ = np.cross(T, N); k = np.arange(len(pts)); st = L_.get('set', 0); am = wv * np.minimum(1, k / 2.5) * (.7 + .6 * rng.random() * (1 - st)); a = ph + k * h / wl * 6.28; a = a * (1 - st) + st * ((eye[1] - pts[:, 1]) / wl * 6.28 + .5 * (rng.random() - .5) + 1.5 * np.arctan2(abs(pts[:, 0]), pts[:, 2])); pts = pts + B_ * (am * np.cos(a))[:, None] + N * (am * .7 * (1 + np.sin(a)))[:, None]; return pts, N, wid * (.7 + .6 * rng.random())
    def many(n, seg, wid, cols, big):
        P, N, W, C = [], [], [], []
        while len(P) < n:
            d = norm(rng.normal(size=3)); p = s.C + d * s.R(d[None])[0]; o = s.over(p[None], H)[0]
            if o < .001 or p[1] < eye[1] - .045: continue
            a, b, w = one(p, seg, wid, big); P.append(a); N.append(b); W.append(w); C.append(int(rng.choice(cols)))
        return strips(P, N, W, C, .35, .9)
    n = L_.get('n', 460); sg = L_.get('seg', 9); q = many(int(n * .45), sg, .019, [0, 1, 2], 0); put(g, 'locksA', q, len(q[4]) * 2, 0, .05); q = many(int(n * .55), sg, .0105, [2, 3, 4, 5], 1); put(g, 'locksB', q, len(q[4]) * 2, 0, .2); q = many(110, 4, .040, [0, 1, 2], 0); put(g, 'hairfar', q, 0, len(q[4]) * 2); print('locks', n)
def comb(g):
    kit(g); R = g['R']; rng = np.random.default_rng(R.get('seed', 1) + 77)
    if R.get('locks'): locks(g, R['locks'], rng)
hair.comb = comb; sys.argv[0] = K + '/make.py'; runpy.run_path(sys.argv[0], run_name='__main__')
