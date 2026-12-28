"""App icons cropped from the real covers: python3 store/icons.py. catalog.json "icon" = [left px, top px, size px] in the 1200x675 cover."""
import json
from pathlib import Path
from PIL import Image
D = Path(__file__).parent
for g in json.loads((D / 'catalog.json').read_text())['games']:
    x, y, s = g['icon']; im = Image.open(D / f"art/{g['id']}-cover.jpg").convert('RGB').crop((x, y, x + s, y + s))
    for n in (180, 192, 512): im.resize((n, n), Image.LANCZOS).save(D / f"art/{g['id']}-icon-{n}.png", optimize=True)
