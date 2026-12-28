// Shared shader code. Lighting is image-based: a captured HDR sky (log-encoded equirect) gives background, reflections, fog colour and SH9 ambient.
export const COMMON = `
#define PI 3.14159265
uniform vec3 uS; uniform vec3 uSun; uniform float uT; uniform vec3 uK; uniform sampler2D tSky; uniform sampler2D tSky2; uniform float uSkyMix; uniform vec3 uSH[9]; uniform vec4 uSkyTint; uniform sampler2D tNz; uniform vec4 uG0; uniform vec4 uG1; uniform vec4 uG2; uniform vec4 uG3;
float sat(float x){ return clamp(x, 0., 1.); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715)))); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 skyDec(vec3 e){ return (exp2(e * 7.5925) - 1.) * .125; }
vec2 eq(vec3 d){ return vec2(fract(atan(d.x, d.z) / (2. * PI)), 1. - acos(clamp(d.y, -1., 1.)) / PI); }
// captured sky at a blur level (0 sharp .. 8 very rough)
vec3 skyLod(vec3 d, float lod){ vec2 u = eq(d); u.y = clamp(u.y, .004 * exp2(lod * .6), 1. - .004 * exp2(lod * .6)); vec3 c = textureLod(tSky, u, lod).rgb; if(uSkyMix > .001) c = mix(c, textureLod(tSky2, u, lod).rgb, uSkyMix); return skyDec(c) * uSkyTint.rgb * uSkyTint.w; }
vec3 shIrr(vec3 n){ return max(vec3(0.), uSH[0]*.282095 + uSH[1]*.488603*n.y + uSH[2]*.488603*n.z + uSH[3]*.488603*n.x + uSH[4]*1.092548*n.x*n.y + uSH[5]*1.092548*n.y*n.z + uSH[6]*.315392*(3.*n.z*n.z-1.) + uSH[7]*1.092548*n.x*n.z + uSH[8]*.546274*(n.x*n.x-n.y*n.y)); }
float nz2(vec2 p){ return texture2D(tNz, p).r; }
float fbm2(vec2 p){ return texture2D(tNz, p).r * .5 + texture2D(tNz, p * 2.13 + .37).r * .27 + texture2D(tNz, p * 4.41 + .11).r * .15 + texture2D(tNz, p * 9.07).r * .08; }
`;
// default hooks; a game may replace any of them
export const HOOKS = {
  // background colour for a view direction
  sky: `vec3 sky(vec3 d){ vec3 c = skyLod(d, 0.); float m = dot(d, uS); c += uSun * (smoothstep(.99955, .99985, m) * 14. + pow(max(m, 0.), 900.) * .35); return c; }`,
  // aerial perspective: c = lit colour, w = world pos, d = view ray, t = distance
  fog: `vec3 fog(vec3 c, vec3 w, vec3 d, float t){ float f = 1. - exp(-t * .0016); vec3 fc = skyLod(normalize(vec3(d.x, max(d.y, .02) * .5 + .03, d.z)), 5.); return mix(c, fc, f); }`,
  // material edits before lighting. mat = material index, vO local pos (scaled metres), vE instance extras, vC instance colour/flash
  surf: `void surf(float mat, inout vec3 alb, inout float met, inout float ro, inout vec3 N, inout vec3 em, inout float ao){ }`,
  // vertex animation in world space
  vert: `void vert(inout vec3 w, inout vec3 n, float mat, vec4 ie){ }`,
  // horizontal surface (water, ice, wet salt) drawn as a screen pass: return colour + 1 where the plane is hit in front of the scene
  plane: `vec4 plane(vec2 uv, vec3 ro, vec3 rd, float depth, out float t){ t = 1e5; return vec4(0.); }`,
};
export const VERT_FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
export const UBER_V = (H) => `
attribute vec4 aux; attribute vec4 m0; attribute vec4 m1; attribute vec4 m2; attribute vec4 iC; attribute vec4 iE;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec4 vC; varying vec4 vE; varying vec3 vAx; varying mat3 vR; varying vec4 vM0; varying vec4 vM1; varying vec4 vM2;
uniform vec4 uM0[16]; uniform vec4 uM1[16]; uniform vec4 uM2[16]; ${COMMON} ${H.vert}
void main(){ vec4 p = vec4(position, 1.); vec3 w = vec3(dot(m0,p), dot(m1,p), dot(m2,p)); mat3 R = transpose(mat3(m0.xyz, m1.xyz, m2.xyz)); float sc = length(R[0]); vR = R / sc; vec3 n = normalize(R * normal); int k = int(aux.z * 255. + .5);
  vert(w, n, float(k), iE); vW = w; vN = n; vON = normal; vO = position * sc; vC = iC; vE = iE; vAx = vec3(aux.xy, float(k)); vM0 = uM0[k]; vM1 = uM1[k]; vM2 = uM2[k]; vM0.rgb = mix(vM0.rgb, iC.rgb * (vM2.w > 1.5 ? vM0.rgb : vec3(1.)), step(.5, vM2.w)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
export const UBER_F = (H) => `
precision highp sampler2DArray; precision highp sampler2DShadow;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec4 vC; varying vec4 vE; varying vec3 vAx; varying mat3 vR; varying vec4 vM0; varying vec4 vM1; varying vec4 vM2;
uniform sampler2DArray tA; uniform sampler2DArray tB; uniform sampler2DShadow tSh; uniform mat4 uShM; uniform vec4 uShP; uniform vec4 uPL[6]; uniform vec3 uPC[6]; uniform vec4 uClip; uniform vec3 uMean[8]; uniform float uLow;
${COMMON} ${H.fog} ${H.surf}
float shadow(vec3 w, vec3 n){ if(uShP.x < .5) return 1.; vec4 q = uShM * vec4(w + n * uShP.y, 1.); vec3 s = q.xyz * .5 + .5; vec2 e = abs(s.xy - .5); float fade = smoothstep(.5, .44, max(e.x, e.y)); if(fade <= 0. || s.z > 1.) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.283, r = 0.; s.z -= uShP.w; int sc = uLow > .5 ? 3 : 8; float sn = float(sc); for(int i = 0; i < sc; i++){ float f = (float(i) + .5) / sn; vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * uShP.z; r += texture(tSh, s + vec3(o, 0.)); a += 2.39996; } return mix(1., r / sn, fade); }
void main(){
  if(dot(vec4(vW, 1.), uClip) < 0.) discard; if(vE.z > 0. && ign(gl_FragCoord.xy + 7.) < vE.z) discard;
  vec3 V = uK - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN), Ng = N; int lay = int(vM1.y + .5); float mat = vAx.z;
  vec3 alb = vM0.rgb, em = vM2.rgb * vE.x; float met = vM0.w, ro = vM1.x, wear = vAx.y, ao = vAx.x;
  // scanned material, triplanar in object space (gradients taken once so branches are safe)
  if(vM1.w > .001){ vec3 q = (vO + vE.w * 3.71) * vM1.z, dx = dFdx(q), dy = dFdy(q), b = pow(abs(normalize(vON)), vec3(7.)); if(uLow > .5) b = step(max(b.x, max(b.y, b.z)), b); b /= b.x + b.y + b.z; vec3 ta = vec3(0.), tb = vec3(0.), nn = vec3(0.), on = normalize(vON); float L = float(lay);
    if(b.x > .03){ vec2 u = vec2(-q.z * sign(on.x), q.y), gx = vec2(-dx.z * sign(on.x), dx.y), gy = vec2(-dy.z * sign(on.x), dy.y); vec3 s = textureGrad(tB, vec3(u, L), gx, gy).rgb; ta += b.x * textureGrad(tA, vec3(u, L), gx, gy).rgb; tb += b.x * s; vec2 t = s.xy * 2. - 1.; nn += b.x * vec3(0., t.y, -t.x * sign(on.x)); }
    if(b.y > .03){ vec2 u = vec2(q.x, -q.z * sign(on.y)), gx = vec2(dx.x, -dx.z * sign(on.y)), gy = vec2(dy.x, -dy.z * sign(on.y)); vec3 s = textureGrad(tB, vec3(u, L), gx, gy).rgb; ta += b.y * textureGrad(tA, vec3(u, L), gx, gy).rgb; tb += b.y * s; vec2 t = s.xy * 2. - 1.; nn += b.y * vec3(t.x, 0., -t.y * sign(on.y)); }
    if(b.z > .03){ vec2 u = vec2(q.x * sign(on.z), q.y), gx = vec2(dx.x * sign(on.z), dx.y), gy = vec2(dy.x * sign(on.z), dy.y); vec3 s = textureGrad(tB, vec3(u, L), gx, gy).rgb; ta += b.z * textureGrad(tA, vec3(u, L), gx, gy).rgb; tb += b.z * s; vec2 t = s.xy * 2. - 1.; nn += b.z * vec3(t.x * sign(on.z), t.y, 0.); }
    vec3 rel = pow(ta, vec3(2.2)) / max(uMean[lay], vec3(.02)); alb *= mix(vec3(1.), min(rel, vec3(3.)), min(vM1.w, 1.)); ro = clamp(ro + (tb.z - .55) * .7 * vM1.w, .05, 1.); N = normalize(N + vR * nn * vM1.w * 1.15);
    float ch = wear * smoothstep(.35, .75, tb.z * .5 + rel.g * .25 + .1); alb = mix(alb, met > .5 ? alb * 1.5 : mix(alb, vec3(.46), .5), ch * .7); ro = mix(ro, ro * .7, ch); }
  surf(mat, alb, met, ro, N, em, ao); if(dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.05);
  // specular anti-aliasing: widen highlights where normals change fast
  vec3 dnx = dFdx(N), dny = dFdy(N); ro = sqrt(sqrt(min(1., ro * ro * ro * ro + min(.18, .5 * (dot(dnx, dnx) + dot(dny, dny))))));
  vec3 F0 = mix(vec3(.04), alb, met), df = alb * (1. - met); float nv = max(dot(N, V), .001), a2 = ro * ro; a2 *= a2; float a = ro * ro, sh = shadow(vW, Ng);
  vec3 Lo = vec3(0.); { vec3 h = normalize(uS + V); float nl = max(dot(N, uS), 0.), nh = max(dot(N, h), 0.), dd = nh * nh * (a2 - 1.) + 1.; vec3 F = F0 + (1. - F0) * pow(1. - max(dot(h, V), 0.), 5.); float vis = .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-4); Lo += (df / PI * (1. - F) + F * min(a2 / (PI * dd * dd + 1e-6) * vis, 60.)) * nl * sh * uSun * PI; }
  for(int i = 0; i < (uLow > .5 ? 3 : 6); i++){ vec3 l = uPL[i].xyz - vW; float d2 = dot(l, l), R2 = uPL[i].w * uPL[i].w; if(d2 < R2){ l *= inversesqrt(d2 + 1e-6); float at = pow(1. - d2 / R2, 2.) / (.35 + d2); vec3 h = normalize(l + V); float nl = max(dot(N, l), 0.), nh = max(dot(N, h), 0.), al = max(a2, .004), dd = nh * nh * (al - 1.) + 1.; Lo += (df / PI + F0 * min(al / (PI * dd * dd) * .25, 12.)) * nl * at * uPC[i] * mix(ao, 1., .4); } }
  // image-based light: SH diffuse + roughness-blurred sky, with a split-sum fit and AO-based specular occlusion
  vec3 irr = shIrr(N); vec3 mb = mix(vec3(ao), pow(vec3(ao), vec3(1.) / (1. + alb * 1.4)), .6); Lo += df * irr * mb;
  vec3 r = reflect(-V, N); vec4 c0 = vec4(-1., -.0275, -.572, .022), c1 = vec4(1., .0425, 1.04, -.04), rr = ro * c0 + c1; float a4 = min(rr.x * rr.x, exp2(-9.28 * nv)) * rr.x + rr.y; vec2 ab = vec2(-1.04, 1.04) * a4 + rr.zw; float so = sat(pow(nv + ao, exp2(-16. * ro - 1.)) - 1. + ao); so *= mix(1., smoothstep(-.35, .15, r.y + ro * .5), .65);
  Lo += skyLod(r, sqrt(ro) * 7.2) * (F0 * ab.x + ab.y) * so;
  Lo += em; Lo = mix(Lo, vec3(3.2,3.,2.8), vC.w * .5); gl_FragColor = vec4(min(fog(Lo, vW, -V, dist), vec3(200.)), dist);
}`;
export const DEPTH_V = (H) => `attribute vec4 aux; attribute vec4 m0; attribute vec4 m1; attribute vec4 m2; attribute vec4 iE; ${COMMON} ${H.vert} varying float vF; void main(){ vec4 p = vec4(position,1.); vec3 w = vec3(dot(m0,p),dot(m1,p),dot(m2,p)), n = vec3(0.,1.,0.); vert(w, n, floor(aux.z * 255. + .5), iE); vF = iE.z; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }`;
// sprites: a0 xyz,size  a1 rgb,alpha  a2 type,life,rot,seed. +10 = seen only in the reflection, +20 = never reflected
export const SPR_V = `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vD; varying float vQ; varying vec3 vP; uniform float uRefl;
void main(){ float ty = a2.x, only = floor(ty / 10. + .01); vB = vec4(ty - only * 10., a2.yzw); vU = position.xy * 2.; vA = a1; float r = a2.z, c = cos(r), s = sin(r); vec2 q = mat2(c,s,-s,c) * position.xy * a0.w * 2.; vec4 v = viewMatrix * vec4(a0.xyz, 1.); v.xy += q; vD = length(v.xyz); vQ = -v.z / a0.w; vP = a0.xyz; gl_Position = projectionMatrix * v; if((only > .5 && only < 1.5 && uRefl < .5) || (only > 1.5 && uRefl > .5)) gl_Position = vec4(2., 2., 2., 1.); }`;
export const SOFT = `uniform sampler2D tD; uniform vec2 uRes; uniform float uRefl; float soft(float d, float k){ if(uRefl > .5) return 1.; float s = texture2D(tD, gl_FragCoord.xy / uRes).a; return clamp((s - d) / k, 0., 1.); }`;
export const SPR_F = `varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vD; varying float vQ; varying vec3 vP; ${COMMON} ${SOFT}
// types 0 glow 1 fire 2 lit smoke/mist/dust 3 ring 4 star flash 5 crisp dot (snow, spray) 6 splash crown 7 streak
void main(){ float r = length(vU); if(r > 1.) discard; int k = int(vB.x + .5); float t = vB.y; vec3 c = vec3(0.); float a = 0.; vec2 q = vU * .22 + vB.w * vec2(3.7,1.9); float sz = vD / max(vQ, .01);
  if(k == 0){ c = vA.rgb * pow(1. - r, 2.4) * vA.a; }
  else if(k == 1){ float n = nz2(q + vec2(0., -t * .10)) * .6 + nz2(q * 2.3 + t * .08) * .4; float b = smoothstep(1., .25, r + (n - .5) * .9), er = smoothstep(t * 1.05 - .15, t * 1.05 + .22, n * .72 + b * .42), heat = sat(b * 1.35 - t * 1.05 + (n - .45) * .9); vec3 f = vec3(1.5,.22,.025) * smoothstep(0., .4, heat) + vec3(2.3,.95,.16) * smoothstep(.35,.75, heat) + vec3(2.6,2.2,1.4) * smoothstep(.72, 1., heat); float al = b * er; c = (f * vA.rgb + shIrr(vec3(0.,1.,0.)) * .03 * (1. - heat)) * al * vA.a; a = al * vA.a * .94; }
  else if(k == 2){ float n = nz2(q + t * .05) * .62 + nz2(q * 2.7 - t * .04) * .38, b = smoothstep(1., .15, r + (n - .5) * .95), al = b * vA.a; vec3 N = normalize(vec3(vU, sqrt(max(0., 1. - r * r)) + .2)), wn = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * N.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * N.y + vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * N.z); float fs = pow(max(dot(normalize(vP - uK), uS), 0.), 6.); c = vA.rgb * (shIrr(wn) + uSun * (.28 * max(dot(wn, uS), 0.) + .06 + fs * .5) * (.5 + .5 * n)) * al; a = al; }
  else if(k == 3){ float w = mix(.16,.03,t); c = vA.rgb * smoothstep(w, 0., abs(r - .86)) * (1. - t) * (.4 + nz2(vU * .4 + vB.w)) * vA.a; }
  else if(k == 4){ c = vA.rgb * (pow(max(0., 1. - abs(vU.x) * 7.), 2.) * (1. - abs(vU.y)) + pow(max(0., 1. - abs(vU.y) * 7.), 2.) * (1. - abs(vU.x)) + pow(1. - r, 3.) * 1.6) * vA.a; }
  else if(k == 5){ float b = smoothstep(1., .5, r) * vA.a; c = vA.rgb * (shIrr(vec3(0.,1.,0.)) + uSun * .3) * b; a = b; }
  else if(k == 6){ float n = nz2(vec2(atan(vU.x, vU.y) * .5, r * .4 - t) + vB.w), b = smoothstep(.5, .75, n + .3 * (1. - r)) * smoothstep(1., .7, r) * vA.a; c = vA.rgb * (shIrr(vec3(0.,1.,0.)) + uSun * .4) * b; a = b; }
  else { float g = pow(max(0., 1. - abs(vU.x) * 9.), 2.) * (1. - abs(vU.y)); c = vA.rgb * g * vA.a; }
  float nf = smoothstep(.3, 2., vQ) * soft(vD, k == 2 ? max(.25, sz * .8) : .12); gl_FragColor = vec4(c * nf, a * nf); }`;
// beams/ribbons: a0 A,widthA  a1 B,widthB  a2 rgb,alpha  a3 type,seed,(same +10/+20 rule)
export const BEAM_V = `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vL; varying float vD; uniform float uRefl;
void main(){ float only = floor(a3.x / 10. + .01); vec3 A = a0.xyz, B = a1.xyz; float t = position.x + .5; vec3 p = mix(A, B, t), d = normalize(B - A + 1e-5), v = normalize(cameraPosition - p), s = normalize(cross(d, v) + 1e-6); float w = mix(a0.w, a1.w, t); p += s * position.y * 2. * w; vU = vec2(t, position.y * 2.); vA = a2; vB = vec4(a3.x - only * 10., a3.yzw); vL = length(B - A) / max(w, .01); vec4 e = viewMatrix * vec4(p, 1.); vD = length(e.xyz); gl_Position = projectionMatrix * e; if((only > .5 && only < 1.5 && uRefl < .5) || (only > 1.5 && uRefl > .5)) gl_Position = vec4(2., 2., 2., 1.); }`;
export const BEAM_F = `varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vL; varying float vD; ${COMMON} ${SOFT}
// types 0 tracer 1 flame 2 light shaft 3 lightning/laser 4 stream 5 solid cloth/rope (lit) 6 blade trail (x 0 tail..1 head)
void main(){ int k = int(vB.x + .5); float y = abs(vU.y), x = vU.x, a = 0.; vec3 c;
  if(k == 0){ float g = pow(1. - y, 1.6) * smoothstep(0., .5, x) * smoothstep(1., .94, x); c = vA.rgb * g + vec3(1.) * pow(1. - y, 6.) * g * 1.6; }
  else if(k == 1){ float n = nz2(vec2(x * .45 - uT * 3.2 + vB.y, vU.y * .18 + vB.y)), e = 1. - x, body = smoothstep(1., 0., y / max(.05, e * .9 + .1) + (n - .5) * 1.1 * x), core = smoothstep(.55, 0., y + x * .75); c = vA.rgb * body * e * 1.5 + vec3(1.,.97,.92) * core * 1.7; }
  else if(k == 2){ float n = nz2(vec2(x * .3 + vB.y, vU.y * .4 + uT * .01)); c = vA.rgb * pow(1. - y, 2.) * smoothstep(1., 0., x) * smoothstep(0., .06, x) * (.6 + .8 * n); }
  else if(k == 3){ float n = nz2(vec2(x * vL * .02 - uT * 2., vU.y * .3)); c = vA.rgb * pow(1. - y, 2.) * (.5 + n) + vec3(1.,.97,.9) * smoothstep(.34, 0., y) * 1.4; }
  else if(k == 4){ c = vA.rgb * pow(1. - y, 2.) * sin(x * 3.1416); }
  else if(k == 5){ a = smoothstep(1., .85, y) * vA.a; float f = .75 + .25 * cos(vU.y * 1.4); c = vA.rgb * (shIrr(vec3(0.,.8,.6)) + uSun * .35) * f * a; c /= max(vA.a, .01); }
  else { float g = smoothstep(1., .2, vU.y * .5 + .5) * x; c = vA.rgb * g * (1. + 2. * smoothstep(.75, 1., vU.y * -.5 + .5)); }
  float s = soft(vD, .1); gl_FragColor = vec4(c * vA.a * s, a * s); }`;
