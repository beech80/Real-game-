#!/bin/sh
# Recipes -> people.  build.sh <game dir> [id ...]   (recipes in <game>/people/*.json; maps to <game>/assets, models to <game>/gen/people.json)
set -e; T=$(cd "$(dirname "$0")" && pwd); G=$(cd "$1" && pwd); shift; W=${PEOPLE_WORK:-/tmp/people-work}; mkdir -p "$W" "$G/gen"
[ $# -gt 0 ] || set -- $(cd "$G/people" && ls *.json | sed 's/.json//')
[ "$1" = --pack ] && set --
for i in "$@"; do echo "== $i"; python3 "$T/make.py" "$G/people/$i.json" "$W/$i"; (cd "$G" && NODE_NO_WARNINGS=1 node "$T/mesh.mjs" "$W/$i"); python3 "$T/finish.py" "$W/$i" "$G/assets" "$i"; done
python3 - "$G" "$W" <<'P'
import sys, json, os, glob
G, W = sys.argv[1:]; ids = [os.path.basename(f)[:-5] for f in sorted(glob.glob(G + '/people/*.json'))]; o = {i: json.load(open(f'{W}/{i}/person.json')) for i in ids if os.path.exists(f'{W}/{i}/person.json')}
json.dump(o, open(G + '/gen/people.json', 'w'), separators=(',', ':')); print('people.json', round(os.path.getsize(G + '/gen/people.json') / 1024), 'KB', {i: x['tris'] for i, x in o.items()})
u = {}; [u.update(json.load(open(f'{W}/{i}/parts.json'))['used']) for i in o]; json.dump(u, open(W + '/used.json', 'w'), indent=1)
P
