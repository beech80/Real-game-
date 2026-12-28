// The look: material table, shader hooks for the shared engine, and the half-resolution cloud sea that the towers stand in.
import { T } from '../../kit/src/gfx.js';
export const SUN = new T.Vector3(0, .36, -1).normalize();
// order = models.config.mjs.  c linear colour, m metal, r roughness, l scan layer, s tiles per metre, d detail, e glow
// layers: 0 plated steel 1 riveted panels 2 chipped paint 3 aged bronze 4 tread plate 5 ribbed iron 6 peeling paint
export const MATS = {
  ivory: { c: [.62, .565, .475], m: .05, r: .38, l: 2, s: .35, d: .85 }, team: { c: [1, 1, 1], m: .1, r: .32, l: 2, s: .35, d: .7, tint: 1 }, dark: { c: [.028, .031, .038], m: .1, r: .62, l: 3, s: .5, d: .5 },
  steel: { c: [.50, .51, .53], m: 1, r: .34, l: 3, s: .30, d: .28 }, bronze: { c: [.60, .33, .15], m: 1, r: .38, l: 3, s: .22, d: .75 },
  hull: { c: [.088, .097, .116], m: .35, r: .44, l: 0, s: .17, d: 1 }, hull2: { c: [.205, .208, .212], m: .25, r: .42, l: 1, s: .16, d: 1 },
  glow: { c: [.02, .02, .02], r: .5, e: [.45, 1.75, 2.5] }, hot: { c: [.02, .02, .02], r: .5, e: [5.4, 1.15, .17] }, fin: { c: [.20, .16, .14], m: 1, r: .4, l: 3, s: 1, d: .4 },
  tread: { c: [.105, .108, .115], m: .75, r: .42, l: 4, s: .55, d: 1.1 }, stripe: { c: [.62, .60, .56], m: .1, r: .45, l: 6, s: .30, d: .8 }, win: { c: [.02, .025, .035], m: 0, r: .12 },
  slat: { c: [.060, .064, .072], m: .7, r: .46, l: 5, s: .35, d: .8 }, glass: { c: [.012, .016, .026], m: 0, r: .05 }, rubber: { c: [.016, .017, .019], m: 0, r: .55, l: 5, s: .6, d: .25 },
};
// classes share every shader and texture; only these numbers differ. ts = extra texture scale, fg = fog, ws = window size, wet = decks take rain
export const CLASS = { arena: { ts: 1, fg: 1, ws: 1, cls: 0 }, pilot: { ts: 4.2, fg: 1, ws: 1, cls: 1 }, foe: { ts: 2.6, fg: 1, ws: 1, cls: 2 }, boss: { ts: .62, fg: 1.35, ws: 1, cls: 3 }, iris: { ts: .085, fg: .11, ws: .13, cls: 3 }, far: { ts: .4, fg: .8, ws: .5, cls: 0 } };
export function classify(G, B, name) { const k = CLASS[name], src = B.mesh.material; G.cls ||= {}; const id = name + src.side; B.mesh.material = G.cls[id] ||= (() => { const m = new T.ShaderMaterial({ vertexShader: src.vertexShader, fragmentShader: src.fragmentShader, side: src.side }); m.uniforms = { ...G.U, uM1: { value: G.U.uM1.value.map((v) => { const c = v.clone(); c.z *= k.ts; return c; }) }, uFg: { value: k.fg }, uCls: { value: k.cls }, uWS: { value: k.ws } }; return m; })(); B.mesh.renderOrder = { pilot: -9, foe: -8, arena: -7, boss: -5, far: -4, iris: -3 }[name]; return B; }
const PUD = `float pud(vec2 p){ float a = nz2(p * .031 + .13) * .62 + nz2(p * .117) * .38; return smoothstep(.40, .60, a); }`;
export const HOOKS = {
  sky: `vec3 sky(vec3 d){
    float m = dot(d, uS), L = uG0.w; vec3 c = skyLod(vec3(d.x, max(d.y, -.02) , d.z), .4); if(d.y < 0.) c = mix(c, skyLod(vec3(d.x, .03, d.z), 4.), smoothstep(0., -.12, d.y));
    c *= mix(vec3(1.), mix(vec3(1.30,.92,.70), vec3(.42,.66,1.08), smoothstep(-.02, .75, d.y * 1.15 + (1. - m) * .32)), L * .85); c = mix(c, c * c * mix(2.6, 1.5, L) , .55 * smoothstep(.0, .12, d.y)); c += uSun * (pow(max(m, 0.), 5.) * mix(.055, .014, L) + pow(max(m, 0.), 30.) * mix(.17, .10, L));
    // the dying star: a boiling disc with cooling scars, limb darkening and a torn corona
    vec3 X = normalize(cross(vec3(0., 1., 0.), uS)), Y = cross(uS, X); vec2 p = vec2(dot(d, X), dot(d, Y)) / .128; float r = length(p); if(m > .6){
      float an = atan(p.y, p.x), st = nz2(vec2(an * .318, uT * .004)) * .6 + nz2(vec2(an * .955, r * .05 - uT * .01)) * .5; vec3 hot = mix(vec3(1.25,.34,.07), vec3(1.5,.80,.34), L);
      c += hot * exp(-max(r - .97, 0.) * mix(1.7, 1.2, L)) * (.35 + 1.6 * st * st) * mix(2.6, 1.5, L) * smoothstep(.93, 1.0, r);
      if(r < 1.0){ float z = sqrt(1. - r * r); vec2 q = p / (z + .55); float n = fbm2(q * .33 + vec2(uT * .0015, 0.)), g = nz2(q * 1.7 - uT * .004), sc = smoothstep(.52, .30, n) * .85; vec3 s = mix(vec3(4.2,.62,.05), vec3(15.,6.6,1.9), clamp(z * .55 + (g - .5) * .9 + .12, 0., 1.)) * (1. - sc); s = mix(s, mix(vec3(6.5,2.6,.62), vec3(10.,6.6,3.0), smoothstep(.1, .85, z)) * (.55 + .5 * z) * (.72 + .6 * g) * (1. - sc * .35), smoothstep(.15, .9, L)); c = mix(c, s, smoothstep(1., .985, r)); } }
    return c; }`,
  fog: `uniform float uFg; vec3 fog(vec3 c, vec3 w, vec3 d, float t){ t *= uFg; float f = 1. - exp(-pow(t * .00125, 1.25)); float m = max(dot(d, uS), 0.); vec3 fc = skyLod(normalize(vec3(d.x, max(d.y, 0.) * .6 + .06, d.z)), 4.6) * .92 + uSun * (pow(m, 8.) * .028 + pow(m, 48.) * .06);
    return mix(c, fc, f * .86); }`,
  surf: `uniform float uCls; uniform float uWS; ${PUD}
    vec3 ramp(float h){ return vec3(1.6,.16,.02) * smoothstep(.08,.55,h) + vec3(3.6,1.4,.25) * smoothstep(.45,.9,h) + vec3(3.,4.,5.) * smoothstep(.85,1.,h); }
    void surf(float mat, inout vec3 alb, inout float met, inout float ro, inout vec3 N, inout vec3 em, inout float ao){
      int k = int(mat + .5); vec3 V = normalize(uK - vW); vec3 on = normalize(vON); float dist = length(uK - vW);
      if(uCls < .5 || uCls > 2.5){ // big structures: weathering at the scale of the building, streaks under every ledge, soot in the corners
        float S = uCls > 2.5 ? 6. : 1.; vec3 o = vO / S * (uCls > 2.5 ? uWS : 1.); float mac = fbm2(vW.xz * .013 / S + vW.y * .009 / S), side = 1. - smoothstep(.35, .7, abs(vN.y)); float u = abs(on.x) > abs(on.z) ? vO.z : vO.x;
        if(k != 7 && k != 8 && k != 12){ float str = nz2(vec2(u * .11 / S + vE.w, vO.y * .012 / S)) * .65 + nz2(vec2(u * .43 / S, vO.y * .03 / S)) * .35; float run = smoothstep(.50, .78, str) * side; vec3 rust = vec3(.20,.075,.028);
          alb *= mix(.55, 1.45, mac); alb = mix(alb, alb * vec3(.38,.33,.30), run * .7); float rs = smoothstep(.62, .85, str * .7 + mac * .35) * (met > .9 ? .25 : .6); alb = mix(alb, rust * (.5 + mac), rs * side); met *= 1. - rs * side; ro = mix(ro, .8, rs * side * .7);
          alb *= mix(.45, 1., smoothstep(.05, .6, ao)); ro = clamp(ro + (mac - .5) * .3, .08, 1.); } }
      if(uCls < .5 && vN.y > .5 && (k == 5 || k == 6 || k == 10 || k == 11 || k == 3 || k == 13)){ // rain on the decks
        float w = pud(vW.xz) * smoothstep(.6, .95, vN.y) * uG0.x; float damp = uG0.x * smoothstep(.5, .9, vN.y) * .55; alb *= 1. - .45 * max(damp, w); ro = mix(ro, mix(ro * .70, .13, w), max(damp, w)); N = normalize(mix(N, vN, w * .92)); met *= 1. - .6 * w; } if(uCls < .5 && vN.y > .5){ met *= .45; alb *= 1.15; ro = max(ro, mix(.62, .18, uG0.x * pud(vW.xz) * smoothstep(.6, .95, vN.y))); }
      if(k == 7 && uCls > .5 && uCls < 1.5) em = mix(vC.rgb, vec3(1.), .10) * 6. * vE.x * (1. + .10 * sin(uT * 9. + vE.w * 40.));
      else if(k == 8){ em *= 1. + .14 * sin(uT * 5. + vE.w * 7. + vO.y * .4); }
      else if(k == 9){ em = ramp(clamp(vE.y, 0., 1.)); }
      else if(k == 11){ float f = uCls > 1.5 ? 5. : uCls > .5 ? 14. : 1.15; vec3 q = vO * f / max(uWS, .01) * (uCls > 2.5 ? .3 : 1.); float s = sin((q.x + q.y + q.z) * 3.1416), aa = fwidth((q.x + q.y + q.z) * 3.1416) + .02; float b = smoothstep(-aa, aa, s) * (1. - smoothstep(1.2, 3., aa)) + .5 * smoothstep(1.2, 3., aa); vec3 pa = uCls > 1.5 ? vec3(.62,.045,.02) : vec3(.86,.40,.045); alb *= mix(vec3(.05), pa, b) * 1.3; }
      else if(k == 12){ float u = abs(on.x) > abs(on.z) ? vO.z : vO.x; vec2 g = vec2(u * .92, vO.y * 1.25) * uWS + vE.w * 3.1, c = floor(g), f = fract(g); float fw = max(fwidth(g.x), fwidth(g.y)), h = hash21(c + 7.), h2 = hash21(c.yx + 3.); float wn = smoothstep(.10, .16, f.x) * smoothstep(.90, .84, f.x) * smoothstep(.14, .22, f.y) * smoothstep(.86, .78, f.y); float on2 = step(.42, h) * (.35 + h2 * h2 * 1.6); float bl = .55 + .45 * nz2(f * .12 + c * .37); vec3 wc = mix(vec3(2.6,1.15,.36), vec3(1.1,1.5,1.9), step(.90, h2)); vec3 e = wc * on2 * wn * bl; e = mix(e, vec3(1.0,.46,.17) * .38, smoothstep(.45, 1.4, fw)); em = e * (.75 + .35 * step(.03, fract(h * 17. + uT * .07))); }
      else if(k == 2 && uCls > .5){ float r = sin(vO.y * 420.), z = smoothstep(9., 4., dist); N = normalize(N + vR * vec3(0., r * .16 * z, 0.)); alb *= mix(1., .75 + .25 * r, z); }
      float nv = max(dot(N, V), 0.); vec3 sunK = uSun / (.35 + max(uSun.r, max(uSun.g, uSun.b)) * .30);
      if(uCls > .5 && uCls < 2.5 && k != 7 && k != 8 && k != 9){ // characters: a cool fill so they read against the hull, and a hot edge from the star
        float bk = max(dot(-V, uS) * .5 + .5, 0.), edge = pow(1. - nv, 3.); em += (alb * .8 + .04) * sunK * edge * bk * (uCls < 1.5 ? .85 : 1.3) * ao; if(uCls < 1.5) em += vC.rgb * (edge * 1.5 + .10) * smoothstep(5., 22., dist) * ao * 1.6; em += alb * vec3(.55,.80,1.05) * (uCls < 1.5 ? .20 : .26) * (.3 + .7 * nv) * ao; }
      if(uCls > .5 && uCls < 1.5 && vE.y > 1.5){ float sh = vE.y - 2., hx = .6 + .4 * sin(vW.y * 34. - uT * 11.); em += mix(vC.rgb, vec3(.6,.9,1.), .35) * (pow(1. - nv, 2.) * 2.6 + .18) * sh * hx; }
    }`,
  plane: `uniform sampler2D tCl; uniform sampler2D tCd; ${PUD}
    vec4 plane(vec2 uv, vec3 ro, vec3 rd, float depth, out float t){ t = 1e5; vec3 R = vec3(0.); float k = 0.;
      // wet deck: mirror what is above the floor we are over
      if(uG0.z > .01 && rd.y < -.004 && ro.y > uG0.y){ float h = ro.y + rd.y * depth - uG0.y; float on = smoothstep(-.12, -.05, h) * smoothstep(.36, .27, h); if(on > 0. && depth < 260.){ vec3 p = ro + rd * depth; float w = pud(p.xz); vec2 rp = vec2(nz2(p.xz * .45 + uT * .05), nz2(p.zx * .45 - uT * .04)) - .5; float fr = .035 + .965 * pow(1. - min(1., -rd.y), 5.); vec2 o = rp * mix(.010, .0018, w) * exp(-depth * .012);
          float sp = mix(.022, .003, w) * smoothstep(0., 12., depth + 4.); vec3 a = mirror(uv + o) * .34 + mirror(uv + o + vec2(0., sp)) * .22 + mirror(uv + o - vec2(0., sp)) * .22 + mirror(uv + o + vec2(sp * .5, sp * 1.9)) * .11 + mirror(uv + o + vec2(-sp * .5, -sp * 1.9)) * .11; R = min(a, vec3(14.)); k = on * uG0.z * uG0.x * clamp(fr * mix(1.1, 2.7, w) + .10 * w, 0., .86) * smoothstep(260., 120., depth); } }
      // cloud sea, composited with real depth so towers sink into it
      vec2 e = 1. / vec2(textureSize(tCl, 0)); vec4 cl = vec4(0.), cd = vec4(0.); for(int i = 0; i < 6; i++){ float an = float(i) * 1.0472 + ign(gl_FragCoord.xy) * 1.0472; vec2 o = vec2(cos(an), sin(an)) * e * (i % 2 == 0 ? 1.5 : .7); cl += texture2D(tCl, uv + o); cd += texture2D(tCd, uv + o); } cl /= 6.; cd /= 6.; float a = cl.a > .001 ? smoothstep(cd.r * .80, cd.r * 1.08 + 14., depth) : 0.; vec3 C = cl.rgb * a; a *= cl.a; float A = 1. - (1. - k) * (1. - a); if(A < .002) return vec4(0.); return vec4((R * k * (1. - a) + C) / A, A); }`,
};
function noise3() { // tiling: R = billowy base, G = finer detail
  const n = 48, o = new Uint8Array(n * n * n * 2), pts = (f, s) => { const a = new Float32Array(f * f * f * 3); let x = s; for (let i = 0; i < a.length; i++) { x = (x * 16807) % 2147483647; a[i] = x / 2147483647; } return a; };
  const W = [[4, pts(4, 11)], [8, pts(8, 77)], [12, pts(12, 191)]];
  const wor = (x, y, z, f, P) => { const X = x / n * f, Y = y / n * f, Z = z / n * f, a = X | 0, b = Y | 0, c = Z | 0; let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const u = ((a + i + f) % f + ((b + j + f) % f) * f + ((c + k + f) % f) * f * f) * 3, dx = a + i + P[u] - X, dy = b + j + P[u + 1] - Y, dz = c + k + P[u + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 2) { const a = wor(x, y, z, ...W[0]), b = wor(x, y, z, ...W[1]), c = wor(x, y, z, ...W[2]); o[i] = Math.min(255, (a * .62 + b * .27 + c * .16) * 300 - 18); o[i + 1] = Math.min(255, (b * .55 + c * .5) * 290); }
  const t = new T.Data3DTexture(o, n, n, n); t.format = T.RGFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export const cloudUniforms = () => ({ tCl: { value: null }, tCd: { value: null }, uFg: { value: 1 }, uCls: { value: 0 }, uWS: { value: 1 } });
const SKYT = [[.40, 40], [.36, 34], [.32, 26], [.28, 20]];
export function createClouds(G, COMMON) {
  const rt = new T.WebGLRenderTarget(4, 4, { count: 2, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); G.U.tCl.value = rt.textures[0]; G.U.tCd.value = rt.textures[1];
  const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...G.U, tN3: { value: noise3() }, uInv: { value: new T.Matrix4() }, uSteps: { value: 34 }, uF: { value: 0 } }, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `precision highp sampler3D; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; in vec2 vUv; uniform sampler3D tN3; uniform mat4 uInv; uniform float uSteps; uniform float uF; ${COMMON}
    float dens(vec3 p, bool fine){ float r = length(p.xz); vec3 q = p + vec3(uT * 3., 0., uT * 1.2); float lo = texture(tN3, vec3(q.xz * .00095, .31)).r; float far = smoothstep(170., 460., r);
      float top = -38. + 16. * lo + far * 170. * smoothstep(.50, 1., lo) * smoothstep(1500., 500., r); float h = (top - p.y) / mix(17., 60., far); if(h < -.35) return 0.;
      vec4 n = texture(tN3, q * vec3(.0042,.0060,.0042)); float d = clamp(h, 0., 1.) - (1. - n.r) * .80; if(fine) d -= (1. - texture(tN3, q * .019).g) * .30 + (1. - texture(tN3, q * .063).g) * .08; return clamp(d * 1.9, 0., 1.); }
    void main(){ vec4 a = uInv * vec4(vUv * 2. - 1., 1., 1.), b = uInv * vec4(vUv * 2. - 1., -1., 1.); vec3 d = normalize(a.xyz / a.w - b.xyz / b.w); float m = max(dot(d, uS), 0.), tr = 1., td = 0., tw = 0.; vec3 acc = vec3(0.);
      if(d.y < .5){ float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uF * 5.588, vec2(.06711056,.00583715)))); float t = d.y < -.02 ? max(12., (-16. - uK.y) / d.y) : 130.; float k = pow(1500. / max(t, 60.), 1. / uSteps); t = max(t, 12.); float hg = .30 + 2.3 * pow(m, 7.);
        vec3 up = shIrr(vec3(0.,1.,0.)), side = shIrr(normalize(vec3(d.x, .25, d.z))), hz = skyLod(normalize(vec3(d.x, .06, d.z)), 4.6) * .92 + uSun * (pow(m, 8.) * .028 + pow(m, 48.) * .06);
        for(int i = 0; i < 44; i++){ if(float(i) >= uSteps || tr < .02) break; float st = max(t * (k - 1.), 5.); vec3 p = uK + d * (t + st * j); if(p.y < 300.){ float e = dens(p, t < 700.); if(e > .003){ float s = dens(p + uS * 24., false) + dens(p + uS * 70., false) * .8; float li = exp(-s * 2.5) * (1. - exp(-e * 5.) * .55), oc = clamp(1. - s * .5, 0., 1.);
              vec3 col = mix(up * .16, up * .50 + side * .30, oc) + uSun * li * hg * .30; vec2 fl = p.xz - uG2.xy; col += vec3(.55,.75,1.2) * uG2.z * exp(-dot(fl, fl) / 9000.) * (.4 + .6 * e); col = mix(col, hz, 1. - exp(-t * .00115)); float al = 1. - exp(-e * st * .09); acc += tr * al * col; td += tr * al * (t + st * j); tw += tr * al; tr *= 1. - al; } } t += st; } }
      o0 = vec4(min(acc, vec3(40.)), 1. - tr); o1 = vec4(tw > .001 ? td / tw : 1500., 0., 0., 1.); }` });
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const q = new T.Mesh(tri, mat), sc = new T.Scene(), oc = new T.OrthographicCamera(); q.frustumCulled = false; sc.add(q); let f = 0;
  return (tier) => { const [s, n] = SKYT[tier], w = Math.max(8, Math.round(G.U.uRes.value.x * s)), h = Math.max(8, Math.round(G.U.uRes.value.y * s)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); mat.uniforms.uSteps.value = n; mat.uniforms.uF.value = f++ % 8; const c = G.cam; c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); mat.uniforms.uInv.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); G.U.uK.value.copy(c.position); G.ren.setRenderTarget(rt); G.ren.render(sc, oc); };
}
