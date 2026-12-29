# Comparison sheets from tests/photoreal.mjs pictures.  python3 tests/compare.py <out.jpg> <title> <row> ...   row = label|left.jpg|right.jpg[|crop]   crop: keep the middle, as part of the height
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, *R = sys.argv[1:]; W = 760; f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16); rows = []
for r in R:
    n, a, b, *c = r.split('|'); I = [Image.open(x).convert('RGB') for x in (a, b)]
    if c: k = float(c[0]); I = [i.crop((int(max(0, i.width / 2 - i.height * k / 2)), 0, int(min(i.width, i.width / 2 + i.height * k / 2)), i.height)) for i in I]
    rows.append((n, [i.resize((W, round(i.height * W / i.width)), 3) for i in I]))
H = 40 + sum(max(i.height for i in I) + 30 for _, I in rows); o = Image.new('RGB', (W * 2 + 12, H), (16, 18, 20)); d = ImageDraw.Draw(o); d.text((10, 10), title, (235, 235, 235), f); y = 40
for n, I in rows:
    d.text((10, y + 4), n, (240, 190, 90), f); y += 26
    for k, i in enumerate(I): o.paste(i, (k * (W + 12), y))
    y += max(i.height for i in I) + 4
o.save(out, quality=84); print(out, o.size)
