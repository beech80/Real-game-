#!/bin/sh
# stills while building: tests/st.sh name w h "js"
cd "$(dirname "$0")/.." && node ../kit/tests/page.mjs . "$1" $2 $3 "$4" 2>&1 | cut -c1-900
