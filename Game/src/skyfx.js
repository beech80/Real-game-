// REAL — the sky: layered clouds lit by the sun (bright rims, dusk colour), sun disc and halo, a moon with phases,
// twinkling stars, a hint of the Milky Way, grey rainy days, and haze that meets the fog at the horizon.
// The same sky lights the world: a small reflection map is redrawn only when the sky has clearly changed.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const clamp = THREE.MathUtils.clamp, lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/** Tiling noise, baked once so the sky costs a few texture reads per pixel: R billows, G detail, B wisps, A patches. */
function noiseTexture(n = 256) {
  const out = new Uint8Array(n * n * 4);
  const lattice = (p, seed) => { const a = new Float32Array(p * p); let s = (seed * 7919 + 17) >>> 0; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; a[i] = (s >>> 8) / 16777216; } return a; };
  const field = (px, py, seed, oct, fold) => {
    const f = new Float32Array(n * n); let amp = 1;
    for (let o = 0; o < oct; o++) {
      const p = Math.max(px, py), L = lattice(p, seed + o * 31);
      for (let y = 0; y < n; y++) {
        const v = y / n * py, y0 = Math.floor(v), y1 = (y0 + 1) % py; let b = v - y0; b = b * b * (3 - 2 * b);
        for (let x = 0; x < n; x++) {
          const u = x / n * px, x0 = Math.floor(u), x1 = (x0 + 1) % px; let a = u - x0; a = a * a * (3 - 2 * a);
          const t = L[y0 * p + x0] * (1 - a) + L[y0 * p + x1] * a, w = L[y1 * p + x0] * (1 - a) + L[y1 * p + x1] * a, q = t + (w - t) * b;
          f[y * n + x] += amp * (fold ? 1 - Math.abs(q * 2 - 1) : q);
        }
      }
      amp *= 0.55; px *= 2; py *= 2;
    }
    let lo = 1e9, hi = -1e9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < f.length; i++) f[i] = (f[i] - lo) / (hi - lo);
    return f;
  };
  [field(5, 5, 3, 5, false), field(9, 9, 11, 4, true), field(3, 16, 23, 4, false), field(3, 3, 41, 3, false)].forEach((f, k) => { for (let i = 0; i < f.length; i++) out[i * 4 + k] = f[i] * 255; });
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const VERT = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `
uniform vec3 top, mid, bot, sunDir, sunCol, fogCol, moonDir, cloudLit, cloudShade, groundCol;
uniform float stars, ctime, overcast, moonPhase, envGain, envGrey;
uniform sampler2D noise;
varying vec3 vDir;
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float cloud(vec2 uv){
  vec4 a = texture2D(noise, uv * 0.085 + vec2(ctime * 0.00045, ctime * 0.00016));
  float d = a.r * 0.72 + a.a * 0.28;
  #if QUAL > 0
  d += (texture2D(noise, uv * 0.21 - vec2(ctime * 0.0004, 0.0)).g - 0.5) * 0.22;
  #endif
  return d;
}
void main(){
  vec3 v = normalize(vDir); float h = v.y, up = max(h, 0.0);
  vec3 S = normalize(sunDir); float d = max(dot(v, S), 0.0), clear = 1.0 - overcast;
  vec3 c = mix(mid, top, pow(clamp(up * 1.6, 0.0, 1.0), 0.7));
  float night = stars * clear, veil = 0.0;
  // clouds: a broken lower deck shaded by looking towards the light, and thin wisps far above it
  vec3 cc = vec3(0.0); float cl = 0.0;
  if (h > 0.0) {
    vec2 uv = v.xz / (h + 0.13); float fade = smoothstep(0.015, 0.2, h);
    #if QUAL > 0
    float w = texture2D(noise, uv.yx * vec2(0.028, 0.035) + vec2(0.0, ctime * 0.0003)).b;
    veil = smoothstep(0.52, 0.95, w) * smoothstep(0.06, 0.4, h) * 0.28 * clear;
    c = mix(c, mix(cloudLit, mid, 0.35), veil * (1.0 - 0.75 * stars));
    #endif
    float n = cloud(uv), lo = mix(0.47, 0.12, overcast), dens = smoothstep(lo, lo + 0.26, n);
    vec2 L = (stars > 0.5 ? moonDir : S).xz;
    float thick = cloud(uv + L * 0.75);
    #if QUAL > 1
    thick = thick * 0.6 + cloud(uv + L * 1.6) * 0.4;
    #endif
    float lit = clamp(0.62 + (n - thick) * 2.6 - (n - lo) * 0.55, 0.0, 1.0);
    cc = mix(cloudShade, cloudLit, lit);
    float rim = dens * (1.0 - dens) * 4.0;                                          // thin edges let the light through
    cc += sunCol * (rim * (pow(d, 9.0) * 1.1 + pow(d, 60.0) * 1.6) + pow(d, 5.0) * 0.22) * clear;
    cc *= mix(1.0, 0.72 + 0.4 * n, overcast);
    cl = dens * fade * mix(0.9, 0.97, overcast);
  }
  float open = 1.0 - cl;
  #ifndef ENV
  if (night > 0.01 && h > 0.0) {
    vec3 p = v * 95.0, id = floor(p); float r = h31(id);
    if (r > 0.93) {
      vec3 f = fract(p) - 0.5 - (vec3(h31(id + 7.0), h31(id + 13.0), h31(id + 29.0)) - 0.5) * 0.6;
      float q = length(f - v * dot(f, v)), b = (r - 0.93) * 14.28;
      float tw = 0.72 + 0.28 * sin(ctime * (1.5 + b * 3.0) + b * 80.0);
      c += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), step(0.75, h31(id + 3.0))) * smoothstep(0.17, 0.02, q) * (0.25 + 1.3 * b * b * b) * tw * night * open * smoothstep(0.03, 0.3, h);
    }
    #if QUAL > 0
    float b = dot(v, vec3(0.52, 0.42, -0.744));                                     // the Milky Way, very faint
    float mw = exp(-b * b * 22.0) * (0.35 + 0.9 * texture2D(noise, v.xy * 0.7 + v.z * 0.4).r) * (0.55 + 0.45 * smoothstep(0.02, 0.16, abs(b + 0.05)));
    c += vec3(0.20, 0.22, 0.36) * mw * 0.38 * night * open;
    #endif
  }
  #endif
  // moon: a lit ball seen from the side the phase says
  if (night > 0.01) {
    float m = max(dot(v, moonDir), 0.0), full = 0.5 - 0.5 * cos(moonPhase * 6.2832);
    #ifndef ENV
    vec3 mx = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0))), my = cross(mx, moonDir);
    vec2 q = vec2(dot(v, mx), dot(v, my)) / 0.034; float r2 = dot(q, q);
    if (m > 0.99 && r2 < 1.0) {
      vec3 nn = vec3(q, sqrt(1.0 - r2)); float a = moonPhase * 6.2832;
      float l = smoothstep(-0.04, 0.22, dot(nn, vec3(sin(a), 0.0, -cos(a)))), sea = texture2D(noise, q * 0.16 + 0.37).r;
      vec3 disc = vec3(1.0, 0.96, 0.86) * mix(1.0, 0.62, smoothstep(0.42, 0.68, sea)) * (0.05 + 1.35 * l);
      c = mix(c, disc, smoothstep(1.0, 0.9, r2) * open * night);
    }
    #endif
    c += vec3(0.42, 0.52, 0.8) * (pow(m, 260.0) * 0.32 + pow(m, 24.0) * 0.10) * (0.25 + 0.75 * full) * night;
    cc += vec3(0.42, 0.52, 0.8) * (pow(m, 30.0) * 0.4 + 0.02) * (0.2 + 0.8 * full) * night;
  }
  // sun: disc (hidden by cloud), glow, and wide warm scatter
  #ifndef ENV
  c += sunCol * (smoothstep(0.99955, 0.99978, d) * 5.0 + pow(d, 900.0) * 1.4) * (1.0 - veil) * clear * step(-0.02, h);
  #endif
  c += sunCol * (pow(d, 90.0) * 0.32 + pow(d, 12.0) * 0.3 + pow(d, 3.0) * 0.12) * clear;
  c = mix(c, cc, cl);
  // haze: the last few degrees melt into the fog, so far buildings and hills sit in the same air
  vec3 haze = fogCol + sunCol * pow(d, 8.0) * 0.16 * clear;
  c = mix(c, haze, exp(-up * mix(15.0, 8.0, overcast)) * 0.88);
  if (h < 0.0) c = mix(haze, bot, clamp(-h * 2.2, 0.0, 1.0));
  #ifdef ENV
  if (h < 0.0) c = mix(haze, groundCol, smoothstep(0.0, 0.18, -h));
  c = min(mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), envGrey) * envGain, vec3(12.0));
  #else
  c += (h31(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 220.0 * (0.15 + c);                // no banding in smooth gradients
  #endif
  gl_FragColor = vec4(max(c, 0.0), 1.0);
  #ifndef ENV
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #endif
}`;

const level = (q) => (q === 'low' ? 0 : q === 'medium' ? 1 : 2);
const ENV_LEVEL = 0.95;   // how bright the sky's own light is on average, set to match the room light the game was balanced with

const phone = matchMedia('(pointer: coarse)').matches;
export class SkyFx {
  constructor(engine) {
    this.e = engine; const C = () => ({ value: new THREE.Color() });
    this.overcast = 0; this.indoor = false; this.day = 1; this.refreshes = 0;
    this.uniforms = {
      top: C(), mid: C(), bot: C(), sunCol: C(), fogCol: C(), cloudLit: C(), cloudShade: C(), groundCol: C(),
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, 1, 0) },
      stars: { value: 0 }, ctime: { value: 0 }, overcast: { value: 0 }, moonPhase: { value: 0.4 }, envGain: { value: 1 }, envGrey: { value: 0 },
      noise: { value: noiseTexture() },
    };
    const mk = (defines) => new THREE.ShaderMaterial({ uniforms: this.uniforms, defines, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: VERT, fragmentShader: FRAG });
    this.mat = mk({ QUAL: level(engine.quality) });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.mat); this.mesh.renderOrder = -1; this.mesh.frustumCulled = false;
    // reflections: this sky (or a softly lit room, indoors) drawn into a small cube and blurred for every roughness.
    // Both maps are the same size, so walking through a door never makes the materials rebuild.
    const r = engine.renderer; this.pm = new THREE.PMREMGenerator(r);
    this.cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
    this.cam = new THREE.CubeCamera(0.1, 100, this.cube);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mk({ QUAL: 0, ENV: 1 })));
    this.room = this._bake(new RoomEnvironment(r));
    this.skyRT = null; this.key = new Float32Array(10); this.last = this.key.slice().fill(-9); this.lastT = -1e9;
    this._a = new THREE.Color(); this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0); this._dir = new THREE.Vector3();
  }
  _bake(scene, rt = null) {
    const r = this.e.renderer, sm = r.shadowMap, tm = r.toneMapping, au = sm.autoUpdate, nu = sm.needsUpdate;
    r.toneMapping = THREE.NoToneMapping; sm.autoUpdate = false; sm.needsUpdate = false;
    this.cam.update(r, scene); const out = this.pm.fromCubemap(this.cube.texture, rt);
    r.toneMapping = tm; sm.autoUpdate = au; sm.needsUpdate = nu;
    return out;
  }
  setQuality(q) { const l = level(q); if (this.mat.defines.QUAL !== l) { this.mat.defines.QUAL = l; this.mat.needsUpdate = true; } }

  /** where the sun or moon light comes from, nudged to whole shadow pixels so shadow edges stay still as you walk */
  placeSun(sun, focus, h, night) {
    const q = Math.round(h * 50) / 50, dir = this._dir;
    if (night) this._moon(q, dir); else sunDirection(q, dir);
    const x = this._x.crossVectors(this._up, dir).normalize(), y = this._y.crossVectors(dir, x), c = sun.shadow.camera;
    const px = (c.right - c.left) / sun.shadow.mapSize.x, u = focus.dot(x), w = focus.dot(y);
    sun.target.position.copy(focus).addScaledVector(x, Math.round(u / px) * px - u).addScaledVector(y, Math.round(w / px) * px - w);
    sun.position.copy(sun.target.position).addScaledVector(dir, 120);
  }
  _moon(h, out) { const a = clamp(((h - 19 + 24) % 24) / 11.5, 0.06, 0.94) * Math.PI; return out.set(Math.cos(a), Math.sin(a) * 0.75, 0.62).normalize(); }

  /** after the palette for the hour is set: weather tint, cloud colours, moon */
  time(h) {
    const U = this.uniforms, e = this.e, ov = this.overcast, a = this._a;
    this._moon(h, U.moonDir.value); U.moonPhase.value = ((this.day + 9) % 29.53) / 29.53; U.overcast.value = ov;
    if (ov > 0.001) {
      const g = lum(U.mid.value) * 0.62 + lum(U.top.value) * 0.2;
      U.mid.value.lerp(a.setRGB(g * 0.94, g * 0.99, g * 1.07), ov * 0.86); U.top.value.lerp(a.setRGB(g * 0.66, g * 0.72, g * 0.82), ov * 0.88);
      e.scene.fog.color.lerp(a.setRGB(g * 0.9, g * 0.95, g * 1.02), ov * 0.8);
      e.hemi.color.lerp(a.setRGB(0.62, 0.68, 0.76), ov * 0.6);
    }
    const sun = U.sunCol.value, top = U.top.value, mid = U.mid.value, dark = U.stars.value;
    U.cloudLit.value.copy(mid).lerp(a.setRGB(1, 1, 1), 0.5 * (1 - dark)).lerp(sun, 0.28 * (1 - dark) * (1 - ov)).multiplyScalar(1 + 0.12 * (1 - dark) * (1 - ov) - 0.4 * ov);
    const g = lum(mid);
    U.cloudShade.value.copy(top).lerp(mid, 0.55).lerp(a.setRGB(g, g, g), 0.35).multiplyScalar(0.8 - 0.25 * ov + 0.05 * dark);
    U.fogCol.value.copy(e.scene.fog.color);
  }

  weather(dt, indoor, rain, day) {
    if (day) this.day = day;
    const to = rain ? 1 : 0; this.overcast = this._seen ? this.overcast + (to - this.overcast) * Math.min(1, dt * 0.5) : to; this._seen = true;
    if (Math.abs(to - this.overcast) < 0.002) this.overcast = to;
    this.indoor = indoor;
  }

  /** once per frame: choose the reflection map, and redraw the sky's one only after a visible change (at most every 3 s) */
  tick(now = performance.now()) {
    const U = this.uniforms, e = this.e;
    if (this.indoor) { e.scene.environment = this.room.texture; return; }
    const k = this.key, t = U.top.value, m = U.mid.value, s = U.sunCol.value;
    k[0] = t.r; k[1] = t.g; k[2] = t.b; k[3] = m.r; k[4] = m.g; k[5] = m.b; k[6] = s.r * 0.5; k[7] = s.g * 0.5; k[8] = this.overcast * 0.5; k[9] = U.sunDir.value.x * 0.25;
    let diff = 0; for (let i = 0; i < 10; i++) diff = Math.max(diff, Math.abs(k[i] - this.last[i]));
    if (!this.skyRT || (diff > 0.035 && now - this.lastT > (diff > 0.3 ? 300 : phone ? 6000 : 3000))) {
      const day = clamp((e.sunBase || 0) / 2.4, 0, 1);
      U.groundCol.value.copy(e.hemi.groundColor).multiplyScalar(1.1).lerp(m, 0.3);
      const est = lum(t) * 0.2 + lum(m) * 0.35 + lum(U.fogCol.value) * 0.15 + lum(U.groundCol.value) * 0.3;
      U.envGain.value = clamp(ENV_LEVEL * (0.5 + 0.5 * day) * (1 - 0.15 * this.overcast) / Math.max(est, 0.004), 0.3, 60); U.envGrey.value = 0.55;
      this.skyRT = this._bake(this.envScene, this.skyRT); this.last.set(k); this.lastT = now; this.refreshes++;
    }
    e.scene.environment = this.skyRT.texture;
  }
}

/** sun path: rises east (+x) about 6:00, sets west about 19:30, leaning south so shadows read well */
export function sunDirection(h, out) {
  const a = clamp((h - 6) / 13.5, 0, 1) * Math.PI;
  return out.set(Math.cos(a), Math.max(Math.sin(a) * 0.95 + (h < 6 || h > 19.5 ? -0.25 : 0), 0.04), 0.55).normalize();
}
