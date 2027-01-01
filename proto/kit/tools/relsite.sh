#!/bin/bash
# relsite.sh <game> <live copy> <new copy>: the live site with only this game changed (from tested_<game>); tests it and lists what differs. Works in its own folder, so a relcheck may run meanwhile
S=/tmp/claude-0/s/822713017708/scratchpad; M=/home/user/Real-game-; g=$1; W=$S/sitework/proto
grep -q "^exit 0" $S/$g.check.txt && grep -q "^exit 0" $S/$g.portrait.txt && grep -q "^exit 0" $S/$g.land.txt || { echo "checks not passed"; exit 1; }
rm -rf $S/sitework; mkdir -p $W; cp -r $M/proto/store $W/store; rm -rf $W/store/out
for o in $(ls $S/$2/g); do mkdir -p $W/$o; cp $M/proto/$o/LICENSES.json $W/$o/; if [ $o = $g ]; then cp -r $S/tested_$g $W/$o/dist; else cp -r $S/$2/g/$o $W/$o/dist; fi; done
# the other games keep their live pictures and files, whatever is waiting in the repository
for f in $S/$2/art/*; do case $(basename $f) in $g-*) ;; *) cp $f $W/store/art/;; esac; done
python3 -c "
import json;p='$W/store/catalog.json';C=json.load(open(p))
for x in C['games']:
  if x['id']!='$g': x.pop('packs',None)
json.dump(C,open(p,'w'),ensure_ascii=False)"
cd $W; python3 store/icons.py | tail -1; cp store/art/$g-icon* $M/proto/store/art/
node store/build.mjs $S/$3 --preview | tail -2; node store/build.mjs $S/site_$3 | tail -1
diff -rq $S/tested_$g $S/$3/g/$g && echo "the game in the new site = the tested copy"
diff -rq $S/$2 $S/$3 | grep -vE "$g|Only in .*icon-(180|512)" | sed "s#$S/##g"
(timeout 200 node store/inside.mjs $S/$3 $g saltglass 2>&1 | tail -3) & timeout 200 node store/test.mjs $S/site_$3 $g 2>&1 | grep -v "^ok"; wait; rm -rf $S/site_$3 $S/sitework
python3 - $S $2 $3 $g <<'P'
import sys,os,json,filecmp
S,a,b,g=sys.argv[1:];W=lambda d:{os.path.relpath(os.path.join(r,f),d) for r,_,fs in os.walk(d) for f in fs}-{'.arcade'}
A,B=W(f'{S}/{a}'),W(f'{S}/{b}');L=sorted(q for q in B if q not in A or not filecmp.cmp(f'{S}/{a}/{q}',f'{S}/{b}/{q}',shallow=False));G=sorted(A-B);p=f'g/{g}/'
J={'files':[{'as':q,'path':f'{S}/{b}/{q}'} for q in L],'gone':G};J['private']=[{'as':q[len(p):],'path':f'{S}/{b}/{q}'} for q in L if q.startswith(p)];J['private_gone']=[q[len(p):] for q in G if q.startswith(p)]
print(len(L),'changed,',len(G),'gone');json.dump(J,open(f'{S}/{b}.json','w'))
P
