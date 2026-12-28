import sys; from PIL import Image
o,h,*n=sys.argv[1:]; I=[Image.open(f'tests/out/{x}.png').convert('RGB') for x in n]; h=int(h); I=[i.resize((int(i.width*h/i.height),h),Image.LANCZOS) for i in I]
W=1680; rows=[[]]; x=0
for i in I:
    if x+i.width>W and rows[-1]: rows.append([]); x=0
    rows[-1].append(i); x+=i.width+4
S=Image.new('RGB',(max(sum(i.width+4 for i in r) for r in rows),len(rows)*(h+4)))
for y,r in enumerate(rows):
    x=0
    for i in r: S.paste(i,(x,y*(h+4))); x+=i.width+4
S.save(f'tests/out/{o}.jpg',quality=86)
