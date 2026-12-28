"""Fetch CC0 Poly Haven materials and skies and pack them for the web.  python3 -I tools/assets.py <game dir>
Reads <game>/assets.json: {"layers": ["rusty_metal", ...], "size": 1024, "skies": {"dusk": {"id": "belfast_sunset_puresky", "rot": 0}}}
Writes <game>/assets/l<i>_a.jpg (albedo), l<i>_b.jpg (R,G = normal xy, B = roughness), sky_<name>.jpg (log-encoded equirect), assets/skies.json (sun direction/colour, SH9)."""
import json, sys, io, urllib.request, concurrent.futures as cf
from pathlib import Path
import numpy as np
from PIL import Image
G = Path(sys.argv[1]).resolve(); C = json.loads((G / 'assets.json').read_text()); O = G / 'assets'; O.mkdir(exist_ok=True); K = Path(__file__).resolve().parent.parent / 'cache'; K.mkdir(exist_ok=True)
def get(u, name):
    p = K / name
    if not p.exists():
        d = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=90).read(); p.write_bytes(d)
    return p.read_bytes()
def files(i): return json.loads(get(f'https://api.polyhaven.com/files/{i}', f'{i}.json'))
S = C.get('size', 1024)
def layer(a):
    n, i = a; f = files(i); im = lambda k: Image.open(io.BytesIO(get(f[k]['1k']['jpg']['url'], f'{i}_{k}.jpg'))).convert('RGB').resize((S, S), Image.LANCZOS)
    key = next(k for k in ('Diffuse', 'diff', 'Color', 'coll1', 'diff_coll1', 'col_1', 'diffuse') if k in f) if any(k in f for k in ('Diffuse','diff','Color','coll1','diff_coll1','col_1','diffuse')) else next(k for k in f if 'dif' in k.lower() or 'col' in k.lower())
    d = np.asarray(im(key)).astype('f4'); nr = np.asarray(im('nor_gl')); r = np.asarray(im('Rough')) if 'Rough' in f else np.asarray(im('arm'))[..., 1:2].repeat(3, 2); ao = np.asarray(im('AO')).astype('f4')[..., :1] / 255 if 'AO' in f else 1
    Image.fromarray(np.clip(d * (.35 + .65 * ao), 0, 255).astype('u1')).save(O / f'l{n}_a.jpg', quality=86); Image.fromarray(np.dstack([nr[..., 0], nr[..., 1], r[..., 0]])).save(O / f'l{n}_b.jpg', quality=88, subsampling=0); lin = (d / 255) ** 2.2; return i, [round(float(x), 4) for x in lin.reshape(-1, 3).mean(0)]
def hdr(b):
    s = io.BytesIO(b); w = h = 0
    while True:
        l = s.readline()
        if l.startswith(b'-Y'): _, h, _, w = l.split(); h, w = int(h), int(w); break
    d = np.frombuffer(s.read(), 'u1'); out = np.zeros((h, w, 4), 'u1'); p = 0
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[p]); p += 1
                if n > 128: out[y, x:x+n-128, c] = d[p]; p += 1; x += n - 128
                else: out[y, x:x+n, c] = d[p:p+n]; p += n; x += n
    return out[..., :3].astype('f4') * (2.0 ** (out[..., 3:].astype('f4') - 136))
MAXV = 24.0
def sky(a):
    n, o = a; f = files(o['id']); raw = hdr(get(f['hdri']['2k']['hdr']['url'], o['id'] + '.hdr')); raw = np.roll(raw, int(o.get('rot', 0) / 360 * raw.shape[1]), 1); h, w, _ = raw.shape; ex = o.get('exposure', None)
    lum = raw @ np.array([.2126, .7152, .0722]); th = (np.arange(h) + .5) / h * np.pi; ph = (np.arange(w) + .5) / w * 2 * np.pi; T, P = np.meshgrid(th, ph, indexing='ij'); D = np.dstack([np.sin(T) * np.sin(P), np.cos(T), np.sin(T) * np.cos(P)]) * np.array([1, 1, 1]); sa = np.sin(T) * (np.pi / h) * (2 * np.pi / w)
    if ex is None: ex = .45 / max(1e-5, float((np.minimum(lum, np.percentile(lum, 98)) * sa)[:h//2].sum() / sa[:h//2].sum()))
    img = raw * ex; lum = lum * ex; k = np.unravel_index(np.argmax(np.where(T < np.pi * .53, lum, 0)), lum.shape); near = (D @ D[k]) > np.cos(np.radians(4)); hot = near & (lum > lum[k] * .15); W = (lum * sa * hot)[..., None]; sd = (D * W).sum((0, 1)); sd /= np.linalg.norm(sd); base = np.percentile(img[near], 30, axis=0); sc = (np.maximum(img - base, 0) * (sa * near)[..., None]).sum((0, 1))
    soft = np.where(near[..., None], np.minimum(img, np.maximum(base * 4, 3.0)), img); B = np.stack([np.full_like(T, .282095), .488603 * D[..., 1], .488603 * D[..., 2], .488603 * D[..., 0], 1.092548 * D[..., 0] * D[..., 1], 1.092548 * D[..., 1] * D[..., 2], .315392 * (3 * D[..., 2] ** 2 - 1), 1.092548 * D[..., 0] * D[..., 2], .546274 * (D[..., 0] ** 2 - D[..., 1] ** 2)]); sh = np.einsum('kij,ijc,ij->kc', B, np.minimum(soft, 12), sa); sh *= np.array([1, 2/3, 2/3, 2/3, .25, .25, .25, .25, .25])[:, None]
    enc = np.log2(1 + np.minimum(img, MAXV) * 8) / np.log2(1 + MAXV * 8); enc += (np.random.default_rng(1).random(enc.shape) - .5) / 255; Image.fromarray((np.clip(enc, 0, 1) * 255 + .5).astype('u1')).save(O / f'sky_{n}.jpg', quality=91, subsampling=0)
    return n, dict(id=o['id'], sun=[round(float(x), 4) for x in sd], sunCol=[round(float(x) / 3.1416 * 3.1416, 4) for x in sc], sh=[[round(float(x), 5) for x in r] for r in sh], exposure=round(ex, 5))
with cf.ThreadPoolExecutor(6) as ex:
    L = list(ex.map(layer, enumerate(C.get('layers', [])))); K2 = dict(ex.map(sky, C.get('skies', {}).items()))
(O / 'skies.json').write_text(json.dumps({'skies': K2, 'layers': [{'id': a, 'mean': b} for a, b in L], 'size': S}, indent=1)); print('layers', L); print({k: (v['sun'], v['sunCol']) for k, v in K2.items()}); print(sum(f.stat().st_size for f in O.iterdir()) // 1024, 'KB')
