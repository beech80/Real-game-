# The people that were rebuilt into gen/people.json, everybody else as they are.   pack.py <work> <id ...>
import sys, json, os, zlib, base64
W, ids = sys.argv[1], sys.argv[2:]; f = 'gen/people.json'; o = json.load(open(f)) if os.path.exists(f) else {}
for i in ids:
    x = json.load(open(f'{W}/{i}/person.json')); c = zlib.compressobj(9, 8, -15); x['b64'] = base64.b64encode(c.compress(base64.b64decode(x['b64'])) + c.flush()).decode(); o[i] = x; m = json.load(open(f'{W}/{i}/parts.json')).get('maps'); o['_maps'] = m or o['_maps']; print(i, x['tris'])
json.dump(o, open(f, 'w'), separators=(',', ':')); print('people.json', os.path.getsize(f) // 1024, 'KB')
