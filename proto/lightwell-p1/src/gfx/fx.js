// LIGHTWELL effects: one particle system (ash dust, sparks, rising embers, drifting motes) in a single premultiplied-alpha
// Points draw, instanced tracers and the muzzle star. No blood and no red particles, ever (vision.md).
import { BufferGeometry, BufferAttribute, Points, ShaderMaterial, InstancedMesh, InstancedBufferAttribute, BoxGeometry, PlaneGeometry, Mesh, MeshBasicMaterial,
  CustomBlending, OneFactor, OneMinusSrcAlphaFactor, AdditiveBlending, DynamicDrawUsage, Color, Matrix4, Vector3, Quaternion } from 'three';
import { mulberry32 } from '../sim.js';
import { starTexture } from './textures.js';
import { fogGLSL } from './glsl.js';

export function createFx(zup, cfg, vis, U) {
  const F = vis.fx, W = cfg.well, hx = W.sizeX / 2, hy = W.sizeY / 2, CAPP = F.particles;
  const NA = F.embers + F.motes; // ambient slots [0, NA)
  const pos = new Float32Array(CAPP * 3), vel = new Float32Array(CAPP * 3), col = new Float32Array(CAPP * 3), base = new Float32Array(CAPP * 3);
  const sz = new Float32Array(CAPP), szB = new Float32Array(CAPP), aa = new Float32Array(CAPP * 2), age = new Float32Array(CAPP).fill(9), life = new Float32Array(CAPP).fill(1), kind = new Uint8Array(CAPP);
  const geo = new BufferGeometry();
  const at = (k, a, n) => { const b = new BufferAttribute(a, n); b.setUsage(DynamicDrawUsage); geo.setAttribute(k, b); return b; };
  const aPos = at('position', pos, 3), aCol = at('aCol', col, 3), aSz = at('aSz', sz, 1), aA = at('aA', aa, 2);
  const mat = new ShaderMaterial({
    uniforms: { uPx: { value: 600 }, uFogColor: U.uFogColor, uFogDensity: U.uFogDensity },
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aCol; attribute float aSz; attribute vec2 aA; uniform float uPx; varying vec3 vCol; varying vec2 vA; varying float vFogDepth;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vFogDepth = -mv.z;
        float s = aSz * uPx / max(0.1, -mv.z); vA = aA; if (s < 1.0) { vA.x *= s; s = 1.0; } gl_PointSize = aA.x <= 0.0 ? 0.0 : min(s, 64.0); vCol = aCol; }`,
    fragmentShader: `${fogGLSL(vis)}
      varying vec3 vCol; varying vec2 vA; varying float vFogDepth;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
        float soft = mix(smoothstep(1.0, 0.0, r), smoothstep(1.0, 0.35, r), vA.y);
        float a = vA.x * soft; float f = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        vec3 c = vA.y > 0.5 ? applyFog(vCol, vFogDepth) : vCol * (1.0 - f);
        gl_FragColor = vec4(c * a, a * vA.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }`,
  });
  const pts = new Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; zup.add(pts);
  const rng = mulberry32(99), arng = mulberry32(1234);
  const cEmber = new Color(F.ember).multiplyScalar(F.emberIntensity), cMote = new Color(F.mote), cDust = new Color(cfg.look.dust), cSpark = new Color(F.spark).multiplyScalar(F.sparkIntensity);
  let ambientOn = true, burstNext = NA;
  const spawnAmbient = (i, fresh) => {
    const ember = i < F.embers;
    pos[i * 3] = (arng() * 2 - 1) * hx * 0.92; pos[i * 3 + 1] = (arng() * 2 - 1) * hy * 0.92;
    pos[i * 3 + 2] = ember ? -(fresh ? 6 + arng() * 90 : 70 + arng() * 35) : -(0.5 + arng() * 24);
    vel[i * 3] = (arng() - 0.5) * 0.2; vel[i * 3 + 1] = (arng() - 0.5) * 0.2; vel[i * 3 + 2] = ember ? 0.8 + arng() * 1.6 : -0.05 - arng() * 0.12;
    const c = ember ? cEmber : cMote, k = ember ? 0.4 + arng() * 0.6 : 0.6 + arng() * 0.4; base.set([c.r * k, c.g * k, c.b * k], i * 3);
    szB[i] = ember ? 0.05 + arng() * 0.05 : 0.02 + arng() * 0.02; kind[i] = ember ? 2 : 3; age[i] = arng(); life[i] = 1;
    aa[i * 2 + 1] = 0;
  };
  for (let i = 0; i < NA; i++) spawnAmbient(i, true);

  const V = {};
  const nextSlot = () => { const k = burstNext++; if (burstNext >= CAPP) burstNext = NA; return k; };
  // ash dust: alpha-blended, drifts down the well
  V.burst = (x, y, z, n, outN) => {
    for (let i = 0; i < n; i++) {
      const k = nextSlot(), a = rng() * Math.PI * 2, b = rng() * 2 - 1, sp = 0.6 + rng() * 1.8, r = Math.sqrt(1 - b * b);
      pos.set([x, y, z], k * 3); vel.set([Math.cos(a) * r * sp + (outN ? outN[0] * 0.6 : 0), Math.sin(a) * r * sp + (outN ? outN[1] * 0.6 : 0), b * sp * 0.6 + 0.3], k * 3);
      const s = 0.8 + rng() * 0.4; base.set([cDust.r * s, cDust.g * s, cDust.b * s], k * 3); szB[k] = 0.07 + rng() * 0.06; kind[k] = 0; age[k] = 0; life[k] = cfg.feel.dustLife * (0.7 + rng() * 0.5); aa[k * 2 + 1] = 1;
    }
  };
  // sparks: additive, fast, short, fall with gravity
  V.sparks = (x, y, z, n, outN) => {
    if (!ambientOn) return;
    for (let i = 0; i < n; i++) {
      const k = nextSlot(), a = rng() * Math.PI * 2, b = rng() * 1.6 - 0.4, sp = 3 + rng() * 5, r = Math.sqrt(Math.max(0, 1 - b * b));
      pos.set([x, y, z], k * 3); vel.set([Math.cos(a) * r * sp + (outN ? outN[0] * 2.5 : 0), Math.sin(a) * r * sp + (outN ? outN[1] * 2.5 : 0), b * sp], k * 3);
      base.set([cSpark.r, cSpark.g, cSpark.b], k * 3); szB[k] = 0.03 + rng() * 0.025; kind[k] = 1; age[k] = 0; life[k] = F.sparkLife * (0.5 + rng() * 0.8); aa[k * 2 + 1] = 0;
    }
  };
  V.setQuality = (q) => { ambientOn = q !== 'low'; if (!ambientOn) for (let i = 0; i < NA; i++) aa[i * 2] = 0; else for (let i = 0; i < NA; i++) spawnAmbient(i, true); };
  V.update = (dt, rt) => {
    for (let k = 0; k < CAPP; k++) {
      const amb = k < NA;
      if (amb && !ambientOn) continue;
      if (!amb && age[k] > 1) { if (aa[k * 2] !== 0) aa[k * 2] = 0; continue; }
      const i3 = k * 3;
      if (amb) {
        const ember = kind[k] === 2;
        vel[i3] += Math.sin(rt * 0.9 + k * 1.7 + pos[i3 + 2] * 0.3) * 0.25 * dt; vel[i3 + 1] += Math.cos(rt * 0.7 + k * 2.3) * 0.25 * dt;
        vel[i3] *= 1 - 0.4 * dt; vel[i3 + 1] *= 1 - 0.4 * dt;
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
        if (Math.abs(pos[i3]) > hx * 0.95) vel[i3] *= -1; if (Math.abs(pos[i3 + 1]) > hy * 0.95) vel[i3 + 1] *= -1;
        if ((ember && pos[i3 + 2] > -2.5) || (!ember && pos[i3 + 2] < -26)) spawnAmbient(k, false);
        const tw = ember ? 0.55 + 0.45 * Math.sin(rt * (5 + (k % 7)) + k) : 0.35 + 0.25 * Math.sin(rt * 0.8 + k);
        const top = ember ? Math.min(1, (-pos[i3 + 2] - 2.5) / 6) : 1;
        aa[k * 2] = tw * top * (ember ? 1 : 0.5);
        col[i3] = base[i3]; col[i3 + 1] = base[i3 + 1]; col[i3 + 2] = base[i3 + 2];
        continue;
      }
      age[k] += dt / life[k];
      const spark = kind[k] === 1;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      if (spark) { vel[i3 + 2] -= 9.8 * dt; vel[i3] *= 1 - 1.5 * dt; vel[i3 + 1] *= 1 - 1.5 * dt; } else { vel[i3 + 2] -= 1.2 * dt; vel[i3] *= 1 - 1.2 * dt; vel[i3 + 1] *= 1 - 1.2 * dt; }
      const l = Math.max(0, 1 - age[k]);
      aa[k * 2] = spark ? l * l : l * 0.9;
      const grow = spark ? 1 : 1 + age[k] * 1.4, cool = spark ? 0.5 + 0.5 * l : 1;
      col[i3] = base[i3] * cool; col[i3 + 1] = base[i3 + 1] * cool * (spark ? 0.7 + 0.3 * l : 1); col[i3 + 2] = base[i3 + 2] * cool * (spark ? 0.4 + 0.6 * l : 1);
      sz[k] = szB[k] * grow;
    }
    // ambient sizes are static; copy them once per frame is cheap enough
    for (let k = 0; k < NA; k++) sz[k] = ambientOn ? szB[k] : 0;
    aPos.needsUpdate = aCol.needsUpdate = aSz.needsUpdate = aA.needsUpdate = true;
  };
  V.setPx = (px) => { mat.uniforms.uPx.value = px; };

  // ---------- tracers ----------
  const TR = 10, trGeo = new BoxGeometry(1, 1, 1), trA = new InstancedBufferAttribute(new Float32Array(TR), 1); trA.setUsage(DynamicDrawUsage); trGeo.setAttribute('aT', trA);
  const trMat = new ShaderMaterial({
    uniforms: { uCol: { value: new Color(cfg.look.tracer).multiplyScalar(F.tracerIntensity) } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'attribute float aT; varying float vA; varying float vT; void main(){ vA = position.z + 0.5; vT = aT; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vA; varying float vT; void main(){ gl_FragColor = vec4(uCol * vT * (0.15 + 0.85 * vA * vA), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const tracerMesh = new InstancedMesh(trGeo, trMat, TR); tracerMesh.count = 0; tracerMesh.frustumCulled = false; tracerMesh.instanceMatrix.setUsage(DynamicDrawUsage); zup.add(tracerMesh);
  const tracers = [], tq = new Quaternion(), tm = new Matrix4(), tv = new Vector3(), tc = new Vector3(), ts = new Vector3(), Zf = new Vector3(0, 0, 1);
  V.tracer = (a, b, now) => { tracers.push({ a, b, t0: now }); if (tracers.length > TR) tracers.shift(); };
  V.updateTracers = (now) => {
    const fade = cfg.feel.tracerMs; let n = 0;
    for (let i = tracers.length - 1; i >= 0; i--) if (now - tracers[i].t0 > fade) tracers.splice(i, 1);
    for (const tr of tracers) {
      tv.set(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1], tr.b[2] - tr.a[2]); const len = tv.length(); tv.normalize();
      tq.setFromUnitVectors(Zf, tv); tc.set((tr.a[0] + tr.b[0]) / 2, (tr.a[1] + tr.b[1]) / 2, (tr.a[2] + tr.b[2]) / 2);
      tm.compose(tc, tq, ts.set(F.tracerWidth, F.tracerWidth, len)); tracerMesh.setMatrixAt(n, tm); trA.array[n] = 1 - (now - tr.t0) / fade; n++;
    }
    tracerMesh.count = n; tracerMesh.instanceMatrix.needsUpdate = true; trA.needsUpdate = true;
  };

  // ---------- muzzle star ----------
  const muzzle = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: starTexture(), color: new Color(cfg.look.muzzle).multiplyScalar(F.muzzleIntensity), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  muzzle.visible = false; muzzle.renderOrder = 5; zup.add(muzzle);
  V.muzzle = muzzle;
  V.points = pts;
  return V;
}
