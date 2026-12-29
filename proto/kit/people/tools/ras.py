# Small software rasteriser: values at the corners of mapped triangles -> a map. Used for painting on the atlas, never for pictures of people.
import numpy as np
def raster(uv, tri, val, size, pad=6):  # uv in 0..1, v down; returns map (size,size,C) and mask, with a few pixels of bleed
    C = val.shape[1]; o = np.zeros((size, size, C), np.float32); m = np.zeros((size, size), bool); q = uv * size - .5
    for t in tri:
        a, b, c = q[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2; e = -.02; k = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not k.any(): continue
        o[Y[k], X[k]] = w0[k][:, None] * val[t[0]] + w1[k][:, None] * val[t[1]] + w2[k][:, None] * val[t[2]]; m[Y[k], X[k]] = True
    core = m.copy()
    for _ in range(pad):
        n = m.copy(); s = np.zeros_like(o); c_ = np.zeros((size, size), np.float32)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): mm = np.roll(m, (dy, dx), (0, 1)); s += np.roll(o, (dy, dx), (0, 1)) * mm[..., None]; c_ += mm
        k = ~m & (c_ > 0); o[k] = s[k] / c_[k][:, None]; n |= k; m = n
    return o, m, core
def slope(pos, h):  # tangent-space normal (x along u, y up the map) of a height in metres over a position map
    du = np.zeros_like(pos); dv = np.zeros_like(pos); du[:, 1:-1] = pos[:, 2:] - pos[:, :-2]; dv[1:-1] = pos[:-2] - pos[2:]; hu = np.zeros_like(h); hv = np.zeros_like(h); hu[:, 1:-1] = h[:, 2:] - h[:, :-2]; hv[1:-1] = h[:-2] - h[2:]
    lu = np.maximum(np.linalg.norm(du, axis=2), 1e-4); lv = np.maximum(np.linalg.norm(dv, axis=2), 1e-4); return np.stack([np.clip(-hu / lu, -1.5, 1.5), np.clip(-hv / lv, -1.5, 1.5)], 2)
_R = [np.linalg.qr(np.random.default_rng(90 + k).normal(size=(3, 3)))[0] for k in range(3)]
def noise(p, f, seed=0):  # smooth noise in space, 0..1: three turned lattices, so that spots are round and never square
    o = sum(_one(p @ R.astype(np.float32), f * k, seed * 3 + i) - .5 for i, (R, k) in enumerate(zip(_R, (1, 1.13, .89)))); return np.clip(o * .60 + .5, 0, 1)
def _one(p, f, seed):
    r = np.random.default_rng(seed); G = r.random((32, 32, 32)).astype(np.float32); q = p * f + 100; i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): o = o + G[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32] * (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
    return o
