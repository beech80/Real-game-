# adds the scans and skies of every district to LICENSES.json (all Poly Haven, CC0): python3 -I tools/licences.py
import json, os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); L=json.load(open(R+'/LICENSES.json')); have={x['name'] for x in L}
for n in sorted(os.listdir(R+'/places')):
    A=json.load(open(f'{R}/places/{n}/assets.json')); P=f'proto/nametaker/places/{n}/assets/'
    for i,k in enumerate(A['layers']+[s['id'] for s in A['skies'].values()]):
        paths=[P+f'l{i}_a.jpg',P+f'l{i}_b.jpg'] if i<len(A['layers']) else [P+f'sky_{list(A["skies"])[i-len(A["layers"])]}.jpg']
        old=next((x for x in L if x['name']==k),None)
        if old: old['paths']+= [p for p in paths if p not in old['paths']]
        else: L.append({'name':k,'source':'https://polyhaven.com/a/'+k,'license':'CC0-1.0','author':'Poly Haven contributors','paths':paths})
for x in L:
    for p in x['paths']:
        if not os.path.exists(R+'/../../'+p): print('missing',p)
json.dump(L,open(R+'/LICENSES.json','w'),indent=1); print(len(L),'entries')
