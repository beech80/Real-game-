#!/bin/sh
# usage: tools/sculta/build.sh <path to sculta> <work dir>   (run from Game/) - models -> public/assets/cars/cars.glb.gz
set -e
python3 tools/sculta/cars.py "$1" "$2"
node tools/sculta/pack.mjs "$2"
