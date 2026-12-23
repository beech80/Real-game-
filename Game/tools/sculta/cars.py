#!/usr/bin/env python3
"""REAL - car, bus and wheel models. Writes Sculta-Pipe scripts and runs the Sculta tool on them
(https://github.com/wrong-nebula/sculta, used only as an offline modeling tool). All designs are original.
Usage: python3 tools/sculta/cars.py <path to sculta> <work dir>   (then tools/sculta/build.sh packs them)
Model space: x = side (blinkL is x < 0), -y = forward, z = up, metres. In glTF the front faces +z."""
import subprocess, sys, os, math
SC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
f = lambda v: f'{v:.4f}'
pt = lambda p: '(' + ','.join(f(c) for c in p) + ')'

def cr(rows, x):
    """smooth interpolation through station rows (first column is the parameter)"""
    for i in range(len(rows) - 1):
        if rows[i][0] <= x <= rows[i + 1][0]: break
    a, b = rows[i], rows[i + 1]; p, n = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 2)]
    h = b[0] - a[0]; t = (x - a[0]) / h; out = []
    for k in range(1, len(a)):
        ma = (b[k] - p[k]) / max(1e-6, b[0] - p[0]) * h; mb = (n[k] - a[k]) / max(1e-6, n[0] - a[0]) * h
        t2, t3 = t * t, t * t * t
        out.append((2*t3 - 3*t2 + 1) * a[k] + (t3 - 2*t2 + t) * ma + (-2*t3 + 3*t2) * b[k] + (t3 - t2) * mb)
    return out

def hull(rows, n, half):
    """body: cross-sections from tail to nose; half(w, b, t) = the right side from bottom to top centre"""
    s0, s1 = rows[0][0], rows[-1][0]; xs = [r[0] for r in rows]
    for i in range(n + 1):
        x = s0 + (s1 - s0) * i / n
        if min(abs(x - q) for q in xs) > 0.06: xs.append(x)
    secs = []
    for x in sorted(xs):
        r = half(*(cr(rows, x) if x < s1 else rows[-1][1:]))
        secs.append((x, r + [(-px, py) for px, py in reversed(r)]))
    return 'loft([' + ','.join(f'({f(x)},[{",".join(pt(p) for p in s)}])' for x, s in secs) + '])|rot(90,0,0)'

def car_half(w, b, t):
    h = t - b
    return [(w*.80, b), (w*.93, b + h*.05), (w*.975, b + h*.18), (w, b + h*.42), (w*.995, b + h*.60),
            (w*.972, b + h*.76), (w*.94, b + h*.88), (w*.885, b + h*.96), (w*.78, t), (w*.40, t + .022), (w*.1, t + .03)]

def rrect(hx, y0, y1, r, n=4):
    out = []
    for cx, cy, a0 in ((hx - r, y1 - r, 0), (-hx + r, y1 - r, 90), (-hx + r, y0 + r, 180), (hx - r, y0 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out

def cabin(g, d=0.0):
    """greenhouse: base z, roof z, (rear, front) at base and at roof, half widths; d = inset (the glass)"""
    z0, z1, r0, f0, r1, f1, w0, w1 = g; lv = []
    for u in (0, .25, .5, .75, .93, 1.0):
        e = u - .2 * u * (1 - u)      # slight outward bow of the screens
        lv.append((z0 + (z1 - z0) * u, w0 + (w1 - w0) * (u ** 1.25), r0 + (r1 - r0) * e, f0 + (f1 - f0) * e))
    w, r, q = lv[-1][1:]; lv += [(z1 + .022, w - .045, r + .07, q - .07), (z1 + .036, w - .16, r + .22, q - .22)]
    return 'loft([' + ','.join(f'({f(z - (d * 1.4 if i > 4 else 0))},[{",".join(pt(p) for p in rrect(w - d, -(q - d), -(r + d), .12))}])' for i, (z, w, r, q) in enumerate(lv)) + '])'

def box(x0, x1, fw0, fw1, z0, z1):   # fw = forward
    return f'box({f(x1-x0)},{f(fw1-fw0)},{f(z1-z0)},at=({f((x0+x1)/2)},{f(-(fw0+fw1)/2)},{f((z0+z1)/2)}))'
both = lambda x0, x1, *a: [box(x0, x1, *a), box(-x1, -x0, *a)]
poly = lambda P: '[' + ','.join(pt(p) for p in P) + ']'
def ccw(P): return P if sum(a[0]*b[1] - b[0]*a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P[::-1]
side_prism = lambda P: f'extrude2d({poly(ccw(P))},-2,2)|rot(90,0,0)|rot(0,0,-90)'          # (forward, z) through the width
front_prism = lambda P, a, b: f'extrude2d({poly(ccw(P))},{f(a)},{f(b)})|rot(90,0,0)'        # (x, z) along forward
pick = lambda src, bs: [f'({src} | intersect({b}))' for b in bs]
def part(L, n, items):
    for i, it in enumerate(items): L.append(f'_{n}{i} = {it}')
    L.append(f'{n} = ' + (f'_{n}0' if len(items) == 1 else f'union([{",".join(f"_{n}{i}" for i in range(len(items)))}])') + ' | smooth(38)')

def car(name, S):
    L = []; a = L.append; WR = S['wheel']; AF, AR = S['axles']
    a(f'_h = {hull(S["body"], 20, car_half)}')
    for i, ax in enumerate((AF, AR)):
        for j, sx in enumerate((-1, 1)): a(f'_a{i}{j} = cyl({f(WR + .055)},0.5,segs=28,axis=x,at=({f(sx * .87)},{f(-ax)},{f(WR)}))')
    a('_body = _h | cut([_a00,_a01,_a10,_a11])')
    z0, z1, r0, q0, r1, q1, w0, w1 = S['cab']
    a(f'_cab = {cabin(S["cab"])}'); a(f'_gl = {cabin(S["cab"], .016)}')
    cuts = []
    for i, P in enumerate(S['side']): a(f'_s{i} = {side_prism(P)}'); cuts.append(f'_s{i}')
    zb, zt = z0 + .06, z1 - .045
    wt = lambda z: w0 + (w1 - w0) * ((z - z0) / (z1 - z0))
    scr = [(-(wt(zb) - .075), zb), (wt(zb) - .075, zb), (wt(zt) - .085, zt), (-(wt(zt) - .085), zt)]
    a(f'_ws = {front_prism(scr, (q0 + q1) / 2 - .45, q0 + .5)}'); a(f'_rs = {front_prism(scr, r0 - .5, (r0 + r1) / 2 + .30)}')
    a(f'_frame = _cab | cut([{",".join(cuts + ["_ws", "_rs"])}])')
    m = S['mirror']
    for n, s in (('_mir', 1), ('_mir2', -1)): a(f'{n} = box(0.17,0.10,0.115,at=({f(s * m[0])},{f(-m[1])},{f(m[2])})) | bevel(all,0.028,segs=2)')
    a('paint = _body | add(_frame) | add([_mir,_mir2]) | smooth(38)')
    a('glass = _gl | smooth(38)')
    # panels that follow the body: a slightly pushed-out copy of the hull, kept only inside a box
    a('_fr = _body | move(0,-0.012,0)'); a('_rr = _body | move(0,0.012,0)'); a('_sd = _body | scale(1.006,1,1)')
    part(L, 'head', pick('_fr', S['head'])); part(L, 'tail', pick('_rr', S['tail']))
    x0, x1, bf, br = S['blink']
    part(L, 'blinkL', pick('_fr', [box(-x1, -x0, *bf)]) + pick('_rr', [box(-x1, -x0, *br)]))
    part(L, 'blinkR', pick('_fr', [box(x0, x1, *bf)]) + pick('_rr', [box(x0, x1, *br)]))
    trim = pick('_fr', S['trimF']) + pick('_rr', S['trimR']) + pick('_sd', both(.7, 1.1, AR + WR + .07, AF - WR - .07, .1, S['sill']))
    for d, lo, hi in S['seams']: trim += pick('_sd', both(.7, 1.1, d - .006, d + .006, lo, hi))
    trim.append(f'box(1.20,{f(AF - AR + .55)},0.10,at=(0,{f(-(AF + AR) / 2)},{f(S["sill"] + .03)}))')
    trim += [f'box(0.24,0.05,0.03,at=({f(sx * (m[0] - .13))},{f(-m[1])},{f(m[2] - .035)}))' for sx in (-1, 1)]
    if S.get('rails'):
        x, r, q, z = S['rails']; trim += [f'(box(0.05,{f(q - r)},0.06,at=({f(sx * x)},{f(-(q + r) / 2)},{f(z)})) | bevel(all,0.015))' for sx in (-1, 1)]
    if S.get('clad'): trim += [f'(_sd | intersect(cyl({f(WR + .12)},3,segs=28,axis=x,at=(0,{f(-ax)},{f(WR)}))))' for ax in (AF, AR)]
    part(L, 'trim', trim)
    hx, p = S['handle'], S['plate']
    part(L, 'chrome', pick('_fr', S.get('chrome', [])) + [f'(box(0.03,0.17,0.028,at=({f(sx * hx[0])},{f(-d)},{f(hx[1])})) | bevel(all,0.008))' for d in hx[2] for sx in (-1, 1)]
         + [f'box(0.34,0.03,0.11,at=(0,{f(-p[0])},{f(p[1])}))', f'box(0.34,0.03,0.11,at=(0,{f(-p[2])},{f(p[3])}))'])
    run(name, L)

def run(name, L):
    src = os.path.join(OUT, name + '.sculta'); open(src, 'w').write('\n'.join(L) + '\n')
    r = subprocess.run([SC, 'eval', '--no-strict', '--scene', '--out', os.path.join(OUT, name + '.glb'), '--render', os.path.join(OUT, name + '.png'), src], capture_output=True, text=True)
    print('==', name, r.returncode, (r.stdout + r.stderr)[-1300:])

SEDAN = dict(wheel=.335, axles=(1.29, -1.27),
  body=[(-2.10,.66,.44,.84),(-2.06,.77,.36,.92),(-1.92,.86,.27,.965),(-1.35,.91,.215,.975),(-.4,.92,.20,.955),(.6,.92,.20,.925),(1.1,.915,.205,.885),(1.6,.89,.215,.815),(1.9,.835,.235,.745),(2.05,.75,.27,.68),(2.10,.66,.32,.62)],
  cab=(.86, 1.385, -1.72, 1.12, -.98, .10, .815, .60),
  side=[[(.78,.955),(.16,1.335),(-.36,1.335),(-.36,.955)], [(-.43,.955),(-.43,1.335),(-.86,1.325),(-1.32,1.02),(-1.30,.955)]],
  mirror=(.93, .70, .985), sill=.285, seams=[(.80,.29,.88),(-.40,.29,.92),(-1.02,.66,.93)],
  head=both(.42,1.0,1.55,2.3,.575,.675), tail=both(.36,1.0,-2.3,-1.78,.715,.83),
  blink=(.60,1.0,(1.55,2.3,.535,.565),(-2.3,-1.78,.675,.705)),
  trimF=[box(-.40,.40,1.8,2.3,.52,.63), box(-.62,.62,1.8,2.3,.30,.42)], trimR=[box(-.72,.72,-2.3,-1.9,.2,.42)],
  chrome=[box(-.42,.42,1.8,2.3,.638,.652)], handle=(.915,.80,(-.20,-.80)), plate=(2.115,.47,-2.115,.60))
SUV = dict(wheel=.39, axles=(1.31, -1.29),
  body=[(-2.08,.74,.48,1.0),(-2.04,.84,.40,1.08),(-1.9,.90,.34,1.11),(-1.3,.935,.30,1.11),(-.4,.94,.29,1.09),(.6,.94,.29,1.07),(1.1,.935,.29,1.05),(1.6,.915,.30,1.01),(1.9,.87,.32,.94),(2.05,.80,.36,.87),(2.10,.73,.41,.81)],
  cab=(1.0, 1.70, -1.98, 1.08, -1.72, .26, .835, .68),
  side=[[(.80,1.13),(.30,1.64),(-.36,1.64),(-.36,1.13)], [(-.43,1.13),(-.43,1.64),(-1.08,1.64),(-1.08,1.13)], [(-1.15,1.13),(-1.15,1.63),(-1.60,1.61),(-1.72,1.13)]],
  mirror=(.96, .72, 1.18), sill=.42, seams=[(.80,.43,1.03),(-.40,.43,1.06),(-1.10,.82,1.08)], clad=True, rails=(.56,-1.45,.05,1.75),
  head=both(.48,1.0,1.5,2.3,.775,.875), tail=both(.62,1.0,-2.3,-1.72,.74,1.03),
  blink=(.60,1.0,(1.5,2.3,.715,.755),(-2.3,-1.72,.69,.725)),
  trimF=[box(-.44,.44,1.8,2.3,.62,.85), box(-.80,.80,1.8,2.3,.30,.50)], trimR=[box(-.82,.82,-2.3,-1.85,.3,.55)],
  chrome=[box(-.46,.46,1.8,2.3,.862,.88)], handle=(.935,.93,(-.20,-.84)), plate=(2.115,.56,-2.095,.66))

def bus():
    L = []; a = L.append; WR = .5; ax = (3.45, -3.25)
    half = lambda w, b, t: [(w*.97, b), (w, b + .08), (w, b + .8), (w*.995, b + 1.45), (w*.975, t - .32), (w*.94, t - .13), (w*.86, t - .03), (w*.6, t + .02), (w*.1, t + .03)]
    a(f'_h = {hull([(-5.25,1.17,.42,2.98),(-5.18,1.23,.35,3.04),(-4.9,1.25,.33,3.06),(0,1.25,.32,3.06),(4.6,1.25,.33,3.06),(5.0,1.235,.34,3.0),(5.18,1.19,.37,2.92),(5.25,1.12,.42,2.82)], 6, half)}')
    A = []
    for y in ax:
        for sx in (-1, 1): a(f'_a{len(A)} = cyl(0.60,0.7,segs=28,axis=x,at=({sx * 1.15},{f(-y)},{WR}))'); A.append(f'_a{len(A)}')
    pods = ['(box(1.7,2.6,0.24,at=(0,1.6,3.16)) | bevel(top_rim,0.07,segs=2))', '(box(1.5,1.2,0.18,at=(0,-2.6,3.13)) | bevel(top_rim,0.05,segs=2))']
    a(f'_body = _h | cut([{",".join(A)}])'); a('paint = _body | add([' + ','.join(pods) + ']) | smooth(35)')
    a('_fr = _body | move(0,-0.014,0)'); a('_rr = _body | move(0,0.014,0)'); a('_sd = _body | scale(1.010,1,1)'); a('_st = _body | scale(1.006,1,1)')
    doors = [(4.12, 5.02), (-.55, .75)]     # the curb side is x < 0
    left = [(-4.7 + i * 1.36, -4.7 + i * 1.36 + 1.26) for i in range(7)]
    right = [(-4.7, -3.6), (-3.5, -2.2), (-2.1, -.70), (.90, 2.35), (2.45, 3.95)]
    part(L, 'glass', pick('_sd', [box(.8, 1.4, p, q, 1.52, 2.52) for p, q in left] + [box(-1.4, -.8, p, q, 1.52, 2.52) for p, q in right]
         + [b for p, q in doors for b in (box(-1.4, -.8, p + .07, (p + q) / 2 - .03, .62, 2.42), box(-1.4, -.8, (p + q) / 2 + .03, q - .07, .62, 2.42))])
         + pick('_fr', [box(-1.08, 1.08, 4.9, 5.5, 1.28, 2.46)]) + pick('_rr', [box(-.95, .95, -5.5, -5.0, 1.62, 2.42)]))
    part(L, 'sign', pick('_fr', [box(-.85, .85, 4.8, 5.5, 2.54, 2.76)]))
    part(L, 'stripe', pick('_st', [box(.8, 1.4, -5.15, 5.1, 1.22, 1.36)] + [box(-1.4, -.8, p, q, 1.22, 1.36) for p, q in ((-5.15, -.62), (.82, 4.05))]) + pick('_fr', [box(-1.15, 1.15, 5.0, 5.5, 1.10, 1.22)]))
    tr = pick('_fr', [box(-1.15, 1.15, 5.0, 5.5, .3, .58)]) + pick('_rr', [box(-1.15, 1.15, -5.5, -5.0, .3, .58), box(-.7, .7, -5.5, -5.0, .8, 1.15)])
    tr += pick('_st', both(.8, 1.4, ax[1] + .65, ax[0] - .65, .2, .46) + [box(-1.4, -.8, p, q, .47, 2.5) for p, q in doors])
    tr += [f'(box(0.10,0.16,0.42,at=({sx * 1.42},-5.05,2.15)) | bevel(all,0.03))' for sx in (-1, 1)] + [f'box(0.34,0.05,0.05,at=({sx * 1.27},-5.05,2.40))' for sx in (-1, 1)]
    part(L, 'trim', tr + ['box(1.7,8.0,0.12,at=(0,0,0.42))'])
    part(L, 'head', pick('_fr', both(.62, 1.10, 4.9, 5.5, .70, .90))); part(L, 'tail', pick('_rr', both(.82, 1.2, -5.5, -5.0, .80, 1.25)))
    for nm, x0, x1 in (('blinkL', -1.2, -.72), ('blinkR', .72, 1.2)): part(L, nm, pick('_fr', [box(x0, x1, 4.9, 5.5, .94, 1.02)]) + pick('_rr', [box(x0, x1, -5.5, -5.0, 1.30, 1.42)]))
    part(L, 'chrome', ['box(0.44,0.03,0.13,at=(0,-5.27,0.66))', 'box(0.44,0.03,0.13,at=(0,5.27,0.66))'])
    run('bus', L)

def wheel():      # radius 1, outer face toward +x; scaled for each vehicle
    t = [(.60,-.30),(.80,-.33),(.93,-.31),(.985,-.25),(1.0,-.12),(1.0,.12),(.985,.25),(.93,.31),(.80,.33),(.66,.30),(.64,.24),(.64,-.24)]
    L = [f'tyre = revolve({poly(t)},segs=32) | rot(0,90,0) | smooth(40)',
         '_barrel = pipe(0.645,0.585,0.50)',
         '_hub = cyl(0.15,0.30,segs=20,at=(0,0,0.03)) | bevel(top_rim,0.03)']
    sp = []
    for i in range(5):
        for j, o in enumerate((-9, 9)):
            L.append(f'_p{i}{j} = loft([(0.10,[(-0.05,0.02),(0.05,0.02),(0.04,0.17),(-0.04,0.17)]),(0.62,[(-0.035,0.10),(0.035,0.10),(0.025,0.235),(-0.025,0.235)])]) | rot(90,0,0) | rot(0,0,{i * 72 + o})'); sp.append(f'_p{i}{j}')
    L += [f'rim = _barrel | add([_hub,{",".join(sp)}]) | rot(0,90,0) | smooth(30)', 'disc = cyl(0.60,0.03,segs=24,at=(0,0,-0.10)) | rot(0,90,0)']
    run('wheel', L)

car('sedan', SEDAN); car('suv', SUV); bus(); wheel()
