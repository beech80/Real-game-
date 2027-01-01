# Reads the CC0 asset files of MakeHuman (base mesh, targets, weights, clothes) with our own code. Nothing of the MakeHuman program is used.
# MakeHuman space: decimetres, y up, faces +z, its left hand at +x.
import os, json, warnings, numpy as np
warnings.filterwarnings('ignore', message='loadtxt')
CLONE = os.environ.get('MH_CLONE', '/home/user/makehumancommunity/makehuman/makehuman/data')
D111 = os.environ.get('MH_111', '/tmp/claude-0/s/822713017708/scratchpad/mhc/data')
used = {}  # asset -> 'clone' (github, makehuman) | 'pack' (MakeHuman system assets pack, CC0)
def note(name, src): used[name] = src
class Mesh:  # v: positions, uv, f: faces as rows of 4 vertex ids (a triangle repeats its first), fu: the same for uv
    def __init__(s, v, uv, f, fu, g=None): s.v, s.uv, s.f, s.fu, s.g = v, uv, f, fu, g
def obj(path):
    v, uv, f, fu, g, G, cur = [], [], [], [], [], {}, 0
    for l in open(path, encoding='utf8'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': uv.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': cur = G.setdefault(p[1], len(G))
        elif p[0] == 'f':
            a = [int(q.split('/')[0]) - 1 for q in p[1:]]; b = [int(q.split('/')[1]) - 1 if '/' in q else 0 for q in p[1:]]
            if len(a) == 3: a.append(a[0]); b.append(b[0])
            f.append(a[:4]); fu.append(b[:4]); g.append(cur)
    m = Mesh(np.array(v), np.array(uv or [[0, 0]]), np.array(f), np.array(fu), np.array(g)); m.names = {i: k for k, i in G.items()}; return m
def base():
    note('base mesh (3dobjs/base.obj)', 'clone'); return obj(CLONE + '/3dobjs/base.obj')
_T = {}
def target(rel, n):  # sparse morph: vertex id, offset
    if rel not in _T:
        a = np.loadtxt(CLONE + '/targets/' + rel + '.target', comments='#', ndmin=2); _T[rel] = (a[:, 0].astype(int), a[:, 1:4]) if a.size else (np.zeros(0, int), np.zeros((0, 3)))
    i, d = _T[rel]; o = np.zeros((n, 3)); o[i] = d; return o
def has(rel): return os.path.exists(CLONE + '/targets/' + rel + '.target')
class Proxy:  # clothes, hair, lashes, teeth, eyes: every vertex hangs on three vertices of the base mesh
    def __init__(s, kind, name, file=None):
        file = file or name; p = f'{CLONE}/{kind}/{name}/{file}.mhclo'; s.src = 'clone'
        if not os.path.exists(p): p = f'{D111}/{kind}/{name}/{file}.mhclo'; s.src = 'pack'
        s.dir = os.path.dirname(p); note(f'{kind}/{name}', s.src); s.scale, s.dele, R, mode = {}, [], [], ''
        num = lambda x: x.lstrip('-').replace('.', '', 1).replace('e-', '', 1).isdigit()
        for l in open(p, encoding='utf8'):
            q = l.split()
            if not q or q[0].startswith('#'): continue
            if q[0] in ('x_scale', 'y_scale', 'z_scale'): s.scale[q[0][0]] = (int(q[1]), int(q[2]), float(q[3]))
            elif q[0] == 'obj_file': s.objf = q[1]
            elif q[0] == 'verts': mode = 'v'
            elif q[0] == 'delete_verts': mode = 'd'
            elif mode == 'v' and all(map(num, q)) and len(q) in (1, 9): R.append([float(x) for x in q] if len(q) > 1 else [float(q[0])] * 3 + [1, 0, 0, 0, 0, 0])
            elif mode == 'd' and num(q[0]):
                i = 0
                while i < len(q):
                    if i + 2 < len(q) and q[i + 1] == '-': s.dele += range(int(q[i]), int(q[i + 2]) + 1); i += 3
                    else: s.dele.append(int(q[i])); i += 1
        R = np.array(R); s.i, s.w, s.o = R[:, :3].astype(int), R[:, 3:6], R[:, 6:9]; o = s.dir + '/' + s.objf
        if os.path.exists(o): m = obj(o); s.uv, s.f, s.fu = m.uv, m.f, m.fu
        else:
            z = np.load(o[:-4] + '.npz'); s.uv, s.f, s.fu = z['texco'].astype(float), z['fvert'].astype(int), z['fuvs'].astype(int)
        assert s.f.max() < len(R), (name, s.f.max(), len(R))
    def fit(s, v):  # the item on this body
        k = [abs(v[s.scale[a][0], j] - v[s.scale[a][1], j]) / s.scale[a][2] if a in s.scale else 1. for j, a in enumerate('xyz')]
        return (v[s.i] * s.w[..., None]).sum(1) + s.o * np.array(k)
    def carry(s, d): return (d[s.i] * s.w[..., None]).sum(1)  # morphs and weights follow the same three points
