#!/bin/sh
# all models in one go (needs SCULTA=.../sculta.mjs): tools/models.sh
cd "$(dirname "$0")/.." && node tools/rooms.mjs && node ../kit/tools/build-models.mjs . | tail -1 && node tools/pack.mjs | cut -c1-90
