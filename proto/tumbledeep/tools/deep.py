"""Scans for the violet dark and the white: Poly Haven CC0, colour with its own shadow in RGB, fetched by the page only when a deep place is near.  python3 -I tools/deep.py [ids to look at]"""
import json, sys, io, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image
G = Path(__file__).resolve().parent.parent; K = G.parent / 'kit/cache'; USE = [('x0', 'dark_rock_02'), ('x1', 'marble_cliff_01'), ('x2', 'marble_rock_01')]
def get(u, n):
    p = K / n
    if not p.exists(): p.write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60).read())
    return p.read_bytes()
def tex(i, k): f = json.loads(get(f'https://api.polyhaven.com/files/{i}', f'{i}.json')); k = next((x for x in f if x.lower().startswith(k)), None); return Image.open(io.BytesIO(get(f[k]['1k']['jpg']['url'], f'{i}_{k}.jpg'))) if k else None
if len(sys.argv) > 1:
    im = Image.new('RGB', (len(sys.argv[1:]) * 260, 256))
    for n, i in enumerate(sys.argv[1:]): im.paste(tex(i, 'dif').convert('RGB').resize((256, 256)), (n * 260, 0))
    im.save('/tmp/claude-0/s/822713017708/scratchpad/th.jpg')
else:
    for o, i in USE:
        d = np.asarray(tex(i, 'dif').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype('f4'); a = tex(i, 'ao'); a = np.asarray(a.convert('L').resize((1024, 1024))).astype('f4')[..., None] / 255 if a else 1
        Image.fromarray(np.clip(d * (.3 + .7 * a), 0, 255).astype('u1')).save(G / f'assets/{o}.jpg', quality=84)
        print(o, i, (G / f'assets/{o}.jpg').stat().st_size // 1024, 'KB', ((d / 255) ** 2.2).reshape(-1, 3).mean(0).round(3))
