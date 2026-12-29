# python3 tools/sheet.py out.jpg cols height files...   |  python3 tools/sheet.py --pair out.jpg height name...
import sys; from PIL import Image, ImageDraw
from os.path import dirname, join
O = join(dirname(__file__), '../tests/out')
a = sys.argv[1:]
if a[0] == '--pair':
    out, h, names = a[1], int(a[2]), a[3:]; T = []
    for n in names:
        im = [Image.open(join(O, d, n + '.png')).convert('RGB') for d in ('before', 'after')]; im = [i.resize((i.width * h // i.height, h), Image.LANCZOS) for i in im]
        t = Image.new('RGB', (im[0].width * 2 + 4, h + 18), 'white'); t.paste(im[0], (0, 18)); t.paste(im[1], (im[0].width + 4, 18)); d = ImageDraw.Draw(t); d.text((4, 3), 'before', 'black'); d.text((im[0].width + 8, 3), 'after', 'black'); T.append(t)
    c = 4; w, H = T[0].size; S = Image.new('RGB', ((w + 14) * c, (H + 8) * ((len(T) + c - 1) // c)), 'white')
    for i, t in enumerate(T): S.paste(t, (i % c * (w + 14), i // c * (H + 8)))
    S.save(join(O, out), quality=86); sys.exit()
out, c, h, fs = a[0], int(a[1]), int(a[2]), a[3:]
T = [Image.open(f).convert('RGB') for f in fs]; T = [i.resize((i.width * h // i.height, h), Image.LANCZOS) for i in T]; w = max(i.width for i in T)
S = Image.new('RGB', (w * c, h * ((len(T) + c - 1) // c)))
for i, t in enumerate(T): S.paste(t, (i % c * w, i // c * h))
S.save(join(O, out), quality=85)
