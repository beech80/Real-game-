#!/bin/sh
# Everything from code to dist/.  SCULTA=<path>/bin/sculta.mjs sh tools/make.sh
set -e; cd "$(dirname "$0")/.."; node tools/people.mjs; node tools/pieces.mjs; node ../kit/tools/build-models.mjs . | tail -1; node tools/pack.mjs; node ../kit/tools/build.mjs .
