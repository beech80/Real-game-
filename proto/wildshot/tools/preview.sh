#!/bin/bash
# copies the build to preview/, stopping after chapter $1 (counted from 0, default 0) with the "More chapters coming" card
cd "$(dirname "$0")/.."; node ../kit/tools/build.mjs . && mkdir -p preview && cp -r dist/. preview/ && sed -i "0,/<script/s//<script>window.WILDSHOT_LAST=${1:-0}<\/script><script/" preview/index.html && grep -c WILDSHOT_LAST=${1:-0} preview/index.html && du -sh preview
