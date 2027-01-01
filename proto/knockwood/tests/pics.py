# python3 tests/pics.py <out name> <cell height> <tag> names...   contact sheet of fixed-camera pictures
import sys; from PIL import Image
o,h,t,*n=sys.argv[1:]; h=int(h); I=[Image.open(f'tests/out/pr_{x}_{t}.jpg') for x in n]; I=[i.resize((int(i.width*h/i.height),h),Image.LANCZOS) for i in I]
rows=[[]]; x=0
for i in I:
    if x+i.width>1900 and rows[-1]: rows.append([]); x=0
    rows[-1].append(i); x+=i.width+4
S=Image.new('RGB',(max(sum(i.width+4 for i in r) for r in rows),len(rows)*(h+4)))
for y,r in enumerate(rows):
    x=0
    for i in r: S.paste(i,(x,y*(h+4))); x+=i.width+4
S.save(f'tests/out/{o}.jpg',quality=88)
