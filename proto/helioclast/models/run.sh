#!/bin/sh
# usage: run.sh <file.sculta> <out.glb> [out.png view]   (SCULTA=path to bin/sculta.mjs, else npx)
D=$(dirname "$0"); cat "$D/_lib.sculta" "$1" > /tmp/_helio_$$.sculta
if [ -n "$SCULTA" ]; then R="node $SCULTA"; else R="npx -y sculta-3d@0.4.7"; fi
$R eval --strict --scene --out "$2" ${3:+--render "$3" --view ${4:-iso}} /tmp/_helio_$$.sculta; c=$?; rm -f /tmp/_helio_$$.sculta; exit $c
