# still after n steps of the best answer: sh tools/at.sh name place n [portrait|land] ["js"]
cd "$(dirname "$0")/.."; w=390; h=844; [ "$4" = land ] && w=844 && h=390
timeout 115 node ../kit/tests/page.mjs . "$1" $w $h "h.fast=1;h.save.letters=h.ROOMS.map(r=>r.id);h.begin($2);await new Promise(r=>setTimeout(r,350));($(cat tools/at.js))($3);${5:-0}" 2>&1 | cut -c1-600
