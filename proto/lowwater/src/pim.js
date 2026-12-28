// Pim: a small jointed figure. Feet are driven by distance walked, the lantern is a real pendulum, and idle gestures play when nothing happens.
import { T } from '../../kit/src/gfx.js'; import { clamp, lerp, wrap } from '../../kit/src/vec.js';
const PV = { body: [0, 0, 0], head: [0, .67, 0], armL: [-.135, .59, 0], armR: [.135, .59, 0], legL: [-.082, .32, 0], legR: [.082, .32, 0], tail: [-.055, .655, -.105] }, sm = (t) => t * t * (3 - 2 * t), ss = (a, b, x) => sm(clamp((x - a) / (b - a), 0, 1));
export const SC = 1.18;
export function createPim(G) {
  const B = {}, O = {}, root = new T.Object3D(), hip = new T.Object3D(); root.add(hip); for (const k in PV) { B[k] = G.batch(k, 1); const o = O[k] = new T.Object3D(); o.position.set(...PV[k]); (k.startsWith('leg') ? root : k === 'body' ? hip : O.body).add(o); } B.lantern = G.batch('lantern', 1);
  const P = { root, pos: [0, 0, 0], yaw: 0, want: 0, dist: 0, lampP: [0, 0, 0], hidden: false }, L = new T.Object3D(), hand = new T.Vector3(), pend = { x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0 }; let walk = 0, idle = 0, g = null, gt = 0, blink = 0, last = '', look = 0, lookV = 0, hopT = 9, landT = 9, lift = 0, shake = 9, cheer = 9, lean = 0, py = 0;
  const G_ = { look: 3.2, lantern: 3.4, kick: 2.6, hood: 2.4, tip: 2.8, wave: 1.8, rub: 2.2, sway: 4 };
  P.hop = () => { hopT = 0; }; P.no = () => { shake = 0; g = null; }; P.cheer = () => { cheer = 0; g = null; }; P.gesture = (n) => { g = n; gt = 0; }; P.busy = () => walk > .1; P.reset = () => { pend.vx = pend.vz = pend.x = pend.z = 0; walk = 0; g = null; idle = 0; shake = cheer = 9; };
  // s: { moving, climb: 0..1 rise per second sign, face: yaw to look at or null, wind, raise: hold the lantern up }
  P.update = (dt, t, s) => {
    const v = s.moving ? 1 : 0; walk += (v - walk) * (1 - Math.exp(-dt * 9)); P.yaw += clamp(wrap(P.want - P.yaw), -dt * 11, dt * 11) * .85; idle = s.moving ? 0 : idle + dt; hopT += dt; landT += dt; shake += dt; cheer += dt;
    if (idle > 3.2 && !g && shake > 2 && cheer > 3) { const o = Object.keys(G_).filter((k) => k !== last && k !== 'wave'); g = last = o[Math.random() * o.length | 0]; gt = 0; } if (g) { gt += dt; if (gt > G_[g] || s.moving) { g = null; idle = s.moving ? 0 : 1.2 - Math.random() * 2; } } const e = g ? ss(0, .35, gt) * ss(G_[g], G_[g] - .4, gt) : 0, is = (k) => (g === k ? e : 0);
    const ph = P.dist * 2 * Math.PI / (.74 * SC / 1.0), sw = Math.sin(ph), cw = Math.cos(ph), br = Math.sin(t * 1.9) * (1 - walk), hp = hopT < .42 ? Math.sin(hopT / .42 * Math.PI) : 0;
    const ch = cheer < 1.4 ? ss(0, .2, cheer) * ss(1.4, 1.0, cheer) : 0, no = shake < .9 ? Math.sin(shake * 19) * ss(.9, .5, shake) : 0; lift += (((s.raise ? 1 : 0) || is('lantern') || ch) - lift) * (1 - Math.exp(-dt * 7));
    root.position.set(...P.pos); root.rotation.y = P.yaw; root.scale.setScalar(SC);
    // body: bob twice a stride, roll with the weight, squash on landing
    hip.position.y = Math.abs(cw) * .022 * walk - .012 * walk + br * .0025 - is('tip') * -.035 - hp * -.0 ; hip.rotation.set(-.10 * walk - is('look') * .05 + is('kick') * .04 + (s.climb || 0) * -.10, sw * .10 * walk + is('sway') * Math.sin(gt * 2.2) * .16, sw * .055 * walk + is('sway') * Math.sin(gt * 2.2 + .7) * .04 + no * .03); hip.scale.set(1, 1 + br * .006 - (hopT > .42 && hopT < .62 ? Math.sin((hopT - .42) / .2 * Math.PI) * .06 : 0), 1); O.body.rotation.set(0, 0, 0);
    const kick = is('kick') * Math.max(0, Math.sin(gt * 5.5)); O.legL.rotation.x = sw * .68 * walk - hp * .5 + is('tip') * 0; O.legR.rotation.x = -sw * .68 * walk + hp * .35 + kick * .7; O.legL.position.y = PV.legL[1] + Math.max(0, cw) * .045 * walk; O.legR.position.y = PV.legR[1] + Math.max(0, -cw) * .045 * walk + kick * .015;
    // head: follows interest, glances about, tilts
    let hy = is('look') * Math.sin(gt * 1.9) * .75 + is('lantern') * -.25 + no * .5, hx = is('look') * -.12 + is('kick') * .28 + br * .012 + is('lantern') * .15 + is('tip') * -.18 - ch * .2 + walk * .06; if (s.face != null && !s.moving) { const d = wrap(s.face - P.yaw); if (Math.abs(d) < 1.6) hy += clamp(d, -.8, .8) * .8; } look += (hy - look) * (1 - Math.exp(-dt * 8)); lookV += (hx - lookV) * (1 - Math.exp(-dt * 8)); O.head.rotation.set(lookV, look, is('look') * .06 + is('hood') * Math.sin(gt * 6) * .05 - look * .08); O.head.position.y = PV.head[1];
    // arms: left swings, right carries the lantern a little ahead
    O.armL.rotation.set(sw * -.55 * walk + br * .02 + is('hood') * 2.75 + is('rub') * 1.9 + is('wave') * 2.7 + ch * 2.6 + hp * .9, is('rub') * -.5, -.16 - .05 * walk - is('wave') * (.35 + Math.sin(gt * 13) * .3) - ch * .35 - hp * .5 + is('hood') * .30 + is('tip') * -.35); O.armR.rotation.set(.62 + sw * .16 * walk + lift * 1.35 + hp * .4 + is('rub') * .1, 0, .20 + is('tip') * .3 + lift * .12);
    O.tail.rotation.set(.12 + walk * -.35 + Math.sin(t * 2.7) * .05 * (1 + s.wind * 3) - s.wind * .25, 0, Math.sin(t * 2.1) * .06 * (1 + s.wind * 2) + sw * .12 * walk);
    root.updateMatrixWorld(true);
    // lantern pendulum in world space
    hand.set(.012, -.315, 0).applyMatrix4(O.armR.matrixWorld); const ax = (hand.x - pend.px) / Math.max(dt, .004), az = (hand.z - pend.pz) / Math.max(dt, .004); pend.px = hand.x; pend.pz = hand.z; const jx = clamp(ax - (pend.ax || 0), -2, 2), jz = clamp(az - (pend.az || 0), -2, 2); pend.ax = ax; pend.az = az; pend.vx += -pend.x * 62 * dt - jx * 2.6 + (Math.sin(t * 2.3) * .4 + 1) * s.wind * dt * 3; pend.vz += -pend.z * 62 * dt - jz * 2.6 + Math.sin(t * 1.7) * s.wind * dt * 3; const da = Math.exp(-dt * 2.2); pend.vx *= da; pend.vz *= da; pend.x = clamp(pend.x + pend.vx * dt, -.8, .8); pend.z = clamp(pend.z + pend.vz * dt, -.8, .8);
    L.position.copy(hand); L.rotation.set(-pend.z, P.yaw, pend.x, 'YXZ'); L.rotation.order = 'XZY'; L.rotation.set(-pend.z, P.yaw, pend.x); L.scale.setScalar(SC * 1.12); L.updateMatrixWorld(true); const lp = new T.Vector3(0, -.155, 0).applyMatrix4(L.matrixWorld); P.lampP[0] = lp.x; P.lampP[1] = lp.y; P.lampP[2] = lp.z; P.phase = ph;
  };
  P.draw = (em) => { for (const k in B) B[k].reset(); if (P.hidden) return; for (const k in PV) B[k].add(O[k].matrixWorld.elements, 1, 1, 1, 0, 1, k === 'body' ? 1 : 0, 0, P.phase); B.lantern.add(L.matrixWorld.elements, 1, 1, 1, 0, em, 0, 0, 0); };
  return P;
}
