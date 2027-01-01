#!/bin/bash
# relcheck.sh <game>: clean build and all checks of the committed work
S=/tmp/claude-0/s/822713017708/scratchpad; M=/home/user/Real-game-; R=$S/rel; g=$1; cd $R || exit 1
git checkout -q -- . && git checkout -q --detach $(git -C $M rev-parse HEAD) || exit 1
# wipe everything of the game in the clean copy (a stale model was packed into a check build once), then the committed files and the ignored ones of today
rm -rf "$R/proto/$g" && git checkout -q -- proto/$g || exit 1
cd $M; git ls-files -oi --exclude-standard proto/$g | grep -vE "/(tests/out|node_modules|preview|dist)/" | tar cf - -T - | tar xf - -C $R
[ -L proto/$g/node_modules ] && cp -P proto/$g/node_modules $R/proto/$g/; mkdir -p $R/proto/$g/tests/out; cd $R
node proto/kit/tools/check.mjs proto/$g > $S/$g.check.txt 2>&1; echo "exit $?" >> $S/$g.check.txt
for o in portrait land; do node proto/kit/tests/controls.mjs proto/$g $o > $S/$g.$o.txt 2>&1; echo "exit $?" >> $S/$g.$o.txt; done
cat $S/$g.check.txt $S/$g.portrait.txt $S/$g.land.txt | grep -vE "^ok "
