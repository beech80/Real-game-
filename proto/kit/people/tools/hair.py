# Hair cards and lashes (one map: red = how much hair, green = light and dark of the strands), and a moustache of our own strands.
import numpy as np, os
from PIL import Image, ImageFilter, ImageDraw
SZ, STRIP = 512, 88
def comb(g):
    R, mh, M, BN, bi, norm = (g[k] for k in ('R', 'mh', 'M', 'BN', 'bi', 'norm')); H = R.get('hair'); A = np.zeros((SZ, SZ), np.float32); L = np.full((SZ, SZ), .5, np.float32); parts = g['parts']; hh = SZ - STRIP
    def load(path, w, h):
        im = Image.open(path).convert('RGBA'); a = np.asarray(im, np.float32) / 255; al = a[..., 3]; lu = a[..., :3] @ np.array([.35, .5, .15], np.float32); r = lambda q: np.asarray(Image.fromarray(q.astype(np.float32)).resize((w, h), Image.BOX), np.float32); aa = r(al); ll = r(lu * al) / np.maximum(aa, .02)
        for _ in range(3): b = np.asarray(Image.fromarray((aa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255; c = np.asarray(Image.fromarray((np.clip(ll * aa, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255; ll = np.where(aa > .05, ll, c / np.maximum(b, .01))
        return aa, ll
    if H:
        hx = g['hx']; f = next(x for x in sorted(os.listdir(hx.dir)) if x.endswith('_diffuse.png')); aa, ll = load(hx.dir + '/' + f, SZ, hh); med = np.median(ll[aa > .5]); A[:hh], L[:hh] = aa, np.clip(.5 * (ll / med) ** H.get('contrast', 1.5), .02, 1)
        p, m = g['carried'](hx); w = np.asarray(hx.carry(g['W'])); w /= w.sum(1, keepdims=True); c = np.array([0, g['LM']['eye'][1] + .02, .0]); p = c + (p - c) * H.get('scale', 1.012); 
        if H.get('trim'): p[:, 1] = np.where(p[:, 1] < H['trim'], H['trim'] + (p[:, 1] - H['trim']) * .25, p[:, 1])
        ff = np.ones(len(hx.f), bool); ht = g['R'].get('hat')
        if ht: brim = g['ec']['R'][1] + ht.get('up', .055) + p[:, 2] * ht.get('tilt', -.12) - .004; ff = (p[:, 1] < brim)[hx.f].any(1); p[:, 1] = np.minimum(p[:, 1], brim + .002); q_ = p[:, 1] > brim - .02; p[q_, 0] *= .97; p[q_, 2] = np.where(p[q_, 2] < 0, p[q_, 2] * .97, p[q_, 2])  # the hat presses the hair flat
        uv = np.stack([hx.uv[:, 0], (1 - hx.uv[:, 1]) * hh / SZ], 1); a = g['part']('hair', 'hair', p, hx.f[ff], hx.fu[ff], uv, w, m * 0, H.get('tris', 1150), H.get('far', 420)); a['two'] = 1
        n = a['n']; q = a['p'] - c; flip = (n * q).sum(1) < -.2 * np.linalg.norm(q, axis=1); a['n'] = norm(np.where(flip[:, None], -n, n) + norm(q) * .6)  # round light over thin cards
        a['ex'] = np.clip((a['p'][:, 1] - g['LM']['eye'][1] + .10) / .2, 0, 1)
    ls = R.get('lashes', {}); lx = mh.Proxy('eyelashes', ls.get('style', 'eyelashes01')); aa, ll = load(next(lx.dir + '/' + f for f in sorted(os.listdir(lx.dir)) if f.endswith('.png')), 300, STRIP - 2); A[hh + 1:hh + 1 + aa.shape[0], 1:301] = np.clip(aa * 1.5, 0, 1) * ls.get('k', .85); L[hh:, :302] = .12
    p, m = g['carried'](lx); w = np.zeros((len(p), len(BN))); w[:, bi['hea']] = 1; uv = np.stack([(1 + lx.uv[:, 0] * 300) / SZ, (hh + 1 + (1 - lx.uv[:, 1]) * (STRIP - 2)) / SZ], 1); a = g['part']('lashes', 'lash', p, lx.f, lx.fu, uv, w, m, 150, 0); a['two'] = 1
    if R.get('moustache'):  # five overlapping rows of cards on the lip
        T = R['moustache']; W4 = (SZ - 306) * 4; im = Image.new('L', (W4, STRIP * 4), 0); d = ImageDraw.Draw(im); lm = Image.new('L', im.size, 128); dl = ImageDraw.Draw(lm); rng = np.random.default_rng(4)
        for i in range(900):
            x = rng.random() * W4; l = (.55 + .42 * rng.random()) * STRIP * 4; b = (rng.random() - .5) * 60; pts = [(x + b * t * t, 6 + l * t) for t in np.linspace(0, 1, 8)]; d.line(pts, fill=int(150 + 100 * rng.random()), width=int(rng.integers(2, 5))); dl.line(pts, fill=int(70 + 130 * rng.random()), width=5)
        q = np.asarray(im.resize((SZ - 306, STRIP), Image.BOX), np.float32) / 255; A[hh:, 306:] = q; L[hh:, 306:] = np.asarray(lm.resize((SZ - 306, STRIP), Image.BOX), np.float32) / 255
        F = g['F'][g['hf']]; P = g['Pp']; mc, mw, wing = g['LM']['mouth'], g['LM']['mw'], g['LM']['wing']; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); C = P[tri]; ok = (np.abs(C[..., 0]).max(1) < .06) & (C[..., 1].min(1) > mc[1] - .04) & (C[..., 1].max(1) < mc[1] + .05) & (C[..., 2].max(1) < mc[2] + .06); C = C[ok]; tk = tri[ok]
        def surf(x, y):  # front surface under a point
            a, b, c = C[:, 0], C[:, 1], C[:, 2]; dd = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); dd = np.where(np.abs(dd) < 1e-12, 1e-12, dd); u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / dd; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / dd; k = (u >= -.01) & (v >= -.01) & (u + v <= 1.01); z = a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]); z = np.where(k, z, 9); j = z.argmin(); return z[j], tk[j][0]
        vs, uvs, fs, src = [], [], [], []; hw, th = mw * T.get('wide', 1.12), T.get('long', .016); n = 12; ytop = wing[1] - .0075
        for row in range(4):
            o = len(vs)
            for i in range(n + 1):
                s = i / n * 2 - 1; x = s * hw; yt = ytop - row * .0026 - abs(s) ** 1.6 * T.get('droop', .010) * (1 + .15 * row); l = th * (1 - .55 * abs(s) ** 3) * (.62 + .13 * row); z0, j = surf(x, yt)
                for t in (0, .5, 1): xx = x + s * .006 * t; z1, j1 = surf(np.clip(xx, -.055, .055), max(yt - l * t, mc[1] - .002)); vs.append((xx, yt - l * t, min(z1, z0 + .004) - .0012 - .0022 * np.sin(np.pi * min(t, .8)) - .0004 * (3 - row))); uvs.append(((308 + ((i / n * .8 + row * .05) * (SZ - 312))) / SZ, (hh + 1 + t * (STRIP - 3)) / SZ)); src.append(j)
            for i in range(n):
                for t in (0, 1): a_ = o + i * 3 + t; fs.append((a_, a_ + 3, a_ + 4, a_ + 1))
        vs, src = np.array(vs), np.array(src); w = np.zeros((len(vs), len(BN))); w[:, bi['hea']] = 1; fs = np.array(fs); a = g['part']('moustache', 'hair', vs, fs, fs, np.array(uvs), w, g['Mp'][:, src], len(fs) * 2, 40); a['two'] = 1; a['n'] = norm(a['n'] * np.where(a['n'][:, 2:3] > 0, -1, 1) + np.array([0, .2, -.5]))
    if H and H.get('comb_over'): pass
    Image.fromarray(np.stack([np.clip(A, 0, 1) * 255, np.clip(L, 0, 1) * 255, np.full_like(A, 128)], 2).astype(np.uint8)).save(g['OUT'] + '/hair.png')
