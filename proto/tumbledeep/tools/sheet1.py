import sys
from PIL import Image
o,h,*F=sys.argv[1:];h=int(h);I=[Image.open(f).convert('RGB') for f in F];I=[i.resize((i.width*h//i.height,h)) for i in I]
m=Image.new('RGB',(sum(i.width+4 for i in I),h));x=0
for i in I: m.paste(i,(x,0));x+=i.width+4
m.save(o,quality=82)
