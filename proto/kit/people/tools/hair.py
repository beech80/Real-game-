# Hair of our own: strands grown on the skull of this very head, combed, waved and laid as thin cards in layers.  Lashes keep the project's cards.
# One picture serves everybody (strands.jpg: red = hair, green = light and dark of the strands); colour comes from the game.
import numpy as np, os, sys
from PIL import Image, ImageFilter, ImageDraw
SZ, COLS, TALL, STRIP = 512, 8, 400, 88
norm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
class Skull:  # the head as a distance from its middle, ears taken off: what hair lies on
    NA, NE = 120, 64
    def __init__(s, P, F, eye):
        tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); s.eye = eye; s.C = np.array([0, eye[1] + .030, eye[2] + .085]); T = P[tri] - s.C; a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
        az = (np.arange(s.NA) + .5) / s.NA * 2 * np.pi - np.pi; el = (np.arange(s.NE) + .5) / s.NE * np.pi - np.pi / 2; A, E = np.meshgrid(az, el); D = np.stack([np.sin(A) * np.cos(E), np.sin(E), -np.cos(A) * np.cos(E)], 2).reshape(-1, 3); r = np.zeros(len(D))
        for i in range(0, len(D), 256):
            d = D[i:i + 256, None]; h = np.cross(d, e2[None]); det = (e1[None] * h).sum(2); det = np.where(np.abs(det) < 1e-12, 1e-12, det); u = -(a[None] * h).sum(2) / det; q = np.cross(-a, e1)[None]; v = (d * q).sum(2) / det; t = (e2[None] * q).sum(2) / det; k = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (t > 0); r[i:i + 256] = np.where(k, t, 0).max(1)
        r = r.reshape(s.NE, s.NA); r = np.where(r < .02, .075, r); wrap = lambda q, f, n: f(np.stack([np.roll(q, k, 1) for k in range(-n, n + 1)]), 0); n = 7; side = ss(.45, .7, np.abs(np.sin(az)))[None] * ss(-.75, -.6, el)[:, None] * ss(.45, .25, el)[:, None]; o = wrap(wrap(r, np.min, n), np.max, n); r = r + (np.minimum(o, r) - r) * side
        for _ in range(2): r = (r + np.roll(r, 1, 1) + np.roll(r, -1, 1) + np.pad(r, ((1, 0), (0, 0)), 'edge')[:-1] + np.pad(r, ((0, 1), (0, 0)), 'edge')[1:]) / 5
        s.r = r; k = np.unique(F); x = np.abs(P[k, 0]); band = (np.abs(P[k, 1] - eye[1]) < .03); e = np.abs(P[k][band][np.argsort(-x[band])[:6]] * [1, 0, 0]).mean(0) + P[k][band][np.argsort(-x[band])[:6]].mean(0) * [0, 1, 1]; s.ear = np.degrees(np.arctan2(e[0], -(e[2] - s.C[2]))); s.eary = P[k][(x > abs(e[0]) - .012), 1].max()
    def R(s, d):  # unit directions -> distance of the surface
        a = (np.arctan2(d[..., 0], -d[..., 2]) + np.pi) / (2 * np.pi) * s.NA - .5; e = np.clip((np.arcsin(np.clip(d[..., 1], -1, 1)) + np.pi / 2) / np.pi * s.NE - .5, 0, s.NE - 1.001); i, j = np.floor(a).astype(int), np.floor(e).astype(int); f, g = a - i, e - j; G = lambda y, x: s.r[y, x % s.NA]; return (G(j, i) * (1 - f) + G(j, i + 1) * f) * (1 - g) + (G(j + 1, i) * (1 - f) + G(j + 1, i + 1) * f) * g
    def azel(s, p): q = p - s.C; return np.degrees(np.arctan2(q[..., 0], -q[..., 2])), np.degrees(np.arcsin(q[..., 1] / np.maximum(np.linalg.norm(q, axis=-1), 1e-9)))
    def line(s, H):  # the hairline: azimuth -> height over the eyes. High at the temples, a sideburn, over the ear, down to the nape
        E = s.ear; f = H.get('front', .062); rc = H.get('recede', .012); sb = H.get('sideburn', -.010); np_ = H.get('nape', -.060); top = s.eary - s.eye[1] + .006; return np.array([0, 20, 34, 46, 58, E - 27, E - 19, E - 12, E - 7, E + 6, E + 20, E + 30, 150, 180]), np.array([f + .003, f + .003, f + rc * .75, f * .80 + rc * .6, f * .48 + rc * .3, .008, sb, sb, top - .010, top + .002, top - .020, -.030, np_, np_])
    def over(s, p, H):  # metres inside the hairline (negative: skin)
        a, _ = s.azel(p); x, y = s.line(H); pk = H.get('peak', 0.) * np.exp(-(a / 9) ** 2); wob = .0018 * np.sin(a * .21 + 1.3) + .0022 * np.sin(a * .47 + H.get('side', 1)) + .0014 * np.sin(a * 1.1); ar = H.get('arch', 0.) * np.exp(-np.abs((a - np.degrees(np.arctan2(H.get('at', .034) * H.get('side', 1), .09))) / 30) ** 1.5); return p[..., 1] - s.eye[1] - np.interp(np.abs(a), x, y) + pk + wob - ar  # arch: the hair opens like a curtain from the parting
def comb_at(s, H, p, r0):  # which way the hair is combed at p; r0: where it is rooted
    q = p - s.C; n = norm(q); x, y, z = q[:, 0], q[:, 1], q[:, 2]; bk = ss(-.02, .07, z); st = H.get('comb', 'part'); sd = H.get('side', 1); px = H.get('at', .034) * sd
    if st == 'back': d = np.stack([x * 4, -.15 - .9 * bk - .5 * ss(.03, -.02, y), 1.1 - .9 * bk], 1)
    elif st == 'crown':  # short, falls from the crown, a little forward at the front
        c = np.array([.012 * sd, .1, .035]); o = q - c; d = o * np.array([1, 1, 1]); d[:, 1] -= .05; f = ss(-.03, -.09, z) * ss(.03, .07, y); d = norm(d); d = d * (1 - f[:, None]) + f[:, None] * np.array([-sd * .8, .1, -.5])
    elif st == 'bun': c = np.array(H.get('bun', [0, -.022, .092])); o = c - q; d = norm(o) + np.array([0, -.35, 0]) * ss(.03, .08, y)[:, None]; f = (np.abs(r0[:, 0]) < .1) * ss(.0, -.05, z); d = d + (f * .9)[:, None] * np.stack([np.sign(r0[:, 0] - s.C[0] - px) * 1., -.35 + 0 * x, 0 * x], 1)
    else:  # part: from the parting to both sides, back at the crown
        lf = np.where((r0[:, 0] - px) * sd > 0, sd, -sd); up = ss(.02, .075, y); d = np.stack([lf * (.25 + .9 * up), -.95 + .75 * up - .3 * bk, H.get('sweep', .55) * (1 - bk) + .1], 1); quiff = H.get('quiff', 0) * ss(-.04, -.08, r0[:, 2] - s.C[2]) * (lf != sd); d = d + quiff[:, None] * np.array([0, .0, 1.2])
    # keep out of the face: near the hairline at the front, hair turns aside and back
    a, _ = s.azel(p); o = s.over(p, H); fr = ss(H.get('guard', .055), .008, o - .75 * H.get('fringe', 0.)) * ss(H.get('face', 82), H.get('face', 82) - 18, np.abs(a)); sg = np.where(st == 'part' and True, np.where((r0[:, 0] - px) * sd > 0, sd, -sd), np.sign(r0[:, 0] - px + 1e-9)) if st in ('part', 'bun') else np.sign(x + 1e-9); d = norm(d - n * (d * n).sum(1, keepdims=True)); tz = ss(30, 56, np.abs(a))[:, None]; tv = np.array(H.get('temple', [0, -.25, 1.])); d = d + fr[:, None] * ((1 - tz) * np.stack([sg * H.get('aside', .30), .8 + 0 * x, 1.1 + 0 * x], 1) + tz * np.stack([np.sign(x + 1e-9) * tv[0], tv[1] + 0 * x, tv[2] + 0 * x], 1)) * 3.2
    d = d - n * (d * n).sum(1, keepdims=True); return norm(d)
def grow(s, H, r0, L, lift, seg, rng, wave=1.):
    n = len(r0); P = np.zeros((n, seg + 1, 3)); T = np.zeros_like(P); P[:, 0] = r0; p = r0.copy(); d = comb_at(s, H, p, r0); ds = (L / seg)[:, None]; fall = s.eye[1] + H.get('fall', -.2); jit = (rng.random((n, 3)) - .5) * H.get('mess', .10); wl, wa = H.get('waveLen', .05), H.get('wave', 0.) * wave; prof = lambda t: (1 - np.exp(-t * 4.5)) * 1.01 * (1 - H.get('tuck', .35) * t ** 2)
    for k in range(1, seg + 1):
        t = k / seg; g = ss(fall + .03, fall - .02, p[:, 1])[:, None]; want = norm(comb_at(s, H, p, r0) + jit); want = want * (1 - g) + g * np.array([0, -1., 0]); cu = H.get('curl', 0.) * ss(.70, 1., t); inn = norm((s.C - p) * [1, 0, 1]); want = norm(want + cu * inn * 1.4 + cu * np.array([0, .25, 0])); d = norm(d * .35 + want * .65); p = p + d * ds; q = p - s.C; rr = np.linalg.norm(q, axis=1); u = q / rr[:, None]; S = s.R(u) + lift * prof(t); f = g[:, 0]; rad = np.where(f > 0, S * (1 - f) + np.maximum(rr, S) * f, S); p = s.C + u * rad[:, None]; hz = np.hypot(p[:, 0], p[:, 2] - s.C[2]); lim = np.where(f > .5, np.minimum(1, H.get('spread', .112) / np.maximum(hz, 1e-6)), 1); low = s.eye[1] - p[:, 1]; lo_ = .074 + .034 * ss(.10, .17, low); lim = np.where(f > .5, np.maximum(lim, np.where(low > .09, lo_ / np.maximum(hz, 1e-6), 0)), 1); p[:, 0] *= lim; p[:, 2] = s.C[2] + (p[:, 2] - s.C[2]) * lim; P[:, k] = p
    T[:, 1:-1] = P[:, 2:] - P[:, :-2]; T[:, 0] = P[:, 1] - P[:, 0]; T[:, -1] = P[:, -1] - P[:, -2]; T = norm(T); N = norm(P - s.C); fr = ss(fall + .02, fall - .05, P[..., 1])[..., None]; N = norm(N * (1 - fr) + fr * norm((P - s.C) * [1, .15, 1])); B = norm(np.cross(T, N))
    if wa:  # neighbours wave together
        ph = (P[:, :1, 1] - s.eye[1]) * H.get('phase', 60) + r0[:, 2:3] * 25; l = np.arange(seg + 1)[None] * ds / wl * 2 * np.pi; rm = ss(.1, .35, np.arange(seg + 1) / seg)[None]; P = P + (np.sin(l + ph) * rm * wa)[..., None] * B + (np.maximum(np.cos(l + ph), -.2) * rm * wa * .7)[..., None] * N; T[:, 1:-1] = P[:, 2:] - P[:, :-2]; T = norm(T); B = norm(np.cross(T, N))
    return P, T, N, B
def ribbons(P, T, N, B, w, col, tip, v1=1.):  # strands -> cards
    n, k = P.shape[:2]; t = np.linspace(0, 1, k); ww = (w[:, None] * (.72 + .28 * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) - tip * t ** 3 * .5)[None])[..., None] / 2; V = np.stack([P - B * ww, P + B * ww], 2).reshape(n, k * 2, 3); NN = norm(np.stack([N - B * .55, N + B * .55], 2)).reshape(n, k * 2, 3); TT = np.repeat(T, 2, 1); u0 = (col * SZ / COLS + 2) / SZ; u1 = ((col + 1) * SZ / COLS - 2) / SZ; vv = (2 + t * (TALL - 5) * v1) / SZ; uv = np.stack([np.stack([np.repeat(u0[:, None], k, 1), np.repeat(u1[:, None], k, 1)], 2), np.repeat(np.repeat(vv[None, :, None], 2, 2), n, 0)], 3).reshape(n, k * 2, 2); b = np.arange(n)[:, None] * k * 2 + np.arange(k - 1)[None] * 2; f = np.stack([b, b + 1, b + 3, b + 2], 2).reshape(-1, 4)
    return V.reshape(-1, 3), NN.reshape(-1, 3), TT.reshape(-1, 3), uv.reshape(-1, 2), f, np.tile(np.repeat(t, 2), n)
def pick(s, H, P, F, n, rng, lo, hi, test=None):  # even roots inside the hairline
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = P[tri]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); i = rng.choice(len(T), 14000, p=ar / ar.sum()); a, b = rng.random((2, 14000)); k = a + b > 1; a[k], b[k] = 1 - a[k], 1 - b[k]; p = T[i, 0] + (T[i, 1] - T[i, 0]) * a[:, None] + (T[i, 2] - T[i, 0]) * b[:, None]; u = norm(p - s.C); p = s.C + u * s.R(u)[:, None]; o = s.over(p, H); k = (o > lo) & (o < hi) 
    if H.get('partline'): k &= (np.abs(p[:, 0] - H.get('at', .034) * H.get('side', 1)) > .0020) | (p[:, 2] > s.C[2] + .03)
    if test is not None: k &= test(p)
    p = p[k]; 
    if not len(p): return p
    sel = [0]; d = np.linalg.norm(p - p[0], axis=1)
    while len(sel) < min(n, len(p)): j = int(d.argmax()); sel.append(j); d = np.minimum(d, np.linalg.norm(p - p[j], axis=1))
    return p[sel]
def brows(g, rng):  # three rows of short hairs on each brow, leaning the way brows lean; they move with the face
    R = g['R']; br = R.get('brows', {}); bp = g.get('browp'); n_ = br.get('cards', 54)
    if bp is None or not n_: return
    P = g['Pp']; F = g['F'][g['hf']]; eye = g['LM']['eye']; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); C = P[tri]; ok = (np.abs(C[..., 1] - eye[1] - .02).max(1) < .05) & (C[..., 2].max(1) < eye[2] + .05); C, tk = C[ok], tri[ok]; a, b, c = C[:, 0], C[:, 1], C[:, 2]; dd = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); dd = np.where(np.abs(dd) < 1e-12, 1e-12, dd)
    def at(x, y): u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / dd; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / dd; z = np.where((u >= -.01) & (v >= -.01) & (u + v <= 1.01), a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]), 9); j = z.argmin(); return z[j], j, u[j], v[j]
    fn = np.cross(b - a, c - a); fn = norm(fn * np.sign(-fn[:, 2:3] + 1e-12)); Ps, Ns, mo, ws, cs = [], [], [], [], []; seg = 2
    for s in (1, -1):
        q = bp[bp[:, 0] * s > 0]; ax = np.abs(q[:, 0]); x0, x1 = ax.min() + .002, ax.max() - .003; X = np.linspace(x0, x1, 9); mid, hh = [], []
        for x in X: k = np.abs(ax - x) < .0045; yy = q[k, 1]; mid.append((yy.max() + yy.min()) / 2); hh.append((yy.max() - yy.min()) / 2)
        hh = np.array(hh) * br.get('tall', .50); f = R['seed'] if 'seed' in R else 1
        for i in range(n_):
            t = (i + rng.random()) / n_; row = i % 3 - 1; x = x0 + (x1 - x0) * t; h = np.interp(x, X, hh); y = np.interp(x, X, mid) + h * (row * .52 + (rng.random() - .5) * .5); sl = (np.interp(x + .003, X, mid) - np.interp(x - .003, X, mid)) / .006; an = np.arctan(sl) + (.75 - .75 * min(1, t * 2.2)) + (.16 - .42 * t) - row * .30 + (rng.random() - .5) * .35; L = br.get('long', .0088) * (.75 + .5 * rng.random()) * (1 - .35 * t); pts = []
            for k in range(seg + 1): xx, yy = x + np.cos(an) * L * k / seg, y + np.sin(an - .25 * k / seg) * L * k / seg; z, j, u, v = at(xx * s, yy); z = z if z < 8 else pts[-1][2] + .001; pts.append((xx * s, yy, z - .0004 - .0006 * (k / seg)))
            z, j, u, v = at(x * s, y)
            if z > 8: continue
            u, v = np.clip(u, 0, 1), np.clip(v, 0, 1); M = g['Mp']; m = M[:, tk[j, 0]] * (1 - u - v) + M[:, tk[j, 1]] * u + M[:, tk[j, 2]] * v; Ps.append(pts); Ns.append([fn[j]] * (seg + 1)); mo.append(m); ws.append(.0026 * (.8 + .5 * rng.random())); cs.append(int(rng.choice([6, 7, 7] if br.get('fine') else [5, 6, 6, 7])))
    Ps, N = np.array(Ps), np.array(Ns); T = np.zeros_like(Ps); T[:, 1:-1] = Ps[:, 2:] - Ps[:, :-2]; T[:, 0] = Ps[:, 1] - Ps[:, 0]; T[:, -1] = Ps[:, -1] - Ps[:, -2]; T = norm(T); V, NN, TT, uv, f, t = ribbons(Ps, T, N, norm(np.cross(T, N)), np.array(ws), np.array(cs), .6); w = np.zeros((len(V), len(g['BN']))); w[:, g['bi']['hea']] = 1; m = np.repeat(np.stack(mo, 1), (seg + 1) * 2, 1); A = g['part']('brows', 'hair', V, f, f, uv, w, m, len(f) * 2, 0); q = A['src']; A.update(n=NN[q], tg=TT[q], ex=br.get('light', .42) + .30 * t[q]); print('brow cards', len(ws))
def comb(g):
    R, mh, BN, bi = (g[k] for k in ('R', 'mh', 'BN', 'bi')); H = R.get('hair'); parts = g['parts']; F = g['F'][g['hf']]; Pp = g['Pp']; LM = g['LM']; rng = np.random.default_rng(R.get('seed', 1) + 5); out, far = [], []; eye = LM['eye']
    def lay(p, L, lift, w, cols, seg, dst, H_=None, tip=.15, wave=1., v1=1.):
        if len(p): w = w * (.45 + .55 * ss(.004, .034, s.over(p, H))) if dst is out else w; P, T, N, B = grow(s, H_ or H, p, L, lift, seg, rng, wave); q = list(ribbons(P, T, N, B, w, rng.choice(cols, len(p)), tip, v1)); e = np.repeat(ss(.016, .004, s.over(p, H)) * .30, (seg + 1) * 2); q[5] = e + (1 - e) * q[5]; dst.append(q)
    if H:
        s = g['skull']; D = H.get('dense', 1.); ht = R.get('hat')
        def length(p): q = p - s.C; up = ss(.03, .075, q[:, 1]); fr = ss(-.02, -.07, q[:, 2]) * up; bk = ss(.02, .07, q[:, 2]) * (1 - up); return (H.get('sides', .03) * (1 - up) * (1 - bk) + H.get('back', .03) * bk + H.get('top', .07) * up * (1 - fr) + H.get('frontLen', H.get('top', .07)) * fr) * (.85 + .3 * rng.random(len(p)))
        def lift(p, k): q = p - s.C; up = ss(.03, .08, q[:, 1]); fr = ss(-.02, -.07, q[:, 2]) * up; l = H.get('close', .003) * (1 - up) + H.get('high', .012) * up + H.get('quiffUp', 0.) * fr; return l * (.35 + .65 * ss(.003, .022, s.over(p, H))) * k * (.8 + .4 * rng.random(len(p)))
        W = H.get('width', 1.); wd = lambda n, a: a * W * (.75 + .5 * rng.random(n)); test = None
        if ht: test = lambda p: p[:, 1] < eye[1] + ht.get('up', .055) - .12 * p[:, 2] - .002
        p = pick(s, H, Pp, F, int(130 * D), rng, .014, 9, test); lay(p, length(p), lift(p, .55), wd(len(p), .025), [0, 1, 2], H.get('segs', 5) - 1, out)
        p = pick(s, H, Pp, F, int(120 * D), rng, .005, 9, test); lay(p, length(p) * 1.04, lift(p, .85) + .0006, wd(len(p), .019), [2, 3, 4], H.get('segs', 5), out)
        p = pick(s, H, Pp, F, int(110 * D), rng, .001, 9, test); lay(p, length(p) * 1.08, lift(p, 1.1) + .0010, wd(len(p), .014), [4, 5, 6], H.get('segs', 5), out)
        if not ht:
            up_ = lambda p: p[:, 1] > eye[1] - .03; E_ = dict(H, mess=H.get('mess', .1) + .22); nE = H.get('edge', 1.)
            for lo_, hi_, n_, k_, w_, c_ in ((.006, .024, 120, 1., .020, [3, 4, 5]), (-.001, .012, 130, .75, .017, [5, 6, 6]), (-.0055, .004, 120, .42, .013, [6, 7, 7])):
                p = pick(s, H, Pp, F, int(n_ * nE), rng, lo_, hi_, up_); lay(p, np.minimum(length(p), H.get('edgeLen', .075)) * k_ * (.45 + .75 * rng.random(len(p))), lift(p, .5) * k_ + .0003, wd(len(p), w_), c_, 3 if H.get('edgeLen', .075) < .1 else H.get('segs', 5), out, E_, v1=.9)  # the broken edge at the forehead and temples
        F_ = dict(H, mess=H.get('mess', .1) + H.get('stray', .55)); p = pick(s, H, Pp, F, int(30 * D), rng, .004, 9, test); lay(p, length(p) * 1.1, lift(p, 1.5) + H.get('strayUp', .004) * (.4 + rng.random(len(p))), wd(len(p), .013), [7], 5, out, F_)  # flyaways
        p = pick(s, H, Pp, F, int(95 * D), rng, .003, 9, test); lay(p, length(p), lift(p, .8), wd(len(p), .034), [0, 1], 3 if H.get('top', .07) < .1 else 4, far)
        if H.get('comb') == 'bun':  # a coil at the nape
            c = s.C + np.array(H.get('bun', [0, -.022, .092])); r = H.get('bunR', .034)
            for dst, n, seg, w in ((out, 64, 6, .013), (far, 16, 4, .026)):
                a0 = rng.random(n) * 6.283; ring = np.sqrt(rng.random(n)); ps, ts, ns = [], [], []
                for k in range(seg + 1): a = a0 + k / seg * 1.7; x = np.cos(a) * r * (.25 + .75 * ring); y = np.sin(a) * r * .8 * (.25 + .75 * ring); z = np.sqrt(np.clip(1 - (.25 + .75 * ring) ** 2 * .96, 0, 1)) * r * .85; ps.append(np.stack([x, y, z], 1)); ts.append(np.stack([-np.sin(a), np.cos(a), a * 0], 1))
                P, T = np.stack(ps, 1) * (.96 + .1 * rng.random((n, 1, 1))) , np.stack(ts, 1); N = norm(P * [1, 1, 1.2]); P = P + c; dst.append(ribbons(P, T, N, norm(np.cross(T, N)), np.full(n, w), rng.choice([0, 1, 2, 3], n), .2))
        print('skull ear', round(s.ear), 'deg, top', round(s.eary - eye[1], 3), 'cards', sum(len(o[4]) for o in out))
    if R.get('moustache') or R.get('goatee'):  # cards on the lip and chin
        P = Pp; mc, mw, wing = LM['mouth'], LM['mw'], LM['wing']; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); C = P[tri]; ok = (np.abs(C[..., 0]).max(1) < .07) & (C[..., 1].min(1) > mc[1] - .06) & (C[..., 1].max(1) < mc[1] + .05) & (C[..., 2].max(1) < mc[2] + .07); C = C[ok]; tk = tri[ok]
        def surf(x, y):
            a, b, c = C[:, 0], C[:, 1], C[:, 2]; dd = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); dd = np.where(np.abs(dd) < 1e-12, 1e-12, dd); u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / dd; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / dd; k = (u >= -.01) & (v >= -.01) & (u + v <= 1.01); z = np.where(k, a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]), 9); j = z.argmin(); return z[j], tk[j][0]
        Ps, Ns, src, ws, cs = [], [], [], [], []; seg = 4
        def tuft(x, y, dx, dy, L, w, col, up=0., off=.0012):
            pts = []; X, Y_ = x, y; j0 = surf(x, y)[1]; z = surf(x, y)[0]
            for k in range(seg + 1):
                t = k / seg; zz = surf(np.clip(X, -.066, .066), Y_)[0]; z = min(z + .004, zz) if zz < 8 else z + .002; pts.append((X, Y_, z - off - .0022 * np.sin(np.pi * min(t * .9, 1)))); a = np.arctan2(dy, dx * np.sign(dx) + 1e-6) + up * t ** 1.3; X += np.sign(dx) * np.cos(a) * L / seg; Y_ += np.sin(a) * L / seg
            Ps.append(pts); src.append(j0); ws.append(w); cs.append(col)
        M_ = R.get('moustache')
        if M_:
            top = wing[1] - .0085
            for row in range(3):
                for i in range(26):
                    x = (rng.random() * 2 - 1) * mw * .92; x = x if abs(x) > .001 else .0015; a = min(1, abs(x) / mw); y = top - .0022 * row - a * .0035 - rng.random() * .0015; tuft(x, y, np.sign(x) * (.30 + 1.5 * a), -1 + .62 * a, M_.get('long', .013) * (.8 + .5 * rng.random() + .5 * a), .0062, int(rng.choice([2, 3, 4, 5])), 0, .0008 + .0006 * row)
            for sg in (1, -1):  # waxed ends
                for i in range(int(12 * M_.get('wax', 0))): tuft(sg * mw * (.55 + .25 * rng.random()), top - .0065 - rng.random() * .0025, sg, -.30, .030 + .006 * rng.random(), .0036, int(rng.choice([1, 2, 3])), 1.75, .0022)
        if R.get('goatee'):
            G_ = R['goatee']
            for i in range(80): x = (rng.random() * 2 - 1) * mw * .60; y = mc[1] - .013 - rng.random() * .016; tuft(x, y, (np.sign(x) or 1) * .12 * (1 - abs(x) / mw), -1, G_.get('long', .026) * (.55 + .45 * rng.random()) * (1.15 - .8 * (abs(x) / (mw * .6)) ** 1.5), .0058, int(rng.choice([4, 5, 5, 6])), 0, .0006 + .0016 * rng.random())
        Ps = np.array(Ps); T = np.zeros_like(Ps); T[:, 1:-1] = Ps[:, 2:] - Ps[:, :-2]; T[:, 0] = Ps[:, 1] - Ps[:, 0]; T[:, -1] = Ps[:, -1] - Ps[:, -2]; T = norm(T); N = norm(np.stack([Ps[..., 0] * 9, Ps[..., 1] * 0 + .25, Ps[..., 2] * 0 - 1], 2)); V, NN, TT, uv, f, t = ribbons(Ps, T, N, norm(np.cross(T, N)), np.array(ws), np.array(cs), .8); w = np.zeros((len(V), len(BN))); w[:, bi['hea']] = 1; j = np.repeat(np.array(src), (seg + 1) * 2); a = g['part']('moustache', 'hair', V, f, f, uv, w, g['Mp'][:, j], len(f) * 2, 90); q = a['src']; a.update(n=NN[q], tg=TT[q], ex=.35 + .5 * t[q])
    brows(g, rng)
    for nm, L_, near in (('hair', out, 1), ('hairfar', far, 0)):
        if not L_: continue
        o, X = 0, []; 
        for q in L_: X.append(q[4] + o); o += len(q[0])
        V, NN, TT, uv, t = (np.concatenate([q[i] for q in L_]) for i in (0, 1, 2, 3, 5)); f = np.concatenate(X); w = np.zeros((len(V), len(BN))); k = ss(eye[1] - .115, eye[1] - .17, V[:, 1]); w[:, bi['hea']] = 1 - k; w[:, bi['nec']] = k; a = g['part'](nm, 'hair', V, f, f, uv, w, np.zeros((5, len(V), 3)), len(f) * 2 if near else 0, 0 if near else len(f) * 2); q = a['src']; a.update(n=NN[q], tg=TT[q], ex=np.clip(t[q], 0, 1))
    lx = mh.Proxy('eyelashes', R.get('lashes', {}).get('style', 'eyelashes01')); p, m = g['carried'](lx); w = np.zeros((len(p), len(BN))); w[:, bi['hea']] = 1; uv = np.stack([(1 + lx.uv[:, 0] * 300) / SZ, (SZ - STRIP + 1 + (1 - lx.uv[:, 1]) * (STRIP - 2)) / SZ], 1); g['part']('lashes', 'lash', p, lx.f, lx.fu, uv, w, m, 150, 0)
def picture(path):  # the one map
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import mh; K = 4; rng = np.random.default_rng(12); A = np.zeros((SZ, SZ), np.float32); L = np.full((SZ, SZ), .5, np.float32); cw = SZ // COLS
    for c in range(COLS):
        im = Image.new('L', (cw * K, TALL * K), 0); lm = Image.new('L', im.size, 110); d, e = ImageDraw.Draw(im), ImageDraw.Draw(lm); n = (150, 130, 105, 62, 44, 30, 17, 6)[c]; W_ = cw * K; edge = (.40, .40, .42, .43, .44, .44, .42, .36)[c]; clump = [rng.random() for _ in range(9)]
        for i in range(n):
            x = rng.normal() * .22 if c < 3 else (rng.random() * 2 - 1) * edge; x = np.clip(x, -edge, edge); k = int((x + .5) * 8); l = (.62 + .38 * rng.random() ** (.7 if c < 3 else 1.2)) * (1 - .30 * (abs(x) / edge) ** 3); s0 = rng.random() * (.07, .07, .09, .16, .18, .22, .34, .34)[c]; b1, b2, ph = (rng.random() - .5) * .10, (rng.random() - .5) * .05, rng.random() * 6; t = np.linspace(s0, l, 16); X = (.5 + x + b1 * t * t + b2 * np.sin(t * 7 + ph) - x * .10 * t ** 2) * W_; pts = list(zip(X, t * TALL * K)); wd = int(rng.integers(3, 8) if c < 3 else rng.integers(3, 6)); lu = int(np.clip(60 + 110 * rng.random() + 60 * (clump[k] - .5), 20, 250)); lu = 245 if rng.random() < .10 else lu; d.line(pts[:4], fill=235, width=max(2, wd - 2)); d.line(pts[3:11], fill=255, width=wd); d.line(pts[10:], fill=235, width=max(2, wd - 2)); e.line(pts, fill=lu, width=wd + 1)
        A[:TALL, c * cw:(c + 1) * cw] = np.asarray(im.resize((cw, TALL), Image.BOX), np.float32) / 255; L[:TALL, c * cw:(c + 1) * cw] = np.asarray(lm.resize((cw, TALL), Image.BOX), np.float32) / 255
    lx = mh.Proxy('eyelashes', 'eyelashes01'); im = Image.open(next(lx.dir + '/' + f for f in sorted(os.listdir(lx.dir)) if f.endswith('.png'))).convert('RGBA'); a = np.asarray(im, np.float32)[..., 3] / 255; a = np.asarray(Image.fromarray(a).resize((300, STRIP - 2), Image.BOX)); y = SZ - STRIP + 1; A[y:y + a.shape[0], 1:301] = np.clip(a * 1.5, 0, 1); L[SZ - STRIP:, :302] = .2
    Image.fromarray(np.stack([np.clip(A, 0, 1) * 255, np.clip(L, 0, 1) * 255, np.full_like(A, 128)], 2).astype(np.uint8)).save(path, quality=88, subsampling=0); print('strands', round(os.path.getsize(path) / 1024), 'KB')
if __name__ == '__main__': picture(sys.argv[1])
