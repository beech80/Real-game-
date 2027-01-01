#!/bin/bash
# relcheck.sh <game>: clean build and all checks of the committed work
S=/tmp/claude-0/s/822713017708/scratchpad; M=/home/user/Real-game-; R=$S/rel; g=$1; cd $R || exit 1
git checkout -q -- . && git checkout -q --detach $(git -C $M rev-parse HEAD) || exit 1
cd $M; git check-ignore proto/$g/* | while read f; do rm -rf "$R/$f"; cp -r "$f" "$R/$f"; done; cd $R
node proto/kit/tools/check.mjs proto/$g > $S/$g.check.txt 2>&1; echo "exit $?" >> $S/$g.check.txt
for o in portrait land; do node proto/kit/tests/controls.mjs proto/$g $o > $S/$g.$o.txt 2>&1; echo "exit $?" >> $S/$g.$o.txt; done
cat $S/$g.check.txt $S/$g.portrait.txt $S/$g.land.txt | grep -vE "^ok "
