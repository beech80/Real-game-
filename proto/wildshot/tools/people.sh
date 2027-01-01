#!/bin/bash
# people/*.json -> assets/ppl_*.jpg and gen/people.json.  tools/people.sh [ids...]   needs MH_CLONE, MH_111 (see ../kit/people/README.md), PEOPLE_WORK for scratch
cd "$(dirname "$0")/.."; export PEOPLE_WORK=${PEOPLE_WORK:-/tmp/people-work} K=../kit/people/tools NODE_NO_WARNINGS=1; mkdir -p $PEOPLE_WORK; python3 tools/recipes.py
for i in ${@:-$(ls people | sed 's/.json//')}; do echo $i; done | xargs -P 4 -I{} sh -c 'python3 $K/make.py people/{}.json $PEOPLE_WORK/{} > $PEOPLE_WORK/{}.log 2>&1 && node $K/mesh.mjs $PEOPLE_WORK/{} >> $PEOPLE_WORK/{}.log 2>&1 && python3 $K/finish.py $PEOPLE_WORK/{} assets {} >> $PEOPLE_WORK/{}.log 2>&1 || { echo FAILED {}; tail -4 $PEOPLE_WORK/{}.log; }'
python3 tools/pack.py $PEOPLE_WORK ${@:-$(ls people | sed 's/.json//')}; [ -f assets/ppl_strands.jpg ] || python3 $K/hair.py assets/ppl_strands.jpg
