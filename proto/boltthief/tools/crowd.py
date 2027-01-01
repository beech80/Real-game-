# The crowd in the stands: pictures of this game's own people in other clothes, arms up. Made from gen/people.json and assets/ppl_*_a.jpg.   python3 tools/crowd.py -> assets/crowd.png (8 x 2 figures)
import json, zlib, base64, sys, os, numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); D = json.load(open('gen/people.json')); MP = D['_maps']; RIG = json.load(open('../kit/people/rigs/accomplice.json'))['rest']
BN = ['pel', 'spi', 'che', 'nec', 'hea', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL']; I = {k: i for i, k in enumerate(BN)}; R0 = np.array([RIG[k] for k in BN]); PA = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]; CW, CH, SS = 128, 256, 3
def rot(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v, c = np.cross(a, b), a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
# who, arm directions (right upper, right fore, left upper, left fore), turn, tilt, jacket, shirt tint
UP, V_, WV, CL, FI, DN, HP = ([.45, .85, -.15], [.10, 1, -.1]), ([.8, .6, -.1], [.45, .9, -.1]), ([.75, .25, -.2], [.35, .95, -.15]), ([.25, -.75, -.55], [-.55, .45, -.75]), ([.5, .7, -.4], [-.25, .95, -.15]), ([.22, -.95, -.05], [.12, -.95, -.25]), ([.6, -.78, .1], [-.75, -.45, -.5])
F = [('dess', UP, UP, .1, .05, (.16, .30, .42)), ('fitch', FI, DN, -.3, -.05, (.62, .56, .44)), ('pim', CL, CL, .25, .04, (.66, .30, .22)), ('ollo', V_, V_, -.1, 0, (.72, .68, .58)), ('kettle', DN, WV, .3, .05, (.25, .27, .22)), ('quay', WV, HP, -.2, -.06, (.52, .36, .20)), ('dess', CL, CL, -.35, -.05, (.60, .44, .16)), ('ollo', FI, UP, .3, .08, (.14, .20, .32)),
     ('pim', WV, DN, -.15, .06, (.24, .38, .50)), ('fitch', UP, UP, .2, .03, (.34, .12, .09)), ('kettle', CL, CL, -.25, 0, (.58, .52, .42)), ('dess', DN, FI, .2, .07, (.66, .60, .50)), ('quay', CL, CL, .35, .03, (.20, .30, .24)), ('ollo', UP, WV, 0, -.06, (.64, .24, .10)), ('pim', V_, V_, .3, -.04, (.50, .47, .40)), ('kettle', FI, HP, -.1, .05, (.18, .17, .18))]
HAIR = dict(dess=(.10, .06, .045), pim=(.72, .70, .66), fitch=(.38, .15, .06), ollo=(.05, .04, .035), quay=(.66, .64, .60), kettle=(.13, .08, .06)); cache = {}
def load(k):
    if k in cache: return cache[k]
    d = D[k]; u = zlib.decompress(base64.b64decode(d['b64']), -15); g = lambda r, t, n: np.frombuffer(u, t, r[1], r[0]).reshape(-1, n); uv, aux = g(d['uv'], np.uint16, 2) / 65535 * 1024, g(d['aux'], np.uint8, 4); P = np.zeros((len(uv), 2)); W, H = MP['sa']; done = np.zeros(len(uv), bool)
    for a, A, _ in MP['r']:
        k_ = ~done & (uv[:, 0] > a[0] - 2) & (uv[:, 0] < a[0] + a[2] + 2) & (uv[:, 1] > a[1] - 2) & (uv[:, 1] < a[1] + a[3] + 2); done |= k_
        if A: p, q = (uv[k_, 0] - a[0]) / a[2], (uv[k_, 1] - a[1]) / a[3]; p, q = (q, p) if A[4] else (p, q); P[k_] = np.stack([(A[0] + p * A[2]) / W, (A[1] + q * A[3]) / H], 1)
    cache[k] = g(d['pos'], np.int16, 4)[:, :3] / 32767. + [0, 1, 0], g(d['nor'], np.int8, 4)[:, :3] / 127., g(d['bi'], np.uint8, 4), g(d['bw'], np.uint8, 4) / 255., aux, P, [np.frombuffer(u, np.uint16, r[1], r[0]).reshape(-1, 3) for r in d['idx']], np.asarray(Image.open(f'assets/ppl_{k}_a.jpg').convert('RGB')) / 255.; return cache[k]
def figure(who, aR, aL, turn, tilt, col):
    p, n, bi, bw, aux, uv, idx, tex = load(who); Q = [None] * 17; J = [None] * 17; body = ry(turn) @ rz(tilt); hd = ry(turn * .2) @ rz(-tilt); d = {'uaR': aR[0], 'faR': aR[1], 'haR': aR[1], 'uaL': [-aL[0][0]] + aL[0][1:], 'faL': [-aL[1][0]] + aL[1][1:], 'haL': [-aL[1][0]] + aL[1][1:]}
    for i, k in enumerate(BN): J[i] = R0[0] if i == 0 else J[PA[i]] + Q[PA[i]] @ (R0[i] - R0[PA[i]]); s = 1 if k[-1] == 'R' else -1; Q[i] = body @ rot(np.array([s * .6157, -.788, 0]), np.array(d[k])) if k in d else hd if k == 'hea' else ry(turn) if k[:2] in ('th', 'sh', 'ft') else body
    M = np.array(Q); T = np.array([J[i] - Q[i] @ R0[i] for i in range(17)]); b = np.where(bi < 17, bi, np.where(bi < 19, 4, np.where(bi < 21, 7, 10))); w = bw / np.maximum(bw.sum(1, keepdims=True), .01); q = sum(w[:, j:j + 1] * (np.einsum('nij,nj->ni', M[b[:, j]], p) + T[b[:, j]]) for j in range(4)); m = sum(w[:, j:j + 1] * np.einsum('nij,nj->ni', M[b[:, j]], n) for j in range(4)); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6)
    W, H = CW * SS, CH * SS; sc = H / 2.28; X = W / 2 + q[:, 0] * sc; Y = H - 4 - q[:, 1] * sc; Z = q[:, 2]; C = np.zeros((H, W, 4)); zb = np.full((H, W), 9.); mt = aux[:, 0]; th, tw = tex.shape[:2]; c = tex[np.clip((uv[:, 1] * th).astype(int), 0, th - 1), np.clip((uv[:, 0] * tw).astype(int), 0, tw - 1)].copy()
    ref = None
    for t in np.concatenate(idx[:1] + idx[1:2]):
        k = mt[t[0]]
        if k == 7: continue
        x, y = X[t], Y[t]; x0, x1, y0, y1 = int(max(0, x.min())), int(min(W - 1, x.max() + 1)), int(max(0, y.min())), int(min(H - 1, y.max() + 1)); a = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(a) < 1e-6 or x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / a; v = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / a; o = 1 - u - v; z = o * Z[t[0]] + u * Z[t[1]] + v * Z[t[2]]; h = (u >= -.01) & (v >= -.01) & (o >= -.01) & (z < zb[y0:y1 + 1, x0:x1 + 1])
        if not h.any(): continue
        N = np.abs(m[t].mean(0)) if k == 6 else m[t].mean(0); lit = .62 + .30 * N[1] + .22 * max(0, -N[2])
        if k == 6: cc = np.array(HAIR[who]) * (.7 + .6 * ((int(t[0]) * 7919) % 97) / 97)
        elif k in (4, 5): cc = np.array([.30, .24, .20])
        else:
            r = o[..., None] * c[t[0]] + u[..., None] * c[t[1]] + v[..., None] * c[t[2]]; cc = r
            if k != 0: g = r.mean(-1, keepdims=True); hi = p[t[0], 1]; cc = np.where(g > .62, r, np.array(col) * (.55 + 1.1 * g)) if hi > .80 else r * .8 + .05
        cl = np.clip(cc * lit, 0, 1); S = C[y0:y1 + 1, x0:x1 + 1]; S[h, :3] = (cl[h] if cl.ndim == 3 else cl); S[h, 3] = 1; zb[y0:y1 + 1, x0:x1 + 1][h] = z[h]
    return C.reshape(CH, SS, CW, SS, 4).sum((1, 3))
out = np.zeros((CH * 2, CW * 8, 4))
for i, f in enumerate(F):
    c = figure(*f); a = c[..., 3:]; c[..., :3] /= np.maximum(a, 1e-6); rgb, al = c[..., :3].copy(), a[..., 0] / (SS * SS); k = al > 0  # bleed the colour past the edge
    for _ in range(6):
        s = sum(np.roll(rgb * k[..., None], d, ax) for d in (1, -1) for ax in (0, 1)); n = sum(np.roll(k.astype(float), d, ax) for d in (1, -1) for ax in (0, 1)); nw = ~k & (n > 0); rgb[nw] = s[nw] / n[nw][:, None]; k |= nw
    out[i // 8 * CH:(i // 8 + 1) * CH, i % 8 * CW:(i % 8 + 1) * CW] = np.dstack([rgb, al])
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).quantize(256, method=2, dither=0).save('assets/crowd.png', optimize=True); print('crowd.png', os.path.getsize('assets/crowd.png') // 1024, 'KB')
