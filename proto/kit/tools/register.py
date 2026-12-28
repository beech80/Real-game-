"""Merge a game's licences into the studio registry:  python3 proto/kit/tools/register.py <dir> "<Title>" (run from the repo root; safe to repeat)."""
import json, re, sys, datetime
d, title = sys.argv[1].rstrip('/'), sys.argv[2]; P = 'knowledge/asset-registry/registry.json'
R = json.load(open(P)); L = next(v for v in R.values() if isinstance(v, list)); seen = {(a.get('source_ref'), a.get('name')) for a in L}
n = max(int(a['id'].split('-')[1]) for a in L if re.match(r'AST-\d+$', a['id'])); A = json.load(open(d + '/assets.json')); today = datetime.date.today().isoformat(); added = []
def add(name, kind, paths, source, ref, lic, author, tool, notes=''):
    global n
    if (ref, name) in seen: return
    n += 1; seen.add((ref, name)); added.append(name)
    L.append(dict(id=f'AST-{n:04d}', name=name, kind=kind, paths=paths, source=source, source_ref=ref, license=lic, author=author, tool=tool, status='imported', hero=False, shippable=True, date=today, notes=notes))
def ids(x): return [i for v in (x.values() if isinstance(x, dict) else x) for i in ([v] if isinstance(v, str) else ids(v) if isinstance(v, (list, dict)) else [])]
for key, kind in (('layers', 'texture'), ('skies', 'hdri')):
    for i in ids(A.get(key, [])):
        if re.fullmatch(r'[a-z0-9_]{6,}', i): add(f'{title}: Poly Haven {i}', kind, [d + '/assets.json'], 'polyhaven', f'https://polyhaven.com/a/{i}', 'CC0-1.0', 'Poly Haven contributors', 'proto/kit/tools/assets.py', 'Packed files are git-ignored and rebuilt from assets.json.')
add(f'{title}: models', 'mesh', [d + '/models'], 'original', f'Sculta scripts in {d}/models', 'Proprietary (studio original)', 'REAL Studio', 'Sculta (pipeline tool only, not bundled)')
add(f'{title}: shaders, sound, story and code', 'shader', [d + '/src'], 'original', f'written for {title}', 'Proprietary (studio original)', 'REAL Studio', 'hand-written GLSL, WebAudio and JavaScript', 'three.js (MIT) is bundled with its notice.')
json.dump(R, open(P, 'w'), indent=2, ensure_ascii=False); open(P, 'a').write('\n'); print(len(added), *added, sep='\n')
