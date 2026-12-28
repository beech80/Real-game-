#!/bin/sh
# all geometry: the Sculta models, then the land around the road
cd "$(dirname "$0")/.." && node ../kit/tools/build-models.mjs . 2>&1 | grep -v "WARN" | tail -1 && node tools/world.mjs
