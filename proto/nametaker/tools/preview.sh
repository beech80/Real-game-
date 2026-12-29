#!/bin/bash
# builds the game and copies it to preview/ (git-ignored)
set -e; cd "$(dirname "$0")/.."; node ../kit/tools/build.mjs .; node tools/places.mjs; rm -rf preview; cp -r dist preview; du -sh preview
