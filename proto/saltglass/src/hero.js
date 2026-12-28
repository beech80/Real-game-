// Poses the Paper Heron and Ines: springs for the hull, sail and body, two-bone limbs, cloth.
import { T } from '../../kit/src/gfx.js'; import { clamp, lerp } from '../../kit/src/vec.js';
const M = () => new T.Matrix4(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), E = new T.Euler(), Q = new T.Quaternion(), I1 = V(1, 1, 1), X = V(), Y = V(), Z = V();
const spring = (k, c) => ({ x: 0, v: 0, to(t, dt) { this.v += ((t - this.x) * k - this.v * c) * dt; this.x += this.v * dt; return this.x; } });
export const euler = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, o = 'YXZ') => m.compose(X.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, o)), Y.set(s, s, s));
// limb matrix: model runs along -Z from A to B, its top (+Y) turned to the pole
function limb(m, A, B, pole) { Z.copy(A).sub(B).normalize(); X.copy(pole).cross(Z).normalize(); Y.copy(Z).cross(X); m.makeBasis(X, Y, Z); m.setPosition(A.x, A.y, A.z); return m; }
function ik(A, B, l1, l2, pole, out) { const d = V().copy(B).sub(A), L = clamp(d.length(), .05, (l1 + l2) * .995); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), a = Math.acos(clamp(c, -1, 1)), p = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); return out.copy(A).addScaledVector(d, l1 * Math.cos(a)).addScaledVector(p, l1 * Math.sin(a)); }
export function createHero(G) {
  const B = {}; for (const k of ['hull', 'outL', 'outR', 'sail', 'rotor', 'tor', 'head']) B[k] = G.batch(k, 1, { shadow: !['rotor', 'head'].includes(k), see: k === 'rotor' ? 'main' : 'both' }); for (const k of ['uarm', 'farm', 'thi', 'shi']) B[k] = G.batch(k, 2, { shadow: false, see: 'main' }); for (const k of ['pen', 'scarf', 'tail']) B[k] = G.batch(k, 2, { double: true, shadow: false, see: k === 'scarf' ? 'both' : 'main' });
  const s = { roll: spring(70, 11), pitch: spring(60, 9), sail: spring(46, 5.5), lean: spring(52, 10), fwd: spring(60, 11), fl: spring(160, 13), fr: spring(160, 13), look: spring(60, 13), heave: spring(120, 12), slip: spring(80, 14) }, R = M(), W = M(), L = M(), H = {}; let rot = 0;
  const P = (m, x, y, z) => V(x, y, z).applyMatrix4(m);
  // o: { x, y, s, a, v, steer, slip, carve, charge, boost, air, stun, t, idle, turnHead }
  H.pose = (o, dt) => {
    const sp = clamp(o.v / 50, 0, 1.4), t = o.t, bump = (Math.sin(t * 23) * .4 + Math.sin(t * 37.3) * .3 + Math.sin(t * 9.1) * .5) * .012 * sp * (1 + 3 * (o.rough || 0)); const slip = s.slip.to(o.slip, dt), turn = o.steer;
    const roll = s.roll.to(o.air ? -turn * .10 : -turn * .10 - slip * .42 + (o.stun > 0 ? Math.sin(t * 34) * .16 * o.stun : 0), dt), pitch = s.pitch.to(o.air ? clamp(o.vy * .022, -.25, .28) : (o.ramp ? .22 : 0) + (o.boost > 0 ? .075 : 0) + (o.carve ? -.02 : 0), dt), heave = s.heave.to(o.kick || 0, dt), hy = o.y + bump + heave - .02 + Math.abs(roll) * .28 + (o.idle ? Math.sin(t * .9) * .008 : 0);
    euler(R, o.x, hy, -o.s, pitch + bump * .6, -o.a, roll); H.root = R; const add = (b, m, ...e) => { b.reset(); b.add(m.elements, ...e); }, W2 = (l) => W.multiplyMatrices(R, l), gl = o.charge, lv = Math.floor(gl * 3 + .001), col = gl > .02 ? [[.16, .85, .90], [.35, 1, .80], [1, .72, .28], [1, .42, .18]][lv] : o.boost > 0 ? [1, .55, .22] : [.10, .42, .46], em = o.boost > 0 ? 9 : 1.3 + gl * 13 * (lv >= 3 ? 1 + .4 * Math.sin(t * 40) : 1);
    add(B.hull, R, ...[.35, 1, .85], 0, 2.2, 0); const fx = clamp(slip * 1.2 + turn * .15, -1, 1), fl = s.fl.to(clamp(fx, 0, 1) * -.13 + bump * 3, dt), fr = s.fr.to(clamp(-fx, 0, 1) * .13 - bump * 3, dt);
    add(B.outL, W2(euler(L, -.3, .62, .25, 0, 0, fl)), ...col, 0, em); add(B.outR, W2(euler(L, .3, .62, .25, 0, 0, fr)), ...col, 0, em);
    // the sail falls to whichever side is down-wind of the turn, and snaps across when the turn changes
    const want = clamp((turn + slip * 1.6) * 1.1, -1, 1), side = Math.abs(want) > .12 ? want : (s.sail.x >= 0 ? .8 : -.8), sa = s.sail.to(side * .66 + Math.sin(t * 1.7) * .03, dt); add(B.sail, W2(euler(L, 0, .92, -.55, 0, sa, 0)), 1, 1, 1, 0, .4 + sp + Math.min(2.5, Math.abs(s.sail.v) * .35), -2); H.sailV = s.sail.v;
    rot += dt * (3 + o.v * .8); add(B.rotor, W2(euler(L, 0, 4.42, .52, 1.57, rot, 0, .42))); H.lamp = P(R, .13, .965, 2.42); H.mast = P(R, 0, 4.4, .55); B.pen.reset(); W2(euler(L, 0, 4.30, .56, .05, 0, 0)); B.pen.add(W.elements, 1, 1, 1, 0, sp, -1, 0, .3);
    // --- Ines. Pelvis slides across and she hangs out over the inside blade in a carve
    const lean = s.lean.to(o.idle ? 0 : clamp(turn * .32 + slip * .95, -1, 1), dt), fwd = s.fwd.to(o.idle ? .16 : .74 + sp * .10 + (o.boost > 0 ? .16 : 0) - (o.air ? .22 : 0) - (o.stun > 0 ? .3 : 0) - Math.abs(lean) * .12, dt), br = Math.sin(t * 2.1) * .012; const px = lean * .30, py = .80 - Math.abs(lean) * .05 + (o.air ? .16 : 0) + (o.idle ? .02 : 0) - heave * .6, pz = .93 + Math.abs(lean) * .05;
    const tor = M(); tor.multiplyMatrices(R, euler(L, px, py, pz, -fwd + br, -lean * .30, -lean * .62)); add(B.tor, tor); const neck = P(tor, 0, .50, .0), look = s.look.to(o.turnHead ?? clamp(turn * .45 + slip * .5, -.8, .8), dt); const hd = M().multiplyMatrices(tor, euler(L, 0, .50, .005, fwd * .86 + (o.nod || 0) - .04, -look, lean * .45)); add(B.head, hd); H.head = P(hd, 0, .17, 0);
    B.scarf.reset(); for (const k of [0, 1]) { euler(L, neck.x + (k ? .05 : -.06) * Math.cos(o.a), neck.y + .03, neck.z + .08, .10 + (o.idle ? -1.0 : 0) + k * .12 - o.vy * .02, -o.a * 1 + (k ? .10 : -.08) + slip * .6, 0); L.scale(V(1, 1, o.idle ? .75 : 1.15 - k * .3)); B.scarf.add(L.elements, 1, 1, 1, 0, sp * 1.4 + (o.idle ? .1 : 0), -1, 0, k * .37); }
    B.tail.reset(); const tl = M().multiplyMatrices(tor, euler(L, 0, .06, .02, (o.idle ? -.5 : .35 * fwd) - .15, 0, 0)); B.tail.add(tl.elements, 1, 1, 1, 0, sp * .5, -1, 0, .8);
    B.uarm.reset(); B.farm.reset(); B.thi.reset(); B.shi.reset(); const el = V(), up = V(), bar = o.idle ? 0 : clamp(turn * .10, -.1, .1);
    for (const q of [-1, 1]) { const sh = P(tor, q * .185, .43, -.01), gr = o.idle && q > 0 ? P(tor, .30, .13, -.16) : P(R, q * .345, 1.005 + q * bar * .3, .325 + q * bar), pole = V(q * .9, -.55, .35).transformDirection(R); ik(sh, gr, .27, .30, pole, el); up.copy(pole); B.uarm.add(limb(L, sh, el, up).elements); B.farm.add(limb(L, el, gr, up).elements);
      const hp = P(tor, q * .095, -.01, 0), ft = o.idle ? P(R, q * .15, .60, .46) : P(R, q * (.17 + Math.max(0, lean * q) * .10), .59, .50), pl = V(q * .35, 1, -.25).transformDirection(R); ik(hp, ft, .40, .42, pl, el); B.thi.add(limb(L, hp, el, pl).elements); B.shi.add(limb(L, el, ft, V(q * .15, .35, -1).transformDirection(R)).elements); }
    H.bladeL = P(R, -1.53, 0, .1); H.bladeR = P(R, 1.53, 0, .1); H.stern = P(R, 0, .1, 2.0); H.bow = P(R, 0, .2, -2.2); H.col = col; H.em = em;
  };
  H.hide = () => { for (const k in B) B[k].reset(); }; return H;
}
