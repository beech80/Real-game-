# pictures: sh tools/pic.sh name w h "js"
cd "$(dirname "$0")/.." && timeout 115 node ../kit/tests/page.mjs . "$1" $2 $3 "$4" 2>&1 | cut -c1-${5:-500}
