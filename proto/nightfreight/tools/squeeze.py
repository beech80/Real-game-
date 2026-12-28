"""Re-save the packed textures a little smaller after ../kit/tools/assets.py.  python3 -I tools/squeeze.py"""
from pathlib import Path; from PIL import Image
A = Path(__file__).resolve().parent.parent / 'assets'
for f in sorted(A.glob('l*_b.jpg')): Image.open(f).save(f, quality=78, subsampling=0)
for f in sorted(A.glob('l*_a.jpg')): Image.open(f).save(f, quality=80)
print(sum(f.stat().st_size for f in A.iterdir()) // 1024, 'KB')
