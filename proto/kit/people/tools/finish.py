# Step 3 of 3: relief + shade map, JPEGs.  python3 -I finish.py <work dir> <out dir> <id>
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
D, O, I = sys.argv[1:4]; os.makedirs(O, exist_ok=True); H = 512; ao = np.fromfile(D + '/ao.bin', np.float32).reshape(H, H); n = np.load(D + '/nrm.npy'); m = ao >= 0; a = np.where(m, ao, 0)
for _ in range(10):  # bleed over the seams
    s = np.zeros_like(a); c = np.zeros_like(a)
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): k = np.roll(m, d, (0, 1)); s += np.roll(a, d, (0, 1)) * k; c += k
    k = ~m & (c > 0); a[k] = s[k] / c[k]; m = m | k
a[~m] = 1; b = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)))
z = 1 / np.sqrt(1 + (n ** 2).sum(2)); im = np.stack([(n[..., 0] * z * .5 + .5) * 255, (n[..., 1] * z * .5 + .5) * 255, b], 2); Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(f'{O}/ppl_{I}_b.jpg', quality=84, subsampling=0); Image.open(D + '/a.png').save(f'{O}/ppl_{I}_a.jpg', quality=84); Image.open(D + '/hair.png').save(f'{O}/ppl_{I}_h.jpg', quality=82, subsampling=0)
print({f: round(os.path.getsize(f'{O}/{f}') / 1024) for f in sorted(os.listdir(O)) if f.startswith('ppl_' + I)}, 'KB')
