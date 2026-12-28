// REAL — the look, sound and feel of Build & Race: smoke, dust, skid marks, engine and tyre sounds, the race display
// (track map, boost, best lap, short messages) and the scenery along each track. No speech anywhere, only sounds.
// Calm & clear mode and "reduce motion" leave out confetti, speed lines and camera shake, and soften every sound.
import * as THREE from 'three';
import { P2W } from './world.js';
import { textTexture } from './scenes.js';
import { tr } from './i18n.js';
import { isCalm } from './calm.js';

export const quietMotion = () => isCalm() || document.body.classList.contains('a11y-calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------------------------------------ particles
const MAX = 260;
/** one pool of soft round puffs for smoke, dust, grass, boost flames and confetti: one draw call, no allocation while racing */
export class Puffs {
  constructor(scene) {
    this.i = 0; this.live = 0;
    this.v = new Float32Array(MAX * 3); this.life = new Float32Array(MAX); this.span = new Float32Array(MAX); this.grow = new Float32Array(MAX); this.fall = new Float32Array(MAX); this.a0 = new Float32Array(MAX);
    const g = this.geo = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3); this.c = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4); this.s = new THREE.BufferAttribute(new Float32Array(MAX), 1);
    for (const [k, a] of [['position', this.p], ['pcol', this.c], ['psize', this.s]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px: { value: 600 } },
      vertexShader: 'attribute vec4 pcol; attribute float psize; uniform float px; varying vec4 vC; void main() { vC = pcol; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = pcol.a <= 0.0 ? 0.0 : min(180.0, psize * px / max(0.5, -m.z)); }',
      fragmentShader: `varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.m = new THREE.Points(g, mat); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, span, grow = 1.5, fall = 0) {
    const i = this.i = (this.i + 1) % MAX;
    this.p.setXYZ(i, x, y, z); this.c.setXYZW(i, r, g, b, a); this.s.setX(i, size);
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.life[i] = this.span[i] = span; this.grow[i] = grow; this.fall[i] = fall; this.a0[i] = a;
  }
  update(dt) {
    const P = this.p.array, C = this.c.array, S = this.s.array, V = this.v;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const k = i * 3, u = Math.max(0, this.life[i] / this.span[i]);
      V[k + 1] -= this.fall[i] * dt; const drag = Math.max(0, 1 - dt * 1.2); V[k] *= drag; V[k + 2] *= drag;
      P[k] += V[k] * dt; P[k + 1] = Math.max(0.05, P[k + 1] + V[k + 1] * dt); P[k + 2] += V[k + 2] * dt;
      S[i] += this.grow[i] * dt; C[i * 4 + 3] = this.a0[i] * Math.min(1, u * 1.6);
    }
    this.p.needsUpdate = this.c.needsUpdate = this.s.needsUpdate = true;
  }
  show(on) { this.m.visible = on; if (!on) { this.life.fill(0); this.c.array.fill(0); this.c.needsUpdate = true; } }
}

// ------------------------------------------------------------------------------------------------ skid marks
const SKIDS = 360;
export class Skids {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(SKIDS * 12), 3); this.p.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p);
    const ix = []; for (let i = 0; i < SKIDS; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0b0b0d, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.i = 0; this.last = [null, null];
  }
  /** wheel 0/1 at (x, z), pointing across the car along (rx, rz) */
  mark(w, x, z, rx, rz) {
    const L = this.last[w];
    if (L && Math.hypot(x - L[0], z - L[1]) < 0.45) return;
    if (L && Math.hypot(x - L[0], z - L[1]) < 6) {
      const i = this.i = (this.i + 1) % SKIDS, k = i * 4, h = 0.13, y = 0.028;
      this.p.setXYZ(k, L[0] - L[2] * h, y, L[1] - L[3] * h); this.p.setXYZ(k + 1, L[0] + L[2] * h, y, L[1] + L[3] * h); this.p.setXYZ(k + 2, x - rx * h, y, z - rz * h); this.p.setXYZ(k + 3, x + rx * h, y, z + rz * h);
      this.p.needsUpdate = true;
    }
    const n = L || (this.last[w] = [0, 0, 0, 0]); n[0] = x; n[1] = z; n[2] = rx; n[3] = rz;
  }
  lift() { this.last[0] = this.last[1] = null; }
  show(on) { this.m.visible = on; this.p.array.fill(0); this.p.needsUpdate = true; this.lift(); }
}

// ------------------------------------------------------------------------------------------------ sounds (made live, nothing to download)
export class RaceSound {
  constructor(audio) {
    this.a = audio; this.ok = !!(audio && audio.ctx); if (!this.ok) return;
    try {
      const c = audio.ctx, bus = this.bus = c.createGain(); bus.gain.value = isCalm() ? 0.35 : 1; bus.connect(audio.sfxBus);
      const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; this.eng = c.createGain(); this.eng.gain.value = 0; lp.connect(this.eng); this.eng.connect(bus);
      this.osc = [['sawtooth', 1], ['square', 0.5], ['triangle', 2.01]].map(([t, k]) => { const o = c.createOscillator(); o.type = t; o.frequency.value = 50 * k; o.connect(lp); o.start(); return [o, k]; });
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.src = [];
      const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(bus); s.start(0, Math.random()); this.src.push(s); return g; };
      this.tyre = noise('bandpass', 950, 3.5); this.wind = noise('bandpass', 420, 0.5); this.crowd = noise('bandpass', 720, 0.8); this.boost = noise('lowpass', 520, 1);
    } catch (e) { this.ok = false; }
  }
  set(g, v, tc = 0.08) { g.gain.setTargetAtTime(v, this.a.ctx.currentTime, tc); }
  update(v, gas, slide, boost, crowd) {
    if (!this.ok) return;
    const gear = Math.min(4, Math.floor(v / 9)), rpm = 0.35 + ((v - gear * 9) / 9) * 0.5 + gear * 0.07, f = 42 + rpm * 75, t = this.a.ctx.currentTime;
    for (const [o, k] of this.osc) o.frequency.setTargetAtTime(f * k, t, 0.06);
    this.lp.frequency.setTargetAtTime(320 + rpm * 500 + gas * 420, t, 0.08);
    this.set(this.eng, 0.028 + gas * 0.03); this.set(this.tyre, slide * 0.13, 0.05); this.set(this.wind, Math.min(1, v / 45) ** 2 * 0.09); this.set(this.crowd, crowd * 0.07, 0.4); this.set(this.boost, boost ? 0.22 : 0, 0.06);
  }
  beep(go) { if (!this.ok || !this.a.on) return; this.a.tone(go ? 880 : 440, this.a.ctx.currentTime, go ? 0.55 : 0.18, 'triangle', 0.16); }
  thud() { if (!this.ok || !this.a.on || isCalm()) return; this.a.tone(85, this.a.ctx.currentTime, 0.16, 'sine', 0.22); }
  play(n) { if (this.a) this.a.play(n); }
  stop() { if (!this.ok) return; this.ok = false; this.bus.gain.setTargetAtTime(0, this.a.ctx.currentTime, 0.15); setTimeout(() => { try { this.osc.forEach(([o]) => o.stop()); this.src.forEach((s) => s.stop()); this.bus.disconnect(); } catch (e) {} }, 900); }
}

// ------------------------------------------------------------------------------------------------ display
const CSS = `
.minihud.race .rx-map { position: absolute; left: max(12px, env(safe-area-inset-left)); top: calc(max(14px, env(safe-area-inset-top)) + 50px); width: 118px; padding: 8px; border-radius: 14px; background: rgba(14,19,34,.72); color: #fff; font: 600 15px/1.35 "Barlow Condensed", sans-serif; }
@media (orientation: portrait) { .minihud.race .mh-tip { left: 144px; right: 12px; width: auto; } }   /* beside the lap panel, not under it */
.minihud.race .rx-map svg { display: block; width: 100%; height: 74px; overflow: visible; }
.minihud.race .rx-map .t { display: flex; justify-content: space-between; gap: 4px; white-space: nowrap; font-size: 14px; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.minihud.race .rx-map .t i { font-style: normal; color: #b9c4de; }
.minihud.race .mh-boost { width: 96px; height: 96px; right: 22px; bottom: calc(max(24px, env(safe-area-inset-bottom)) + 122px); background: #3b4766; color: #e9eefc; font-size: 20px; line-height: 1.1; transition: background .2s, transform .2s; }
.minihud.race .mh-boost.ready { background: linear-gradient(#ffd66b, #f0a52e); color: #141a2c; }
.minihud.race .mh-boost.on { transform: scale(1.08); background: #6fd3ff; color: #0d1c2c; }
.minihud.race .mh-boost .pips { display: flex; gap: 4px; justify-content: center; margin-top: 5px; }
.minihud.race .mh-boost .pips u { width: 18px; height: 7px; border-radius: 4px; background: rgba(0,0,0,.35); overflow: hidden; }
.minihud.race .mh-boost .pips u b { display: block; height: 100%; width: 100%; background: #fff; transform-origin: left; transform: scaleX(0); }
.minihud.race .mh-boost.ready .pips u b { background: #14203c; }
.minihud.race .rx-msg { position: absolute; top: 24%; left: 0; right: 0; text-align: center; font: 700 30px "Barlow Condensed", sans-serif; color: #fff; text-shadow: 0 2px 10px rgba(0,0,0,.75); opacity: 0; transform: translateY(8px); transition: opacity .2s, transform .2s; }
.minihud.race .rx-msg.show { opacity: 1; transform: none; }
.minihud.race .rx-lights { position: absolute; top: 20%; left: 50%; transform: translateX(-50%); display: flex; gap: 12px; padding: 10px 14px; border-radius: 16px; background: rgba(14,19,34,.85); }
.minihud.race .rx-lights i { width: 34px; height: 34px; border-radius: 50%; background: #2a3146; } .minihud.race .rx-lights i.r { background: #ff4a3a; } .minihud.race .rx-lights i.g { background: #3fd27a; }
.minihud.race .rx-lines { position: absolute; inset: 0; opacity: 0; pointer-events: none; background: repeating-conic-gradient(from 0deg at 50% 46%, rgba(255,255,255,.5) 0 .35deg, transparent .35deg 5deg, rgba(255,255,255,.3) 5deg 5.25deg, transparent 5.25deg 11deg); -webkit-mask: radial-gradient(ellipse at 50% 46%, transparent 48%, #000 95%); mask: radial-gradient(ellipse at 50% 46%, transparent 48%, #000 95%); }
.minihud.race .rx-end { position: absolute; left: 50%; top: calc(max(14px, env(safe-area-inset-top)) + 52px); transform: translateX(-50%); width: max-content; max-width: 88vw; padding: 10px 24px; border-radius: 20px; text-align: center; color: #fff; background: rgba(14,19,34,.9); border-top: 6px solid #e8b23a; font: 600 21px/1.45 "Barlow Condensed", sans-serif; animation: rx-in .35s ease-out; }
.minihud.race .rx-end b { display: block; font-size: 32px; line-height: 1.1; color: #ffd66b; }
.minihud.race.over button, .minihud.race.over .mh-steer, .minihud.race.over .rx-map { display: none; }
@keyframes rx-in { from { opacity: 0; transform: translate(-50%,14px); } }
@media (orientation: portrait) and (max-width: 520px) { .minihud.race .mh-boost { right: 24px; bottom: calc(max(24px, env(safe-area-inset-bottom)) + 214px); } .minihud.race .mh-top b { font-size: 17px; padding: 6px 9px; } }
@media (max-height: 420px) { .minihud.race .mh-boost { right: 26px; bottom: calc(max(24px, env(safe-area-inset-bottom)) + 112px); width: 88px; height: 88px; } .minihud.race .rx-map svg { height: 56px; } .minihud.race .rx-lights, .minihud.race .rx-msg { top: 18%; } }
body.a11y-calm .minihud.race .rx-end { animation: none; } body.a11y-calm .minihud.race .rx-msg { transition: none; }`;
export const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export class RaceHud {
  constructor(S, cars, onBoost) {
    if (!document.getElementById('rx-css')) { const s = document.createElement('style'); s.id = 'rx-css'; s.textContent = CSS; document.head.appendChild(s); }
    const root = this.root = document.getElementById('minihud'); this.dead = !root; if (!root) return;
    root.classList.remove('over'); root.querySelectorAll('.rx, .mh-boost').forEach((e) => e.remove());
    const el = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; root.appendChild(e); return e; };
    const x0 = Math.min(...S.s.map((p) => p.x)), x1 = Math.max(...S.s.map((p) => p.x)), y0 = Math.min(...S.s.map((p) => p.y)), y1 = Math.max(...S.s.map((p) => p.y));
    const path = S.s.filter((_, i) => i % 6 === 0).map((p, i) => `${i ? 'L' : 'M'}${(p.x - x0).toFixed(0)} ${(y1 - p.y).toFixed(0)}`).join('') + 'Z';
    this.org = [x0, y1]; const r = (x1 - x0) / 22;
    this.map = el('rx rx-map', `<svg viewBox="${-r} ${-r} ${x1 - x0 + 2 * r} ${y1 - y0 + 2 * r}" aria-hidden="true"><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="${r * 0.8}" stroke-linejoin="round"/>${cars.map((c, i) => `<circle r="${i ? r * 0.75 : r * 1.15}" fill="${c.dot}" stroke="${i ? '#0e1322' : '#fff'}" stroke-width="${r * 0.3}"/>`).reverse().join('')}</svg><div class="t"><i>${tr('Time')}</i><span class="tm"></span></div><div class="t"><i>${tr('Best lap')}</i><span class="bl"></span></div>`);
    this.dots = [...this.map.querySelectorAll('circle')].reverse(); this.tm = this.map.querySelector('.tm'); this.bl = this.map.querySelector('.bl');
    this.lines = el('rx rx-lines', ''); this.msgEl = el('rx rx-msg', ''); this.msgEl.setAttribute('role', 'status');
    this.lights = el('rx rx-lights', '<i></i><i></i><i></i>');
    this.btn = el('mh-boost', `${tr('Boost')}<span class="pips"><u><b></b></u><u><b></b></u><u><b></b></u></span>`, 'button');
    this.btn.setAttribute('aria-label', tr('Boost')); this.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); onBoost(); });
    this.pips = [...this.btn.querySelectorAll('.pips b')]; this.calm = quietMotion(); this.n = 0;
  }
  msg(t, s = 1.6) { if (this.dead) return; this.msgEl.textContent = t; this.msgEl.classList.add('show'); this.msgT = isCalm() ? s * 1.6 : s; }
  light(n, go) { if (this.dead) return; if (n < 0) { this.lights.style.display = 'none'; return; } [...this.lights.children].forEach((e, i) => { e.className = go ? 'g' : i < n ? 'r' : ''; }); }
  update(dt, d) {
    if (this.dead) return;
    if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.msgEl.classList.remove('show');
    for (let i = 0; i < 3; i++) this.pips[i].style.transform = `scaleX(${Math.max(0, Math.min(1, d.boost * 3 - i)).toFixed(2)})`;
    this.btn.classList.toggle('ready', d.boost >= 0.333); this.btn.classList.toggle('on', d.boosting);
    if (!this.calm) this.lines.style.opacity = d.rush.toFixed(2);
    if (this.n++ % 5) return;   // the map and clock change slower than the picture
    this.tm.textContent = clock(Math.max(0, d.t)); this.bl.textContent = d.best ? clock(d.best) : '–';
    d.cars.forEach((c, i) => { this.dots[i].setAttribute('cx', (c.x - this.org[0]).toFixed(1)); this.dots[i].setAttribute('cy', (this.org[1] - c.y).toFixed(1)); });
  }
  finish(place, time, best, isBest) {
    if (this.dead) return; this.root.classList.add('over'); this.lines.style.opacity = 0; this.msgEl.classList.remove('show');
    const e = document.createElement('div'); e.className = 'rx rx-end'; e.setAttribute('role', 'status');
    const b = document.createElement('b'); b.textContent = '🏁 ' + tr(['First place!', 'Second place!', 'Third place!', 'You finished!'][place - 1] || 'You finished!'); e.appendChild(b);
    for (const t of [`${tr('Time')} ${clock(time)}`, best ? `${tr('Best lap')} ${clock(best)}` : '', isBest ? '⭐ ' + tr('New best lap!') : '']) if (t) { const q = document.createElement('div'); q.textContent = t; e.appendChild(q); }
    this.root.appendChild(e);
  }
}

/** a small name sign that floats above a rival */
export function nameTag(name, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d');
  g.fillStyle = 'rgba(14,19,34,.82)'; g.beginPath(); g.roundRect ? g.roundRect(28, 8, 200, 60, 30) : g.rect(28, 8, 200, 60); g.fill();
  g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.beginPath(); g.arc(58, 38, 13, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 40px "Barlow Condensed", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 142, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(3.2, 1, 1); s.position.y = 2.9; return s;
}

// ------------------------------------------------------------------------------------------------ scenery
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
/** everything beside the road. `root` is merged afterwards (share materials!), `g` keeps what moves or is instanced */
export function dressTrack(id, S, w, root, g, M, OX, OY) {
  const R = rng(id.length * 977 + 5), dummy = new THREE.Object3D(), at = (p, off) => { const L = Math.hypot(p.tx, p.ty) || 1; return [p.x - p.ty / L * off, p.y + p.tx / L * off]; };
  const clear = (x, y, r) => { for (let i = 0; i < S.N; i += 3) if ((S.s[i].x - x) ** 2 + (S.s[i].y - y) ** 2 < r * r) return false; return true; };
  const put = (o, x, y, z, rot) => { o.position.copy(P2W(OX + x, OY + y, z)); o.rotation.y = rot; root.add(o); return o; };
  const inst = (geo, mat, list, cast = true) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, s, r, c], i) => { dummy.position.copy(P2W(OX + x, OY + y, z)); dummy.rotation.set(0, r || 0, 0); dummy.scale.set(...(Array.isArray(s) ? s : [s, s, s])); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (c !== undefined) m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
  const std = (n, c, r = 0.9, o = {}) => Object.assign(new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), { name: n });
  // stacks of tyres and arrow boards on the outside of the tight corners
  const tyres = []; let lastArrow = -99;
  const arrowTex = [1, -1].map((d) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#e8b23a'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#14203c'; x.lineWidth = 24; for (let k = 0; k < 3; k++) { const m = 48 + k * 76; x.beginPath(); x.moveTo(m - d * 18, 22); x.lineTo(m + d * 22, 64); x.lineTo(m - d * 18, 106); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return Object.assign(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), { name: 'MAT_R_SignArrow' }); });
  for (let i = 0; i < S.N; i += 3) {
    const p = S.s[i]; if (p.curv < 0.022) continue;
    const q = S.s[(i + 8) % S.N], out = p.tx * q.ty - p.ty * q.tx > 0 ? -1 : 1;   // the outside of the bend
    const [x, y] = at(p, out * (w / 2 + 4.6)); if (!clear(x, y, w / 2 + 3.4)) continue;
    for (let k = 0; k < 2; k++) tyres.push([x, y, 0.18 + k * 0.34, 1, 0, i % 2 ? 0xe9e9e9 : 0x22242a]);
    if (i - lastArrow > 14) { lastArrow = i; const [ax, ay] = at(p, out * (w / 2 + 6)); const b = put(new THREE.Mesh(new THREE.PlaneGeometry(4, 2), arrowTex[out < 0 ? 1 : 0]), ax, ay, 2, 0); b.lookAt(P2W(OX + S.s[(i + S.N - 14) % S.N].x, OY + S.s[(i + S.N - 14) % S.N].y, 1.6)); }
  }
  const tg = new THREE.TorusGeometry(0.36, 0.18, 6, 12); tg.rotateX(Math.PI / 2); inst(tg, std('MAT_R_Rubber', 0xffffff, 0.95), tyres);
  // banners for the shops of the city, flags, trees and the view far away
  const ads = [['FRESH MART', '#155a2e'], ['DAILY GRIND', '#5a3320'], ['GROW GYM', '#14305f'], ['THREAD & CO', '#6b2450'], ['ROBO LAB', '#1d4f57']].map(([t, bg]) => Object.assign(new THREE.MeshStandardMaterial({ map: textTexture([t], { w: 512, h: 96, bg, border: '#ffffff', font: 'bold 62px "Barlow Condensed", Arial' }), roughness: 0.7 }), { name: 'MAT_R_SignAd' }));
  let a = 0;
  for (let i = 18; i < S.N; i += 34) { const p = S.s[i], sd = a % 2 ? 1 : -1, [x, y] = at(p, sd * (w / 2 + 5)); if (!clear(x, y, w / 2 + 4)) continue; const b = put(new THREE.Mesh(new THREE.PlaneGeometry(7, 1.3), ads[a++ % ads.length]), x, y, 0.85, 0); const n = P2W(p.x - x, p.y - y, 0); b.rotation.y = Math.atan2(n.x, n.z); }
  const flags = [], poles = [];
  for (let i = 0; i < S.N; i += 25) for (const sd of [-1, 1]) { const [x, y] = at(S.s[i], sd * (w / 2 + 7)); if (!clear(x, y, w / 2 + 5)) continue; poles.push([x, y, 2.6, 1]); flags.push([x, y, 4.5, 1, R() * 0.6, [0xd23b2a, 0x2a5bd2, 0xe8b23a, 0x2f8f5a][(i / 25) % 4]]); }
  inst(new THREE.CylinderGeometry(0.05, 0.07, 5.2, 6), M.post, poles);
  const fg = new THREE.PlaneGeometry(1.7, 1, 6, 1); fg.translate(0.85, 0, 0);
  const fm = std('MAT_R_Flag', 0xffffff, 0.8, { side: THREE.DoubleSide }), time = { value: 0 };
  fm.onBeforeCompile = (sh) => { sh.uniforms.rt = time; sh.vertexShader = 'uniform float rt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += sin(position.x * 3.2 - rt * 6.0 + instanceMatrix[3][0]) * 0.16 * position.x;'); };
  if (flags.length) inst(fg, fm, flags, false);
  const trunks = [], crowns = [], cols = id === 'rally' ? [0x2f5d33, 0x3a6b35, 0x28502f] : [0x4b8a3a, 0x5d9a42, 0x3f7a38, 0x7a9c3e];
  for (let n = 0, tries = 0; n < (id === 'circuit' ? 60 : 130) && tries < 900; tries++) {
    const p = S.s[Math.floor(R() * S.N)], [x, y] = at(p, (R() < 0.5 ? -1 : 1) * (w / 2 + 11 + R() * 46)); if (!clear(x, y, w / 2 + 10)) continue; n++;
    const s = 0.8 + R() * 0.8, c = cols[Math.floor(R() * cols.length)]; trunks.push([x, y, 1.5 * s, s, R() * 6]);
    if (id === 'rally') { crowns.push([x, y, 3.6 * s, [s, s * 1.25, s], R() * 6, c]); crowns.push([x, y, 5.6 * s, [s * 0.68, s, s * 0.68], R() * 6, c]); }
    else { crowns.push([x, y, 4 * s, [s, s * 0.9, s], R() * 6, c]); crowns.push([x + 1.1 * s, y + 0.5 * s, 4.9 * s, s * 0.66, R() * 6, c]); }
  }
  inst(new THREE.CylinderGeometry(0.18, 0.3, 3, 6), std('MAT_R_Bark', 0x5a3d26), trunks);
  inst(id === 'rally' ? new THREE.ConeGeometry(1.9, 3.8, 7) : new THREE.IcosahedronGeometry(2.1, 1), std('MAT_R_Leaf', 0xffffff, 0.9), crowns);
  const far = [];
  for (let k = 0; k < 44; k++) { const t = k / 44 * Math.PI * 2 + R() * 0.1, d = 330 + R() * 90, x = 40 + Math.cos(t) * d, y = 95 + Math.sin(t) * d; if (id === 'circuit') { const h = 30 + R() * 75; far.push([x, y, h / 2, [18 + R() * 20, h, 18 + R() * 20], t, [0x8b94a8, 0xa39a92, 0x77839b, 0xb3aca2][k % 4]]); } else far.push([x, y, -4, [60 + R() * 50, 22 + R() * (id === 'rally' ? 60 : 26), 60 + R() * 50], t, id === 'rally' ? 0x6f8a6a : 0x6fa05a]); }
  const box = id === 'circuit'; let fmat = std('MAT_R_Far', 0xffffff, 0.95);
  if (box) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 128); for (let r = 0; r < 14; r++) for (let q = 0; q < 6; q++) { x.fillStyle = R() < 0.5 ? '#5a6b86' : '#7e91ae'; x.fillRect(5 + q * 10, 5 + r * 9, 6, 5); } fmat.map = new THREE.CanvasTexture(c); fmat.map.colorSpace = THREE.SRGBColorSpace; }
  inst(box ? new THREE.BoxGeometry(1, 1, 1) : new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), fmat, far, false);
  // the crowd: two stands' worth of fans in three groups that bounce at different times
  const fans = [[], [], []], heads = [[], [], []], stand = (i, off) => {
    const p = S.s[i], ang = Math.atan2(p.tx, p.ty), dx = -p.ty, dy = p.tx, L = Math.hypot(dx, dy) || 1, sd = Math.sign(off);
    for (let r = 0; r < 4; r++) {
      const [x, y] = at(p, off + sd * r * 2); put(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.7 + r * 0.7, 30), M.stand), x, y, (0.7 + r * 0.7) / 2, Math.PI - ang);
      for (let k = 0; k < 17; k++) if (R() < 0.8) { const u = -14 + k * 1.75 + R() * 0.6, fx = x + p.tx * u, fy = y + p.ty * u, z = 0.7 + r * 0.7, j = Math.floor(R() * 3); fans[j].push([fx, fy, z + 0.45, 1, 0, [0xd23b2a, 0x2a5bd2, 0xe8b23a, 0x2f8f5a, 0x7b3fb0, 0xf1f1f1][Math.floor(R() * 6)]]); heads[j].push([fx, fy, z + 1.08, 1, 0, [0xd9812f, 0x8a8d96, 0xc98a4a, 0xf1ece4, 0x6b4a34][Math.floor(R() * 5)]]); }
    }
    const [rx, ry] = at(p, off + sd * 3.5); put(new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.2, 31), M.roof), rx, ry, 6.4, Math.PI - ang);
    for (const u of [-15, 0, 15]) { const [qx, qy] = at(p, off + sd * 7.6); put(new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.4, 0.25), M.post), qx + p.tx * u, qy + p.ty * u, 3.2, 0); }
    return P2W(OX + p.x + dx / L * off, OY + p.y + dy / L * off, 0);
  };
  const stands = [];
  for (const [i, off] of [[4, -(w / 2 + 9)], [Math.floor(S.N * 0.52), w / 2 + 9], [Math.floor(S.N * 0.3), w / 2 + 9]]) { const [x, y] = at(S.s[i], off * 1.35); if (clear(x, y, w / 2 + 6)) stands.push(stand(i, off)); }
  const bg = new THREE.CapsuleGeometry(0.26, 0.4, 3, 8), hg = new THREE.SphereGeometry(0.23, 8, 6), cm = std('MAT_R_Fabric', 0xffffff, 0.85);
  const crowd = [0, 1, 2].map((j) => [inst(bg, cm, fans[j], false), inst(hg, cm, heads[j], false)]);
  return {
    stands,
    /** excitement 0..1 makes them bounce; calm mode keeps them seated */
    tick(t, ex) { time.value = quietMotion() ? 0.4 : t; const q = quietMotion() ? 0 : ex; crowd.forEach((pair, j) => { const y = Math.abs(Math.sin(t * (5 + j * 0.7) + j * 2)) * 0.28 * q; for (const m of pair) if (m) m.position.y = y; }); },
  };
}
