// LIGHTWELL dead: procedural low-poly characters, one InstancedMesh per part shape (draw calls stay flat no matter how many
// are alive). Per-zombie variation (skin, clothing, hair, sleeves, tears, scale) is hashed from the zombie id, so it is
// deterministic and needs no state. Pose is procedural: 2-bone IK climbing gait, hit flinch, slapstick fall, rim grab.
// The visual body stays inside the sim hitboxes (sim.geom): head sphere, torso box, two raised arm boxes.
import { InstancedMesh, InstancedBufferAttribute, MeshLambertMaterial, MeshBasicMaterial, Matrix4, Color, DynamicDrawUsage, Vector3 } from 'three';
import { limbGeo, torsoGeo, pelvisGeo, shinGeo, handGeo, headGeo, hairGeo, domeGeo, eyeGeo } from './meshes.js';

const hsh = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const lin = (hex) => new Color(hex);

export function createZombies(zup, cfg, vis, noiseTex, CAP) {
  const VZ = vis.zombies, L = cfg.look;
  const mat = new MeshLambertMaterial({ color: 0xffffff });
  const deepRef = cfg.well.depth;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uNoise: { value: noiseTex }, uRim: { value: lin(VZ.rim).multiplyScalar(VZ.rimStrength) }, uRimPow: { value: VZ.rimPower },
      uBounce: { value: lin(L.glow).multiplyScalar(VZ.bounce) }, uBounceFall: { value: vis.wall.glowBounceFalloff }, uSelf: { value: VZ.selfLight },
      uFlashCol: { value: new Color(1, 0.97, 0.92).multiplyScalar(VZ.flashIntensity) }, uDeep: { value: deepRef },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSkin; attribute vec3 aCloth; attribute vec4 aFx; attribute float aShade;\nvarying vec3 vSkin; varying vec3 vCloth; varying vec4 vFx; varying float vShade; varying vec2 vUv2; varying float vWY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = aSkin; vCloth = aCloth; vFx = aFx; vShade = aShade; vUv2 = uv;\nvWY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform vec3 uRim; uniform float uRimPow; uniform vec3 uBounce; uniform float uBounceFall; uniform float uSelf; uniform vec3 uFlashCol; uniform float uDeep;\nvarying vec3 vSkin; varying vec3 vCloth; varying vec4 vFx; varying float vShade; varying vec2 vUv2; varying float vWY;')
      .replace('#include <color_fragment>', `
        float tear = texture2D(uNoise, vUv2 * vec2(1.7, 1.1) + vec2(vFx.z, vFx.z * 1.7)).r;
        float hem = vUv2.y + (tear - 0.5) * 0.4;
        float isCloth = step(hem, vFx.y) * step(vFx.w, tear);
        float mottle = texture2D(uNoise, vUv2 * vec2(3.1, 2.3) + vec2(vFx.z * 2.0, 0.3)).g;
        vec3 alb = mix(vSkin * (0.88 + 0.24 * mottle), vCloth * (0.75 + 0.5 * mottle), isCloth);
        diffuseColor.rgb = alb * vShade;`)
      .replace('#include <opaque_fragment>', `
        vec3 Vd = normalize(vViewPosition);
        float rim = pow(1.0 - clamp(dot(normal, Vd), 0.0, 1.0), uRimPow);
        float deep = exp(-(uDeep + vWY) / uBounceFall);
        outgoingLight += diffuseColor.rgb * (uBounce * deep + vec3(uSelf)) + uRim * rim * (0.55 + 0.45 * (1.0 - isCloth));
        outgoingLight = mix(outgoingLight, uFlashCol, vFx.x * 0.85);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lw-zombie';

  const parts = {};
  const mk = (name, geo, mult) => {
    const n = CAP * mult, im = new InstancedMesh(geo, mat, n);
    im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(DynamicDrawUsage);
    const at = (k, s) => { const a = new InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(DynamicDrawUsage); geo.setAttribute(k, a); return a; };
    parts[name] = { im, skin: at('aSkin', 3), cloth: at('aCloth', 3), fx: at('aFx', 4), n: 0 }; zup.add(im);
  };
  mk('head', headGeo(), 1); mk('hair', hairGeo(), 1); mk('torso', torsoGeo(), 1); mk('pelvis', pelvisGeo(), 1);
  mk('upper', limbGeo(0.5, 0.42), 2); mk('fore', limbGeo(0.45, 0.36), 2); mk('hand', handGeo(), 2);
  mk('thigh', limbGeo(0.5, 0.4), 2); mk('shin', shinGeo(), 2); mk('armor', domeGeo(), 4);
  const eyeMat = new MeshBasicMaterial({ color: 0xffffff });
  const eyes = new InstancedMesh(eyeGeo(), eyeMat, CAP * 2); eyes.count = 0; eyes.frustumCulled = false; eyes.instanceMatrix.setUsage(DynamicDrawUsage);
  eyes.setColorAt(0, new Color(0)); eyes.instanceColor.setUsage(DynamicDrawUsage); zup.add(eyes);
  const eyeCol = { pale: lin(VZ.eyeGlow).multiplyScalar(VZ.eyeIntensity), red: lin(L.sprinterEyes).multiplyScalar(VZ.sprinterEyeIntensity) };

  // palettes (linear)
  const P = (a) => a.map(lin);
  const pal = { skin: P(VZ.skin), cloth: P(VZ.cloth), pants: P(VZ.pants), hair: P(VZ.hair), sCloth: P(VZ.sprinterCloth), bCloth: P(VZ.bruteCloth), armor: lin(VZ.armor) };
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

  // traits per zombie id (pure function of id + type)
  const traits = new Map();
  function trait(z) {
    let t = traits.get(z.id); if (t && t.type === z.type) return t;
    if (traits.size > 800) traits.clear();
    const id = z.id, ty = z.type;
    t = { type: ty, skin: pick(pal.skin, hsh(id, 1)), cloth: ty === 'sprinter' ? pick(pal.sCloth, hsh(id, 2)) : ty === 'brute' ? pick(pal.bCloth, hsh(id, 2)) : pick(pal.cloth, hsh(id, 2)),
      pants: pick(pal.pants, hsh(id, 3)), hair: hsh(id, 4) < VZ.hairChance && ty !== 'brute' ? pick(pal.hair, hsh(id, 5)) : null,
      sleeve: ty === 'sprinter' ? 0 : [1.1, 1.1, 0.55, 0.0][Math.floor(hsh(id, 6) * 4)], fore: hsh(id, 7) * 0.9, shin: 0.35 + hsh(id, 8) * 0.75,
      holes: 0.12 + hsh(id, 9) * 0.22, seed: hsh(id, 10) * 7, scale: 1 + (hsh(id, 11) * 2 - 1) * VZ.scaleVar, wide: 1 + (hsh(id, 12) * 2 - 1) * 0.04,
      phase: hsh(id, 13), tilt: (hsh(id, 14) - 0.5) * 0.25, hairBig: 1 + hsh(id, 15) * 0.15 };
    traits.set(id, t); return t;
  }

  // ---------- math scratch (no allocations per frame) ----------
  const zM = new Matrix4(), S = new Matrix4(), W = new Matrix4();
  const A = new Vector3(), B = new Vector3(), Wr = new Vector3(), An = new Vector3(), Y = new Vector3(), Z = new Vector3(), X = new Vector3(), tv = new Vector3(), E = new Vector3(), Q = new Vector3();
  const REF_N = new Vector3(1, 0, 0);
  // local frame: x = n (out from the wall, toward the player), y = t (along the wall), z = u (up)
  function seg(p, a, b, sx, sz, ref, t, cov, fl, holes, useSkinOnly) {
    Y.subVectors(b, a); const len = Y.length(); if (len < 1e-5) return; Y.multiplyScalar(1 / len);
    Z.copy(ref || REF_N).addScaledVector(Y, -Y.dot(ref || REF_N)); if (Z.lengthSq() < 1e-6) Z.set(0, 1, 0).addScaledVector(Y, -Y.y); Z.normalize();
    X.crossVectors(Y, Z);
    S.set(X.x * sx, Y.x * len, Z.x * sz, a.x, X.y * sx, Y.y * len, Z.y * sz, a.y, X.z * sx, Y.z * len, Z.z * sz, a.z, 0, 0, 0, 1);
    emit(p, t, cov, fl, holes, useSkinOnly);
  }
  function emit(p, t, cov, fl, holes, cloth) {
    W.multiplyMatrices(zM, S); const i = p.n++; p.im.setMatrixAt(i, W);
    const s = t.skin, c = cloth || t.cloth; p.skin.array[i * 3] = s.r; p.skin.array[i * 3 + 1] = s.g; p.skin.array[i * 3 + 2] = s.b;
    p.cloth.array[i * 3] = c.r; p.cloth.array[i * 3 + 1] = c.g; p.cloth.array[i * 3 + 2] = c.b;
    p.fx.array[i * 4] = fl; p.fx.array[i * 4 + 1] = cov; p.fx.array[i * 4 + 2] = t.seed + i * 0.0; p.fx.array[i * 4 + 3] = holes;
  }
  // 2-bone IK: shoulder a, target tgt, lengths l1 l2, pole direction -> writes elbow into E (returns reach-clamped target in Q)
  function ik(a, tgt, l1, l2, pole) {
    tv.subVectors(tgt, a); let d = tv.length(); const dir = tv.multiplyScalar(1 / Math.max(d, 1e-5));
    d = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.002);
    Q.copy(a).addScaledVector(dir, d);
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    X.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
    E.copy(a).addScaledVector(dir, l1 * ca).addScaledVector(X, l1 * sa);
  }

  const eased = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const hitAt = new Map();
  const V = {};
  V.hit = (id, now) => { hitAt.set(id, now); if (hitAt.size > 400) hitAt.clear(); };
  V.begin = () => { for (const k in parts) parts[k].n = 0; eyes.count = 0; };

  const sh = new Vector3(), hip = new Vector3(), tgt = new Vector3(), pole = new Vector3(), hd = new Vector3(), F = new Vector3(), C = new Vector3(), tmp2 = new Vector3();
  const vN = new Vector3(), vT = new Vector3(), vU = new Vector3(0, 0, 1), basis = new Matrix4(), rot = new Matrix4(), axis = new Vector3();
  const eyeTmp = new Color();

  // z: sim zombie, depth: interpolated depth, st: { rt, nowMs, flash (0/1), alpha }
  V.add = (z, depth, st) => {
    const ty = cfg.zombies[z.type], t = trait(z), brute = z.type === 'brute', sprint = z.type === 'sprinter';
    const H = ty.height, hr = ty.headR, w = ty.width * t.wide, th = ty.thickness, hang = cfg.well.hang, up = cfg.zombies.handsUp;
    const nx = z.nx, ny = z.ny, rt = st.rt, falling = z.state === 'falling', grab = z.state === 'grab';
    const fl = st.flash ? 1 : 0;
    // flinch: 1 -> 0 over flinchMs after a non-lethal hit
    const ha = hitAt.get(z.id); const fk = ha !== undefined ? Math.max(0, 1 - (st.nowMs - ha) / VZ.flinchMs) : 0; const flinch = fk * fk;
    const twitch = sprint ? VZ.sprinterTwitch * (Math.sin(rt * 23 + z.id * 3.1) * Math.sin(rt * 7.3 + z.id) > 0.55 ? 1 : 0) : 0;
    // ----- body frame -----
    let swing = 0, angle = 0, roll = 0, lat = 0;
    const sway = brute ? 0.5 : sprint ? 1.6 : 1;
    if (falling) { angle = z.spin * z.fallT; roll = z.spin * 0.35 * z.fallT; swing = eased(z.fallT / 0.25); }
    else { lat = Math.sin(rt * 1.3 * sway + z.id * 1.7) * 0.04 * (brute ? 1.6 : 1); angle = Math.sin(rt * 1.1 * sway + z.id) * 0.04 * (brute ? 1.6 : 1) - flinch * (VZ.flinchDeg * Math.PI / 180) * 0.5; }
    const tx = -ny, tyy = nx; // tangent t = u x n
    let px = z.x + tx * lat, py = z.y + tyy * lat; const pz = -(depth + H / 2);
    if (falling) { const drift = Math.min(z.drift, 0.25 * z.fallT); px += nx * drift; py += ny * drift; }
    if (flinch) { px -= nx * 0.06 * flinch; py -= ny * 0.06 * flinch; }
    basis.makeBasis(vN.set(nx, ny, 0), vT.set(tx, tyy, 0), vU);
    zM.identity();
    if (angle) { axis.set(tx, tyy, 0); zM.makeRotationAxis(axis, angle); }
    if (roll) { axis.set(nx, ny, 0); rot.makeRotationAxis(axis, roll); zM.multiply(rot); }
    zM.multiply(basis); zM.setPosition(px, py, pz);
    const sc = t.scale; if (sc !== 1) { rot.makeScale(1, 1, sc); zM.multiply(rot); }

    // ----- landmarks (local, x=n, y=t, z=u; origin at body centre) -----
    const neckU = H / 2 - 2 * hr + 0.05, shU = neckU - 0.03 + (brute ? 0.04 : 0.02), waistU = neckU - H * 0.3, hipU = waistU - H * 0.09, footU = -H / 2;
    const armK = brute ? 1.5 : sprint ? 0.8 : 1, legK = brute ? 1.45 : sprint ? 0.82 : 1;
    const l1 = brute ? 0.4 : 0.36, l2 = brute ? 0.38 : sprint ? 0.36 : 0.34, handLen = brute ? 0.2 : 0.16;
    const shT = w / 2 - (brute ? 0.06 : 0.025), hipT = w * 0.22, wallN = -hang + 0.07;
    // torso + pelvis
    A.set(0.0, 0, neckU); B.set(-0.02, 0, waistU); seg(parts.torso, A, B, w * 1.0, th * 1.05, REF_N, t, 1.0, fl, t.holes, null);
    A.copy(B); B.set(-0.02, 0, hipU - 0.04); seg(parts.pelvis, A, B, w * 0.92, th, REF_N, t, 1.1, fl, 0, t.pants);
    // ----- head -----
    let theta = (falling ? 0.55 : grab ? 1.5 : 1.33) + t.tilt * 0.5 + flinch * 0.45 + twitch * 0.25 * Math.sin(rt * 31 + z.id);
    if (falling) theta += Math.sin(z.fallT * 9 + z.id) * 0.4 * swing;
    const yaw = Math.sin(rt * 0.7 + z.id * 2.1) * 0.18 + twitch * 0.35 * Math.sin(rt * 41 + z.id) + (falling ? Math.sin(z.fallT * 7) * 0.5 : 0);
    F.set(-Math.cos(theta), Math.sin(yaw) * 0.6, Math.sin(theta)).normalize();
    C.set(Math.sin(theta), -Math.sin(yaw) * 0.3, Math.cos(theta)).normalize();
    X.crossVectors(C, F).normalize(); C.crossVectors(F, X).normalize();
    hd.set(0.02, 0, H / 2 - hr);
    const hs = hr * (brute ? 0.72 : 0.76);
    S.set(X.x * hs, C.x * hs, F.x * hs, hd.x, X.y * hs, C.y * hs, F.y * hs, hd.y, X.z * hs, C.z * hs, F.z * hs, hd.z, 0, 0, 0, 1);
    emit(parts.head, t, -1, fl, 0, null);
    if (t.hair) { const k = hs * 1.07 * t.hairBig; S.set(X.x * k, C.x * k, F.x * k, hd.x, X.y * k, C.y * k, F.y * k, hd.y, X.z * k, C.z * k, F.z * k, hd.z, 0, 0, 0, 1); emit(parts.hair, t, 2, fl, 0, t.hair); }
    if (brute) { const k = hs * 0.95; tmp2.copy(hd).addScaledVector(C, hs * 0.18); S.set(X.x * k * 2, C.x * k * 0.75, F.x * k * 2, tmp2.x, X.y * k * 2, C.y * k * 0.75, F.y * k * 2, tmp2.y, X.z * k * 2, C.z * k * 0.75, F.z * k * 2, tmp2.z, 0, 0, 0, 1); emit(parts.armor, t, 2, fl, 0, pal.armor); }
    // eyes (in the head frame)
    const ec = sprint ? eyeCol.red : eyeCol.pale;
    for (const s of [-1, 1]) {
      tmp2.copy(hd).addScaledVector(X, s * 0.33 * hs).addScaledVector(C, 0.0).addScaledVector(F, 0.97 * hs);
      const k = hs * (sprint ? 0.42 : 0.36);
      W.set(X.x * k, C.x * k, F.x * k, tmp2.x, X.y * k, C.y * k, F.y * k, tmp2.y, X.z * k, C.z * k, F.z * k, tmp2.z, 0, 0, 0, 1);
      W.premultiply(zM); const i = eyes.count++; eyes.setMatrixAt(i, W);
      eyeTmp.copy(ec); if (fl) eyeTmp.multiplyScalar(0.3); eyes.setColorAt(i, eyeTmp);
    }
    // ----- arms -----
    const stride = VZ.climbStride * (brute ? 0.8 : sprint ? 1.25 : 1), Pl = 0.65;
    const phase = (-depth) / stride + t.phase;
    for (const s of [-1, 1]) {
      sh.set(0.02, s * shT, shU);
      let hiU = H / 2 + up - handLen - 0.02, loU = hiU - stride * Pl;
      if (sprint) { hiU -= 0.06; loU -= 0.04; }
      const ph = ((phase + (s > 0 ? 0.5 : 0)) % 1 + 1) % 1;
      let hu, hn;
      if (ph < Pl) { hu = hiU - stride * ph; hn = wallN; } else { const k = (ph - Pl) / (1 - Pl), e = k * k * (3 - 2 * k); hu = loU + (hiU - loU) * e; hn = wallN + Math.sin(Math.PI * k) * 0.16; }
      let htT = s * (shT - 0.03);
      if (grab) { const pulse = 0.5 + 0.5 * Math.sin(z.grabT * Math.PI * 4); hu = depth + H / 2 + 0.06 - pulse * 0.05; hn = -hang - 0.12; htT = s * (shT + 0.04); }
      if (flinch && s === (z.id % 2 ? 1 : -1)) { hn += 0.22 * flinch; hu -= 0.18 * flinch; }
      if (twitch && !grab) hn += 0.05 * Math.sin(rt * 37 + s);
      tgt.set(hn, htT, hu);
      if (falling) { // arms flung up and out, flailing: slapstick, never limp
        const fa = z.fallT * 13 + (s > 0 ? 1.3 : 0) + z.id;
        tmp2.set(0.12 + Math.sin(fa) * 0.22, s * (shT + 0.42 + Math.sin(fa * 0.8) * 0.12), shU + 0.5 + Math.cos(fa) * 0.12);
        tgt.lerp(tmp2, swing);
      }
      pole.set(0.6, s * 0.8, -0.2);
      ik(sh, tgt, l1, l2, pole);
      // E = elbow, Q = wrist
      const fore = Wr.copy(Q);
      seg(parts.upper, sh, E, 0.12 * armK, 0.12 * armK, REF_N, t, t.sleeve, fl, 0.05, null);
      seg(parts.fore, E, fore, 0.1 * armK, 0.1 * armK, REF_N, t, t.sleeve > 1 ? t.fore : 0, fl, 0.05, null);
      tmp2.subVectors(fore, E).normalize(); B.copy(fore).addScaledVector(tmp2, handLen);
      seg(parts.hand, fore, B, 0.11 * armK, 0.11 * armK, REF_N, t, -1, fl, 0, null);
    }
    // ----- legs -----
    for (const s of [-1, 1]) {
      hip.set(-0.02, s * hipT, hipU);
      const ph = ((phase + (s > 0 ? 0 : 0.5) + 0.12) % 1 + 1) % 1, fs = stride * 0.7;
      let fu, fn;
      if (ph < Pl) { fu = footU + 0.06 + fs * (1 - ph / Pl) * 0.9 - fs * 0.3; fn = wallN + 0.02; } else { const k = (ph - Pl) / (1 - Pl); fu = footU + 0.06 - fs * 0.3 + fs * 0.9 * k; fn = wallN + 0.02 + Math.sin(Math.PI * k) * 0.14; }
      tgt.set(fn, s * (hipT + 0.1 + (brute ? 0.08 : 0)), fu);
      if (falling) { const fa = z.fallT * 11 + (s > 0 ? 2.1 : 0.4) + z.id; tmp2.set(0.2 + Math.sin(fa) * 0.25, s * (hipT + 0.38 + Math.cos(fa) * 0.1), footU + 0.2 + Math.sin(fa * 1.3) * 0.12); tgt.lerp(tmp2, swing); }
      pole.set(0.7, s * 0.7, 0.15);
      const t1 = 0.4 * (H / 1.7), t2 = 0.4 * (H / 1.7);
      ik(hip, tgt, t1, t2, pole);
      const ankle = An.copy(Q);
      seg(parts.thigh, hip, E, 0.16 * legK, 0.16 * legK, REF_N, t, 1.1, fl, 0.05, t.pants);
      seg(parts.shin, E, ankle, 0.13 * legK, 0.13 * legK, REF_N, t, t.shin, fl, 0.05, t.pants);
    }
    // ----- brute armour: pale yoke across the shoulders (the from-above "band") + two pauldrons -----
    if (brute) {
      A.set(0.08, 0, shU - 0.02); B.set(0.08, 0, shU + 0.1); seg(parts.armor, A, B, w * 1.08, th * 0.7, REF_N, t, 2, fl, 0, pal.armor);
      for (const s of [-1, 1]) { A.set(0.02, s * (shT + 0.01), shU - 0.04); B.set(0.05, s * (shT + 0.07), shU + 0.12); seg(parts.armor, A, B, 0.26, 0.24, REF_N, t, 2, fl, 0, pal.armor); }
    }
  };
  V.end = () => {
    for (const k in parts) { const p = parts[k]; p.im.count = p.n; p.im.instanceMatrix.needsUpdate = true; p.skin.needsUpdate = p.cloth.needsUpdate = p.fx.needsUpdate = true; }
    eyes.instanceMatrix.needsUpdate = true; if (eyes.instanceColor) eyes.instanceColor.needsUpdate = true;
  };
  V.material = mat; V.parts = parts; V.eyes = eyes;
  return V;
}
