# The face map: blood under the skin, brows, shaving, lips, years. Everything is placed by landmarks of this very face, in the rig's space (metres, face -z).
import numpy as np, os
from PIL import Image, ImageFilter
from ras import raster, slope, noise
def paint(g):
    R, mh, V, W, M, AT, sex, age, E = (g[k] for k in ('R', 'mh', 'V', 'W', 'M', 'AT', 'sex', 'age', 'E')); half = AT // 2; S = R.get('skin', {}); ec = g['ec']; hd = next(p for p in g['parts'] if p['name'] == 'head'); nk = next(p for p in g['parts'] if p['name'] == 'neck')
    P0 = g['Pp']; mag = lambda n, d='expression/units/' + g['eth'] + '/': np.linalg.norm(mh.target(d + n, len(V)), axis=1)
    lipw = np.zeros(len(V))
    for n in ('mouth-upperlip-volume-incr', 'mouth-lowerlip-volume-incr'): q = mag(n, 'mouth/'); lipw = np.maximum(lipw, q / max(q.max(), 1e-9))
    lipw = np.clip((lipw - .22) / .38, 0, 1); L = P0[lipw > .6]; mc = L.mean(0); mw = (L[:, 0].max() - L[:, 0].min()) / 2; vis = np.unique(g['F'][g['hf']]); q = P0[vis]; nose = q[np.argmin(q[:, 2])]; nw = mag('nose-left-dilatation'); nw[P0[:, 1] < mc[1]] = 0; wing = P0[np.argmax(nw)]; ey = (ec['R'] + ec['L']) / 2; ex_ = abs(ec['R'][0]); er = g['er']['R']
    g['LM'] = dict(mouth=mc, mw=mw, nose=nose, wing=wing, eye=ey, ex=ex_, er=er); print('landmarks mouth', mc.round(3), 'half width', round(mw, 3), 'nose', nose.round(3), 'eye', ey.round(3), round(ex_, 3))
    at = np.array(g['atlas'], np.float32) / 255; lin = lambda c: np.asarray(c, np.float32)
    # per vertex: lips, distance to hair, eye rim
    def vmap(p, per):  # raster the values of one part
        return raster(p['uv'], p['t'], per, AT)
    hair = R.get('hair'); sk = g['skull']
    def near(p, H):
        o = np.zeros(len(p))
        for i in range(0, len(p), 500): o[i:i + 500] = np.sqrt(((p[i:i + 500, None] - H[None]) ** 2).sum(2)).min(1)
        return o
    hp = hd['p']; hds = sk.over(hp, hair) if hair else np.full(len(hp), -1.); rim = np.minimum(near(hp, g['lmE']['R']), near(hp, g['lmE']['L']))
    m_, mask, core = vmap(hd, np.concatenate([hp, hd['n'], lipw[hd['src']][:, None], hds[:, None], rim[:, None]], 1)); pos, nrm, lip, hds_, rim_ = m_[..., :3], m_[..., 3:6], m_[..., 6], m_[..., 7], m_[..., 8]; x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; ax = np.abs(x); front = np.clip(-nrm[..., 2] * 3 + .4, 0, 1) * mask; col = at
    bl = lambda X, Y, sx, sy: np.exp(-((ax - X) / sx) ** 2 - ((y - Y) / sy) ** 2) * front; mul = lambda k, c: col * (1 + (np.array(c, np.float32) - 1) * k[..., None]); n1, n2, n3 = noise(pos, 60, 4), noise(pos, 190, 5), noise(pos, 520, 6)
    all_skin = np.zeros((AT, AT), bool)
    for r in ('head', 'hand', 'neck'): a, b, c, d = g['RECT'][r]; all_skin[b:b + d, a:a + c] = True
    # tone: pull the scan towards the recipe's colour, keep its own variation
    fsel = mask & (front > .8) & (ax < .05) & (y < ey[1] - .015) & (y > mc[1] + .02); mean = col[fsel].mean(0)
    if 'tone' in S: k = (lin(S['tone']) / mean) ** S.get('toneK', .85); col = np.where(all_skin[..., None], np.clip(col * k, 0, 1), col); mean = mean * k
    g['tone'] = mean; bloodk = S.get('blood', 1.); dark = mean.mean() < .4
    red = [1.10, .84, .82] if not dark else [1.08, .92, .90]
    nx, ny = abs(wing[0]), wing[1]; col = mul(bl(ex_ + .006, ny + .012, .021, .017) * .9 * bloodk, red); col = mul(bl(0, nose[1], .014, .013) * .9 * bloodk, red); col = mul(bl(nx + .002, ny, .006, .007) * .9 * bloodk, [1.05, .78, .76]); col = mul(bl(0, mc[1] - .030, .016, .009) * .5 * bloodk, red); ear = np.clip((ax - .066) / .012, 0, 1) * mask; col = mul(ear * .8 * bloodk, [1.10, .82, .80]); col = mul(bl(0, ey[1] + .05, .05, .02) * .5, [1.02, 1.01, .93])
    n0 = noise(pos, 26, 3); col = mul((n0 - .5) * mask * .9, [1.06, .97, .95]); col = mul((n1 - .5) * mask * .75, [1.09, .95, .93]); col = mul((n2 - .5) * mask * .5, [1.05, .93, .92]); col = mul(np.clip((noise(pos, 300, 8) - .74) * 6, 0, 1) * mask * (.12 + .25 * np.clip((age - 30) / 40, 0, 1)), [.90, .78, .74]); col = mul((n3 - .5) * front * .4, [.93, .90, .90])
    # the tired, thin skin round the eyes, darker towards the inner corner and in the socket
    col = mul(np.exp(-((ax - ex_ + .004) / .017) ** 2 - ((y - ey[1] + .011) / .0065) ** 2) * front * S.get('tired', .8) * .8, [.90, .82, .84]); col = mul(np.exp(-((ax - ex_ + .003) / .018) ** 2 - ((y - ey[1] - .012) / .006) ** 2) * front * .4, [.93, .84, .82]); col = mul(np.exp(-((ax - ex_ + .015) / .005) ** 2 - ((y - ey[1]) / .006) ** 2) * front * .7, [.95, .72, .70])
    rimk = np.clip(1 - (rim_ - .0006) / .0022, 0, 1) * mask; col = mul(rimk * S.get('rim', .85), S.get('rimCol', [.80, .58, .55]))
    h = np.zeros((AT, AT), np.float32)
    # lips
    lc = lin(S.get('lips', mean * [1.0, .72, .72])); lk = np.asarray(Image.fromarray((lip * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255; lum = (col @ np.array([.3, .6, .1], np.float32)); a = lk * S.get('lipK', .6); ref = np.median(lum[lip > .7]) if (lip > .7).any() else .5; col = col * (1 - a[..., None]) + a[..., None] * np.clip(lc * (lum / ref)[..., None], 0, 1); h += lk * np.sin(x * 2600 + n2 * 5) * .00005 * front
    # shaving shadow
    if S.get('beard', 0): b_ = np.clip((mc[1] + .022 - y + (ax / .06) ** 2 * .030) / .012, 0, 1) * np.clip((y - (mc[1] - .085)) / .03, 0, 1) * np.clip((-.0 - z + .02) / .05, 0, 1) * mask * (1 - lk) * (1 - bl(nx + .016, mc[1] + .018, .011, .013) * .6); spk = np.random.default_rng(9).random((AT, AT)).astype(np.float32); k = b_ * S['beard']; col = mul(k, [.80, .84, .90]); col = mul(k * (spk > .72), S.get('beardCol', [.62, .60, .62]))
    # years
    yr = S.get('lines', np.clip((age - 26) / 40, 0, 1)); L_ = []; w = lambda pts, d, wd: L_.append((np.array(pts, float), d, wd))
    X, Y = ex_, ey[1]; brow = Y + .024
    if yr > .02:
        for i, dy in enumerate((.022, .032, .043)): amp = (1, .8, .5)[i]; q = np.linspace(-.043, .043, 23); w([(a, brow + dy + .003 * np.cos(a * 38) - .0014 * i * np.sin(a * 55 + i) - 2.2 * a * a) for a in q], .00022 * yr * amp, .0011)  # brow lines
        for s in (1, -1):
            w([(s * .0062, brow - .007), (s * .0072, brow + .002), (s * .0060, brow + .011)], .0002 * yr, .0011)
            w([(s * (nx + .0035), ny + .004), (s * (nx + .0085), ny - .006), (s * (mw + .0095), mc[1] + .009), (s * (mw + .0115), mc[1] - .003)], .00034 * (.25 + yr), .0017)  # nose to mouth
            w([(s * (mw + .0025), mc[1] - .003), (s * (mw + .0045), mc[1] - .013), (s * (mw + .0030), mc[1] - .022)], .00026 * yr, .0014)
            w([(s * (X - .014), Y - .0095), (s * (X - .004), Y - .0150), (s * (X + .008), Y - .0142), (s * (X + .016), Y - .009)], .00024 * (.3 + yr), .0013)  # under the eye
            w([(s * (X - .012), Y - .0150), (s * (X), Y - .0215), (s * (X + .013), Y - .019)], .00018 * yr, .0016)
            for j, (dy, ln) in enumerate(((.0070, .012), (.0015, .014), (-.0045, .013), (-.0100, .010))): w([(s * (X + .0185), Y + dy * .6), (s * (X + .0185 + ln * .5), Y + dy * 1.15), (s * (X + .0185 + ln), Y + dy * 1.75)], .00020 * yr, .0009)  # laughter
    dk = np.zeros((AT, AT), np.float32)
    for pts, dep, wd in L_:
        d = np.full((AT, AT), 9., np.float32); T_ = np.zeros((AT, AT), np.float32); n = len(pts) - 1
        for i in range(n):
            a, b = pts[i], pts[i + 1]; ab = b - a; t = np.clip(((x - a[0]) * ab[0] + (y - a[1]) * ab[1]) / (ab @ ab + 1e-12), 0, 1); e = np.hypot(x - a[0] - ab[0] * t, y - a[1] - ab[1] * t); k = e < d; d[k] = e[k]; T_[k] = ((i + t) / n)[k]
        d = d + (n2 - .5) * .0009; tp = np.sin(np.pi * np.clip(T_, .02, .98)) ** .6; f = np.exp(-(d / wd) ** 2) * tp * front; h -= f * dep; dk = np.maximum(dk, f * min(1, dep / .00030)); h += np.exp(-((d - wd * 1.9) / (wd * 1.2)) ** 2) * tp * front * dep * .30
    col = mul(dk * .42, [.76, .60, .56])
    if yr > .3: spots = np.clip((noise(pos, 130, 11) - .68) * 8, 0, 1) * np.clip((noise(pos, 23, 12) - .45) * 5, 0, 1) * front; col = mul(spots * (yr - .2) * .6, [.78, .66, .56])
    if S.get('freckles'): sp = np.clip((noise(pos, 420, 13) - .66) * 12, 0, 1) * np.exp(-((ax - .026) / .024) ** 2 - ((y - ny - .016) / .016) ** 2) * front; col = mul(sp * S['freckles'], [.80, .62, .50])
    # brows: the project's strands, seen from the front, painted where they fall
    br = R.get('brows', {}); bx = mh.Proxy('eyebrows', br.get('style', 'eyebrow001')); bp = g['carried'](bx)[0]; g['browp'] = bp; bi_ = Image.open(next(os.path.join(bx.dir, f) for f in sorted(os.listdir(bx.dir)) if f.endswith('.png'))).convert('RGBA'); al = np.asarray(bi_, np.float32)[..., 3] / 255; BH, BW = al.shape
    sz = 1200; box = .15; to = lambda q: np.stack([q[:, 0] / box + .5, .5 - (q[:, 1] - Y) / box], 1); q4 = bx.f[:, 3] != bx.f[:, 0]; tr = np.concatenate([bx.f[:, :3], bx.f[q4][:, [0, 2, 3]]]); tu = np.concatenate([bx.fu[:, :3], bx.fu[q4][:, [0, 2, 3]]]); order = np.arange(len(tr) * 3).reshape(-1, 3); um, bm, _ = raster(to(bp)[tr.reshape(-1)], order, bx.uv[tu.reshape(-1)], sz, 0); bmap = np.where(bm, al[np.clip(((1 - um[..., 1]) * BH).astype(int), 0, BH - 1), np.clip((um[..., 0] * BW).astype(int), 0, BW - 1)], 0)
    bmap = np.asarray(Image.fromarray((bmap * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255; ix = np.clip(((x / box + .5) * sz).astype(int), 0, sz - 1); iy = np.clip(((.5 - (y - Y) / box) * sz).astype(int), 0, sz - 1); bk = np.where(mask & (front > .1) & (y > Y + .004), bmap[iy, ix], 0) * br.get('k', .9) * (.72 if br.get('cards', 54) else 1); bc = lin(br.get('color', [.15, .10, .07])); col = col * (1 - bk[..., None]) + bc * (.8 + .5 * n3[..., None]) * bk[..., None]; h += bk * .00012; print('brow texels', int((bk > .3).sum()))
    lum = col @ np.array([.3, .6, .1], np.float32); lm = float(np.median(lum[fsel])); reg = np.maximum(np.clip((y - Y - .034) / .008, 0, 1), np.clip((ax - .056) / .006, 0, 1) * np.clip((y - mc[1] + .012) / .01, 0, 1) * (1 - ear)) * mask; dk2 = reg * np.clip((.90 - lum / lm) / .2, 0, 1); dk2 = np.asarray(Image.fromarray((dk2 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255
    # hair roots: the scalp takes the colour of the hair, softly at the edge
    if hair is not None:
        hc = lin(R['hair']['color']); q = pos - sk.C; qr = np.linalg.norm(q, axis=2); off = qr - sk.R(q / np.maximum(qr, 1e-6)[..., None]); onear = np.clip((off - .003) / .004, 0, 1) * np.clip((ax - .05) / .01, 0, 1); ov = sk.over(pos, hair); so = hair.get('soft', .022); k = np.clip((ov + (n3 - .5) * .004 + (n2 - .5) * .008 - .003) / so, 0, 1) ** 1.3 * (1 - onear) * mask; col = col * (1 - dk2[..., None]) + (mean * (.93 + .14 * n3[..., None])) * dk2[..., None]; k = np.clip(k * (1.1 + .9 * (n3 - .5)), 0, 1) * R['hair'].get('roots', .8); col = col * (1 - k[..., None]) + hc * R['hair'].get('rootDark', .6) * (.7 + .6 * n3[..., None]) * k[..., None]; g['rootk'] = k
        pt_ = hair.get('partline', 0) * np.exp(-((x - hair.get('at', .034) * hair.get('side', 1)) / .0015) ** 2) * (z < sk.C[2] + .03) * (ov > .002); col = col * (1 - pt_[..., None]) + mean * np.array([.90, .82, .78]) * pt_[..., None]
        # the edge of the hair, painted hair by hair: streaks along the way it is combed, thinning out towards the face
        from hair import comb_at; zone = mask & (ov > -.014) & (ov < .030) & (onear < .5); p_ = pos[zone].astype(float); o_ = ov[zone] + (n1[zone] - .5) * .007; d_ = comb_at(sk, hair, p_, p_); v_ = sum(noise((p_ + d_ * (j * .0011)).astype(np.float32), 1500, 21) for j in range(-5, 6)); v_ = (v_ - v_.mean()) / v_.std(); D_ = np.clip((o_ + hair.get('feather', .0105)) / (hair.get('feather', .0105) + .010), 0, 1); st = np.clip((v_ - (2.3 - 4.6 * D_)) * .9, 0, 1) * np.clip(D_ * 4, 0, 1); st = np.maximum(st * .92, .42 * D_ ** 1.5) * R['hair'].get('roots', .8) ** .5; old = col[zone]; base = k[zone]; st = np.maximum(st - base * .8, 0); col[zone] = old * (1 - st[:, None]) + hc * R['hair'].get('rootDark', .6) * 1.1 * st[:, None]
    # hands: knuckles and nails keep the scan; warmer
    a, b, c, d = g['RECT']['hand']; hn = col[b:b + d, a:a + c]; hm = np.median(hn.reshape(-1, 3), 0); col[b:b + d, a:a + c] = np.clip(hn * (mean * np.array([1.0, .95, .93]) / hm) ** .7, 0, 1)
    X0, Y0 = a + 60, b + 20; col[Y0 - 9:Y0 + 9, X0 - 9:X0 + 9] = np.median(col[b + 40:b + 90, a + 80:a + 160].reshape(-1, 3), 0)  # the wrist takes the tone of the back of the hand
    if R.get('gloves'): hn = np.asarray(Image.fromarray((at[b:b + d, a:a + c] * 255).astype(np.uint8)).convert('L'), np.float32) / 255; col[b:b + d, a:a + c] = np.clip(np.array(R['gloves'], np.float32) * (hn / np.median(hn))[..., None] ** .5, 0, 1)
    col = np.where(all_skin[..., None], col, at); im = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)); g['atlas'].paste(im)
    if 'hatsw' in g: sw, c1, c2 = g['hatsw']; g['atlas'].paste(c1, sw); g['atlas'].paste(c2, (sw[2] - 24, sw[1], sw[2], sw[3]))
    for x0, y0, x1, y1, c in g.get('swatch', []): g['atlas'].paste(c, (x0, y0, x1, y1))
    if 'stock' in g: x0, y0, x1, y1, c = g['stock']; g['atlas'].paste(c, (x0, y0, x1, y1))
    # to the half-size relief map, with everything the clothes gave
    n = slope(pos, h); mm = mask; a, b, c, d = g['RECT']['head']; rm = np.zeros((AT, AT), bool); rm[b:b + d, a:a + c] = True; g['NRM'][rm & mm] = n[rm & mm]
    from wear import relief
    relief(g)
    np.save(g['OUT'] + '/nrm.npy', g['NRM'].astype(np.float32))
    # oil: nose, forehead, chin, lips shine; cheeks and neck less. (per vertex)
    for p in (hd, nk):
        q, sr = p['p'], p['src']; X_, Y_ = np.abs(q[:, 0]), q[:, 1]; b_ = lambda cx, cy, sx, sy: np.exp(-((X_ - cx) / sx) ** 2 - ((Y_ - cy) / sy) ** 2); oil = .30 + .40 * b_(0, nose[1] + .012, .013, .024) + .25 * b_(0, Y + .055, .035, .022) + .18 * b_(0, mc[1] - .03, .015, .010) + .15 * b_(X + .012, Y - .022, .014, .010); p['ex'] = np.clip(np.maximum(oil, lipw[sr] * .85), 0, 1)
    if hair is not None: hd['ex'] = hd['ex'] * (1 - .8 * np.clip(hds / .006, 0, 1))
