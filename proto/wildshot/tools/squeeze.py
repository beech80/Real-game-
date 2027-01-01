"""Re-save the packed textures a little smaller after ../kit/tools/assets.py.  python3 -I tools/squeeze.py"""
from pathlib import Path; from PIL import Image
A = Path(__file__).resolve().parent.parent / 'assets'
for f in sorted(A.glob('l*_b.jpg')): Image.open(f).save(f, quality=72, subsampling=0)
for f in sorted(A.glob('l*_a.jpg')): Image.open(f).save(f, quality=78)
print(sum(f.stat().st_size for f in A.iterdir()) // 1024, 'KB')
# second squeeze (round 2), so that the build stays under 15 MB
for n, q in dict(l9_b=66, l8_b=66, l12_b=66, l3_b=66, l7_b=66, l11_b=70, l12_a=70, l8_a=70).items(): Image.open(A / f'{n}.jpg').save(A / f'{n}.jpg', quality=q, subsampling=0 if n[-1] == 'b' else 2)
