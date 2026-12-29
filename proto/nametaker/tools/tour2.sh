#!/bin/bash
# like tour.sh, but closes any talk first and lets the scene run on
N=$1; W=$2; H=$3; shift 3; A=(); i=0; for q in "$@"; do A+=("t$N$( [ $W -gt $H ] && echo l || echo p)$i" $W $H "h.at=$N;await h.go($q);h.spin(3,1/15);await h.mum();h.spin(30,1/15);"); i=$((i+1)); done; "$(dirname "$0")/s.sh" "${A[@]}"
