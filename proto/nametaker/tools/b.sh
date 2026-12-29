#!/bin/bash
# build only; then stills with tools/s.sh
cd "$(dirname "$0")/.."; node ../kit/tools/build.mjs . 2>&1 | grep -v "^ *at " | head -${LN:-8} | cut -c1-260; [ -f dist/main.js ] && node tools/places.mjs
