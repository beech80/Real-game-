#!/bin/bash
# all models from source: tools/models.sh   (needs SCULTA)
cd "$(dirname "$0")/.."; node tools/places.mjs; node tools/town.mjs; node tools/people.mjs; node tools/lint.mjs ${@:-desert sea jungle winter city sky home harbour boss gear horse} | grep -v clean; node ../kit/tools/build-models.mjs . | tail -1; node tools/pack.mjs; node tools/horse.mjs
