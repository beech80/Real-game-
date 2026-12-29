# Clothes: the project's own garments, dyed by the recipe, with our folds. Slots are places on the garment's map: [x0, y0, x1, y1] from the top left.
import numpy as np, os
from PIL import Image, ImageFilter
from ras import raster, slope, noise
KIND = {'wool': 0., 'cotton': .25, 'knit': .5, 'silk': .75, 'velvet': 1.}
SLOTS = {'male_elegantsuit01': [('shirt', [.33, 0, .50, .11]), ('shirt', [.32, .10, .395, .47]), ('shirt', [.89, .39, .95, .47]), ('trousers', [0, .48, .73, 1])],
         'female_elegantsuit01': [('drop', [0, .15, .785, .535])],
         'male_casualsuit05': [('trousers', [0, .555, .60, 1]), ('shirt', [0, .11, .16, .22]), ('shirt', [.57, 0, .70, .31]), ('shirt', [.83, .24, .97, .56]), ('shirt', [.60, .555, .81, .63])],
         'male_casualsuit01': [('trousers', [.34, 0, .72, .48]), ('trousers', [.34, .48, .72, 1])]}
MAIN = {'male_elegantsuit01': 'jacket', 'female_elegantsuit01': 'blouse', 'male_casualsuit05': 'jacket', 'male_casualsuit01': 'shirt'}
def dress(g):
    R, mh, V, W, M, bi, BN, AT = (g[k] for k in ('R', 'mh', 'V', 'W', 'M', 'bi', 'BN', 'AT')); half = AT // 2; g['NRM'] = np.zeros((half, half, 2), np.float32); g['HGT'] = []; arr = lambda im: np.asarray(im.convert('RGB'), float) / 255
    for it, px in g['items']:
        n = it['item']; shoe = n.startswith('shoes'); rect = 'shoe' if shoe else 'cloth'; d = px.dir; f = lambda s: f'{d}/{n}_{s}.png'; size = 1024; im = arr(Image.open(f('diffuse')).convert('RGB').resize((size, size), Image.LANCZOS)); lum = im @ [.3, .6, .1]
        p, m = g['carried'](px); w = np.asarray(px.carry(W)); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
        if it.get('grow'): # a looser cut
            c = np.array([0, 0, 0.]); fn = np.cross(p[px.f[:, 1]] - p[px.f[:, 0]], p[px.f[:, 2]] - p[px.f[:, 0]]); nn = np.zeros_like(p)
            for k in range(4): np.add.at(nn, px.f[:, k], fn)
            p = p + g['norm'](nn) * it['grow'] * np.clip((g['Q']['nec'][1] - .08 - p[:, 1]) / .1, 0, 1)[:, None]
        if it.get('hang'): # loose cloth falls from the chest, it does not follow the body under it
            yn = g['Q']['nec'][1]; fr = (p[:, 2] < 0) & (np.abs(p[:, 0]) < .17); xs = np.linspace(-.17, .17, 18); ch = fr & (p[:, 1] > yn - .32) & (p[:, 1] < yn - .12); zb = np.array([p[ch & (np.abs(p[:, 0] - x) < .02), 2].min() if (ch & (np.abs(p[:, 0] - x) < .02)).any() else 0 for x in xs]); zb = np.minimum(zb, zb.min() * np.clip(1 - (np.abs(xs) / .19) ** 2.2, 0, 1) * .97); yb = p[ch, 1][p[ch, 2].argmin()]; d = np.clip((yb - p[:, 1]) / .30, 0, 1); up = np.clip((p[:, 1] - yb) / .13, 0, 1); want = np.interp(p[:, 0], xs, zb) * (1 - .22 * d) * (1 - .6 * up ** 1.3); arm = np.clip((.168 - np.abs(p[:, 0])) / .03, 0, 1); p[:, 2] = np.where(fr & (up < 1), p[:, 2] + (np.minimum(p[:, 2], want) - p[:, 2]) * it['hang'] * arm, p[:, 2])
        faces = np.ones(len(px.f), bool); ex = np.zeros(len(p)); out = im.copy(); slotmap = np.full((size, size), 0); names = ['main']
        if shoe:
            c = np.array(it.get('color', [.05, .04, .04])); out = np.clip(c * (lum / max(.02, np.median(lum[lum > .02])))[..., None] ** it.get('keep', .7), 0, 1); ex[:] = .1
        else:
            sm = names; main = MAIN.get(n, 'main'); names = [main]
            for nm, (x0, y0, x1, y1) in SLOTS.get(n, []):
                if nm not in names: names.append(nm)
                slotmap[int(y0 * size):int(y1 * size), int(x0 * size):int(x1 * size)] = names.index(nm)
            if n == 'male_elegantsuit01':
                k = slotmap == names.index('shirt'); tie = k & (lum < .56); yy, xx = np.mgrid[0:size, 0:size] / size; tie &= (xx > .355) & (xx < .425) & (yy > .075) & (yy < .19); names.append('tie'); slotmap[tie] = names.index('tie'); slotmap[k & ~tie & (lum < .35)] = 0
            uvc = px.uv[px.fu].mean(1); sx = np.clip((uvc[:, 0] * size).astype(int), 0, size - 1); sy = np.clip(((1 - uvc[:, 1]) * size).astype(int), 0, size - 1); fs = slotmap[sy, sx]
            if 'drop' in names: faces &= fs != names.index('drop')
            for nm in it.get('without', []): faces &= fs != names.index(nm)
            for i, nm in enumerate(names):
                c = it['dye'].get(nm, it['dye'].get(names[0])); k = slotmap == i
                if nm == 'drop' or not k.any(): continue
                kp = c.get('keep', .5); q = lum / max(.02, np.median(lum[k])); q = np.clip(q, .4, 1.8) ** kp; col = np.array(c['color']) * q[..., None]
                if c.get('stripe'):  # a woven stripe of our own
                    s, e, cc = c['stripe']; yy, xx = np.mgrid[0:size, 0:size]; col = col * 1.; z = (np.sin(xx * 6.283 / s) > e)[..., None]; col = np.where(z, np.array(cc) * q[..., None], col)
                out[k] = col[k]; ff = px.f[fs == i].reshape(-1); ex[ff] = KIND[c.get('cloth', 'wool')]
        for s_, chan in (('ao', 'ao'),):
            if os.path.exists(f(s_)): a = arr(Image.open(f(s_)).resize((size, size), Image.LANCZOS)).mean(2); out *= (1 - .55 * (1 - a))[..., None]
        g['paste'](rect, Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)))
        if os.path.exists(f('normal')):
            x, y, w_, h_ = [q // 2 for q in g['RECT'][rect]]; nm = np.asarray(Image.open(f('normal')).convert('RGB').resize((w_, h_), Image.LANCZOS), float) / 127.5 - 1; g['NRM'][y:y + h_, x:x + w_] = nm[..., :2] / np.maximum(nm[..., 2:3], .3) * it.get('folds', 1.)
        P_ = g['part'](n, 'leather' if shoe else 'cloth', p, px.f[faces], px.fu[faces], g['place'](rect, px.uv, (0, 0, 1, 1)), w, m * 0, it.get('tris', 360 if shoe else 2500), it.get('far', 90 if shoe else 900), ex); P_['two'] = 0 if shoe else 1
        if not shoe and not os.path.exists(f('normal')): g['HGT'].append((len(g['parts']) - 1, 'folds', it.get('folds', 1.)))
    sk = R.get('skirt')
    if sk:  # a proper long skirt out of the base mesh's own skirt guide, with folds that grow towards the hem
        b = g['B']; k = b.g == next(i for i, q in b.names.items() if q == 'helper-skirt'); F = b.f[k]; P = g['Pp'].copy(); ids = np.unique(F); hem, top = sk['hem'], P[ids, 1].max()
        lo = P[ids, 1].min(); y = P[:, 1]; t = np.clip((top - y) / (top - lo), 0, 1); y2 = top - t * (top - hem); a = np.arctan2(P[:, 0], -P[:, 2]); r = np.hypot(P[:, 0], P[:, 2]); f = sk.get('flare', .02); wv = np.sin(a * 11 + 1.3 * np.sin(a * 2 + 1)) + .5 * np.sin(a * 17 + 2); r2 = r * (1 - sk.get('slim', .0) * t) + f * t + wv * sk.get('pleat', .009) * t ** .8 + sk.get('ease', .006) - .024 * np.clip((y2 - sk.get('under', .80)) / .05, 0, 1)
        P2 = np.stack([np.sin(a) * r2, y2, -np.cos(a) * r2], 1); r_ = np.clip(P2[:, 0] / .2 + .5, 0, 1); r_ = r_ * r_ * (3 - 2 * r_); s = np.clip((.96 - y2) / .38, 0, 1); s = s * s * (3 - 2 * s) * .86; w = np.zeros((len(P2), len(BN))); w[:, bi['pel']] = 1 - s; w[:, bi['thR']] = s * r_; w[:, bi['thL']] = s * (1 - r_)
        u = np.stack([(a / (2 * np.pi) + .5), t], 1); fu = F.copy(); uv = np.concatenate([u, u + [1, 0]]); ua = u[F, 0]; wrap = (ua.max(1) - ua.min(1)) > .5; fu[wrap] = np.where(ua[wrap] < .5, F[wrap] + len(u), F[wrap]); x, y0, w_, h_ = g['RECT']['skirt']; uv = np.stack([(x + 2 + np.clip(uv[:, 0] / 1.06, 0, 1) * (w_ - 4)) / AT, (y0 + 2 + uv[:, 1] * (h_ - 4)) / AT], 1)
        c = np.array(sk['color']); rng = np.random.default_rng(3); im = np.ones((h_, w_, 3)) * c; yy = np.linspace(0, 1, h_)[:, None]; aa = (np.arange(w_) / w_ * 1.06 - .5) * 2 * np.pi; wv = np.sin(aa * 11 + 1.3 * np.sin(aa * 2 + 1)) + .5 * np.sin(aa * 17 + 2); im *= (1 + .16 * wv[None] * yy ** .7)[..., None]; im[-7:-5] *= .8
        g['atlas'].paste(Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)), (x, y0)); P_ = g['part']('skirt', 'cloth', P2, F, fu, uv, w, np.zeros((5, len(P2), 3)), sk.get('tris', 520), 260, np.full(len(P2), KIND[sk.get('cloth', 'wool')])); P_['two'] = 1; g['HGT'].append((len(g['parts']) - 1, 'folds', .5))
    ht = R.get('hat')
    if ht:  # a top hat: turned, brushed silk
        ey = g['ec']['R']; hd = g['Pp'][np.unique(g['F'][g['hf']])]; top = hd[:, 1].max(); y0 = ey[1] + ht.get('up', .055); sl = hd[(hd[:, 1] > y0 - .004) & (hd[:, 1] < y0 + .012)]; cz = (sl[:, 2].min() + sl[:, 2].max()) / 2; rx, rz = (sl[:, 0].max() - sl[:, 0].min()) / 2 + .009, (sl[:, 2].max() - sl[:, 2].min()) / 2 + .009; h = ht.get('tall', .135)
        prof = [(1.0, .006), (1.05, -.001), (1.30, -.002), (1.43, .004), (1.445, .008), (1.43, .0105), (1.28, .005), (1.04, .006), (1.015, .012), (1.0, .040), (.97, .075), (.985, .5 * h + .05), (1.035, h - .006), (1.02, h), (.9, h + .003), (0, h + .002)]; n = 28; vs, uv = [], []
        x_, y_, w_, h_ = g['RECT']['neck']; sw = (x_ + w_ - 60, y_ + 4, x_ + w_ - 4, y_ + 34); g['hatsw'] = (sw, tuple(int(c * 255) for c in ht['color']), tuple(int(c * 255) for c in ht.get('band', ht['color'])))
        for j, (r, y) in enumerate(prof):
            for i in range(n): a = i / n * 2 * np.pi; curl = .010 * np.sin(a) ** 2 * max(0, r - 1.1) / .33; vs.append((np.sin(a) * rx * r, y0 + y + curl, cz - np.cos(a) * rz * r)); band = 7.5 < j < 9.5; uv.append(((sw[0] + (48 if band else 14)) / AT, (sw[1] + 15) / AT))
        vs = np.array(vs); vs[:, 1] += (vs[:, 2] - cz) * ht.get('tilt', -.12); f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]; f = np.array(f); w = np.zeros((len(vs), len(BN))); w[:, bi['hea']] = 1; P_ = g['part']('hat', 'cloth', vs, f, f, np.array(uv), w, np.zeros((5, len(vs), 3)), 420, 120, np.full(len(vs), KIND['velvet'] if ht.get('cloth') == 'velvet' else KIND['silk'])); P_['two'] = 1
    if g['legs'].any():  # knitted stockings, closed
        x, y0, w_, h_ = g['RECT']['neck']; F = g['F'][g['legs']]; u = np.zeros((1, 2)); q = (x + w_ - 14) / AT, (y0 + h_ - 10) / AT; Image; g['stock'] = (x + w_ - 24, y0 + h_ - 20, x + w_, y0 + h_, tuple(int(c * 255) for c in R['stockings'])); g['part']('stockings', 'cloth', g['Pp'], F, np.zeros_like(F), np.array([q]), W, g['Mp'] * 0, 260, 110, np.full(len(V), KIND['cotton']))
def folds(p, amp):  # creases of heavy cloth, metres: across the inside of the elbow and knee, long and soft elsewhere
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); d = (ax - .165) * np.sin(.6632) + (1.375 - y) * np.cos(.6632); arm = np.clip((ax - .19) / .05, 0, 1) * (y > .85); leg = np.clip((.86 - y) / .08, 0, 1)
    n = noise(p * np.array([1, .45, 1]), 17, 1) - .5; n2 = noise(p, 38, 2) - .5; warp = n * 2.4 + n2 * .8; el = np.exp(-((d - .265) / .085) ** 2) * arm; cu = np.exp(-((d - .47) / .05) ** 2) * arm; sh = np.exp(-((d - .03) / .07) ** 2) * np.clip((ax - .12) / .05, 0, 1)
    h = el * .0026 * np.sin(d * 230 + warp * 5) + cu * .0012 * np.sin(d * 260 + warp * 4) + sh * .0016 * np.sin(d * 120 + x * 60 + warp * 4); kn = np.exp(-((y - .47) / .09) ** 2) * leg; an = np.exp(-((y - .13) / .07) ** 2) * leg; h = h + kn * .0020 * np.sin(y * 170 + warp * 5 + z * 40) + an * .0028 * np.sin(y * 150 + warp * 5)
    wa = np.exp(-((y - 1.10) / .07) ** 2) * (1 - arm) * (1 - leg); h = h + wa * .0014 * np.sin(y * 95 + ax * 110 + warp * 4) + (.0050 * n + .0014 * n2) * (1 + .6 * arm + .5 * leg); return h * amp
