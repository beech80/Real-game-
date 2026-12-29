#!/bin/sh
# all recipes of a game, three at a time:  all.sh <game dir>
T=$(dirname "$0"); ls "$1/people" | sed 's/.json//' | xargs -P 3 -I{} sh -c "$T/build.sh $1 {} > \${PEOPLE_WORK:-/tmp/people-work}/{}.log 2>&1 || { echo FAILED {}; tail -4 \${PEOPLE_WORK:-/tmp/people-work}/{}.log; }"; "$T/build.sh" "$1" --pack
