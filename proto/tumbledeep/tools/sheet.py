import sys,glob
from PIL import Image,ImageDraw
f=sorted(glob.glob(sys.argv[1]));c=int(sys.argv[2]);w=int(sys.argv[3]);ims=[Image.open(x).convert('RGB') for x in f];h=round(w*ims[0].height/ims[0].width);W=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,m in enumerate(ims):
  W.paste(m.resize((w,h),Image.LANCZOS),((i%c)*w,(i//c)*h));ImageDraw.Draw(W).text(((i%c)*w+4,(i//c)*h+h-12),str(i),fill='white')
W.save('tests/out/sheet.jpg',quality=88);print(len(f),W.size)
