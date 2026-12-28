#!/bin/sh
# Everything from clay to dist/.  SCULTA=<path>/bin/sculta.mjs sh tools/make.sh
set -e; cd "$(dirname "$0")/.."; for f in tools/sculpt.mjs tools/props.mjs tools/people.mjs; do [ -f $f ] && node $f; done; node ../kit/tools/build-models.mjs . | tail -1; node tools/pack.mjs; [ -f tools/holds.mjs ] && node tools/holds.mjs; node ../kit/tools/build.mjs .
