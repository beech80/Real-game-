"""Bake HELIOCLAST's two tiling surface texture sets (original, procedural). python3 tools/textures.py -> assets/*.jpg
hull_n / armor_n: R,G = tangent normal xy, B = emissive window mask.  hull_m / armor_m: R = cavity/AO*grime, G = roughness, B = panel tint."""
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path
OUT = Path(__file__).resolve().parent.parent / 'assets'
def noise(n, beta, seed):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n)))
    k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.fftfreq(n)[None]) * n; k[0, 0] = 1
    x = np.real(np.fft.ifft2(f / k ** beta)); x -= x.min(); return x / x.max()
def eq(x): return (np.argsort(np.argsort(x.ravel())) / x.size).reshape(x.shape)
def split(r, x, y, w, h, mn, out, p=1.0):
    if (w <= mn * 2 and h <= mn * 2) or r.random() > p: out.append((x, y, w, h)); return
    if (w > h and w > mn * 2) or h <= mn * 2:
        c = int(round(w * r.uniform(.3, .7) / 8) * 8); split(r, x, y, c, h, mn, out, p * .9); split(r, x + c, y, w - c, h, mn, out, p * .9)
    else:
        c = int(round(h * r.uniform(.3, .7) / 8) * 8); split(r, x, y, w, c, mn, out, p * .9); split(r, x, y + c, w, h - c, mn, out, p * .9)
def bake(name, n, mn, seed, gap, lights, wear, strength):
    r = np.random.default_rng(seed); H = np.zeros((n, n)); tint = np.zeros((n, n)); rough = np.zeros((n, n)); em = np.zeros((n, n))
    cells = []; split(r, 0, 0, n, n, mn, cells)
    def rect(a, x, y, w, h, v, add=False):
        if w > 0 and h > 0: a[y:y+h, x:x+w] = a[y:y+h, x:x+w] + v if add else v
    for x, y, w, h in cells:
        lv = r.choice([0, 0, .35, .7, -.5]) + r.uniform(-.08, .08); rect(H, x, y, w, h, lv)
        rect(tint, x, y, w, h, r.uniform(.25, .75) if r.random() > .12 else r.uniform(.85, 1)); rect(rough, x, y, w, h, r.uniform(-.12, .12))
        for d in range(gap): # groove round each panel
            for a in ((x+d, y, 1, h), (x+w-1-d, y, 1, h), (x, y+d, w, 1), (x, y+h-1-d, w, 1)): rect(H, *a, lv - 1.6 + d * .35)
        k = r.random(); m = gap + 6
        if min(w, h) > 40 and k < .5: # bolts
            st = r.choice([14, 20, 28])
            pts = [(px, py) for px in range(x+m+4, x+w-m-3, st) for py in (y+m+3, y+h-m-4)] + [(px, py) for py in range(y+m+3+st, y+h-m-3, st) for px in (x+m+4, x+w-m-4)]
            for px, py in pts:
                yy, xx = np.ogrid[-4:5, -4:5]; b = np.clip(3.6 - np.hypot(xx, yy), 0, 1.4); s = H[py-4:py+5, px-4:px+5]
                if s.shape == (9, 9): s += b * .6
        if min(w, h) > 60 and .35 < k < .62: # louvre vents
            vx, vy, vw, vh = x + w//5, y + h//4, w*3//5, h//2; rect(H, vx, vy, vw, vh, lv - 1.4)
            for i in range(vy + 3, vy + vh - 5, 10): rect(H, vx + 3, i, vw - 6, 6, lv - .1)
        elif min(w, h) > 56 and k > .72: # raised or recessed plate with chamfer
            q = r.integers(10, 18); s = r.choice([-1, 1])
            for d in range(5): rect(H, x+q+d, y+q+d, w-2*(q+d), h-2*(q+d), lv + s * .22 * (d + 1))
            if k > .86: # sub greebles
                for _ in range(r.integers(2, 6)):
                    gw, gh = r.integers(8, 30, 2); gx = r.integers(x+q+6, max(x+q+7, x+w-q-gw-6)); gy = r.integers(y+q+6, max(y+q+7, y+h-q-gh-6)); rect(H, gx, gy, min(gw, x+w-q-6-gx), min(gh, y+h-q-6-gy), r.uniform(.5, 1.6))
        if lights and min(w, h) > 34 and r.random() < .16: # rows of tiny windows: they give the hull its scale
            ly = y + r.integers(gap+8, h - gap - 10)
            for lx in range(x + gap + 10, x + w - gap - 10, 12):
                if r.random() < .72: rect(em, lx, ly, 6, 3, r.uniform(.5, 1)); rect(H, lx-1, ly-1, 8, 5, lv - .5)
    im = lambda a, s: np.asarray(Image.fromarray(np.pad(a, 16, 'wrap').astype('f4')).filter(ImageFilter.GaussianBlur(s)))[16:-16, 16:-16]
    pad = lambda a, s: np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(n)[:, None] ** 2 + np.fft.fftfreq(n)[None] ** 2))))
    Hs = pad(H, .8); fine = noise(n, .7, seed + 1); big = eq(noise(n, 1.5, seed + 2)); mid = eq(noise(n, 1.1, seed + 3))
    scr = eq(pad(np.random.default_rng(seed+4).standard_normal((n, n)), .6)); streak = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * np.exp(-2*np.pi**2*(np.fft.fftfreq(n)[:, None]**2*40**2 + np.fft.fftfreq(n)[None]**2*1.2**2)))); streak = eq(streak)
    T = Hs + fine * .5 + (mid - .5) * .12
    gx = (np.roll(T, -1, 1) - np.roll(T, 1, 1)) * strength; gy = (np.roll(T, -1, 0) - np.roll(T, 1, 0)) * strength
    l = np.sqrt(gx * gx + gy * gy + 1); nx, ny = -gx / l, gy / l
    cav = np.clip(1 + (Hs - pad(H, 7)) * .55, .15, 1.15); cav = np.clip(cav * (.62 + .45 * np.clip(big * .5 + mid * .3 + streak * .35, 0, 1)), 0, 1)
    ro = np.clip(.5 + pad(rough, 1) + (streak - .5) * .22 + (big - .5) * .26 + (1 - cav) * .2 - (scr > 1 - wear) * .15, .05, 1)
    ti = np.clip(pad(tint, .7) * .75 + mid * .25, 0, 1)
    s = lambda a: (np.clip(a, 0, 1) * 255).astype('u1')
    Image.fromarray(np.dstack([s(nx * .5 + .5), s(ny * .5 + .5), s(pad(em, .6))])).save(OUT / f'{name}_n.jpg', quality=88, subsampling=0)
    Image.fromarray(np.dstack([s(cav), s(ro), s(ti)])).save(OUT / f'{name}_m.jpg', quality=84, subsampling=0)
    print(name, len(cells), 'panels')
bake('hull', 1024, 44, 7, 3, True, .03, .9)
bake('armor', 512, 92, 21, 2, False, .05, .55)
