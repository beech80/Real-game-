#!/bin/bash
# build and take stills: tools/b.sh name w h js [name w h js ...]
cd "$(dirname "$0")/.."; node ../kit/tools/build.mjs . || exit 1; while [ $# -gt 0 ]; do node ../kit/tests/page.mjs . "$1" "$2" "$3" "$4" | cut -c1-2500; shift 4; done
