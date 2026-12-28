// Shared shader code: one sky function feeds the backdrop, fog and reflections, so everything sits in the same air.
export const SKY = `
uniform vec3 uS; uniform float uL; uniform float uT;
vec3 skyBase(vec3 d){
  float y = d.y; vec3 zen = mix(vec3(.020,.040,.078), vec3(.10,.19,.36), uL), hor = mix(vec3(.085,.165,.235), vec3(.62,.42,.30), uL), low = mix(vec3(.05,.10,.15), vec3(.42,.30,.26), uL);
  vec3 c = mix(hor, zen, smoothstep(0., .62, y)); c = mix(c, low, smoothstep(0., -.35, y));
  float m = max(dot(d, uS), 0.); vec3 sc = mix(vec3(1.,.50,.20), vec3(1.,.70,.36), uL);
  c += sc * (pow(m, 7.) * mix(.05,.26,uL) + pow(m, 48.) * mix(.22,.7,uL)); return c; }
vec3 sunCol(){ return mix(vec3(1.0,.58,.30)*2.1, vec3(1.0,.76,.48)*4.6, uL); }
`;
export const NOISE3 = `precision highp sampler3D; uniform sampler3D tN3;`;
export const VERT_FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';

export const UBER_V = `
attribute vec4 aux; attribute vec4 m0; attribute vec4 m1; attribute vec4 m2; attribute vec4 iC; attribute vec4 iE;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec4 vC; varying vec4 vE; varying vec3 vAx; varying vec3 vAlb; varying vec3 vMR; varying vec3 vEm; varying mat3 vR;
uniform float uTex; uniform float uPilot; uniform float uT;
vec3 ramp(float h){ return vec3(2.2,.32,.05) * smoothstep(.12,.6,h) + vec3(4.,1.7,.35) * smoothstep(.5,.9,h) + vec3(3.,4.,5.) * smoothstep(.85,1.,h); }
void main(){
  vec4 p = vec4(position, 1.); vec3 w = vec3(dot(m0,p), dot(m1,p), dot(m2,p)); mat3 R = transpose(mat3(m0.xyz, m1.xyz, m2.xyz)); float sc = length(R[0]); vR = R / sc;
  vW = w; vN = vR * normal; vON = normal; vO = position * sc * uTex + iE.w * 7.31; vC = iC; vE = iE; int k = int(aux.z * 255. + .5); vAx = vec3(aux.x, aux.y, float(k)); vEm = vec3(0.);
  if(k==0){ vAlb=vec3(.47,.43,.36); vMR=vec3(.12,.40,1.); } else if(k==1){ vAlb=iC.rgb; vMR=vec3(.35,.34,1.); } else if(k==2){ vAlb=vec3(.022,.025,.032); vMR=vec3(.5,.5,1.); }
  else if(k==3){ vAlb=vec3(.42,.43,.46); vMR=vec3(1.,.30,1.); } else if(k==4){ vAlb=vec3(.50,.27,.12); vMR=vec3(1.,.34,1.); } else if(k==5){ vAlb=vec3(.075,.085,.105); vMR=vec3(.72,.46,1.); }
  else if(k==6){ vAlb=vec3(.17,.18,.20); vMR=vec3(.66,.48,1.); } else if(k==7){ vAlb=vec3(.02); vMR=vec3(0.,.5,0.); vEm = (uPilot > .5 ? mix(iC.rgb, vec3(1.), .12) * 5.5 : vec3(.9,2.6,3.4)) * iE.x; }
  else if(k==8){ vAlb=vec3(.02); vMR=vec3(0.,.5,0.); vEm = vec3(5.2,.95,.16) * iE.x; } else { vAlb=vec3(.16,.13,.12); vMR=vec3(1.,.4,1.); vEm = ramp(iE.y); }
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
export const UBER_F = `
precision highp sampler2DShadow;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec4 vC; varying vec4 vE; varying vec3 vAx; varying vec3 vAlb; varying vec3 vMR; varying vec3 vEm; varying mat3 vR;
uniform sampler2D tNrm; uniform sampler2D tMsk; uniform float uPilot; uniform float uFog; uniform vec3 uK; uniform sampler2DShadow tSh; uniform mat4 uShM; uniform vec4 uPL[4]; uniform vec3 uPC[4]; uniform float uWin; uniform float uShOn;
${SKY}
float shadow(vec3 w, vec3 n){ if(uShOn < .5) return 1.; vec4 q = uShM * vec4(w + n * .12, 1.); vec3 s = q.xyz * .5 + .5; vec2 e = abs(s.xy - .5); float fade = smoothstep(.5, .42, max(e.x, e.y)); if(fade <= 0. || s.z > 1.) return 1.;
  float o = 1. / ${'SHRES'}; float r = 0.; s.z -= .0012; r += texture(tSh, s); r += texture(tSh, s + vec3(o,o*.4,0.)); r += texture(tSh, s + vec3(-o*.4,o,0.)); r += texture(tSh, s + vec3(-o,-o*.4,0.)); r += texture(tSh, s + vec3(o*.4,-o,0.)); return mix(1., r * .2, fade); }
float D(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2 / (3.1416*d*d + 1e-5); }
void main(){
  vec3 an = abs(vON), on = normalize(vON), T, B; vec2 uv; if(an.y > an.x && an.y > an.z){ uv = vO.xz; T = vec3(1,0,0); B = vec3(0,0,-1); uv.y = -uv.y; } else if(an.x > an.z){ uv = vec2(vO.z, vO.y); T = vec3(0,0,1); B = vec3(0,1,0); } else { uv = vO.xy; T = vec3(1,0,0); B = vec3(0,1,0); }
  vec3 nt = texture2D(tNrm, uv).rgb, mk = texture2D(tMsk, uv).rgb; vec2 nn = (nt.rg - .5) * 2.; float dist = length(uK - vW); vec3 V = (uK - vW) / dist;
  vec3 N = normalize(vN), Ng = N; N = normalize(N + vR * (T * nn.x + B * nn.y) * vMR.z * .9); if(dot(N, V) < 0.) N = normalize(N - V * dot(N, V) * 1.05);
  float wear = vAx.y * smoothstep(.25,.6, mk.g + .1), ao = vAx.x * mix(1., mk.r, vMR.z); vec3 alb = vAlb; float met = vMR.x, ro = vMR.y;
  alb *= mix(1., .55 + .9 * mk.b, vMR.z); ro = clamp(ro + (mk.g - .5) * .55 * vMR.z, .12, 1.);
  float chip = vMR.z * smoothstep(.60,.72, mk.g * .5 + (1. - mk.r) * .25 + wear * .5); alb = mix(alb, vec3(.40,.38,.36), chip * (vAx.z < 2.5 || vAx.z > 4.5 ? .85 : .2)); met = mix(met, 1., chip * .8); ro = mix(ro, .30, chip * .7);
  vec3 F0 = mix(vec3(.04), alb, met), df = alb * (1. - met); float nv = max(dot(N,V), .001), a = ro * ro;
  vec3 L = uS, H = normalize(L + V); float nl = max(dot(N,L), 0.), nh = max(dot(N,H), 0.), sh = shadow(vW, Ng); vec3 Fh = F0 + (1. - F0) * pow(1. - max(dot(H,V), 0.), 5.); float vis = .25 / mix(nl * nv + .04, 1., a);
  vec3 sun = sunCol(); vec3 c = (df * .3183 * 3. + Fh * min(D(nh, max(a, .03)) * vis, 30.)) * nl * sh * sun;
  vec3 up = mix(vec3(.085,.15,.21), vec3(.38,.36,.40), uL), dn = mix(vec3(.05,.085,.115), vec3(.34,.23,.17), uL); vec3 amb = mix(dn, up, N.y * .5 + .5) + sun * .05 * pow(max(dot(N, uS) * .5 + .5, 0.), 2.);
  c += df * amb * ao * 1.55; vec3 r = reflect(-V, N); vec3 env = mix(skyBase(r), amb * 1.1, ro * .75); env += sun * pow(max(dot(r, uS), 0.), mix(90., 5., ro)) * mix(.55,.10,ro) * sh; vec3 Fr = F0 + (max(vec3(1. - ro), F0) - F0) * pow(1. - nv, 5.); c += env * Fr * mix(ao, 1., .12) * 1.5;
  float rim = pow(1. - nv, 3.5) * max(dot(-V, uS) * .5 + .5, 0.); c += sun * rim * (.10 + .34 * uPilot) * mix(.35,1.,sh) * ao;
  for(int i = 0; i < 4; i++){ vec3 l = uPL[i].xyz - vW; float d2 = dot(l,l), R2 = uPL[i].w * uPL[i].w; if(d2 < R2){ float d = sqrt(d2); l /= d; float at = pow(1. - d2 / R2, 2.) / (1. + d2 * .06); vec3 h = normalize(l + V); c += (df + F0 * D(max(dot(N,h),0.), max(a,.08)) * .3) * max(dot(N,l), 0.) * at * uPC[i] * ao; } }
  float side = 1. - smoothstep(.5,.8, abs(Ng.y)); c += uWin * nt.b * side * step(.35, fract(mk.b * 37. + vE.w)) * vec3(3.2,1.7,.7) * step(vAx.z, 6.5) * step(4.5, vAx.z);
  c += vEm * (1. + .12 * sin(uT * 9. + vE.w * 40.)); if(uPilot > .5){ float kk = max(dot(N, V), 0.); c += (df * .55 + F0 * pow(kk, 24.) * .5) * mix(vec3(.55,.75,.95), vec3(1.,.9,.82), uL) * (.25 + .75 * kk) * ao; } c = mix(c, vec3(3.5,3.2,2.8), vC.w * .55);
  vec3 dir = -V; float f = 1. - exp(-pow(dist * .0016 * uFog, 1.5)); vec3 fc = skyBase(dir); fc = mix(vec3(dot(fc, vec3(.33))), fc, 1.25); fc /= 1. + max(0., max(fc.r, fc.g) - .35) * 1.6; c = mix(c, fc, f);
  float low = smoothstep(-22., -46., vW.y + 5. * sin(vW.x * .06 + uT * .2) + 4. * sin(vW.z * .07)); c = mix(c, mix(vec3(.10,.18,.25), vec3(.78,.58,.44), uL) * 1.05, low * step(.02, uFog) * .97);
  if(vE.z > 0.){ if(fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898,78.233))) * 43758.5) < vE.z) discard; }
  gl_FragColor = vec4(c, 1.);
}`;
export const DEPTH_V = `attribute vec4 m0; attribute vec4 m1; attribute vec4 m2; void main(){ vec4 p = vec4(position,1.); gl_Position = projectionMatrix * viewMatrix * vec4(dot(m0,p),dot(m1,p),dot(m2,p),1.); }`;

export const CLOUD_F = `${NOISE3}
varying vec2 vUv; uniform mat4 uInv; uniform vec3 uK; uniform float uSteps; uniform float uF;
${SKY}
float dens(vec3 p, bool fine){ float r = length(p.xz); vec3 q = p + vec3(uT * 3., 0., uT * 1.2); float lo = texture(tN3, vec3(q.xz * .00095, .31)).r; float far = smoothstep(170., 460., r);
  float top = -40. + 14. * lo + far * 330. * smoothstep(.50, .86, lo) * smoothstep(1500., 500., r); float h = (top - p.y) / mix(16., 60., far); if(h < -.35) return 0.;
  vec4 n = texture(tN3, q * vec3(.0042,.0060,.0042)); float d = clamp(h, 0., 1.) - (1. - n.r) * .78; if(fine) d -= (1. - texture(tN3, q * .017).g) * .24; return clamp(d * 1.7, 0., 1.); }
void main(){ vec4 w = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(w.xyz / w.w - uK); vec3 c = skyBase(d); float m = dot(d, uS); vec3 sc = sunCol();
  // sun disc
  float disc = smoothstep(.9925, .9945, m); c += sc * (disc * mix(4., 16., uL) + pow(max(m, 0.), 260.) * mix(.8, 1.7, uL));
  // storm ceiling: two parallax sheets with lit undersides
  if(d.y > .02){ float dim = 1. - disc * .8; for(int i = 0; i < 2; i++){ float hh = i == 0 ? 520. : 380.; vec2 p = (uK + d * ((hh - uK.y) / d.y)).xz + uT * vec2(6., 3.); float n = texture(tN3, vec3(p * .00042, .13 + float(i) * .4)).r * .62 + texture(tN3, vec3(p * .0017, .7)).g * .38; float cv = smoothstep(mix(.40,.56,uL), .80, n) * smoothstep(.02, .20, d.y); float thin = 1. - smoothstep(.45, .95, n);
      vec3 cc = mix(vec3(.045,.080,.115), vec3(.40,.34,.36), uL) * (.6 + .7 * thin) + sc * pow(max(m, 0.), 5.) * thin * mix(.30, .55, uL) + sc * pow(max(m,0.), 40.) * thin * .5; c = mix(c, cc, cv * .86 * dim); } }
  // volumetric cloud sea and far towers
  if(d.y < .52){ float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uF * 5.588, vec2(.06711056,.00583715)))); float t = d.y < -.02 ? max(18., (-18. - uK.y) / d.y) : 150.; float tr = 1.; vec3 acc = vec3(0.); float k = pow(1500. / max(t, 60.), 1. / uSteps); t = max(t, 18.); float hg = .32 + 1.9 * pow(max(m, 0.), 7.); float dAcc = 0.;
    for(int i = 0; i < 44; i++){ if(float(i) >= uSteps || tr < .02) break; float st = max(t * (k - 1.), 5.); vec3 p = uK + d * (t + st * j); if(p.y < 300.){ float e = dens(p, t < 500.); if(e > .003){ float s = dens(p + uS * 26., false) + dens(p + uS * 70., false) * .8; float li = exp(-s * 2.3) * (1. - exp(-e * 5.) * .55); float hgt = clamp((p.y + 60.) / 200., 0., 1.);
          vec3 am = mix(mix(vec3(.040,.080,.115), vec3(.26,.24,.30), uL), mix(vec3(.10,.17,.23), vec3(.52,.45,.46), uL), clamp(1. - s * .5, 0., 1.)); vec3 col = am + sc * li * hg * mix(.34,.42,uL); col = mix(col, skyBase(d), 1. - exp(-t * .00105)); float a = 1. - exp(-e * st * .085); acc += tr * a * col; tr *= 1. - a; } } t += st; }
    c = c * tr + acc; }
  gl_FragColor = vec4(min(c, vec3(60.)), 1.); }`;

export const SPR_V = `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vD; varying float vQ;
void main(){ vU = position.xy * 2.; vA = a1; vB = a2; float r = a2.z, c = cos(r), s = sin(r); vec2 q = mat2(c,s,-s,c) * position.xy * a0.w * 2.; vec4 v = viewMatrix * vec4(a0.xyz, 1.); v.xy += q; if(a2.x < 1.5 || a2.x > 3.5) v.z += a0.w * .5 * step(v.z + a0.w * .5, -1.); vD = -v.z; vQ = -v.z / a0.w; gl_Position = projectionMatrix * v; }`;
export const SPR_F = `varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vD; varying float vQ; uniform sampler2D tNz; ${SKY}
// a1 rgb,alpha  a2 type,life,rot,seed   types 0 glow 1 fire 2 smoke 3 ring 4 star flash 5 wisp
void main(){ float r = length(vU); if(r > 1.) discard; int k = int(vB.x + .5); float t = vB.y; vec3 c = vec3(0.); float a = 0.; vec2 q = vU * .22 + vB.w * vec2(3.7,1.9);
  if(k == 0){ float g = pow(1. - r, 2.4); c = vA.rgb * g * vA.a; }
  else if(k == 1){ float n = texture2D(tNz, q + vec2(0., -t * .10)).r * .6 + texture2D(tNz, q * 2.3 + t * .08).r * .4; float b = smoothstep(1., .25, r + (n - .5) * .9); float er = smoothstep(t * 1.05 - .15, t * 1.05 + .22, n * .72 + b * .42); float heat = clamp(b * 1.35 - t * 1.05 + (n - .45) * .9, 0., 1.); vec3 f = vec3(1.5,.22,.025) * smoothstep(0., .4, heat) + vec3(2.3,.95,.16) * smoothstep(.35,.75, heat) + vec3(2.6,2.2,1.4) * smoothstep(.72, 1., heat); float al = b * er; vec3 sm = mix(vec3(.035,.032,.034), vec3(.20,.14,.11), uL); c = (f * vA.rgb + sm * (1. - heat)) * al * vA.a; a = al * vA.a * .94; }
  else if(k == 2){ float n = texture2D(tNz, q + t * .05).r * .62 + texture2D(tNz, q * 2.7 - t * .04).r * .38; float b = smoothstep(1., .15, r + (n - .5) * .95); float al = b * vA.a; vec3 N = normalize(vec3(vU, sqrt(max(0., 1. - r * r)) + .2)); c = vA.rgb * (mix(vec3(.35,.5,.62), vec3(1.,.85,.8), uL) * (.35 + .5 * (N.y * .5 + .5)) + sunCol() * .22 * (.5 + .5 * n)) * al; a = al; }
  else if(k == 3){ float w = mix(.16,.03,t); float g = smoothstep(w, 0., abs(r - .86)) * (1. - t) * (.4 + texture2D(tNz, vU * .4 + vB.w).r); c = vA.rgb * g * vA.a; }
  else if(k == 4){ float g = pow(max(0., 1. - abs(vU.x) * 7.), 2.) * (1. - abs(vU.y)) + pow(max(0., 1. - abs(vU.y) * 7.), 2.) * (1. - abs(vU.x)) + pow(1. - r, 3.) * 1.6; c = vA.rgb * g * vA.a; }
  else { float n = texture2D(tNz, q * .8).r; float al = smoothstep(1., .1, r + (n - .5)) * vA.a * smoothstep(1., 9., vD); c = mix(vec3(.12,.20,.27), vec3(.85,.66,.52), uL) * al; a = al; }
  float nf = smoothstep(.3, 2.4, vQ); if(k != 5){ c *= nf; a *= nf; } gl_FragColor = vec4(c, a); }`;
export const BEAM_V = `attribute vec4 a0; attribute vec4 a1; attribute vec4 a2; attribute vec4 a3; varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vL;
// a0 A,wA  a1 B,wB  a2 rgb,alpha  a3 type,seed,t
void main(){ vec3 A = a0.xyz, B = a1.xyz; float t = position.x + .5; vec3 p = mix(A, B, t), d = normalize(B - A + 1e-5), v = normalize(cameraPosition - p), s = normalize(cross(d, v) + 1e-6); float w = mix(a0.w, a1.w, t); p += s * position.y * 2. * w; vU = vec2(t, position.y * 2.); vA = a2; vB = a3; vL = length(B - A) / max(w, .01); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const BEAM_F = `varying vec2 vU; varying vec4 vA; varying vec4 vB; varying float vL; uniform sampler2D tNz; uniform float uT;
// types 0 tracer 1 flame 2 light shaft 3 laser 4 stream
void main(){ int k = int(vB.x + .5); float y = abs(vU.y), x = vU.x; vec3 c;
  if(k == 0){ float g = pow(1. - y, 1.6) * smoothstep(0., .5, x) * smoothstep(1., .94, x); c = vA.rgb * g + vec3(1.) * pow(1. - y, 6.) * g * 1.6; }
  else if(k == 1){ float n = texture2D(tNz, vec2(x * .45 - uT * 3.2 + vB.y, vU.y * .18 + vB.y)).r; float e = (1. - x); float body = smoothstep(1., .0, y / max(.05, e * .9 + .1) + (n - .5) * 1.1 * x); float core = smoothstep(.55, 0., y + x * .75); float dia = .75 + .5 * pow(max(0., sin(x * 26. - .6)), 3.) * (1. - x); c = (vA.rgb * body * e * 1.5 + vec3(1.,.97,.92) * core * 1.7 * dia); }
  else if(k == 2){ c = vA.rgb * pow(1. - y, 2.) * smoothstep(1., .0, x) * smoothstep(0., .06, x); }
  else if(k == 3){ float n = texture2D(tNz, vec2(x * vL * .02 - uT * 2., vU.y * .3)).r; c = vA.rgb * pow(1. - y, 2.) * (.5 + n) + vec3(1.,.9,.75) * smoothstep(.34, .0, y) * 1.4; c *= smoothstep(0., .02, x); }
  else { c = vA.rgb * pow(1. - y, 2.) * sin(x * 3.1416); }
  gl_FragColor = vec4(c * vA.a, 0.); }`;
