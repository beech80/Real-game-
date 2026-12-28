#!/bin/sh
# two shapes side by side: tests/st2.sh "js" -> tests/out/x.jpg
cd "$(dirname "$0")/.."; J='await new Promise(r=>setTimeout(r,950));const tapq=async(x,y)=>{const c=document.getElementById("c");await new Promise(r=>setTimeout(r,360));for(const k of ["pointerdown","pointerup"])c.dispatchEvent(new PointerEvent(k,{pointerId:5,clientX:x,clientY:y,bubbles:true}));};const sk=async(n)=>{for(let i=0;i<n;i++){h.run(6,.05);if(h.talking){h.D.skip();h.D.skip();}await new Promise(r=>setTimeout(r,2));}};'
tests/st.sh xp 390 844 "$J $1"; tests/st.sh xl 844 390 "$J $1"; python3 -c "
from PIL import Image
a=Image.open('tests/out/xp.png');b=Image.open('tests/out/xl.png');im=Image.new('RGB',(390+844,844));im.paste(a,(0,0));im.paste(b,(390,0));im.convert('RGB').save('tests/out/x.jpg',quality=90)"
