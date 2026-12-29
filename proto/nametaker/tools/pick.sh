#!/bin/bash
# one sheet of the smoke pictures of district N: tools/pick.sh N  -> tests/out/pick_portrait.jpg, pick_land.jpg
cd "$(dirname "$0")/../tests/out"; for s in portrait land; do python3 - $s $1 <<'P'
import sys,glob
from PIL import Image
s,n=sys.argv[1:]; F=sorted(glob.glob(f'smoke_{s}_{n}[0-9a-z]*.png')); w,h,c=(230,498,8) if s=='portrait' else (530,245,3); W=Image.new('RGB',(c*(w+4),((len(F)+c-1)//c)*(h+4)))
for i,f in enumerate(F): W.paste(Image.open(f).convert('RGB').resize((w,h)),((i%c)*(w+4),(i//c)*(h+4)))
W.save(f'pick_{s}.jpg',quality=82)
P
done
