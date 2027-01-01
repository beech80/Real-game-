# Step 1 of 3: recipe -> fitted, dressed, posed body parts and the colour map.  python3 -I make.py <recipe.json> <work dir>
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageFilter
import mh
R = json.load(open(sys.argv[1])); OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(R.get('seed', 1))
B = mh.base(); N = len(B.v); norm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def mix_tex(im, k): return np.asarray(im, float) * k

# ---------------- the body: big sliders first (sex, age, build, height, ancestry), then the invented face
sex, age, mus, wei, hei = R.get('male', 1.), R.get('age', 30), R.get('muscle', .5), R.get('weight', .5), R.get('height', .5)
anc = R.get('ancestry', {'caucasian': 1}); t = sum(anc.values()); anc = {k: x / t for k, x in anc.items()}
if age < 13: raise SystemExit('children need their own recipe rules (full everyday clothes, nothing else): not built yet')
old = np.clip((age - 25) / 65, 0, 1); A = {'young': 1 - old, 'old': old}; S = {'male': sex, 'female': 1 - sex}
tri = lambda x, w: {'min' + w: max(0, 1 - 2 * x), 'average' + w: 1 - abs(2 * x - 1), 'max' + w: max(0, 2 * x - 1)}
V = B.v.copy()
def add(rel, k):
    global V
    if k > 1e-4: V = V + k * mh.target(rel, N)
for s, ks in S.items():
    for a, ka in A.items():
        for e, ke in anc.items(): add(f'macrodetails/{e}-{s}-{a}', ks * ka * ke)
        for m, km in tri(mus, 'muscle').items():
            for w, kw in tri(wei, 'weight').items():
                k = ks * ka * km * kw
                if k > 1e-4:
                    add(f'macrodetails/universal-{s}-{a}-{m}-{w}', k)
                    for h, kh in {'minheight': max(0, 1 - 2 * hei), 'maxheight': max(0, 2 * hei - 1)}.items():
                        if mh.has(f'macrodetails/height/{s}-{a}-{m}-{w}-{h}'): add(f'macrodetails/height/{s}-{a}-{m}-{w}-{h}', k * kh)
                    if mh.has(f'macrodetails/proportions/{s}-{a}-{m}-{w}-idealproportions'): add(f'macrodetails/proportions/{s}-{a}-{m}-{w}-idealproportions', k * R.get('proportion', .5))
for k, x in R.get('face', {}).items():  # "nose/nose-hump": .4 means -incr, -.4 means -decr; l- and r- are done together; a full name is used as it stands
    d, n = k.split('/'); alt = {'incr': 'decr', 'up': 'down', 'out': 'in', 'convex': 'concave', 'forward': 'backward'}; done = 0
    for side in (['l-', 'r-'] if d in ('eyes', 'cheek', 'ears') and n[:2] not in ('l-', 'r-') else ['']):
        if mh.has(f'{d}/{side}{n}'): add(f'{d}/{side}{n}', abs(x)); done = 1; continue
        for p, q in alt.items():
            if mh.has(f'{d}/{side}{n}-{p}') and mh.has(f'{d}/{side}{n}-{q}'): add(f'{d}/{side}{n}-{p if x > 0 else q}', abs(x)); done = 1; break
    if not done: raise SystemExit('no such face slider: ' + k)
mh.note('targets/macrodetails + targets/{head,face parts}', 'clone')
# expression units, as offsets: the five shapes that make a face live
sk = json.load(open(mh.CLONE + '/rigs/default.mhskel')); wt0 = json.load(open(mh.CLONE + '/rigs/default_weights.mhw'))['weights']; kids = {'jaw'}
for _ in range(8): kids |= {b for b, q in sk['bones'].items() if q['parent'] in kids}
eth = max(anc, key=anc.get); E = lambda n: mh.target(f'expression/units/{eth}/{n}', N); mh.note('targets/expression/units', 'clone')
jawb = [b for b in wt0 if b in kids]; jw = np.zeros(N)
for b in jawb: a = np.array(wt0[b]); jw[a[:, 0].astype(int)] += a[:, 1]
tot = np.zeros(N)
for b, L in wt0.items():
    a = np.array(L)
    if len(a): tot[a[:, 0].astype(int)] += a[:, 1]
jw = jw / np.maximum(tot, 1e-6); jp = V[sk['joints']['jaw____head']].mean(0); an = np.radians(R.get('jaw', 9.)); d = V - jp; jaw = np.stack([d[:, 0] * 0, d[:, 1] * (np.cos(an) - 1) - d[:, 2] * np.sin(an), d[:, 1] * np.sin(an) + d[:, 2] * (np.cos(an) - 1)], 1) * jw[:, None]  # the jaw turns in its joint, as it does in life
MORPH = {'blink': E('eye-left-closure') + E('eye-right-closure'), 'open': jaw + .10 * E('mouth-open'), 'oo': .55 * E('mouth-pursing') + .25 * E('mouth-protusion') , 'smile': .55 * E('mouth-corner-puller') + .12 * E('eye-left-slit') + .12 * E('eye-right-slit'), 'brow': .55 * E('eyebrows-left-inner-up') + .55 * E('eyebrows-right-inner-up') + .35 * E('eyebrows-left-up') + .35 * E('eyebrows-right-up')}
for k, x in R.get('rest', {}).items(): V = V + x * MORPH[k]  # a little of a shape for ever: a face at rest is never neutral
M = np.stack(list(MORPH.values()))

# ---------------- bones: 163 of the source folded into the game's 17, two eyes and four finger joints
RIG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rigs', R.get('rig', 'accomplice') + '.json')))
BN = ['pel', 'spi', 'che', 'nec', 'hea', 'uaR', 'faR', 'haR', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'thL', 'shL', 'ftL', 'eyR', 'eyL', 'f1R', 'f2R', 'f1L', 'f2L']; bi = {k: i for i, k in enumerate(BN)}
def fold(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; r = n.split('.')[0]
    if r.startswith(('root', 'pelvis', 'spine05')): return 'pel'
    if r.startswith(('spine04', 'spine03')): return 'spi'
    if r.startswith(('spine', 'clavicle', 'shoulder', 'breast')): return 'che'
    if r.startswith(('neck01', 'neck02')): return 'nec'
    if r.startswith('upperarm'): return 'ua' + s
    if r.startswith('lowerarm'): return 'fa' + s
    if r.startswith('finger1') or r.startswith(('wrist', 'metacarpal')): return 'ha' + s
    if r.startswith('finger'): return ('f1' if r.endswith('-1') else 'f2') + s
    if r.startswith('upperleg'): return 'th' + s
    if r.startswith('lowerleg'): return 'sh' + s
    if r.startswith(('foot', 'toe')): return 'ft' + s
    return 'hea'
sk = json.load(open(mh.CLONE + '/rigs/default.mhskel')); wt = json.load(open(mh.CLONE + '/rigs/default_weights.mhw'))['weights']; mh.note('rigs/default (skeleton and weights)', 'clone')
W = np.zeros((N, len(BN)))
for b, L in wt.items():
    a = np.array(L); W[a[:, 0].astype(int), bi[fold(b)]] += a[:, 1]
s = W.sum(1); W[s < 1e-6, bi['hea']] = 1; W /= W.sum(1, keepdims=True)
J = {k: V[i].mean(0) for k, i in sk['joints'].items()}; jh = lambda b: J[b + '____head']
# to the game's space: metres, faces -z, right hand at +x, soles at 0
sole = V[B.f[B.g == 0]].reshape(-1, 3)[:, 1].min(); G = lambda p: (np.asarray(p) - [0, sole, 0]) * [-.1, .1, -.1]; Gd = lambda d: d * np.array([-.1, .1, -.1])
P = G(V); JG = {k: G(p) for k, p in J.items()}; jg = lambda b: JG[b + '____head']; MG = Gd(M)
print('height', round(P[B.f[B.g == 0]].reshape(-1, 3)[:, 1].max(), 3), 'eyes', round(jg('eye.L')[1], 3), 'shoulder', jg('upperarm01.R').round(3), 'hip', jg('upperleg01.R').round(3), 'knee', jg('lowerleg01.R').round(3))
def frame(d, side):  # columns: across, along, third
    y = norm(np.asarray(d, float)); x = np.array(side, float); x = norm(x - y * x.dot(y)); return np.stack([x, y, np.cross(x, y)], 1)
T_ = {}; Q = RIG['rest']; LEG = RIG.get('legOut', .015)
def aff(src0, src1, dst0, dst1, sideA, sideB, stretch=True):
    a, b = frame(src1 - src0, sideA), frame(np.subtract(dst1, dst0), sideB); k = np.linalg.norm(np.subtract(dst1, dst0)) / np.linalg.norm(src1 - src0) if stretch else 1.
    A_ = b @ np.diag([1, k, 1]) @ a.T; return A_, np.asarray(dst0) - A_ @ src0, k
shift = lambda s0, d0, m=None: ((np.eye(3) if m is None else m), np.asarray(d0) - (np.eye(3) if m is None else m) @ s0, 1.)
hy = jg('head'); hipM = (jg('upperleg01.R') + jg('upperleg01.L')) / 2; shM = (jg('upperarm01.R') + jg('upperarm01.L')) / 2; T_['hea'] = shift(hy, (np.add(Q['uaR'], Q['uaL']) / 2) + (hy - shM) + [0, R.get('neck', 0.), 0]); T_['eyR'] = T_['eyL'] = T_['hea']  # the head sits on the shoulders as it did in the source; the rig nods it from its own joint
ks = (Q['uaR'][1] - Q['thR'][1]) / (shM[1] - hipM[1]); wide = jg('upperarm01.R')[0]; ARM = float(np.clip(wide - Q['uaR'][0], -.01, .03)) + R.get('shoulders', 0); kx = (Q['uaR'][0] + ARM) / wide; ty = np.diag([1, ks, 1]); tc = np.diag([kx ** .5, ks, 1])
off = np.array([0, Q['thR'][1], 0]) - ty @ np.array([0, hipM[1], hipM[2] * .6]); T_['pel'] = (ty, off, ks); T_['spi'] = (ty, off, ks); T_['che'] = (tc, off * [1, 1, 1], ks)
nT = T_['hea'][1]; T_['nec'] = (np.eye(3), nT, 1.)  # the neck goes with the head and blends into the chest
report = {'trunk': ks, 'shoulders': kx}
for s, sg in (('R', 1), ('L', -1)):
    sh, el, wr = jg('upperarm01.' + s), jg('lowerarm01.' + s), jg('wrist.' + s); a, b, c = (np.add(Q[k + s], [sg * ARM, 0, 0]) for k in ('ua', 'fa', 'ha'))  # broad shoulders stay broad: the arm hangs a little outside its joint
    nrm = norm(np.cross(el - sh, wr - el)); side = norm(np.cross(nrm, el - sh)); down = norm(np.subtract(b, a)); fw = np.array([0, 0, -1.])  # the elbow folds forward: the bend plane of the source becomes the plane through the arm and the front
    T_['ua' + s] = aff(sh, el, a, b, nrm, np.cross(down, fw) ); report['upper arm ' + s] = T_['ua' + s][2]
    T_['fa' + s] = aff(el, wr, b, c, nrm, np.cross(down, fw)); report['fore arm ' + s] = T_['fa' + s][2]
    f2, f5, f3 = jg('finger2-1.' + s), jg('finger5-1.' + s), jg('finger3-1.' + s); hd = f3 - wr; acr = f2 - f5  # palms look at the thigh, thumbs forward, hands a little bent
    hdir = norm(down + np.array([-sg * .10, 0, -.10])); T_['ha' + s] = aff(wr, f3, c, np.asarray(c) + hdir * np.linalg.norm(hd), acr, fw + np.array([-sg * .25, 0, 0]), False)
    A3, t3, _ = T_['ha' + s]; ax = norm(A3 @ acr) * (1 if True else -1); rot = lambda ax, an: (lambda K: np.eye(3) + np.sin(an) * K + (1 - np.cos(an)) * K @ K)(np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]))
    palm = np.cross(hdir, ax); inward = np.array([-sg, 0, 0]); sgn = 1 if (rot(ax, .3) @ hdir).dot(inward) > hdir.dot(inward) else -1; c1, c2 = R.get('fingers', [.30, .42]); k1 = A3 @ ((f2 + f5) / 2) + t3; r1 = rot(ax, sgn * c1); T_['f1' + s] = (r1 @ A3, r1 @ (t3 - k1) + k1, 1.)
    m2 = (jg('finger2-2.' + s) + jg('finger3-2.' + s) + jg('finger4-2.' + s)) / 3; A1, t1, _ = T_['f1' + s]; k2 = A1 @ m2 + t1; r2 = rot(ax, sgn * c2); T_['f2' + s] = (r2 @ A1, r2 @ (t1 - k2) + k2, 1.); RIG.setdefault('fingers', {})[s] = {'k1': k1.tolist(), 'k2': k2.tolist(), 'ax': (ax * sgn).tolist()}
    h, k, n = jg('upperleg01.' + s), jg('lowerleg01.' + s), jg('foot.' + s); o = np.array([sg * LEG, 0, 0]); x1 = np.array([1., 0, 0])
    T_['th' + s] = aff(h, k, np.add(Q['th' + s], o), np.add(Q['sh' + s], o), x1, x1); T_['sh' + s] = aff(k, n, np.add(Q['sh' + s], o), np.add(Q['ft' + s], o), x1, x1); report['thigh ' + s], report['shin ' + s] = T_['th' + s][2], T_['sh' + s][2]
    tn = jg('toe2-1.' + s) - n; yaw = np.arctan2(tn[0], -tn[2]); want = sg * .06; an = -(want - yaw); r = np.array([[np.cos(an), 0, np.sin(an)], [0, 1, 0], [-np.sin(an), 0, np.cos(an)]]); tt = np.add(Q['ft' + s], o); T_['ft' + s] = (r, np.array([tt[0], 0, tt[2]]) - r @ np.array([n[0], 0, n[2]]), 1.)
print('stretch', {k: round(float(x), 2) for k, x in report.items()})
At = np.stack([T_[b][0] for b in BN]); Tt = np.stack([T_[b][1] for b in BN])
def pose(p, w, d=None):  # to the rig's rest pose; d: morph offsets turned the same way
    a = np.einsum('vb,bij->vij', w, At); q = np.einsum('vij,vj->vi', a, p) + w @ Tt
    return q if d is None else (q, np.einsum('vij,mvj->mvi', a, d))

# ---------------- parts.  Every part: vertices, atlas uv, faces, weights, morphs, material
from layout import A0, LA, LB, SA, SB
AT = 1024; RECT = A0  # x, y, w, h from the top left
parts, atlas = [], Image.new('RGB', (AT, AT), (90, 70, 60))
def place(rect, uv, box):  # box: the used part of the source map, u0 v0 u1 v1 (v up)
    x, y, w, h = RECT[rect]; u = (uv - [box[0], box[1]]) / [box[2] - box[0], box[3] - box[1]]; u = np.clip(u, 0, 1); return np.stack([(x + 1 + u[:, 0] * (w - 2)) / AT, (y + 1 + (1 - u[:, 1]) * (h - 2)) / AT], 1)
def paste(rect, im, box=(0, 0, 1, 1)): x, y, w, h = RECT[rect]; W_, H_ = im.size; atlas.paste(im.convert('RGB').crop((int(box[0] * W_), int((1 - box[3]) * H_), int(box[2] * W_), int((1 - box[1]) * H_))).resize((w, h), Image.LANCZOS), (x, y))
SMOOTH = [None]
def part(name, mat, p, f, fu, uv, w, m, near, far, extra=None, raw=None):  # splits vertices where the map has a seam
    tris, tuv = [], []
    for a, b in ((0, 1, 2), (0, 2, 3)), : pass
    f, fu = np.asarray(f), np.asarray(fu); q = f[:, 3] != f[:, 0]; tris = np.concatenate([f[:, [0, 1, 2]], f[q][:, [0, 2, 3]]]); tuv = np.concatenate([fu[:, [0, 1, 2]], fu[q][:, [0, 2, 3]]])
    nv = np.zeros_like(p); fn = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    key = np.unique(np.round(p, 6), axis=0, return_inverse=True)[1].reshape(-1); acc = np.zeros((key.max() + 1, 3))
    for c in range(3): np.add.at(acc, key[tris[:, c]], fn)
    nv = norm(acc[key]) if SMOOTH[0] is None or p is not Pp else SMOOTH[0]; tg = np.zeros((len(p), 3))
    uvd = uv[tuv]; e1, e2 = p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]]; a1, a2 = uvd[:, 1] - uvd[:, 0], uvd[:, 2] - uvd[:, 0]; dt = a1[:, 0] * a2[:, 1] - a2[:, 0] * a1[:, 1]; gg = (e2 * a1[:, :1] - e1 * a2[:, :1]) * np.sign(dt)[:, None]
    for c in range(3): np.add.at(tg, tris[:, c], gg)
    pair = np.stack([tris.reshape(-1), tuv.reshape(-1)], 1); un, inv = np.unique(pair, axis=0, return_inverse=True); i = un[:, 0]
    parts.append(dict(name=name, mat=mat, p=p[i], n=nv[i], tg=norm(tg[i]), uv=uv[un[:, 1]], w=w[i], m=m[:, i], t=inv.reshape(-1, 3), near=near, far=far, ex=np.zeros(len(i)) if extra is None else extra[i], src=i)); return parts[-1]
rgb = lambda c: np.array(c, float)
def tint(im, col, k=1., keep=.0):  # cloth: our own colour (sRGB 0..1), the scan's light and dark
    a = np.asarray(im.convert('RGB'), float) / 255; return a

# ---- skin map: one of the project's own six young skins (named in its sources); years are painted on by us
SK = {('caucasian', 1): 'young_caucasian_male', ('caucasian', 0): 'young_caucasian_female', ('african', 1): 'young_african_male', ('african', 0): 'young_african_female', ('asian', 1): 'young_asian_male', ('asian', 0): 'young_asian_female'}
def skinfile(a):
    n = SK[(a, int(sex > .5))]; d = f'{mh.D111}/skins/{n}'; mh.note('skins/' + n, 'pack')
    return Image.open(os.path.join(d, next(l.split()[1] for l in open(f'{d}/{n}.mhmat') if l.startswith('diffuseTexture')))).convert('RGB')
sim = None
for a, k in anc.items():
    x = np.asarray(skinfile(a), float); sim = x * k if sim is None else sim + x * k
skin = Image.fromarray(np.clip(sim, 0, 255).astype(np.uint8))
face_f = B.g == 0; F, FU = B.f[face_f], B.fu[face_f]; cen = V[F].mean(1); uvc = B.uv[FU].mean(1)
isl = np.where((uvc[:, 0] > .635) & (uvc[:, 1] > .145), 'head', np.where((uvc[:, 1] < .199) & (uvc[:, 0] > .355) & (uvc[:, 0] < .75), 'hand', np.where((uvc[:, 0] > .755) & (uvc[:, 1] < .14), 'mouth', np.where((uvc[:, 0] < .16) & (uvc[:, 1] > .54) & (uvc[:, 1] < .64), 'socket', np.where((uvc[:, 0] < .37) & (uvc[:, 1] < .172), 'foot', 'body')))))
# clothes: the body under them is cut out of the model
gone = np.zeros(N, bool); items = []
for it in R['wear']:
    px = mh.Proxy('clothes', it['item'], it.get('file')); gone[[i for i in px.dele if i < N]] = True; items.append((it, px))
covered = gone[F].all(1); neck_y = jg('neck01')[1]; Pm = P[F].mean(1); isl[(isl == 'hand') & (Pm[:, 1] < .5)] = 'body';  # a strip of the ankle shares the map of the hand
wr_ = {s: jg('wrist.' + s) for s in 'RL'}
is_neck = (isl == 'body') & (Pm[:, 1] > neck_y - .075) & (np.abs(Pm[:, 0]) < .115); keep = ~covered & ((isl == 'head') | (isl == 'hand') | (isl == 'mouth') | (isl == 'socket') | is_neck)
wrist = ~covered & (isl == 'body') & (np.abs(Pm[:, 0]) > abs(wr_['R'][0]) - .05) & (Pm[:, 1] > .5) & ((W[F][:, :, [bi['haR'], bi['haL']]].sum((1, 2)) / 4) > .3)
legs = np.zeros(len(F), bool)
if R.get('stockings'): legs = ~covered & (isl == 'body') & (Pm[:, 1] < R['skirt']['hem'] + .11)
left = ~covered & ~keep & ~wrist & ~legs & (isl != 'foot'); print('body faces cut', int(len(F) - keep.sum() - wrist.sum() - legs.sum()), 'of', len(F), '; not covered but dropped', int(left.sum()))
Pp, Mp = pose(P, W, MG)
for s, sg in (('R', 1), ('L', -1)):  # a resting thumb lies along the hand, it does not reach for the fingers
    tw = np.zeros(N)
    for b in ('finger1-1.', 'finger1-2.', 'finger1-3.'): a = np.array(wt[b + s]); tw[a[:, 0].astype(int)] += a[:, 1]
    A3, t3, _ = T_['ha' + s]; o_, e_ = (A3 @ jg(k + s) + t3 for k in ('finger1-1.', 'finger1-3.')); hd_ = norm(A3 @ (jg('finger3-1.' + s) - jg('wrist.' + s))); d_ = norm(e_ - o_); ax_ = np.cross(d_, hd_); an = np.arcsin(np.clip(np.linalg.norm(ax_), 0, 1)); K_ = norm(ax_); K_ = np.array([[0, -K_[2], K_[1]], [K_[2], 0, -K_[0]], [-K_[1], K_[0], 0]]); q_ = an * R.get('thumb', .55); Rt = np.eye(3) + np.sin(q_) * K_ + (1 - np.cos(q_)) * K_ @ K_; print('thumb stood off', round(float(np.degrees(an))), 'deg'); tw = np.clip(tw, 0, 1)[:, None]; Pp = Pp + tw * ((Pp - o_) @ Rt.T + o_ - Pp)
Z0 = np.zeros((5, 1, 3))
HB = (.641, .149, .994, .818)  # the face gets the pixels, the scalp (under the hair) is squeezed
KU, TU, KV, TV = [.641, .772, .962, .994], [0, .15, .975, 1], [.149, .285, .675, .818], [0, .15, .85, 1]
def place_head(uv): x, y, w, h = RECT['head']; a, b = np.interp(uv[:, 0], KU, TU), np.interp(uv[:, 1], KV, TV); return np.stack([(x + 1 + a * (w - 2)) / AT, (y + 1 + (1 - b) * (h - 2)) / AT], 1)
def paste_head(im):
    x, y, w, h = RECT['head']; big = im.resize((im.size[0], im.size[1])); a = np.asarray(big, np.float32); H_, W_ = a.shape[:2]; k = 2; uu = np.interp((np.arange(w * k) + .5) / (w * k), TU, KU) * W_ - .5; vv = (1 - np.interp(1 - (np.arange(h * k) + .5) / (h * k), TV, KV)) * H_ - .5; i, j = np.floor(uu).astype(int), np.floor(vv).astype(int); fu, fv = (uu - i)[None, :, None], (vv - j)[:, None, None]; g_ = lambda q, r: a[np.clip(q, 0, H_ - 1)[:, None], np.clip(r, 0, W_ - 1)[None]]
    o = (g_(j, i) * (1 - fu) + g_(j, i + 1) * fu) * (1 - fv) + (g_(j + 1, i) * (1 - fu) + g_(j + 1, i + 1) * fu) * fv; atlas.paste(Image.fromarray(o.astype(np.uint8)).resize((w, h), Image.BOX), (x, y))
paste_head(skin); hb = (.361, .011, .555, .198); hb2 = (.569, .011, .763, .198)
def two_hands():
    x, y, w, h = RECT['hand']; W_, H_ = skin.size; c = skin.crop((int(hb[0] * W_), int((1 - hb[3]) * H_), int(hb[2] * W_), int((1 - hb[1]) * H_))).resize((w, h), Image.LANCZOS); atlas.paste(c, (x, y))
two_hands(); hu = B.uv.copy(); m = hu[:, 0] > .562; hu[m, 0] = 1.1243 - hu[m, 0]
nb = (.225, .800, .535, .966); paste('neck', skin, nb)
lmE = {s: Pp[[i for i in np.unique(B.f[B.g == next(k for k, n in B.names.items() if n == f'helper-{q}-eye')])]] for s, q in (('R', 'r'), ('L', 'l'))}; eye = {s: (x.max(0) + x.min(0)) / 2 for s, x in lmE.items()}; er = {s: float((x.max(0) - x.min(0)).max() / 2) for s, x in lmE.items()}
hf = keep & (isl == 'head'); vis = Pp[F].mean(1)
fs_ = F[keep & ((isl == 'head') | is_neck)]; fn_ = np.cross(Pp[fs_[:, 1]] - Pp[fs_[:, 0]], Pp[fs_[:, 2]] - Pp[fs_[:, 0]]) + np.cross(Pp[fs_[:, 2]] - Pp[fs_[:, 0]], Pp[fs_[:, 3]] - Pp[fs_[:, 0]]); ac = np.zeros_like(Pp)
for c in range(4): np.add.at(ac, fs_[:, c], fn_)
SMOOTH[0] = norm(ac)  # one set of normals over head and neck: no line under the chin
part('head', 'skin', Pp, F[hf], FU[hf], place_head(B.uv), W, Mp, R.get('headTris', 3400), 700)
part('neck', 'skin', Pp, F[keep & is_neck], FU[keep & is_neck], place('neck', B.uv, nb), W, Mp, 230, 70)
SMOOTH[0] = None
part('hands', 'cloth' if R.get('gloves') else 'skin', Pp, F[keep & (isl == 'hand')], FU[keep & (isl == 'hand')], place('hand', hu, hb), W, Mp, 1000, 300, np.full(N, .25))
if wrist.any(): part('wrist', 'skin', Pp, F[wrist], np.zeros_like(FU[wrist]), np.array([[(RECT['hand'][0] + 60) / AT, (RECT['hand'][1] + 20) / AT]]), W, Mp, 60, 16)
part('mouth', 'mouth', Pp, F[keep & (isl == 'mouth')], FU[keep & (isl == 'mouth')], place('mouth', B.uv, (.757, .011, .925, .137)), W, Mp, 130, 0)
part('socket', 'skin', Pp, F[keep & (isl == 'socket')], np.zeros_like(FU[keep & (isl == 'socket')]), np.array([[(RECT['mouth'][0] + 40) / AT, (RECT['mouth'][1] + 40) / AT]]), W, Mp, 170, 0)
x, y, w, h = RECT['mouth']; atlas.paste((96, 34, 32), (x, y, x + w, y + h))
# eyes, lashes, teeth
def carried(px): p = px.fit(V); return pose(G(p), px.carry(W), Gd(np.stack([px.carry(d) for d in M])))
ey = mh.Proxy('eyes', 'low-poly'); ep, em = carried(ey); ew = np.zeros((len(ep), len(BN))); ew[:, bi['eyR']] = ep[:, 0] > 0; ew[:, bi['eyL']] = ep[:, 0] <= 0; ec = {}
for s in 'RL': q = ep[ep[:, 0] > 0] if s == 'R' else ep[ep[:, 0] <= 0]; ec[s] = (q.max(0) + q.min(0)) / 2
part('eyes', 'eye', ep, ey.f, ey.fu, place('eye', ey.uv, (0, 0, 1, 1)), ew, em * 0, 172, 60)
# the iris, pupil and white are drawn by the shader: colour from the recipe
te = mh.Proxy('teeth', 'teeth_base'); tp, tm = carried(te); tp = tp + np.array([0, 0, R.get('teethBack', .0025)]); tw = np.zeros((len(tp), len(BN))); tw[:, bi['hea']] = 1; part('teeth', 'teeth', tp, te.f, te.fu, place('teeth', te.uv, (0, 0, 1, 1)), tw, tm, 340, 0)
x, y, w, h = RECT['teeth']; td = te.dir + '/teeth.png'; atlas.paste((198, 186, 164), (x, y, x + w, y + h))
json.dump({k: [float(a) for a in v] for k, v in {'eyeR': ec['R'], 'eyeL': ec['L']}.items()}, open(OUT + '/eyes.json', 'w'))

# ---- cloth
from cloth import dress
dress(globals())
# ---- the face map: brows, years, shave, lips
from hair import Skull
skull = Skull(Pp, F[hf], (ec['R'] + ec['L']) / 2)
from skin import paint
paint(globals())
from wear import solids
solids(globals())
# ---- hair
from hair import comb
comb(globals())

atlas.save(OUT + '/a.png'); Mx = np.concatenate([p['m'].reshape(-1, 3) for p in parts])
head = []; blob = []; o = 0
def put(a, t):
    global o
    a = np.ascontiguousarray(a, t); b = a.tobytes(); b += b'\0' * (-len(b) % 4); blob.append(b); r = [o, a.size]; o += len(b); return r
for p in parts:
    top = np.argsort(-p['w'], 1)[:, :4]; ww = np.take_along_axis(p['w'], top, 1); ww /= ww.sum(1, keepdims=True); head.append(dict(name=p['name'], mat=p['mat'], near=p['near'], far=p['far'], two=p.get('two', 0), nv=len(p['p']), p=put(p['p'], 'f4'), n=put(p['n'], 'f4'), tg=put(p['tg'], 'f4'), uv=put(p['uv'], 'f4'), b=put(top, 'u1'), w=put(ww, 'f4'), m=put(np.moveaxis(p['m'], 0, 1), 'f4'), ex=put(p['ex'], 'f4'), t=put(p['t'], 'u4')))
json.dump(dict(id=R['id'], bones=BN, morphs=list(MORPH), parts=head, eyes={k: ec[k].tolist() for k in ec}, fingers=RIG['fingers'], iris=R.get('iris', [.3, .3, .3]), used=mh.used, rig=R.get('rig', 'accomplice'), maps=dict(sa=SA, sb=SB, r=[[A0[k], LA[k], LB.get(k)] for k in A0])), open(OUT + '/parts.json', 'w')); open(OUT + '/parts.bin', 'wb').write(b''.join(blob))
print('parts', {p['name']: len(p['t']) for p in parts}, 'height in the rig', round(max(p['p'][:, 1].max() for p in parts), 3))
