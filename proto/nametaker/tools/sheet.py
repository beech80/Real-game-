# contact sheet: python3 tools/sheet.py out.jpg height a.png b.png ...
import sys; from PIL import Image
o,h,f=sys.argv[1],int(sys.argv[2]),sys.argv[3:]; I=[Image.open(x).convert('RGB') for x in f]; I=[i.resize((i.width*h//i.height,h)) for i in I]; W=Image.new('RGB',(sum(i.width+4 for i in I),h)); x=0
for i in I: W.paste(i,(x,0)); x+=i.width+4
W.save(o,quality=85)
