# contact sheet: python3 tests/sheet.py <out.jpg> <width of one> <columns> <files...>
import sys
from PIL import Image
o, w, n, *L = sys.argv[1:]; w = int(w); n = int(n); I = [Image.open(f).convert('RGB') for f in L]; I = [i.resize((w, round(i.height * w / i.width)), 1) for i in I]; R = [I[k:k + n] for k in range(0, len(I), n)]; S = Image.new('RGB', (w * n, sum(max(i.height for i in r) for r in R))); y = 0
for r in R:
    for k, i in enumerate(r): S.paste(i, (k * w, y))
    y += max(i.height for i in r)
S.save(o, quality=88)
