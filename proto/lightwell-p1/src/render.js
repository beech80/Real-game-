// LIGHTWELL renderer. The only place Z-up (sim) is converted to three.js Y-up: everything lives in `zup`, a group rotated -90 deg about X.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Color, FogExp2, HemisphereLight, SpotLight, Object3D,
  InstancedMesh, InstancedBufferAttribute, BufferGeometry, BufferAttribute, BoxGeometry, SphereGeometry, PlaneGeometry,
  MeshBasicMaterial, MeshLambertMaterial, ShaderMaterial, Mesh, Points, Matrix4, Vector3, Quaternion, CanvasTexture,
  AdditiveBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
} from 'three';
import { mulberry32 } from './sim.js';

export const toThree = (x, y, z) => [x, z, -y];
const CAP = 200;

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c);
}

export function createView(canvas, cfg, flags) {
  const L = cfg.look, W = cfg.well, V = {};
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setClearColor(new Color('#150b12')); // outside the rim
  const scene = new Scene(); scene.fog = new FogExp2(new Color(L.fog), L.fogDensity);
  const zup = new Group(); zup.rotation.x = -Math.PI / 2; scene.add(zup);
  const camera = new PerspectiveCamera(95, 1, 0.1, 220);

  // ---- lights (headlamp is a SpotLight at the camera; hemisphere gives the warm uplight) ----
  const hemi = new HemisphereLight(new Color(L.hemiSky), new Color(L.hemiGround), L.hemiIntensity); hemi.position.set(0, 0, 1); zup.add(hemi); // hemisphere "up" is local +Z
  const spot = new SpotLight(new Color(L.headlamp), L.headlampIntensity, L.headlampDistance, (L.headlampAngleDeg * Math.PI) / 180, L.headlampPenumbra, 2);
  spot.position.set(0, 0, cfg.camera.z); const target = new Object3D(); target.position.set(0, 0, -W.depth); zup.add(spot, target); spot.target = target;

  // ---- walls: one merged geometry, four quads ----
  const hx = W.sizeX / 2, hy = W.sizeY / 2, D = W.depth;
  const wallGeo = new BufferGeometry();
  const P = [], N = [], I = [];
  const quad = (a, b, c, d, n) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...n); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([-hx, -hy, 0], [-hx, hy, 0], [-hx, hy, -D], [-hx, -hy, -D], [1, 0, 0]);
  quad([hx, hy, 0], [hx, -hy, 0], [hx, -hy, -D], [hx, hy, -D], [-1, 0, 0]);
  quad([hx, hy, 0], [-hx, hy, 0], [-hx, hy, -D], [hx, hy, -D], [0, -1, 0]);
  quad([-hx, -hy, 0], [hx, -hy, 0], [hx, -hy, -D], [-hx, -hy, -D], [0, 1, 0]);
  wallGeo.setAttribute('position', new Float32BufferAttribute(P, 3)); wallGeo.setAttribute('normal', new Float32BufferAttribute(N, 3)); wallGeo.setIndex(I);
  zup.add(new Mesh(wallGeo, new MeshLambertMaterial({ color: new Color(L.wall), side: DoubleSide })));

  // ---- windows: ONE InstancedMesh, unlit emissive ----
  const cols = []; for (const [wall, lats] of [['N', W.endColumns], ['S', W.endColumns], ['L', W.sideColumns], ['R', W.sideColumns]]) for (const l of lats) cols.push({ wall, lat: l });
  const nrm = { N: [0, -1, 0], S: [0, 1, 0], L: [1, 0, 0], R: [-1, 0, 0] };
  const stories = Math.floor(D / W.windowEvery), winCount = cols.length * stories;
  const winMesh = new InstancedMesh(new PlaneGeometry(W.windowW, W.windowH), new MeshBasicMaterial({ side: DoubleSide }), winCount);
  const wrng = mulberry32(7), tvIdx = [], cLit = new Color(L.windowLit), cDark = new Color(L.windowDark), cTv = new Color(L.windowTv), mm = new Matrix4();
  let wi = 0;
  for (const c of cols) for (let s = 0; s < stories; s++) {
    const n = nrm[c.wall], u = [0, 0, 1], t = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
    const wx = (c.wall === 'L' ? -hx : c.wall === 'R' ? hx : c.lat) + n[0] * 0.02, wy = (c.wall === 'N' ? hy : c.wall === 'S' ? -hy : c.lat) + n[1] * 0.02;
    mm.makeBasis(new Vector3(...t), new Vector3(...u), new Vector3(...n)).setPosition(wx, wy, -(W.windowEvery * s + W.windowEvery / 2));
    winMesh.setMatrixAt(wi, mm);
    const r = wrng(); let col = cDark;
    if (r < L.windowLitFrac) col = cLit; else if (r < L.windowLitFrac + L.windowTvFrac) { col = cTv; tvIdx.push(wi); }
    winMesh.setColorAt(wi, col); wi++;
  }
  zup.add(winMesh);

  // ---- bottom glow: emissive plane + big additive sprite, both seen through the fog ----
  const glowPlane = new Mesh(new PlaneGeometry(W.sizeX, W.sizeY), new MeshBasicMaterial({ color: new Color(L.glow), fog: false }));
  glowPlane.position.z = -D; zup.add(glowPlane);
  const glowSprite = new Mesh(new PlaneGeometry(26, 26), new MeshBasicMaterial({ map: radialTexture([[0, 'rgba(255,170,90,1)'], [0.35, 'rgba(240,122,58,0.55)'], [1, 'rgba(240,122,58,0)']]), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glowSprite.position.z = -D + 0.5; zup.add(glowSprite);

  // ---- zombies: one InstancedMesh per part per type ----
  const flashAttr = (geo) => { const a = new InstancedBufferAttribute(new Float32Array(CAP * 2), 1); a.setUsage(DynamicDrawUsage); geo.setAttribute('aFlash', a); return a; };
  const zmat = (hex) => {
    const m = new MeshLambertMaterial({ color: new Color(hex) });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlash;\nvarying float vFlash;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlash = aFlash;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFlash;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(vFlash);');
    };
    return m;
  };
  const box = new BoxGeometry(1, 1, 1), ball = new SphereGeometry(1, 10, 8);
  const mk = (geo, mat, mult = 1, flash = true) => { const g = geo.clone(); const im = new InstancedMesh(g, mat, CAP * mult); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(DynamicDrawUsage); const fa = flash ? flashAttr(g) : null; if (fa) fa.array = new Float32Array(CAP * mult); zup.add(im); return { im, fa, n: 0 }; };
  const tcol = { climber: [L.climberBody, L.climberHead], sprinter: [L.sprinterBody, L.climberHead], brute: [L.bruteBody, L.climberHead] };
  const parts = {};
  for (const t of ['climber', 'sprinter', 'brute']) parts[t] = { torso: mk(box, zmat(tcol[t][0])), head: mk(ball, zmat(tcol[t][1])), arms: mk(box, zmat(tcol[t][0]), 2) };
  const sockets = mk(box, new MeshBasicMaterial({ color: new Color(L.eyeSocket) }), 2, false);
  const eyes = mk(box, new MeshBasicMaterial({ color: new Color(L.sprinterEyes), fog: false }), 2, false);
  const band = mk(box, zmat(L.bruteBand));
  // rim hands for grabbing zombies
  const hands = mk(box, new MeshBasicMaterial({ color: new Color(L.climberHead) }), 2, false);

  const tmpM = new Matrix4(), zM = new Matrix4(), pM = new Matrix4(), q = new Quaternion(), v3 = new Vector3(), s3 = new Vector3(), basis = new Matrix4();
  const axisT = new Vector3(), ident = new Quaternion(), vN = new Vector3(), vT = new Vector3(), vU = new Vector3(0, 0, 1);
  const put = (pt, Mz, ln, lt, lu, sn, st, su, rotN = 0, pivotU = 0, flash = 0) => {
    // part matrix in zombie-local frame (n,t,u): translate(ln,lt,lu) * rotN about local X * [translate to pivot] * scale
    pM.makeTranslation(ln, lt, lu);
    if (rotN) { tmpM.makeRotationX(rotN); pM.multiply(tmpM); tmpM.makeTranslation(0, 0, pivotU); pM.multiply(tmpM); }
    tmpM.makeScale(sn, st, su); pM.multiply(tmpM);
    tmpM.multiplyMatrices(Mz, pM); pt.im.setMatrixAt(pt.n, tmpM);
    if (pt.fa) pt.fa.array[pt.n] = flash ? 1 : 0.16; // 0.1 = faint base glow so pale figures read against the dark wall
    pt.n++;
  };
  const rotAbout = (axis, ang) => { q.setFromAxisAngle(axis, ang); return q; };

  // ---- fx pools: dust (Points), tracers (InstancedMesh), muzzle flash (plane) ----
  const DUST = 600, dustPos = new Float32Array(DUST * 3), dustAge = new Float32Array(DUST).fill(9), dustVel = new Float32Array(DUST * 3), dustLife = new Float32Array(DUST).fill(1);
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new BufferAttribute(dustPos, 3)); dustGeo.setAttribute('aAge', new BufferAttribute(dustAge, 1));
  const dustMat = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uCol: { value: new Color(L.dust) }, uPx: { value: 1 } },
    vertexShader: 'attribute float aAge; varying float vA; uniform float uPx; void main(){ vA = clamp(1.0 - aAge, 0.0, 1.0); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aAge > 1.0 ? 0.0 : max(3.0, uPx * 0.22 / -mv.z) * (0.6 + 0.4 * vA); }',
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if(r > 0.5) discard; gl_FragColor = vec4(uCol, vA * 0.9 * smoothstep(0.5, 0.2, r)); }',
  });
  const dust = new Points(dustGeo, dustMat); dust.frustumCulled = false; zup.add(dust);
  let dustNext = 0; const frng = mulberry32(99);
  V.burst = (x, y, z, n, outN) => {
    for (let i = 0; i < n; i++) {
      const k = dustNext++ % DUST, a = frng() * Math.PI * 2, b = frng() * 2 - 1, sp = 0.6 + frng() * 1.8;
      dustPos[k * 3] = x; dustPos[k * 3 + 1] = y; dustPos[k * 3 + 2] = z;
      dustVel[k * 3] = Math.cos(a) * Math.sqrt(1 - b * b) * sp + (outN ? outN[0] * 0.6 : 0); dustVel[k * 3 + 1] = Math.sin(a) * Math.sqrt(1 - b * b) * sp + (outN ? outN[1] * 0.6 : 0); dustVel[k * 3 + 2] = b * sp * 0.6 + 0.3;
      dustAge[k] = 0; dustLife[k] = cfg.feel.dustLife * (0.7 + frng() * 0.5);
    }
  };
  const TR = 10, tracerMesh = new InstancedMesh(box, new MeshBasicMaterial({ color: 0xffffff, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), TR);
  tracerMesh.count = 0; tracerMesh.frustumCulled = false; tracerMesh.instanceMatrix.setUsage(DynamicDrawUsage); tracerMesh.setColorAt(0, new Color(0)); zup.add(tracerMesh);
  const tracers = []; const tCol = new Color(L.tracer);
  V.tracer = (a, b, now) => { tracers.push({ a, b, t0: now }); if (tracers.length > TR) tracers.shift(); };
  const muzzle = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: radialTexture([[0, 'rgba(255,244,194,1)'], [0.3, 'rgba(255,224,138,0.8)'], [1, 'rgba(255,224,138,0)']]), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  muzzle.visible = false; zup.add(muzzle);
  V.muzzleAt = null;

  // ---- sizing / camera ----
  V.cam = null; V.dpr = 1;
  V.resize = (w, h, cam) => {
    V.cam = cam; V.dpr = Math.min(window.devicePixelRatio || 1, L.dprCap);
    renderer.setPixelRatio(V.dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = cam.fovDeg; camera.updateProjectionMatrix();
    camera.position.set(...toThree(0, 0, cfg.camera.z)); camera.up.set(...toThree(cam.up[0], cam.up[1], 0)); camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(); V.baseQuat = camera.quaternion.clone(); dustMat.uniforms.uPx.value = h * 0.5 / cam.tanH * 0.6;
    muzzle.position.set(...cam.atDepth(w / 2, h * 1.02, 1.6)); muzzle.scale.setScalar(0.55);
    V.gunPoint = cam.atDepth(w / 2, h * 1.03, 1.6);
  };
  V.threeProject = (x, y, z) => { const p = new Vector3(...toThree(x, y, z)).project(camera); return { x: ((p.x + 1) / 2) * V.cam.w, y: ((1 - p.y) / 2) * V.cam.h }; };

  const eased = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  V.drawCalls = () => renderer.info.render.calls;
  V.triangles = () => renderer.info.render.triangles;

  // render one frame. st: { rt, alpha, nowMs, flashUntil: Map(id->ms), tip (0..1), muzzleUntil }
  V.render = (sim, st) => {
    const rt = st.rt, a = st.alpha;
    for (const k of ['climber', 'sprinter', 'brute']) for (const p of Object.values(parts[k])) p.n = 0;
    sockets.n = eyes.n = band.n = hands.n = 0;
    for (const z of sim.zombies) {
      const t = cfg.zombies[z.type], pt = parts[z.type], hr = t.headR, H = t.height;
      const depth = z.prevDepth + (z.depth - z.prevDepth) * a;
      const fl = (st.flashUntil.get(z.id) || 0) > st.nowMs ? 1 : 0;
      // frame: n = inward normal, t = u x n = (-ny, nx, 0), u = +Z
      const nx = z.nx, ny = z.ny, tVec = { x: -ny, y: nx };
      let lat = 0, angle = 0, swing = 0;
      const sway = z.type === 'brute' ? 0.5 : z.type === 'sprinter' ? 1.6 : 1;
      if (z.state === 'falling') {
        angle = z.spin * z.fallT; swing = eased(z.fallT / 0.25);
        const drift = Math.min(z.drift, 0.25 * z.fallT + 0.0); v3.set(z.x + nx * drift, z.y + ny * drift, -(depth + H / 2));
      } else {
        lat = Math.sin(rt * 1.3 * sway + z.id * 1.7) * 0.05 * (z.type === 'brute' ? 1.6 : 1); angle = Math.sin(rt * 1.1 * sway + z.id) * 0.05 * (z.type === 'brute' ? 1.6 : 1);
        v3.set(z.x + tVec.x * lat, z.y + tVec.y * lat, -(depth + H / 2));
      }
      // Mz = T(pivot) * R_t(angle) * Basis(n, t, u)
      axisT.set(tVec.x, tVec.y, 0);
      basis.makeBasis(vN.set(nx, ny, 0), vT.set(tVec.x, tVec.y, 0), vU);
      zM.makeRotationFromQuaternion(angle ? rotAbout(axisT, angle) : ident); zM.multiply(basis); zM.setPosition(v3.x, v3.y, v3.z);
      const headU = H / 2 - hr, torsoLen = H - 2 * hr, torsoU = (H / 2 - 2 * hr) - torsoLen / 2;
      put(pt.torso, zM, 0, 0, torsoU, t.thickness, t.width, torsoLen, 0, 0, fl);
      put(pt.head, zM, 0, 0, headU, hr, hr, hr, 0, 0, fl);
      // arms: reach up; on a fall they swing up and out (cosmetic): rotate about the local n axis at the shoulder
      const armLen = cfg.zombies.handsUp + 0.5, shoulderU = H / 2 - 0.5, armOff = t.width / 2 - 0.07;
      const flail = z.state === 'falling' ? swing * (1.05 + 0.3 * Math.sin(z.fallT * 16)) : Math.sin(rt * 2 * sway + z.id * 2.3) * 0.06;
      put(pt.arms, zM, 0, -armOff, shoulderU, t.thickness * 0.5, 0.14, armLen, -flail, armLen / 2, fl);
      put(pt.arms, zM, 0, armOff, shoulderU, t.thickness * 0.5, 0.14, armLen, flail, armLen / 2, fl);
      put(sockets, zM, hr * 0.8, -hr * 0.38, headU + hr * 0.15, 0.1, 0.1, 0.1);
      put(sockets, zM, hr * 0.8, hr * 0.38, headU + hr * 0.15, 0.1, 0.1, 0.1);
      if (z.type === 'sprinter') { put(eyes, zM, hr * 0.86, -hr * 0.38, headU + hr * 0.15, 0.07, 0.09, 0.07); put(eyes, zM, hr * 0.86, hr * 0.38, headU + hr * 0.15, 0.07, 0.09, 0.07); }
      if (z.type === 'brute') put(band, zM, 0, 0, H / 2 - 2 * hr - 0.1, t.thickness * 1.06, t.width * 1.04, 0.16, 0, 0, fl);
      if (z.state === 'grab') {
        const pulse = 0.5 + 0.5 * Math.sin(z.grabT * Math.PI * 2 * 2);
        for (const s of [-1, 1]) {
          pM.makeBasis(vN.set(nx, ny, 0), vT.set(tVec.x, tVec.y, 0), vU);
          const hxp = z.x + nx * (0.45 - 0.1 * pulse) + tVec.x * s * 0.22, hyp = z.y + ny * (0.45 - 0.1 * pulse) + tVec.y * s * 0.22;
          pM.setPosition(hxp, hyp, 0.06); tmpM.makeScale(0.55, 0.26, 0.14); pM.multiply(tmpM); hands.im.setMatrixAt(hands.n++, pM);
        }
      }
    }
    for (const k of ['climber', 'sprinter', 'brute']) for (const p of Object.values(parts[k])) { p.im.count = p.n; p.im.instanceMatrix.needsUpdate = true; if (p.fa) p.fa.needsUpdate = true; }
    for (const p of [sockets, eyes, band, hands]) { p.im.count = p.n; p.im.instanceMatrix.needsUpdate = true; if (p.fa) p.fa.needsUpdate = true; }

    // TV windows flicker, at most ~1 Hz
    if (!st.calmWin && Math.floor(rt * 1.0) !== V._tvTick) { V._tvTick = Math.floor(rt * 1.0); for (const i of tvIdx) winMesh.setColorAt(i, ((i * 7 + V._tvTick * 13) % 5) < 2 ? cDark.clone().lerp(cTv, 0.35) : cTv); winMesh.instanceColor.needsUpdate = true; }

    // dust
    const dt = Math.min(0.05, st.dt || 0.016);
    for (let k = 0; k < DUST; k++) {
      if (dustAge[k] > 1) continue;
      dustAge[k] += dt / dustLife[k]; dustPos[k * 3] += dustVel[k * 3] * dt; dustPos[k * 3 + 1] += dustVel[k * 3 + 1] * dt; dustPos[k * 3 + 2] += dustVel[k * 3 + 2] * dt; dustVel[k * 3 + 2] -= 1.2 * dt;
    }
    dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.aAge.needsUpdate = true;

    // tracers: thin additive boxes from the gun point to the hit, fading over tracerMs
    let n = 0; const fade = cfg.feel.tracerMs;
    for (let i = tracers.length - 1; i >= 0; i--) { if (st.nowMs - tracers[i].t0 > fade) tracers.splice(i, 1); }
    for (const tr of tracers) {
      const dir = new Vector3(tr.b[0] - tr.a[0], tr.b[1] - tr.a[1], tr.b[2] - tr.a[2]), len = dir.length(); dir.normalize();
      q.setFromUnitVectors(new Vector3(0, 0, 1), dir); tmpM.compose(new Vector3((tr.a[0] + tr.b[0]) / 2, (tr.a[1] + tr.b[1]) / 2, (tr.a[2] + tr.b[2]) / 2), q, s3.set(0.014, 0.014, len));
      tracerMesh.setMatrixAt(n, tmpM); tracerMesh.setColorAt(n, new Color().copy(tCol).multiplyScalar(1 - (st.nowMs - tr.t0) / fade)); n++;
    }
    tracerMesh.count = n; tracerMesh.instanceMatrix.needsUpdate = true; if (tracerMesh.instanceColor) tracerMesh.instanceColor.needsUpdate = true;
    muzzle.visible = st.muzzleUntil > st.nowMs;

    // camera: game-over tip (forward) about the camera's local X
    camera.quaternion.copy(V.baseQuat);
    if (st.tip > 0) camera.rotateX(-st.tip * (cfg.camera.tipDeg * Math.PI) / 180);
    renderer.render(scene, camera);
    V.muzzleShown = muzzle.visible;
  };
  V.renderer = renderer; V.camera = camera;
  return V;
}
