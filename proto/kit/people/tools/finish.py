# Step 3 of 3: the big working square -> three small pictures.  python3 -I finish.py <work dir> <out dir> <id>
#   a: colour 1024 x 512 (the face lies on its side and keeps its pixels)   b: relief 512 x 640 (two channels)   o: shade 384 x 384
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import SA, SB, LA, LB, A0
D, O, I = sys.argv[1:4]; os.makedirs(O, exist_ok=True); H = 512; ao = np.fromfile(D + '/ao.bin', np.float32).reshape(H, H); n = np.load(D + '/nrm.npy'); m = ao >= 0; a = np.where(m, ao, 0)
for _ in range(10):  # bleed over the seams
    s = np.zeros_like(a); c = np.zeros_like(a)
    for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): k = np.roll(m, d, (0, 1)); s += np.roll(a, d, (0, 1)) * k; c += k
    k = ~m & (c > 0); a[k] = s[k] / c[k]; m = m | k
a[~m] = 1; X, Y, W, Hh = (q // 2 for q in A0['eye']); a[Y - 2:Y + Hh + 2, X - 2:X + W + 2] = 1; x, y, w, h = (q // 2 for q in A0['neck']); a[y + h - 14:y + h, x + w - 34:x + w] = 1; a[y:y + 18, x + w - 34:x + w] = 1  # small solid things carry their shade in the points
Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)).resize((384, 384), Image.LANCZOS).save(f'{O}/ppl_{I}_o.jpg', quality=84)
def lay(src, size, L, back):  # copy each place, a little beyond its edge so that small sizes do not bleed
    out = Image.new('RGB', size, back)
    for k, (x, y, w, h, turn) in L.items():
        X, Y, W, Hh = A0[k]; e = 2; c = src.crop((X, Y, X + W, Y + Hh)); c = c.transpose(Image.TRANSPOSE) if turn else c; big = c.resize((w + 2 * e, h + 2 * e), Image.LANCZOS); out.paste(big, (x - e, y - e)); out.paste(c.resize((w, h), Image.LANCZOS), (x, y))
    return out
lay(Image.open(D + '/a.png').convert('RGB'), SA, LA, (90, 70, 60)).save(f'{O}/ppl_{I}_a.jpg', quality=86)
z = 1 / np.sqrt(1 + (n ** 2).sum(2)); im = Image.fromarray(np.clip(np.stack([(n[..., 0] * z * .5 + .5) * 255, (n[..., 1] * z * .5 + .5) * 255, np.full(z.shape, 128.)], 2) + .5, 0, 255).astype(np.uint8)); lay(im, SB, LB, (128, 128, 128)).save(f'{O}/ppl_{I}_b.jpg', quality=86, subsampling=0)
print({f: round(os.path.getsize(f'{O}/{f}') / 1024) for f in sorted(os.listdir(O)) if f.startswith('ppl_' + I)}, 'KB')
