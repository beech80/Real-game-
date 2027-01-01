#!/bin/bash
# relcheck.sh <game>: clean build of the committed work, pictures bundled as the store does it, then every check once on exactly that copy
S=/tmp/claude-0/s/822713017708/scratchpad; M=/home/user/Real-game-; R=$S/rel; g=$1; cd $R || exit 1
git clean -fdq proto/store proto/kit; git checkout -q -- . && git checkout -q --detach $(git -C $M rev-parse HEAD) || exit 1
# wipe everything of the game in the clean copy (a stale model was packed into a check build once), then the committed files and the ignored ones of today
rm -rf "$R/proto/$g" && git checkout -q -- proto/$g || exit 1
cd $M; git ls-files -oi --exclude-standard proto/$g | grep -vE "/(tests/out|node_modules|preview|dist)/" | tar cf - -T - | tar xf - -C $R
[ -L proto/$g/node_modules ] && cp -P proto/$g/node_modules $R/proto/$g/; mkdir -p $R/proto/$g/tests/out; cd $R
node proto/kit/tools/build.mjs proto/$g || exit 1; for t in places pack; do [ -f proto/$g/tools/$t.mjs ] && { node proto/$g/tools/$t.mjs | tail -1 | cut -c1-200; break; }; done
diff -rq proto/$g/dist $M/proto/$g/preview && echo "clean build = the team's build"
node -e "import('$R/proto/store/packs.mjs').then(async (m) => console.log('bundled, files saved:', m.packs('$R/proto/$g/dist')))"; rm -rf $S/tested_$g; cp -r proto/$g/dist $S/tested_$g
export STORE_COPY=1; node proto/kit/tools/check.mjs proto/$g --no-build > $S/$g.check.txt 2>&1; echo "exit $?" >> $S/$g.check.txt
for o in portrait land; do node proto/kit/tests/controls.mjs proto/$g $o > $S/$g.$o.txt 2>&1; echo "exit $?" >> $S/$g.$o.txt; done
cat $S/$g.check.txt $S/$g.portrait.txt $S/$g.land.txt | grep -vE "^ok "
diff -rq $S/tested_$g proto/$g/dist && echo "the tested copy is what ships"
