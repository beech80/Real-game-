"""Bakes the clouds of race 6: four heaps of real thickness, light sent through them from five sides (python3 tools/clouds.py). Our own work, nothing downloaded.
l0_a.jpg r,g,b = lit from the left, the right, above; l0_b.jpg r,g,b = cover, lit from the viewer's side, lit from behind."""
import json, os
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'races/6/assets'); N = 448; ZD = 224
def zoom(x, k, order=1):
    for ax, f in enumerate(k if isinstance(k, tuple) else (k,) * x.ndim):
        if f == 1: continue
        n = x.shape[ax]; m = int(round(n * f)); u = np.clip((np.arange(m) + .5) / f - .5, 0, n - 1); a = u.astype(int); b = np.minimum(a + 1, n - 1); t = (u - a).astype(np.float32).reshape([-1 if i == ax else 1 for i in range(x.ndim)]); x = np.take(x, a, ax) * (1 - t) + np.take(x, b, ax) * t
    return x
def gaussian_filter(x, s):
    r = int(3 * s); w = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); w = (w / w.sum()).astype(np.float32)
    for ax in range(x.ndim):
        p = np.pad(x, [(r, r) if i == ax else (0, 0) for i in range(x.ndim)], mode='edge'); n = x.shape[ax]; x = sum(w[i] * np.take(p, np.arange(i, i + n), ax) for i in range(2 * r + 1))
    return x
def fft_noise(rng, lo, hi, p):
    f = [np.fft.fftfreq(n, 1 / n).astype(np.float32) for n in (N // 2, N // 2)] + [np.fft.rfftfreq(ZD // 2, 1 / (N // 2)).astype(np.float32)]
    k = np.sqrt(f[0][:, None, None] ** 2 + f[1][None, :, None] ** 2 + f[2][None, None, :] ** 2); a = np.where((k > lo) & (k < hi), np.maximum(k, 1) ** -p, 0)
    x = np.fft.irfftn(np.fft.rfftn(rng.standard_normal((N // 2, N // 2, ZD // 2)).astype(np.float32)) * a, s=(N // 2, N // 2, ZD // 2)); return zoom((x / x.std()).astype(np.float32), 2, order=1)
def heap(rng, seeds, levels):
    S = np.full((N, N, ZD), -1., np.float32)  # y up, x, z toward the viewer
    def ball(c, r):
        lo = [max(0, int(q - r * 1.3)) for q in c]; hi = [min(n, int(q + r * 1.3) + 1) for q, n in zip(c, S.shape)]
        if any(a >= b for a, b in zip(lo, hi)): return
        g = np.ogrid[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; d = 1 - np.sqrt(sum((a - q) ** 2 for a, q in zip(g, c)).astype(np.float32)) / r; v = S[tuple(slice(a, b) for a, b in zip(lo, hi))]; np.maximum(v, d * r / 24, out=v)
    L = [(np.array(c, float), r) for c, r in seeds]
    for lv, (n, f) in enumerate(levels + [(0, 0)]):
        M = []
        for c, r in L:
            ball(c, r)
            for _ in range(n):
                v = rng.standard_normal(3); v[0] = abs(v[0]) * 1.1 - .25; v /= np.linalg.norm(v); M.append((c + v * r * rng.uniform(.75, 1.0), r * f * rng.uniform(.65, 1.25)))
        L = M
    return S
CELL = [([((150, 224, 112), 82), ((230, 215, 112), 62), ((300, 240, 110), 42), ((120, 130, 110), 58), ((120, 318, 112), 60)], [(16, .42), (9, .42), (4, .45)]),
        ([((110, 150, 112), 62), ((125, 235, 105), 74), ((105, 315, 112), 56), ((90, 85, 112), 40), ((90, 372, 112), 36)], [(16, .42), (9, .42), (4, .45)]),
        ([((170, 210, 112), 66), ((150, 270, 112), 52), ((140, 150, 112), 46), ((235, 235, 112), 34)], [(14, .48), (9, .42), (4, .45)]),
        ([((78, 90, 112), 34), ((92, 160, 112), 46), ((85, 235, 112), 42), ((100, 300, 112), 50), ((76, 365, 112), 32)], [(16, .45), (9, .42), (3, .45)])]
A = np.zeros((1024, 1024, 3), np.float32); B = np.zeros_like(A)
for i, (seeds, lev) in enumerate(CELL):
    rng = np.random.default_rng(60 + i); S = heap(rng, seeds, lev); n1 = fft_noise(rng, 4, 30, 1.9); n2 = fft_noise(rng, 14, 110, 1.6)
    y = np.linspace(0, 1, N, dtype=np.float32)[:, None, None]; wisp = np.clip((y - .04) / .26, 0, 1); body = np.clip((S + .75) / .3, 0, 1); S = S + n1 * (.10 + .55 * (1 - wisp)) + n2 * .09 - .55 * (1 - wisp) ** 1.5
    ex = np.linspace(-1, 1, N, dtype=np.float32); ed = np.clip((1 - np.abs(ex)) / .12, 0, 1); rho = np.clip(S * 1.7, 0, 1) * body * ed[None, :, None] * ed[::-1].clip(0, 1)[:, None, None] ** (ex[:, None, None] > 0); rho = rho.astype(np.float32); del S, n1, n2, body
    K = .085
    def through(ax, rev):  # light comes in along ax; part goes straight, part wanders
        r = np.flip(rho, ax) if rev else rho; o = np.cumsum(r, ax, dtype=np.float32); o = np.flip(o, ax) if rev else o; q = zoom(gaussian_filter(o[::2, ::2, ::2], 3), 2, order=1); return .58 * np.exp(-K * .9 * o) + .30 * np.exp(-K * .28 * q) + .12 * np.exp(-K * .08 * q)
    front = np.flip(np.cumsum(np.flip(rho, 2), 2), 2); w = rho * K * 1.6 * np.exp(-K * 1.6 * (front - rho * .5)); al = 1 - np.exp(-K * 1.6 * rho.sum(2)); see = lambda L: (w * L).sum(2) / np.maximum(w.sum(2), 1e-4)
    P = [see(through(*q)) for q in ((1, False), (1, True), (0, True), (2, True), (2, False))]
    im = np.flipud(np.dstack([P[0], P[1], P[2], al, P[3], P[4]])); im = zoom(im, (512 / N, 512 / N, 1), order=1).clip(0, 1); m = gaussian_filter((im[..., 3] > .02).astype(np.float32), 9)[..., None]
    for c in (0, 1, 2, 4, 5): im[..., c] = np.where(im[..., 3] > .01, im[..., c], .8)
    r, c = divmod(i, 2); A[r * 512:r * 512 + 512, c * 512:c * 512 + 512] = im[..., :3]; B[r * 512:r * 512 + 512, c * 512:c * 512 + 512] = im[..., 3:]; print(i, float(al.max()), [round(float(p.mean()), 2) for p in P], flush=True)
s = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
Image.fromarray((s(A) * 255 + .5).astype(np.uint8)).save(D + '/l0_a.jpg', quality=88); Image.fromarray((B * 255 + .5).astype(np.uint8)).save(D + '/l0_b.jpg', quality=90, subsampling=0)
p = D + '/skies.json'; d = json.load(open(p)); d['layers'] = [{'id': 'clouds (our own, tools/clouds.py)', 'mean': [.5, .5, .5]}]; json.dump(d, open(p, 'w'), indent=1)
sky = np.array([.16, .22, .36]); lit = A[..., :1] * .5 * np.array([1.5, .9, .6]) + A[..., 2:] * np.array([.45, .5, .62]); Image.fromarray((s(np.clip(lit * B[..., :1] + sky * (1 - B[..., :1]), 0, 1)) * 255).astype(np.uint8)).save('/tmp/claude-0/s/822713017708/scratchpad/bt4/crop.png')
