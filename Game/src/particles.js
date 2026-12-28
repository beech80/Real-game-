// REAL — weather and life in the air, all from one small pooled system (our own code, no library).
//  * Air: one pool of soft points in a single draw call: rain splashes, steam, dawn mist, sun motes, footsteps, confetti
//  * makeRain: rain that lives on the graphics card (nothing is uploaded per frame)
//  * wetMaterial: puddles on streets and sidewalks that fill while it rains, mirror the sky and the lamps, and dry after
//  * nightLights: a soft halo on every street lamp, and windows that light up one by one at dusk
// Calm mode / reduced motion: no confetti, steam, motes, splashes or ripples, and lighter rain. Nothing here flashes.
import * as THREE from 'three';

const far0 = () => new THREE.Vector3(0, -1e4, 0);
export const FX = { puddle: { value: 0 }, rain: { value: 0 }, time: { value: 0 }, hour: { value: 12 }, lampLevel: { value: 0 }, lamps: { value: [far0(), far0(), far0(), far0()] } };
const rnd = (a, b) => a + Math.random() * (b - a);
let still = false, stillT = 0;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
/** calm mode or reduced motion is on (checked twice a second) */
export const fxCalm = () => still;
const checkCalm = () => { const c = document.body.classList; still = reduce.matches || c.contains('a11y-calm') || c.contains('calm-clear'); };

// ------------------------------------------------------------------------------------------- the pool
const PUFF = 0, DROP = 1, PAPER = 2, MOTE = 3;
const CONF = ['#e9a93a', '#3fbf7a', '#4f8cff', '#e96fa0', '#8f7bff', '#ffd27a'].map((h) => new THREE.Color(h).toArray());
export class Air {
  constructor(max = 420) {
    this.max = max; this.next = 0; this.acc = { splash: 0, mote: 0, mist: 0 }; this.spots = [];
    const F = (n) => new Float32Array(max * n);
    this.p = F(3); this.v = F(3); this.c = F(4); this.s = F(4);          // position, velocity, colour + opacity, size/kind/spin/tumble
    this.life = F(1); this.age = F(1).fill(1); this.grow = F(1); this.size = F(1); this.grav = F(1); this.drag = F(1); this.a = F(1); this.floor = F(1);
    const g = new THREE.BufferGeometry();
    const at = (n, a, k) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.attrs = [at('position', this.p, 3), at('tint', this.c, 4), at('info', this.s, 4)];
    this.uni = { scale: { value: 500 }, light: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 tint, info; uniform float scale; varying vec4 vT; varying vec3 vI;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vT = tint; vI = info.yzw;
          vT.a *= smoothstep(130.0, 70.0, d) * smoothstep(0.35, info.y < 0.5 ? 1.0 + info.x : 0.8, d);   // big puffs fade out before the camera walks through them
          gl_Position = projectionMatrix * mv; gl_PointSize = vT.a < 0.003 ? 0.0 : min(info.x * scale / max(d, 0.1), 420.0); }`,
      fragmentShader: `uniform vec3 light; varying vec4 vT; varying vec3 vI;
        void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = 0.0; vec3 c = vT.rgb;
          if (vI.x < 0.5) { a = pow(max(0.0, 1.0 - length(q)), 1.6); c *= mix(vec3(dot(light, vec3(0.3, 0.55, 0.15)) * 1.5), light, 0.25); }
          else if (vI.x < 1.5) { a = smoothstep(1.0, 0.3, length(q)); c *= light * 1.2; }
          else if (vI.x < 2.5) { float s = sin(vI.y), k = cos(vI.y); vec2 r = mat2(k, s, -s, k) * q; r.x /= 0.25 + 0.6 * abs(cos(vI.z)); a = step(max(abs(r.x), abs(r.y) * 1.4), 0.7); c *= 0.85 + 0.15 * cos(vI.z); }
          else a = pow(max(0.0, 1.0 - length(q)), 2.0);
          a *= vT.a; if (a < 0.004) discard;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, vI.x > 2.5 ? a * 0.2 : a);                             // motes add light, the rest covers
        }` });
    this.obj = new THREE.Points(g, m); this.obj.name = 'fx_air'; this.obj.frustumCulled = false; this.obj.renderOrder = 5; this.obj.raycast = () => {};
  }
  /** take the next slot of the pool (the oldest particle makes room) */
  put(kind, x, y, z, vx, vy, vz, r, g, b, a, size, life, grow = 0, grav = 0, drag = 0, floor = -1e5) {
    const i = this.next; this.next = (i + 1) % this.max; const j = i * 3, k = i * 4;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; this.a[i] = a; this.s[k + 1] = kind; this.s[k + 2] = Math.random() * 6.28; this.s[k + 3] = Math.random() * 6.28;
    this.size[i] = size; this.life[i] = life; this.age[i] = 0; this.grow[i] = grow; this.grav[i] = grav; this.drag[i] = drag; this.floor[i] = floor;
  }
  step(dt) {
    for (let i = 0; i < this.max; i++) {
      const k = i * 4, j = i * 3; if (this.age[i] >= 1) { this.c[k + 3] = 0; continue; }
      const t = this.age[i] = Math.min(1, this.age[i] + dt / this.life[i]), kind = this.s[k + 1], q = Math.max(0, 1 - this.drag[i] * dt);
      this.v[j] *= q; this.v[j + 2] *= q; this.v[j + 1] = this.v[j + 1] * q - this.grav[i] * dt;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      if (this.p[j + 1] < this.floor[i]) { this.p[j + 1] = this.floor[i]; if (kind === DROP) this.age[i] = 1; this.v[j] = this.v[j + 2] = 0; }
      this.s[k] = this.size[i] * (1 + this.grow[i] * t);
      if (kind === PAPER) { this.s[k + 2] += dt * 1.6; this.s[k + 3] += dt * 4; }
      this.c[k + 3] = this.a[i] * Math.min(1, t * (kind === DROP || kind === PAPER ? 20 : 4)) * Math.min(1, (1 - t) * (kind === PAPER ? 4 : 1.6));
    }
    for (const a of this.attrs) a.needsUpdate = true;
  }
  splash(x, y, z) { for (let n = 0; n < 3; n++) this.put(DROP, x, y + 0.03, z, rnd(-0.5, 0.5), rnd(0.7, 1.4), rnd(-0.5, 0.5), 0.8, 0.88, 1, 0.5, 0.03, 0.4, 0, 9, 0, y); }
  /** a footstep: a puff on dry ground, drops on wet ground */
  foot(x, y, z, soft, wet) {
    if (still) return;
    if (wet > 0.35) { for (let n = 0; n < 7; n++) this.put(DROP, x, y + 0.03, z, rnd(-1, 1), rnd(0.7, 1.7), rnd(-1, 1), 0.8, 0.88, 1, 0.55, rnd(0.03, 0.06), 0.45, 0, 9, 0, y); return; }
    for (let n = 0; n < (soft ? 3 : 2); n++) this.put(PUFF, x + rnd(-0.1, 0.1), y + 0.06, z + rnd(-0.1, 0.1), rnd(-0.25, 0.25), rnd(0.1, 0.25), rnd(-0.25, 0.25), 0.78, 0.7, 0.58, soft ? 0.26 : 0.16, 0.24, 0.8, 1.6, 0, 1.5);
  }
  /** paper confetti over someone's head */
  confetti(x, y, z, big) {
    if (still) return;
    for (let i = 0, n = Math.min(big ? 110 : 60, this.max >> 1); i < n; i++) { const a = Math.random() * 6.28, r = rnd(0.5, big ? 3.2 : 2.3), c = CONF[i % CONF.length];
      this.put(PAPER, x + Math.cos(a) * 0.2, y + 1.7, z + Math.sin(a) * 0.2, Math.cos(a) * r, rnd(3, big ? 6 : 4.8), Math.sin(a) * r, c[0], c[1], c[2], 1, rnd(0.07, 0.12), rnd(2.4, 3.6), 0, 3.4, 1.3, y + 0.03); }
    for (let i = 0; i < 16; i++) this.put(MOTE, x + rnd(-1, 1), y + rnd(0.6, 2.4), z + rnd(-1, 1), 0, rnd(0.2, 0.5), 0, 1.4, 1.05, 0.5, 0.8, 0.16, rnd(1.6, 2.6));
  }
  /** what drifts in the air right now; X = { cam, raining, hour, sun, ground(x, y), rich } */
  ambient(dt, X) {
    if (still) return;
    const c = X.cam, k = X.rich ? 1 : 0.5, A = this.acc;
    if (X.raining && (A.splash += dt * 90 * k) > 1) { let n = Math.min(6, Math.floor(A.splash)); A.splash %= 1; while (n--) { const a = Math.random() * 6.28, r = 2 + Math.random() * 13, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; this.splash(x, X.ground(x, -z), z); } }
    if (!X.raining && X.sun > 1 && (A.mote += dt * 7 * k) > 1) { A.mote = 0; this.put(MOTE, c.x + rnd(-8, 8), c.y + rnd(-2, 2.5), c.z + rnd(-8, 8), rnd(-0.12, 0.12), rnd(-0.03, 0.08), rnd(-0.12, 0.12), 1.3, 1.1, 0.75, 0.5, 0.045, 7); }
    const dawn = Math.max(0, 1 - Math.abs(X.hour - 6.6) / 1.5);
    if (dawn > 0 && (A.mist += dt * 2.2 * k) > 1) { A.mist = 0; const a = Math.random() * 6.28, r = rnd(12, 42), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; this.put(PUFF, x, X.ground(x, -z) + 1.1, z, rnd(0.1, 0.35), 0.01, rnd(-0.1, 0.1), 0.95, 0.93, 0.95, 0.16 * dawn, rnd(7, 11), 14, 0.3); }
    for (const s of this.spots) {
      if ((s.x - c.x) ** 2 + (s.z - c.z) ** 2 > 2500 || (s.t = (s.t || 0) - dt) > 0) continue;
      s.t = rnd(0.28, 0.45) / k; const w = s.wall || 0;
      this.put(PUFF, s.x + rnd(-0.15, 0.15), s.y, s.z + rnd(-0.15, 0.15), 0.18 + rnd(-0.1, 0.1), rnd(0.45, 0.8), w * 0.5, 0.92, 0.93, 0.96, 0.5, 0.45, rnd(3, 4.5), 2.4, 0, 0.25);
    }
  }
}

// ------------------------------------------------------------------------------------------- rain
/** falling streaks in a box that wraps around the camera; all movement happens in the vertex shader */
export function makeRain(n = 1400) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, amount: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; uniform float t; varying float vA;
      void main() { vec3 box = vec3(36.0, 22.0, 36.0), vel = vec3(1.4, -17.0 - 6.0 * seed.w, 0.6);
        vec3 c = cameraPosition + vec3(0.0, 4.0, 0.0), p = mod(seed.xyz * box + vel * t - c, box) - box * 0.5 + c;
        float d = distance(p, cameraPosition); vec3 along = normalize(vel), side = normalize(cross(along, p - cameraPosition));
        p += along * position.y * (0.55 + 0.45 * seed.w) + side * position.x * max(0.0045, d * 0.0008);
        vA = (1.0 - position.y * 0.6) * smoothstep(1.0, 3.0, d) * smoothstep(20.0, 11.0, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float amount; uniform vec3 light; varying float vA;
      void main() { gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * light, vA * amount);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.name = 'fx_rain'; o.frustumCulled = false; o.renderOrder = 4; o.raycast = () => {}; return o;
}

// ------------------------------------------------------------------------------------------- puddles
/** streets and sidewalks (after lookMaterial, whose world position it uses): puddles that mirror the sky and lamps */
export function wetMaterial(m) {
  if (m.userData.fxWet) return; m.userData.fxWet = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    if (!/varying vec3 lkW;/.test(sh.fragmentShader)) return;            // no world position: leave the material as it is
    Object.assign(sh.uniforms, { fxPud: FX.puddle, fxRain: FX.rain, fxT: FX.time, fxL: FX.lampLevel, fxLamps: FX.lamps });
    const put = (tag, code) => { sh.fragmentShader = sh.fragmentShader.replace(tag, tag + '\n' + code); };
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform float fxPud, fxRain, fxT, fxL; uniform vec3 fxLamps[4];
      vec2 fxRing(vec2 p, float s) { vec2 i = floor(p), f = fract(p) - 0.5; float h = lk_h(i + s), t = fract(fxT * 0.9 + h); vec2 o = f - (vec2(lk_h(i + 3.1 + s), lk_h(i + 7.7 + s)) - 0.5) * 0.4;
        float d = length(o) + 1e-4, w = d - t * 0.42; return o / d * sin(w * 48.0) * exp(-w * w * 420.0) * (1.0 - t) * smoothstep(0.5, 0.36, d); }
      void main() { float fxP = 0.0; vec2 fxN = vec2(0.0);
        if (fxPud > 0.002 && lkN.y > 0.7) { float n = lk_fbm(lkW.xz * 0.3 + 11.0) * 0.8 + lk_n(lkW.xz * 1.9) * 0.2; fxP = smoothstep(0.76 - 0.27 * fxPud, 0.82 - 0.27 * fxPud, n) * min(1.0, fxPud * 3.0);
          if (fxRain > 0.01) fxN = (fxRing(lkW.xz * 1.7, 0.0) + fxRing(lkW.xz * 2.3 + 5.0, 9.0)) * fxRain; }`);
    put('#include <map_fragment>', 'diffuseColor.rgb *= 1.0 - 0.5 * fxP;');
    put('#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, 0.3, fxP);');
    put('#include <normal_fragment_maps>', 'if (fxPud > 0.002) normal = normalize(mix(normal, normalize((viewMatrix * vec4(fxN.x * 0.35, 1.0, fxN.y * 0.35, 0.0)).xyz), fxP));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `if (fxPud > 0.002) { float hot = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (hot > 0.3) outgoingLight *= mix(1.0, (0.3 + 0.25 * (1.0 - exp((0.3 - hot) * 2.0))) / hot, min(1.0, fxPud * 3.0));   // no blinding sun glare
        vec3 V = normalize(cameraPosition - lkW), N = normalize(vec3(fxN.x * 0.5, 1.0, fxN.y * 0.5)), R = reflect(-V, N);
        float fr = 0.06 + 0.84 * pow(1.0 - max(dot(V, N), 0.0), 3.5);
        vec3 sky = mix(lkSkyMid, lkSkyTop, clamp(R.y * 1.5, 0.0, 1.0)); outgoingLight = mix(outgoingLight, sky * 0.7, fr * fxP);
        if (fxL > 0.05) { float g = 0.0; for (int i = 0; i < 4; i++) { vec3 L = fxLamps[i] - lkW; float q = length(L); L /= q; vec3 D = R - L; D.y *= mix(0.32, 0.7, fxP); g += exp(-dot(D, D) * mix(55.0, 220.0, fxP)) * smoothstep(34.0, 6.0, q); }   // lamps shine back as tall streaks
          outgoingLight += vec3(1.0, 0.68, 0.34) * g * fxL * (0.22 * min(1.0, fxPud * 2.0) + 1.7 * fxP); } }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key() + '|wet'; m.needsUpdate = true;
}

// ------------------------------------------------------------------------------------------- night lights
let haloMat = null;
const haloMaterial = () => haloMat || (haloMat = new THREE.ShaderMaterial({
  uniforms: { lamp: FX.lampLevel, damp: FX.puddle, scale: { value: 500 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `uniform float scale, damp; varying float vF; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vF = smoothstep(95.0, 45.0, d) * smoothstep(1.0, 4.0, d);
    mv.xyz *= 1.0 - 0.35 / max(d, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min((2.3 + 1.2 * damp) * scale / max(d, 0.1), 400.0); }`,
  fragmentShader: `uniform float lamp, damp; varying float vF; void main() { float r = length(gl_PointCoord * 2.0 - 1.0), a = max(0.0, 1.0 - r); a = a * a * (0.16 + 0.1 * damp) + pow(a, 7.0) * 0.55;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.4) * a * lamp * vF, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
/** centres of every glowing lamp head in a (merged, world-space) place */
function lampHeads(group) {
  const out = [], v = new THREE.Vector3();
  group.traverse((o) => { if (!o.isMesh || !/LampEmit/.test((o.material && o.material.name) || '')) return;
    const p = o.geometry.attributes.position, copies = o.isInstancedMesh ? o.count : 1, M = new THREE.Matrix4();
    for (let j = 0; j < copies; j++) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (o.isInstancedMesh) { o.getMatrixAt(j, M); v.applyMatrix4(M); } v.applyMatrix4(o.matrixWorld); let c = out.find((q) => Math.abs(q.x / q.n - v.x) < 1.1 && Math.abs(q.z / q.n - v.z) < 1.1);
      if (!c) out.push(c = { x: 0, y: 0, z: 0, n: 0 }); c.x += v.x; c.y += v.y; c.z += v.z; c.n++; } });
  return out.map((c) => new THREE.Vector3(c.x / c.n, c.y / c.n, c.z / c.n));
}
/** one number per separate window pane, so each can have its own bedtime */
function paneNumbers(geo) {
  const p = geo.attributes.position, n = p.count, par = new Int32Array(n), at = new Map();
  const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 50)},${Math.round(p.getY(i) * 50)},${Math.round(p.getZ(i) * 50)}`; if (!at.has(k)) at.set(k, i); par[i] = at.get(k); }
  const ix = geo.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = find(ix.getX(i)); par[find(ix.getX(i + 1))] = a; par[find(ix.getX(i + 2))] = a; }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = find(i), s = Math.sin(p.getX(r) * 12.99 + p.getY(r) * 78.23 + p.getZ(r) * 37.72) * 43758.5453; out[i] = 0.02 + 0.98 * (s - Math.floor(s)); }
  geo.setAttribute('pane', new THREE.BufferAttribute(out, 1));
}
function windowMaterial(m) {
  if (m.userData.fxPane) return; m.userData.fxPane = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), dark = /WinDark/.test(m.name);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.fxHour = FX.hour;
    sh.vertexShader = 'attribute float pane; varying float vPane;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPane = pane;');
    sh.fragmentShader = 'varying float vPane; uniform float fxHour;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vPane > 0.01) { float a = fract(vPane * 17.3), b = fract(vPane * 71.9), h = fxHour < 9.0 ? fxHour + 24.0 : fxHour, on0 = 17.1 + 2.9 * a, off0 = b > 0.82 ? 31.0 : 21.8 + 4.6 * b;
        float on = smoothstep(on0, on0 + 0.12, h) * (1.0 - smoothstep(off0, off0 + 0.12, h)); if (a > 0.6) on = max(on, smoothstep(29.4 + b, 29.5 + b, h) * (1.0 - smoothstep(31.0 + b, 31.2 + b, h)));   // early risers
        vec3 tone = mix(vec3(1.0, 0.92, 0.82), vec3(1.06, 0.8, 0.55), b);
        ${dark ? 'if (a > 0.3 && a < 0.72) totalEmissiveRadiance += vec3(0.62, 0.4, 0.2) * tone * on;' : 'totalEmissiveRadiance *= mix(vec3(0.25), tone * 0.62, on);'} }`);
  };
  m.customProgramCacheKey = () => key() + '|pane' + (dark ? 'D' : 'L'); m.needsUpdate = true;
}
const places = [];
/** call once per outdoor place: lamp halos, window times, and steam from manholes [x, y] and kitchen vents [x, y, height, side] */
export function nightLights(group, { manholes = [], vents = [] } = {}, air = null) {
  group.updateMatrixWorld(true);
  const heads = lampHeads(group), spots = [], add = new THREE.Group(), M = new THREE.Matrix4(); add.name = 'fx_place';
  group.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && /GlassLit|WinDark/.test(o.material.name || '') && !/Shop|Skyline/.test(o.material.name) && !o.geometry.attributes.pane) { paneNumbers(o.geometry); windowMaterial(o.material); } });
  if (heads.length) { const h = new THREE.Points(new THREE.BufferGeometry().setFromPoints(heads), haloMaterial()); h.renderOrder = 3; h.raycast = () => {}; h.name = 'fx_halos'; add.add(h); }
  const iron = new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.7, roughness: 0.55 });
  if (manholes.length) { const lid = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.38, 0.4, 0.02, 20), iron, manholes.length); manholes.forEach(([x, y], i) => { lid.setMatrixAt(i, M.makeTranslation(x, 0.012, -y)); spots.push({ x, y: 0.1, z: -y }); }); lid.receiveShadow = true; add.add(lid); }
  if (vents.length) { const box = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.34, 0.24), iron, vents.length); vents.forEach(([x, y, z, s], i) => { box.setMatrixAt(i, M.makeTranslation(x, z, -y)); spots.push({ x, y: z, z: -y + s * 0.2, wall: s }); }); add.add(box); }
  group.add(add); places.push({ group, heads, spots }); if (air) air.spots.push(...spots);
}
/** every place's steam, for a pool made after the places were */
export const allSpots = () => places.flatMap((p) => p.spots);
const shown = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
let nearT = 0;
/** once a frame: shared numbers for the shaders, and the four lamps closest to the camera for the wet street */
export function fxFrame(engine, dt, puddle, rain) {
  if ((stillT -= dt) < 0) { stillT = 0.5; checkCalm(); }
  FX.time.value = (FX.time.value + dt) % 1000; FX.puddle.value = puddle; FX.rain.value = still ? 0 : rain; FX.hour.value = engine.timeOfDay; FX.lampLevel.value = engine.lampLevel || 0;
  const px = engine.renderer.domElement.height * 0.5 * engine.camera.projectionMatrix.elements[5]; if (haloMat) haloMat.uniforms.scale.value = px;
  if ((nearT -= dt) < 0) { nearT = 0.3; const c = engine.camera.position, L = FX.lamps.value; for (const l of L) l.set(0, -1e4, 0);
    for (const P of places) if (shown(P.group)) for (const h of P.heads) { let far = 0, fd = -1; for (let i = 0; i < 4; i++) { const d = L[i].distanceToSquared(c); if (d > fd) { fd = d; far = i; } } if (h.distanceToSquared(c) < fd) L[far].copy(h); } }
  return px;
}
