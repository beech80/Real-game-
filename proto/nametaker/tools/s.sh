#!/bin/bash
# stills without building: tools/s.sh name w h js ...   (h.go(beat,x,z,yaw) jumps anywhere)
cd "$(dirname "$0")/.."; P=$(cat tools/go.js tools/fat.js); while [ $# -gt 0 ]; do node ../kit/tests/page.mjs . "$1" "$2" "$3" "$P $4" | cut -c1-1500; shift 4; done
