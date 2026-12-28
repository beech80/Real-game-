#!/bin/bash
# all models from source: tools/models.sh   (needs SCULTA)
export SCULTA=${SCULTA:-/tmp/claude-0/s/822713017708/scratchpad/sculta/node_modules/sculta-3d/bin/sculta.mjs}
cd "$(dirname "$0")/.."; for f in beasts town people; do [ -f tools/$f.mjs ] && node tools/$f.mjs; done; node tools/lint.mjs | grep -v clean; node ../kit/tools/build-models.mjs . > tests/out/models.txt || exit 1; tail -1 tests/out/models.txt; node tools/pack.mjs
