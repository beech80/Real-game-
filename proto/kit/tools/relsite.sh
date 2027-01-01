#!/bin/bash
# relsite.sh <game> <live copy> <new copy>: the live site with only this game changed; tests it and lists what differs
S=/tmp/claude-0/s/822713017708/scratchpad; M=/home/user/Real-game-; R=$S/rel; g=$1
grep -q "^exit 0" $S/$g.check.txt && grep -q "^exit 0" $S/$g.portrait.txt && grep -q "^exit 0" $S/$g.land.txt || { echo "checks not passed"; exit 1; }
cd $R; cp $M/proto/store/art/$g-* proto/store/art/; cp $M/proto/store/catalog.json proto/store/
for o in $(ls $S/$2/g); do [ $o = $g ] && continue; rm -rf proto/$o/dist; cp -r $S/$2/g/$o proto/$o/dist; done
cd proto; python3 store/icons.py | tail -1; cp store/art/$g-icon* $M/proto/store/art/
node store/build.mjs $S/$3 --preview | tail -1; node store/build.mjs $S/site_$3 | tail -1
diff -rq $S/$2 $S/$3 | sed "s#$S/##g"
timeout 200 node store/inside.mjs $S/$3 $g saltglass 2>&1 | tail -3; timeout 200 node store/test.mjs $S/site_$3 $g 2>&1 | grep -v "^ok"; rm -rf $S/site_$3
python3 - $S $2 $3 $g <<'P'
import sys,os,json,filecmp
S,a,b,g=sys.argv[1:]; L=[]; priv=[]
for r,_,fs in os.walk(f'{S}/{b}'):
  for f in fs:
    p=os.path.join(r,f); q=os.path.relpath(p,f'{S}/{b}')
    if f=='.arcade': continue
    o=f'{S}/{a}/{q}'
    if not os.path.exists(o) or not filecmp.cmp(p,o,shallow=False):
      L.append({'as':q,'path':p})
      if q.startswith(f'g/{g}/'): priv.append({'as':q[len(f'g/{g}/'):],'path':p})
gone=[os.path.relpath(os.path.join(r,f),f'{S}/{a}') for r,_,fs in os.walk(f'{S}/{a}') for f in fs if not os.path.exists(os.path.join(S,b,os.path.relpath(os.path.join(r,f),f'{S}/{a}')))]
print(len(L),'changed; gone:',gone); json.dump({'files':sorted(L,key=lambda x:x['as']),'private':sorted(priv,key=lambda x:x['as']),'gone':gone},open(f'{S}/{b}.json','w'))
P
if grep -q "_(\[abo\])" $S/$3/g/$g/index.html; then echo "bundled: now run the play-through on the store copy: rm -rf $R/proto/$g/dist; cp -r $S/$3/g/$g $R/proto/$g/dist; cd $R; STORE_COPY=1 node proto/kit/tools/check.mjs proto/$g --no-build; STORE_COPY=1 node proto/kit/tests/controls.mjs proto/$g portrait|land"; fi
