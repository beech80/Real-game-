# Who stands in KNOCKWOOD.  python3 tools/recipes.py  -> people/*.json ; then tools/people.sh
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'people')
P = {
 # Wendeline, 40, bridge builder: weather in the face, long straight nose, strong cheekbones, chestnut braid, sheepskin-coloured coat over a grey jersey
 'wen': dict(seed=14, male=0, age=36, muscle=.42, weight=.44, height=.60, ancestry=dict(caucasian=.9, asian=.1),
  face={'head/head-oval': .6, 'nose/nose-hump': -.05, 'nose/nose-point': .25, 'nose/nose-scale-vert': -.05, 'nose/nose-scale-horiz': -.15, 'nose/nose-volume': -.15, 'mouth/mouth-scale-horiz': .3, 'mouth/mouth-lowerlip-volume': .35, 'mouth/mouth-upperlip-volume': .2, 'cheek/cheek-bones': .75, 'cheek/cheek-volume': -.15, 'chin/chin-width': -.35, 'chin/chin-prominent': .2, 'chin/chin-bones': -.3, 'chin/chin-jaw-drop': -.2, 'eyes/eye-scale': .42, 'eyes/eye-corner2': .05, 'eyes/eye-bag': .18, 'eyebrows/eyebrows-angle': .25, 'mouth/mouth-angles': .4, 'neck/neck-scale-horiz': -.3},
  rest=dict(smile=.16, brow=.12, blink=.03), skin=dict(tone=[.765, .575, .48], blood=.6, freckles=.7, lips=[.59, .32, .285], lipK=.45, lines=.45, tired=.5), iris=[.26, .36, .34], brows=dict(style='eyebrow001', color=[.24, .14, .085], k=.55, fine=1, tall=.36, long=.0080, light=.5), lashes=dict(style='eyelashes01'),
  hair=dict(color=[.30, .165, .095], comb='bun', at=.02, top=.17, sides=.165, back=.09, frontLen=.20, close=.009, high=.010, wave=.006, waveLen=.045, phase=40, front=.057, recede=0, sideburn=0, nape=-.056, mess=.12, stray=.4, edgeLen=.11, strayUp=.004, roots=.85, rootDark=.65, segs=7, fall=-.3, aside=.8, curl=.6),
  wear=[{'item': 'male_casualsuit05', 'dye': {'jacket': {'color': [.50, .42, .31], 'cloth': 'wool', 'keep': .5}, 'trousers': {'color': [.17, .16, .155], 'cloth': 'wool', 'keep': .35}, 'shirt': {'color': [.34, .35, .36], 'cloth': 'knit', 'keep': .25}}, 'tris': 2500, 'folds': 1.3, 'paint': [dict(t='pocket')]}, {'item': 'shoes01', 'color': [.19, .11, .065]}], shoulders=-.026, neck=-.014)}
os.makedirs(D, exist_ok=True)
for k, v in P.items(): json.dump({'id': k, **v}, open(f'{D}/{k}.json', 'w'), indent=1)
