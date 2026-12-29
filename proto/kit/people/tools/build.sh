#!/bin/sh
# Recipes -> people.  build.sh <game dir> [id ...]   (recipes in <game>/people/*.json; maps to <game>/assets, models to <game>/gen/people.json)
set -e; T=$(cd "$(dirname "$0")" && pwd); G=$(cd "$1" && pwd); shift; W=${PEOPLE_WORK:-/tmp/people-work}; mkdir -p "$W" "$G/gen"
[ $# -gt 0 ] || set -- $(cd "$G/people" && ls *.json | sed 's/.json//')
[ "$1" = --pack ] && set --
for i in "$@"; do echo "== $i"; python3 "$T/make.py" "$G/people/$i.json" "$W/$i"; (cd "$G" && NODE_NO_WARNINGS=1 node "$T/mesh.mjs" "$W/$i"); python3 "$T/finish.py" "$W/$i" "$G/assets" "$i"; done
[ -f "$G/assets/ppl_strands.jpg" ] || python3 "$T/hair.py" "$G/assets/ppl_strands.jpg"
python3 - "$G" "$W" <<'P'
import sys, json, os, glob, zlib, base64
G, W = sys.argv[1:]; ids = [os.path.basename(f)[:-5] for f in sorted(glob.glob(G + '/people/*.json'))]; o = {i: json.load(open(f'{W}/{i}/person.json')) for i in ids if os.path.exists(f'{W}/{i}/person.json')}
[x.update(b64=base64.b64encode((lambda c: c.compress(base64.b64decode(x['b64'])) + c.flush())(zlib.compressobj(9, 8, -15))).decode()) for x in o.values()]; o['_maps'] = json.load(open(f'{W}/{ids[0]}/parts.json'))['maps']; json.dump(o, open(G + '/gen/people.json', 'w'), separators=(',', ':')); print('people.json', round(os.path.getsize(G + '/gen/people.json') / 1024), 'KB', {i: x['tris'] for i, x in o.items() if i[0] != '_'})
u = {}; [u.update(json.load(open(f'{W}/{i}/parts.json'))['used']) for i in o if i[0] != '_']; json.dump(u, open(W + '/used.json', 'w'), indent=1)
P
