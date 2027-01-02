"""Makes the picture layers smaller before they are packed into the one file: python3 tools/squeeze.py  (after kit/tools/assets.py; safe to repeat: a small file is left alone)."""
import glob, os; from PIL import Image
LIMIT = {'l5_b': 300, 'l6_b': 400, 'l4_b': 330, 'l3_b': 330, 'l2_b': 280, 'l6_a': 260, 'l5_a': 170, 'l1_a': 130, 'l1_b': 90, 'l3_a': 250}
d = os.path.join(os.path.dirname(__file__), '..', 'assets')
for k, lim in LIMIT.items():
    f = os.path.join(d, k + '.jpg'); a = os.path.getsize(f)
    if a <= lim * 1024: continue
    im = Image.open(f).convert('RGB')
    for q in range(88, 30, -4):
        im.save(f + '.t', 'JPEG', quality=q, optimize=True, progressive=True, subsampling=0 if k.endswith('_b') and q > 70 else 2)
        if os.path.getsize(f + '.t') <= lim * 1024: break
    os.replace(f + '.t', f); print(k, a // 1024, '->', os.path.getsize(f) // 1024, 'KB, quality', q)
