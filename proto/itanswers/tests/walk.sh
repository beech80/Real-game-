#!/bin/sh
# a still of the corridor walk: tests/walk.sh name w h "js"
cd "$(dirname "$0")/.." && tests/st.sh "$1" $2 $3 "await new Promise(r=>setTimeout(r,950)); h.play(3); h.setW(h.Z.walk({})); document.getElementById('card').style.display='none'; h.run(30); await new Promise(r=>setTimeout(r,450)); $4"
