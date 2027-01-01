# before | after side by side.  python3 tests/ba.py <out> <tag> <height> <names...>
import sys; from PIL import Image
out, tag, H, *N = sys.argv[1:]; H = int(H); rows = []; D = __file__.rsplit('/', 1)[0] + '/out/'
for n in N:
    a, b = [Image.open(f'{D}pr_{n}_{t}.jpg') for t in ('before', tag)]; w = a.width * H // a.height; o = Image.new('RGB', (w * 2 + 6, H)); o.paste(a.resize((w, H), 1), (0, 0)); o.paste(b.resize((w, H), 1), (w + 6, 0)); rows.append(o)
W = max(r.width for r in rows); port = [r for r in rows if r.width < r.height * 1.2]; y = 0; im = Image.new('RGB', (W if len(port) < len(rows) else 2 * rows[0].width + 12, 20000)); x = 0
for r in rows:
    if x + r.width > im.width: x = 0; y += H + 6
    im.paste(r, (x, y)); x += r.width + 12
im.crop((0, 0, im.width, y + H)).save(out, quality=90)
