# joins stills into one picture to look at: python3 tools/join.py out.jpg height a.png b.png ...
import sys
from PIL import Image
o,h,*F=sys.argv[1:]; h=int(h); I=[Image.open(f'tests/out/{f}.png').convert('RGB') for f in F]; I=[i.resize((i.width*h//i.height,h)) for i in I]; rows=[[]]
for i in I:
    if sum(x.width+4 for x in rows[-1])+i.width>1650: rows.append([])
    rows[-1].append(i)
W=Image.new('RGB',(max(sum(i.width+4 for i in r) for r in rows),len(rows)*(h+4))); 
for y,r in enumerate(rows):
    x=0
    for i in r: W.paste(i,(x,y*(h+4))); x+=i.width+4
W.save('tests/out/'+o,quality=84)
