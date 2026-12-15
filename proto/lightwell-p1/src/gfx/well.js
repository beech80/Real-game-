// LIGHTWELL environment: brick walls with procedural grime, window interiors (interior mapping), frames, pipes, ledges,
// caged ladders, rim coping and roof, the glowing abyss and its haze layers. Everything is generated in code.
// Draw calls: walls 1, glass 1, frames 1, props 1, abyss plane 1, abyss sprite 1, haze 1.
import {
  Mesh, InstancedMesh, InstancedBufferAttribute, BufferGeometry, Float32BufferAttribute, PlaneGeometry, BoxGeometry, CylinderGeometry,
  MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, ShaderMaterial, DataTexture, RGBAFormat, UnsignedByteType, NearestFilter, LinearFilter,
  Matrix4, Vector3, Color, DoubleSide, AdditiveBlending, Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../sim.js';
import { brickSet, radialTexture } from './textures.js';
import { GLSL_HASH, GLSL_FLICK, fogGLSL } from './glsl.js';

const C = (hex) => new Color(hex);

export function createWell(zup, cfg, vis, noiseTex, aniso, U) {
  const W = cfg.well, L = cfg.look, VW = vis.wall, VWin = vis.windows, VA = vis.abyss, VP = vis.props;
  const hx = W.sizeX / 2, hy = W.sizeY / 2, D = W.depth, E = W.windowEvery, detail = Math.min(D, VW.detailDepth);
  const out = { meshes: {} };

  // ---------- window table (shared by glass, frames and the wall spill) ----------
  const cols = []; for (const [wall, lats] of [['N', W.endColumns], ['S', W.endColumns], ['L', W.sideColumns], ['R', W.sideColumns]]) for (const l of lats) cols.push({ wall, lat: l });
  const stories = Math.floor(D / E), NC = cols.length;
  const tbl = new Uint8Array(NC * stories * 4), wrng = mulberry32(7);
  const wins = [];
  cols.forEach((c, ci) => { for (let s = 0; s < stories; s++) {
    const r = wrng(), seed = wrng(), cur = wrng(), dep = wrng();
    const typ = r < L.windowLitFrac ? 1 : r < L.windowLitFrac + L.windowTvFrac ? 2 : 0;
    const curtain = cur < VWin.curtainFrac ? 0.25 + 0.6 * wrng() : 0;
    const i = (s * NC + ci) * 4; tbl[i] = typ * 85; tbl[i + 1] = Math.floor(seed * 255); tbl[i + 2] = Math.floor(curtain * 255); tbl[i + 3] = Math.floor(dep * 255);
    wins.push({ c, s, typ, seed: Math.floor(seed * 255) / 255, curtain, dep });
  } });
  const winTex = new DataTexture(tbl, NC, stories, RGBAFormat, UnsignedByteType); winTex.minFilter = winTex.magFilter = NearestFilter; winTex.needsUpdate = true;
  const nrm = { N: [0, -1, 0], S: [0, 1, 0], L: [1, 0, 0], R: [-1, 0, 0] };
  const basisFor = (wall, lat, depth, off, m) => {
    const n = nrm[wall], u = [0, 0, 1], t = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]];
    const wx = (wall === 'L' ? -hx : wall === 'R' ? hx : lat) + n[0] * off, wy = (wall === 'N' ? hy : wall === 'S' ? -hy : lat) + n[1] * off;
    return m.makeBasis(new Vector3(...t), new Vector3(...u), new Vector3(...n)).setPosition(wx, wy, -depth);
  };

  // ---------- shared uniforms ----------
  const deepFog = C(vis.fog.deep);
  const litC = C(L.windowLit).multiplyScalar(VWin.litIntensity), tvC = C(L.windowTv).multiplyScalar(VWin.tvIntensity), bounceC = C(L.glow).multiplyScalar(VW.glowBounce);
  Object.assign(U, {
    uNoise: { value: noiseTex }, uWin: { value: winTex }, uLit: { value: litC }, uTv: { value: tvC }, uBounce: { value: bounceC }, uBounceFall: { value: VW.glowBounceFalloff }, uDeep: { value: D },
    uFogColor: { value: C(L.fog) }, uFogDensity: { value: L.fogDensity }, uFogDeep: { value: deepFog },
    uFill: { value: C(VW.fill).multiplyScalar(VW.fillIntensity) },
  });

  // ---------- walls ----------
  const P = [], N = [], UV = [], WI = [], I = [];
  const quad = (a, b, c, d, n, wid, latA, latB) => {
    const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { N.push(...n); WI.push(wid); }
    const tm = VW.texMeters; UV.push(latA / tm, 0, latB / tm, 0, latB / tm, D / tm, latA / tm, D / tm); I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  quad([-hx, hy, 0], [hx, hy, 0], [hx, hy, -D], [-hx, hy, -D], [0, -1, 0], 0, -hx, hx);       // N
  quad([hx, -hy, 0], [-hx, -hy, 0], [-hx, -hy, -D], [hx, -hy, -D], [0, 1, 0], 1, hx, -hx);    // S
  quad([-hx, -hy, 0], [-hx, hy, 0], [-hx, hy, -D], [-hx, -hy, -D], [1, 0, 0], 2, -hy, hy);    // L
  quad([hx, hy, 0], [hx, -hy, 0], [hx, -hy, -D], [hx, hy, -D], [-1, 0, 0], 3, hy, -hy);       // R
  const wallGeo = new BufferGeometry();
  wallGeo.setAttribute('position', new Float32BufferAttribute(P, 3)); wallGeo.setAttribute('normal', new Float32BufferAttribute(N, 3));
  wallGeo.setAttribute('uv', new Float32BufferAttribute(UV, 2)); wallGeo.setAttribute('aWall', new Float32BufferAttribute(WI, 1)); wallGeo.setIndex(I);
  const bricks = brickSet(VW, aniso);
  // ---- baked wall atlas: grime (R), wetness (G), warm window spill (B), TV spill (A) for all four walls ----
  // One texel ~0.1 m. Baked once at start-up from the noise field and the window table, so the wall shader is one fetch.
  const TX = 0.1, wallW = [W.sizeX, W.sizeX, W.sizeY, W.sizeY], half = [hx, hx, hy, hy];
  const colsPx = wallW.map((w) => Math.ceil(w / TX) + 2), AW = colsPx.reduce((a, b) => a + b, 0), AH = Math.min(1024, Math.ceil(D / TX));
  const offPx = [0, colsPx[0], colsPx[0] + colsPx[1], colsPx[0] + colsPx[1] + colsPx[2]];
  const atlas = new Uint8Array(AW * AH * 4), nz = noiseTex.image.data, NN = noiseTex.image.width;
  const nS = (ch, u, v) => { // bilinear, wrapped
    const x = u * NN - 0.5, y = v * NN - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const g = (xx, yy) => nz[((((yy % NN) + NN) % NN) * NN + (((xx % NN) + NN) % NN)) * 4 + ch] / 255;
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const h11 = (p) => { p = (p * 0.1031) % 1; p *= p + 33.33; p *= p + p; return p % 1; };
  const latsOf = [W.endColumns, W.endColumns, W.sideColumns, W.sideColumns], cbaseOf = [0, W.endColumns.length, 2 * W.endColumns.length, 2 * W.endColumns.length + W.sideColumns.length];
  for (let wi = 0; wi < 4; wi++) for (let px = 0; px < colsPx[wi]; px++) {
    const lat = -half[wi] + (px - 0.5) * TX, lats = latsOf[wi];
    let ci = 0; for (let k = 1; k < lats.length; k++) if (Math.abs(lat - lats[k]) < Math.abs(lat - lats[ci])) ci = k;
    const dx = lat - lats[ci], corner = 1 - VW.cornerAO * (1 - sm(0, 1, half[wi] - Math.abs(lat)));
    for (let py = 0; py < AH; py++) {
      const depth = (py + 0.5) * (D / AH), storey = Math.floor(depth / E), dz = depth - (storey * E + E / 2);
      const blot = nS(0, lat * 0.045, depth * 0.045), streakN = nS(2, lat * 0.31 + 0.17, depth * 0.016);
      const below = dz - W.windowH / 2, sx = Math.abs(dx) / (W.windowW * 0.6);
      const sill = below >= 0 ? (1 - sm(0.55, 1, sx)) * Math.exp(-below / 1.5) * (0.35 + 0.9 * h11(ci * 7 + storey * 13 + cbaseOf[wi]) * (0.5 + streakN)) : 0;
      const slab = Math.abs(depth - Math.round(depth / E) * E), ledge = 1 - VW.ledgeAO * (1 - sm(0.1, 0.5, slab));
      const dirt = Math.min(0.85, Math.max(0, VW.grime * (blot - 0.42) * 1.5 + VW.streak * (streakN * 0.55 + sill)));
      const mul = (1 - dirt) * corner * ledge * (0.8 + 0.2 * sm(0, 0.6, depth)), wet = Math.min(1, sill * 1.3 + streakN * 0.35);
      const w = wins[(cbaseOf[wi] + ci) * stories + Math.min(stories - 1, storey)];
      const ox = Math.max(Math.abs(dx) - W.windowW / 2, 0), oz = Math.max(Math.abs(dz) - W.windowH / 2, 0), halo = Math.exp(-(ox * ox * 10 + oz * oz * 6));
      const i = (py * AW + offPx[wi] + px) * 4;
      atlas[i] = mul * 255; atlas[i + 1] = wet * 255; atlas[i + 2] = w && w.typ === 1 ? halo * 255 : 0; atlas[i + 3] = w && w.typ === 2 ? halo * 255 : 0;
    }
  }
  const atlasTex = new DataTexture(atlas, AW, AH, RGBAFormat, UnsignedByteType); atlasTex.minFilter = LinearFilter; atlasTex.magFilter = LinearFilter; atlasTex.needsUpdate = true;
  // per-vertex atlas uv (exact: the wall quads are linear in lat and depth)
  const AT = [];
  for (let wi = 0; wi < 4; wi++) { const u0 = (offPx[wi] + 1) / AW, u1 = (offPx[wi] + 1 + wallW[wi] / TX) / AW, v1 = D / (AH * (D / AH)); const flip = wi === 1 || wi === 3; AT.push(flip ? u1 : u0, 0, flip ? u0 : u1, 0, flip ? u0 : u1, v1, flip ? u1 : u0, v1); }
  wallGeo.setAttribute('aAtlas', new Float32BufferAttribute(AT, 2));
  const wallU = { uAtlas: { value: atlasTex }, uSpill: { value: VW.spill }, uRoughWet: { value: VW.roughWet } };
  const wallPatch = (standard) => (sh) => {
    Object.assign(sh.uniforms, U, wallU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aAtlas; varying vec2 vAtlas; varying float vDepthW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAtlas = aAtlas; vDepthW = -position.z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vAtlas; varying float vDepthW; uniform sampler2D uAtlas; uniform vec3 uLit; uniform vec3 uTv; uniform vec3 uBounce; uniform vec3 uFill; uniform float uBounceFall; uniform float uDeep; uniform float uSpill; uniform float uRoughWet;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 atl = texture2D(uAtlas, vAtlas); diffuseColor.rgb *= atl.r; float wet = atl.g;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ((uLit * atl.b + uTv * atl.a) * uSpill + uBounce * exp(-(uDeep - vDepthW) / uBounceFall) + uFill);`);
    if (standard) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uRoughWet, wet);');
  };
  const wallHi = new MeshStandardMaterial({ map: bricks.map, normalMap: bricks.normalMap, roughnessMap: bricks.roughnessMap, roughness: 1, metalness: 0, side: DoubleSide });
  wallHi.onBeforeCompile = wallPatch(true); wallHi.customProgramCacheKey = () => 'lw-wall-hi';
  const wallLo = new MeshLambertMaterial({ map: bricks.map, side: DoubleSide });
  wallLo.onBeforeCompile = wallPatch(false); wallLo.customProgramCacheKey = () => 'lw-wall-lo';
  const walls = new Mesh(wallGeo, wallHi); zup.add(walls); out.meshes.walls = walls;

  // shared "bounce from the glow" patch for lit props/frames (vertex colours)
  const bouncePatch = (key) => (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvWY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;\n#else\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY; uniform vec3 uBounce; uniform vec3 uFill; uniform float uBounceFall; uniform float uDeep;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (uBounce * exp(-(uDeep + vWY) / uBounceFall) + uFill);');
    void key;
  };
  const propMat = (key, standard) => { const m = standard ? new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.15 }) : new MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = bouncePatch(key); m.customProgramCacheKey = () => 'lw-prop-' + (standard ? 'hi' : 'lo'); return m; };
  out.propHi = propMat('hi', vis.props.pbr); out.propLo = propMat('lo', false);

  // ---------- window glass: interior mapping ----------
  const glassGeo = new PlaneGeometry(W.windowW, W.windowH);
  const glassMat = new ShaderMaterial({
    uniforms: { ...U, uRoom: { value: [VWin.roomWidth, VWin.roomHeight] }, uDark: { value: VWin.darkIntensity }, uRefl: { value: VWin.reflect }, uReflA: { value: C(L.hemiSky) }, uReflB: { value: C(L.glow).multiplyScalar(0.8) }, uWinWH: { value: [W.windowW, W.windowH] } },
    vertexShader: `
      attribute vec4 aWin; varying vec2 vP; varying vec3 vD; varying vec4 vWin; varying float vFogDepth; varying float vDepth;
      void main() {
        mat4 m = modelMatrix * instanceMatrix; vec4 wp = m * vec4(position, 1.0); vec3 dw = wp.xyz - cameraPosition; mat3 r = mat3(m);
        vD = vec3(dot(dw, r[0]), dot(dw, r[1]), dot(dw, r[2])); vP = position.xy; vWin = aWin;
        vec4 mv = viewMatrix * wp; vFogDepth = -mv.z; vDepth = -wp.y; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uLit; uniform vec3 uTv; uniform float uDark; uniform vec2 uRoom; uniform vec2 uWinWH; uniform float uRefl; uniform vec3 uReflA; uniform vec3 uReflB; uniform sampler2D uNoise;
      ${fogGLSL(vis)}
      ${GLSL_HASH}
      ${GLSL_FLICK(VWin.flickerFrac)}
      varying vec2 vP; varying vec3 vD; varying vec4 vWin; varying float vFogDepth; varying float vDepth;
      void main() {
        vec3 d = normalize(vD); vec3 o = vec3(vP, 0.0);
        float s = vWin.y, typ = vWin.x, Dp = vWin.w; vec2 R = uRoom * 0.5;
        float floorY = -0.55 - uWinWH.y * 0.5 - 0.35, ceilY = uWinWH.y * 0.5 + 0.35;
        float tx = ((d.x > 0.0 ? R.x : -R.x) - o.x) / d.x;
        float ty = ((d.y > 0.0 ? ceilY : floorY) - o.y) / d.y;
        float tz = (-Dp - o.z) / min(d.z, -1e-3);
        float t = min(min(tx, ty), tz); vec3 h = o + d * t;
        vec3 wallC = mix(vec3(0.46, 0.38, 0.30), vec3(0.32, 0.35, 0.31), h11(s * 13.0)) * (0.8 + 0.25 * h11(s * 29.0));
        vec3 col;
        if (t == tz) {
          col = wallC * (0.86 + 0.14 * step(0.5, fract(h.x * 5.0 + s * 3.0)));
          float door = step(abs(h.x - (h11(s * 7.0) - 0.5) * R.x), 0.42) * step(h.y, floorY + 2.0);
          float shelf = step(abs(h.x + (h11(s * 9.0) - 0.5) * R.x), 0.5) * step(abs(h.y - floorY - 0.5), 0.5);
          col *= 1.0 - 0.75 * max(door, shelf * 0.8);
        } else if (t == ty) {
          col = d.y < 0.0 ? vec3(0.26, 0.18, 0.12) * (0.82 + 0.18 * step(0.5, fract(h.x * 3.0 + h.z * 0.2))) : vec3(0.6, 0.56, 0.5);
          if (d.y < 0.0) { float rug = step(abs(h.x), R.x * 0.45) * step(abs(h.z + Dp * 0.5), Dp * 0.25); col = mix(col, vec3(0.30, 0.22, 0.2), rug * step(0.4, h11(s * 17.0))); }
        } else col = wallC * 0.82;
        float fk = flick(s, uTime, typ);
        vec3 Lc;
        if (typ > 1.5) { vec3 tvP = vec3(0.0, floorY + 0.6, -Dp * 0.85); float td = length(h - tvP); Lc = uTv * fk * (0.2 + 1.4 / (1.0 + td * td * 0.9)); }
        else if (typ > 0.5) { vec3 lp = vec3((h11(s * 5.0) - 0.5) * R.x, ceilY - 0.4, -Dp * 0.5); float ld = length(h - lp); Lc = uLit * fk * (0.3 + 1.5 / (1.0 + ld * ld * 0.7)); }
        else Lc = vec3(uDark) * (0.6 + 0.8 * h11(s * 3.0));
        col *= Lc;
        float c = vWin.z;
        if (c > 0.02) {
          float tc = (-0.05 - o.z) / min(d.z, -1e-3); vec2 cp = o.xy + d.xy * tc;
          float covered = step(uWinWH.x * 0.5 * (1.0 - c), abs(cp.x));
          vec3 curt = mix(vec3(0.62, 0.44, 0.30), vec3(0.45, 0.46, 0.38), h11(s * 3.0)) * (0.7 + 0.3 * sin(cp.x * 40.0 + s * 10.0));
          col = mix(col, curt * (typ > 0.5 ? Lc * 0.75 : vec3(uDark * 0.5)), covered);
        }
        float fres = pow(1.0 - abs(d.z), 4.0);
        float dirt = texture(uNoise, vP * 0.6 + vec2(s, s * 2.0)).g;
        vec3 refl = mix(uReflA, uReflB, smoothstep(8.0, 70.0, vDepth)) * (0.5 + 0.8 * dirt);
        col = col * (1.0 - fres * 0.55) + refl * fres * uRefl;
        // frame shadow at the glass edge
        vec2 e = abs(vP) / (uWinWH * 0.5); col *= 0.55 + 0.45 * (1.0 - smoothstep(0.86, 1.0, max(e.x, e.y)));
        gl_FragColor = vec4(applyFog(col, vFogDepth), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const glass = new InstancedMesh(glassGeo, glassMat, wins.length);
  const aWin = new Float32Array(wins.length * 4), mm = new Matrix4();
  const roomD = VWin.roomDepth;
  wins.forEach((w, i) => { glass.setMatrixAt(i, basisFor(w.c.wall, w.c.lat, E * w.s + E / 2, 0.0, mm)); aWin.set([w.typ, w.seed, w.curtain, roomD[0] + (roomD[1] - roomD[0]) * w.dep], i * 4); });
  glassGeo.setAttribute('aWin', new InstancedBufferAttribute(aWin, 4)); glass.frustumCulled = false; zup.add(glass); out.meshes.glass = glass;

  // ---------- window frames (instanced, merged frame + mullions + sill + lintel) ----------
  const fw = W.windowW, fh = W.windowH, fparts = [];
  const fbox = (x, y, z, sx, sy, sz, hex) => { const g = new BoxGeometry(sx, sy, sz); g.setIndex(Array.from(g.index.array.slice(0, 30))); g.translate(x, y, z); const c = C(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new Float32BufferAttribute(a, 3)); fparts.push(g); };
  const fr = 0.08;
  fbox(0, fh / 2 + fr / 2, 0.025, fw + 2 * fr, fr, 0.07, VWin.frame); fbox(0, -fh / 2 - fr / 2, 0.025, fw + 2 * fr, fr, 0.07, VWin.frame);
  fbox(-fw / 2 - fr / 2, 0, 0.025, fr, fh, 0.07, VWin.frame); fbox(fw / 2 + fr / 2, 0, 0.025, fr, fh, 0.07, VWin.frame);
  fbox(0, fh * 0.18, 0.012, fw, 0.035, 0.03, VWin.frame); fbox(0, -fh * 0.12, 0.012, 0.035, fh * 0.7, 0.03, VWin.frame);
  fbox(0, -fh / 2 - fr - 0.04, 0.07, fw + 0.32, 0.08, 0.16, VWin.sill);
  const frameGeo = mergeGeometries(fparts.map((g) => g.toNonIndexed()));
  const frameWins = wins.filter((w) => E * w.s < VWin.frameDepth);
  const frames = new InstancedMesh(frameGeo, out.propHi, frameWins.length);
  frameWins.forEach((w, i) => frames.setMatrixAt(i, basisFor(w.c.wall, w.c.lat, E * w.s + E / 2, 0.0, mm)));
  frames.frustumCulled = false; zup.add(frames); out.meshes.frames = frames;

  // ---------- props: one merged mesh (ledges, pipes, brackets, ladders, vents, coping, roof, railing) ----------
  const pp = [];
  const colorize = (g, hex, jitter = 0, r = Math.random) => { const c = C(hex), n = g.attributes.position.count, a = new Float32Array(n * 3), k = 1 + (r() - 0.5) * jitter; for (let i = 0; i < n; i++) a.set([c.r * k, c.g * k, c.b * k], i * 3); g.setAttribute('color', new Float32BufferAttribute(a, 3)); return g; };
  const prng = mulberry32(21);
  const box = (cx, cy, cz, sx, sy, sz, hex, j = 0.1) => { const g = new BoxGeometry(sx, sy, sz); g.translate(cx, cy, cz); pp.push(colorize(g, hex, j, prng)); };
  const cyl = (cx, cy, z0, z1, r, hex, sides = 7) => { const g = new CylinderGeometry(r, r, z1 - z0, sides, 1, true); g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(Math.PI / 2, 0, 0))); g.translate(cx, cy, (z0 + z1) / 2); pp.push(colorize(g, hex, 0.1, prng)); };
  // on-wall placement helper: wall, lat, n (out from wall), depth -> sim xyz
  const onWall = (wall, lat, n, depth) => { const nv = nrm[wall]; const bx = wall === 'L' ? -hx : wall === 'R' ? hx : lat, by = wall === 'N' ? hy : wall === 'S' ? -hy : lat; return [bx + nv[0] * n, by + nv[1] * n, -depth]; };
  const wbox = (wall, lat, n, depth, along, out, tall, hex, j) => { const p = onWall(wall, lat, n, depth); const alongX = wall === 'N' || wall === 'S'; box(p[0], p[1], p[2], alongX ? along : out, alongX ? out : along, tall, hex, j); };
  for (let s = 1; s * E < detail; s++) {
    const d = s * E;
    wbox('N', 0, 0.04, d, W.sizeX, 0.08, 0.2, VW.concrete, 0.12); wbox('S', 0, 0.04, d, W.sizeX, 0.08, 0.2, VW.concrete, 0.12);
    wbox('L', 0, 0.04, d, W.sizeY, 0.08, 0.2, VW.concrete, 0.12); wbox('R', 0, 0.04, d, W.sizeY, 0.08, 0.2, VW.concrete, 0.12);
  }
  // corner drainpipes with brackets
  for (const [sx, sy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const px = sx * (hx - 0.15), py = sy * (hy - 0.15); cyl(px, py, -detail, 0.05, 0.07, VP.pipe);
    for (let d = 1.2; d < detail; d += 2.4) { box(px, py, -d, 0.2, 0.2, 0.05, VP.rust, 0.2); }
  }
  // wall downpipes between columns
  const wallPipe = (wall, lat) => { const p0 = onWall(wall, lat, 0.09, 0); cyl(p0[0], p0[1], -detail, 0.0, 0.055, VP.pipe, 6); for (let d = 1.5; d < detail; d += 3) { const p = onWall(wall, lat, 0.09, d); box(p[0], p[1], p[2], 0.15, 0.15, 0.1, VP.rust, 0.25); } };
  for (const l of [-1.05, 1.05]) { wallPipe('N', l); wallPipe('S', l); }
  wallPipe('L', 4.2); wallPipe('R', -4.2); wallPipe('L', 1.4); wallPipe('R', -1.4);
  // caged ladders (low protrusion so they never hide a climber)
  for (const [wall, lat] of [['L', -4.2], ['R', 4.2]]) {
    for (const s of [-1, 1]) { const p = onWall(wall, lat + s * 0.22, 0.17, VWin.frameDepth / 2); box(p[0], p[1], p[2], 0.05, 0.05, VWin.frameDepth, VP.ladder, 0.05); }
    for (let d = 0.3; d < VWin.frameDepth; d += 0.45) wbox(wall, lat, 0.17, d, 0.44, 0.03, 0.03, VP.ladder, 0.1);
    for (let d = 0.8; d < VWin.frameDepth; d += 1.6) { wbox(wall, lat - 0.31, 0.13, d, 0.03, 0.24, 0.04, VP.ladder, 0.1); wbox(wall, lat + 0.31, 0.13, d, 0.03, 0.24, 0.04, VP.ladder, 0.1); wbox(wall, lat, 0.25, d, 0.65, 0.03, 0.04, VP.ladder, 0.1); }
  }
  // vents and junction boxes between windows (flush)
  for (let s = 0; s * E < detail; s++) {
    if (prng() < 0.45) wbox('L', 1.4 + 0.3, 0.02, s * E + 1.2, 0.35, 0.04, 0.25, VP.rail, 0.3);
    if (prng() < 0.45) wbox('R', -1.4 - 0.3, 0.02, s * E + 2.0, 0.35, 0.04, 0.25, VP.rail, 0.3);
    if (prng() < 0.3) wbox('N', -1.05 + 0.3, 0.03, s * E + 1.0, 0.22, 0.06, 0.3, VP.rust, 0.3);
    if (prng() < 0.3) wbox('S', 1.05 - 0.3, 0.03, s * E + 1.8, 0.22, 0.06, 0.3, VP.rust, 0.3);
  }
  // rim coping, roof and a low railing set back from the edge (above the rim, so it projects outward and never hides the shaft)
  const cw = 0.42, cz = -0.02, ch = 0.2;
  box(0, hy + cw / 2 - 0.04, cz, W.sizeX + 2 * cw, cw, ch, VP.coping, 0.05); box(0, -hy - cw / 2 + 0.04, cz, W.sizeX + 2 * cw, cw, ch, VP.coping, 0.05);
  box(-hx - cw / 2 + 0.04, 0, cz, cw, W.sizeY, ch, VP.coping, 0.05); box(hx + cw / 2 - 0.04, 0, cz, cw, W.sizeY, ch, VP.coping, 0.05);
  const RO = 40;
  box(0, hy + RO / 2, -0.2, RO * 2, RO, 0.3, VP.roof, 0); box(0, -hy - RO / 2, -0.2, RO * 2, RO, 0.3, VP.roof, 0);
  box(-hx - RO / 2, 0, -0.2, RO, W.sizeY, 0.3, VP.roof, 0); box(hx + RO / 2, 0, -0.2, RO, W.sizeY, 0.3, VP.roof, 0);
  const rail = (x0, y0, x1, y1) => { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 1.4)); for (let i = 0; i <= n; i++) { const k = i / n; box(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 0.5, 0.05, 0.05, 1.0, VP.rail, 0.15); } box((x0 + x1) / 2, (y0 + y1) / 2, 1.0, Math.abs(x1 - x0) + 0.05, Math.abs(y1 - y0) + 0.05, 0.05, VP.rail, 0.1); box((x0 + x1) / 2, (y0 + y1) / 2, 0.55, Math.abs(x1 - x0) + 0.03, Math.abs(y1 - y0) + 0.03, 0.03, VP.rail, 0.1); };
  const ro = 0.85; rail(-hx - ro, hy + ro, hx + ro, hy + ro); rail(-hx - ro, -hy - ro, hx + ro, -hy - ro); rail(-hx - ro, -hy - ro, -hx - ro, hy + ro); rail(hx + ro, -hy - ro, hx + ro, hy + ro);
  // roof clutter outside the railing
  for (const [x, y, sx, sy, sz] of [[-hx - 2.2, hy + 2.6, 1.2, 0.8, 0.9], [hx + 2.5, -hy - 1.8, 0.7, 0.7, 1.4], [hx + 2.0, hy + 3.4, 2.2, 1.2, 0.6], [-hx - 2.6, -hy - 3.0, 0.5, 0.5, 1.8]]) box(x, y, sz / 2, sx, sy, sz, VP.pipe, 0.2);
  const propGeo = mergeGeometries(pp.map((g) => g.toNonIndexed()));
  const props = new Mesh(propGeo, out.propHi); props.frustumCulled = false; zup.add(props); out.meshes.props = props;

  // ---------- the abyss ----------
  const coreC = C(VA.core).multiplyScalar(VA.coreIntensity), glowC = C(L.glow).multiplyScalar(VA.glowIntensity);
  const glowMat = new ShaderMaterial({
    uniforms: { uTime: U.uTime, uNoise: U.uNoise, uCore: { value: coreC }, uGlow: { value: glowC } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform sampler2D uNoise; uniform vec3 uCore; uniform vec3 uGlow; varying vec2 vUv;
      void main(){ vec2 p = (vUv - 0.5) * vec2(1.0, 2.2); float r = length(p);
        float n = texture2D(uNoise, vUv * vec2(1.0, 2.2) * 1.3 + vec2(uTime * 0.013, -uTime * 0.021)).r * 0.6 + texture2D(uNoise, vUv * 2.7 - vec2(uTime * 0.017, uTime * 0.008)).g * 0.6;
        vec3 c = uGlow * (0.55 + 0.6 * n) + uCore * exp(-r * r * 7.0) * (0.75 + 0.5 * n);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }`,
  });
  const glowPlane = new Mesh(new PlaneGeometry(W.sizeX, W.sizeY), glowMat); glowPlane.position.z = -D; zup.add(glowPlane);
  const sprC = new Color(1, 1, 1).multiplyScalar(VA.spriteIntensity);
  const glowSprite = new Mesh(new PlaneGeometry(26, 26), new MeshBasicMaterial({ color: sprC, map: radialTexture([[0, 'rgba(255,176,112,1)'], [0.3, 'rgba(240,122,58,0.55)'], [1, 'rgba(240,122,58,0)']]), blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glowSprite.position.z = -D + 0.5; zup.add(glowSprite);
  // haze layers (instanced planes, additive) -> volumetric depth when looking straight down
  const hz = VA.hazeDepths, hazeGeo = new PlaneGeometry(W.sizeX - 0.02, W.sizeY - 0.02), hzA = new Float32Array(hz.length * 2);
  const hazeMat = new ShaderMaterial({
    uniforms: { ...U, uHaze: { value: C(VA.hazeColor).multiplyScalar(VA.hazeIntensity) }, uScroll: { value: VA.hazeScroll } },
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec2 aH; varying vec2 vUv; varying vec2 vH; varying float vFogDepth; void main(){ vUv = uv; vH = aH; vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform vec3 uHaze; uniform float uScroll; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying vec2 vH; varying float vFogDepth;
      void main(){ vec2 q = vUv * vec2(1.0, 2.2);
        float a = texture2D(uNoise, q * 0.8 + vH.x * 3.7 + vec2(uTime * uScroll, uTime * uScroll * 0.6)).r;
        float b = texture2D(uNoise, q * 1.9 - vH.x * 1.3 - vec2(uTime * uScroll * 0.7, -uTime * uScroll)).r;
        float m = 0.35 + 0.65 * smoothstep(0.25, 0.95, a * 0.6 + b * 0.5);
        float f = exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth * 0.45);
        gl_FragColor = vec4(uHaze * m * (0.35 + 0.65 * f) * vH.y, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }`,
  });
  const haze = new InstancedMesh(hazeGeo, hazeMat, hz.length);
  hz.forEach((d, i) => { mm.makeTranslation(0, 0, -d); haze.setMatrixAt(i, mm); hzA.set([i * 0.37, 0.6 + 0.4 * (d / D)], i * 2); });
  hazeGeo.setAttribute('aH', new InstancedBufferAttribute(hzA, 2)); haze.frustumCulled = false; haze.renderOrder = 2; zup.add(haze);
  out.haze = haze; out.hazeCount = hz.length;

  out.setQuality = (q) => {
    walls.material = q === 'low' ? wallLo : wallHi; props.material = frames.material = q === 'low' ? out.propLo : out.propHi;
    haze.count = q === 'low' ? Math.min(3, hz.length) : hz.length;
  };
  return out;
}
