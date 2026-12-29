// People: skin with light in it, wet eyes, hair cards, cloth with folds. Uses the kit's lamps, captured sky and shadow, so a person stands in the same light as the room.
import { COMMON, UBER_F } from '../src/glsl.js';
const SHADOW = (H) => { const s = UBER_F(H), i = s.indexOf('float shadow('); return s.slice(i, s.indexOf('void main(){')); };
const SKIN = `attribute vec4 bI; attribute vec4 bW; attribute vec4 aux; attribute vec4 tan; uniform vec4 uB[69]; uniform float uMf[5];
void skinIt(inout vec3 p, inout vec3 n){ vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.); for(int i = 0; i < 4; i++){ float k = bW[i]; if(k > .002){ int o = int(bI[i] + .5) * 3; a += k * uB[o]; b += k * uB[o + 1]; c += k * uB[o + 2]; } } vec4 q = vec4(p, 1.); p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)); }`;
export const V = `${SKIN} varying vec3 vT; varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec2 vU; varying vec4 vX; flat varying int vM; attribute vec4 uv2; varying vec4 vAB;
#ifdef MORPH
attribute vec3 d0; attribute vec3 d1; attribute vec3 d2; attribute vec3 d3; attribute vec3 d4;
#endif
void main(){ vec3 p = position + vec3(0., 1., 0.); vO = p; vON = normal; vU = uv; vAB = uv2; vX = aux; vM = int(aux.x * 255. + .5);
#ifdef MORPH
  p += d0 * uMf[0] + d1 * uMf[1] + d2 * uMf[2] + d3 * uMf[3] + d4 * uMf[4];
#endif
  vec3 n = normal, q0 = p, t = tan.xyz, q1 = p; skinIt(q1, t); vT = t; skinIt(p, n); vW = p; vN = normalize(n); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const VD = `${SKIN} void main(){ vec3 p = position + vec3(0., 1., 0.), n = normal; skinIt(p, n); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
export const FD = `uniform float uFade; void main(){ if(uFade > .5) discard; gl_FragColor = vec4(1.); }`;
// extra: vec3 lamps(vec3 w, vec3 n, float ro, vec3 v) = light of the game's own lamps that are not among the engine's six (already without the colour of the surface)
export const F = (H, extra) => `precision highp sampler2DShadow; precision highp sampler2DArray;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec3 vON; varying vec3 vT; varying vec2 vU; varying vec4 vAB; varying vec4 vX; flat varying int vM;
uniform sampler2D mA; uniform sampler2D mO; uniform vec4 uIris; uniform sampler2D mB; uniform sampler2D mH; uniform sampler2D mP; uniform sampler2DShadow tSh; uniform mat4 uShM; uniform vec4 uShP; uniform vec4 uPL[6]; uniform vec3 uPC[6]; uniform vec4 uClip; uniform float uLow; uniform vec4 uHair; uniform vec4 uSkin; uniform vec4 uEyeR; uniform vec4 uEyeL; uniform float uFade; uniform vec4 uTint; uniform float uOpen;
${COMMON} ${H.fog} ${SHADOW(H)} ${extra}
vec3 bump(vec3 N, vec2 t){ vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(vU), uy = dFdy(vU); float s = ux.x * uy.y - uy.x * ux.y; s = s < 0. ? -1. : 1.; vec3 T = (dx * uy.y - dy * ux.y) * s, B = (dy * ux.x - dx * uy.x) * -s; float m = max(dot(T, T), dot(B, B)); if(m < 1e-18) return N; T /= sqrt(max(dot(T, T), 1e-18)); B /= sqrt(max(dot(B, B), 1e-18)); return normalize(N + T * t.x + B * t.y); }
vec4 det(vec3 p, vec3 n, float s){ vec3 b = pow(abs(n), vec3(5.)); b /= b.x + b.y + b.z; return texture2D(mP, p.zy * s) * b.x + texture2D(mP, p.xz * s) * b.y + texture2D(mP, p.xy * s) * b.z; }
vec3 flatN(vec3 n, vec2 t){ vec3 x = normalize(abs(n.y) < .9 ? vec3(n.z, 0., -n.x) : vec3(1., 0., 0.)), y = cross(n, x); return normalize(n + x * t.x + y * t.y); }
float ggx(float nh, float a2){ float d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d + 1e-7); }
float vis(float nl, float nv, float a){ float k = a * .5; return .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); }
void main(){
  if(dot(vec4(vW, 1.), uClip) < 0.) discard; if(uFade > 0. && ign(gl_FragCoord.xy + 7.) < uFade) discard;
  vec3 V = uK - vW; float dist = length(V); V /= dist; vec3 Ng = normalize(vN); if(dot(Ng, V) < 0. && vM != 0 && vM != 3 && vM != 6) Ng = -Ng; vec3 N = Ng, alb, em = vec3(0.); float ao = 1., ro = .6, f0 = .04, cl = smoothstep(4.5, .8, dist), al = 1.; int m = vM; bool hair = m == 6, lash = m == 7, skin = m == 0, eye = m == 3; vec3 wrap = vec3(.0), T = vec3(0., 1., 0.); float strand = .5, oil = 0., fuzz = 0., cor = 0.;
  if(hair || lash){ vec2 h = texture2D(mH, vU).rg; vec2 q = vU * 512.; float lod = .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))) + 1e-6); al = clamp(h.r * (1. + max(0., lod) * .28), 0., 1.);
#ifdef SOFT
    if(al < .035) discard; if(al > .72 && hair) discard;
#else
    if(lash || al < .72) discard;
#endif
    strand = h.g; ao = mix(vX.z, 1., .45); if(lash){ alb = uTint.rgb; ro = .5; wrap = vec3(.3); } else { float pale = smoothstep(.06, .32, uHair.g); alb = uHair.rgb * mix(mix(.40, 1.75, strand), mix(.68, 1.28, strand), pale) * mix(mix(.42, .80, pale), 1.1, smoothstep(0., .45, vX.y)); wrap = vec3(.35); T = dot(vT, vT) < .01 ? vec3(0., 1., 0.) : normalize(vT - Ng * dot(vT, Ng)); } }
  else { 
#ifdef SOFT
    discard;
#endif
    vec3 s = texture2D(mA, vAB.xy).rgb; alb = s * s * (s * .305306 + .682171) + s * .012523; vec3 r = vec3(texture2D(mB, vAB.zw).rg, texture2D(mO, vU).r); vec2 t = (r.xy * 2. - 1.) * 1.02; ao = r.z * vX.z; vec3 on = normalize(vON);
    if(skin){ oil = vX.y; N = bump(N, t * uSkin.y); vec4 d = det(vO, on, 62.), d2 = det(vO + .37, on, 21.), d3 = det(vO + .71, on, 9.); vec2 pn = (d.xy - .5) * .9 + (d2.xy - .5) * .7 + (d3.xy - .5) * .30; float k = cl * uSkin.z; N = flatN(N, pn * k); alb *= 1. - ((1. - d.z) * .22 + (.80 - d3.z) * .22) * k; ro = mix(.56, .36, oil) + (d.z - .8) * -.12 * k; ro += .10 * (nz2(vO.xy * 9. + vO.z * 5.) - .5); f0 = .028; wrap = vec3(.28, .14, .09) * uSkin.x; }
    else if(eye){ vec3 e = vO.x > 0. ? uEyeR.xyz : uEyeL.xyz, q = vO - e; float rr = length(q); vec3 dr = q / rr; float an = length(dr.xy); float fw = fwidth(an) + .012; cor = smoothstep(.56, .47, an) * step(dr.z, 0.); // the cornea: a clear dome over the iris
      vec3 dome = vec3(dr.xy * .85, 0.); vec3 up = abs(Ng.y) < .95 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), R_ = normalize(cross(Ng, up)), U_ = cross(R_, Ng); float wob = (nz2(vO.xy * 900.) - .5) * .04; N = normalize(Ng + (R_ * dome.x + U_ * dome.y) * cor * .5 + (R_ + U_) * wob * (1. - cor));
      vec2 dn = dr.xy / max(an, 1e-4); float fib = nz2(dn * 11. + an * 2.) * .6 + nz2(dn * 27. + 9.) * .4; vec3 ir = uIris.rgb * mix(.45, 1.65, fib) * mix(1.35, .75, smoothstep(.22, .44, an)) + uIris.rgb * vec3(1.5, 1., .5) * .5 * smoothstep(.34, .22, an); ir *= mix(1., .22, smoothstep(.39, .50, an)) * smoothstep(uIris.w - fw, uIris.w + fw, an);
      float veins = smoothstep(.60, .8, nz2(dr.xy * vec2(7., 22.) + 3.)) * smoothstep(.55, .95, an); alb = vec3(.56, .525, .49) * mix(vec3(1.), vec3(1., .74, .69), veins * .55 + .35 * smoothstep(.75, 1., abs(dr.x))); alb = mix(alb, ir, smoothstep(.51 + fw, .51 - fw, an) * step(dr.z, 0.)); ao = mix(.30, 1., smoothstep(.0062, .0002, q.y)) * mix(.75, 1., smoothstep(-.0085, -.004, q.y)); ro = .16; f0 = .035; wrap = vec3(.22, .13, .10); }
    else if(m == 4 || m == 5){ float in_ = smoothstep(-.004, .020, vO.z - uEyeR.z - .012 + uEyeR.w); ao = (m == 5 ? .62 : .35) * mix(1., .18, in_) * smoothstep(.0, .35, uOpen + .12); alb = m == 5 ? alb * vec3(.50, .40, .29) : alb; ro = .42; ao *= .8; N = normalize(mix(N, V, .5)); f0 = .02; wrap = vec3(.2, .06, .05); }
    else { int kd = int(vX.y * 4. + .5); float ex = vX.y; bool lea = m == 2; N = bump(N, t * 1.25); if(lea){ ro = .34 + .2 * nz2(vO.xz * 6.); N = flatN(N, (det(vO, on, 40.).xy - .5) * .35 * cl); f0 = .045; } else { bool silk = ex > .62 && ex < .88, vel = ex > .88, knit = ex > .38 && ex < .62, cot = ex > .12 && ex < .38; vec4 w = det(vO, on, knit ? 13. : cot ? 40. : 26.); vec2 wn = w.zw - .5; if(knit){ wn *= 1.2; } N = flatN(N, wn * (silk ? .10 : knit ? .9 : vel ? .35 : .55) * cl); alb *= 1. + (w.w - .5) * .30 * cl; ro = silk ? .38 : vel ? .72 : .86; fuzz = silk ? .25 : vel ? 1.6 : knit ? .9 : .55; f0 = silk ? .05 : .035; } }
  }
  if(!hair && !lash){ vec3 dnx = dFdx(N), dny = dFdy(N); ro = sqrt(sqrt(min(1., ro * ro * ro * ro + min(.12, .4 * (dot(dnx, dnx) + dot(dny, dny)))))); }
  float nv = clamp(dot(N, V), .02, 1.), a = ro * ro, a2 = a * a, ap = 2. * ao * ao, sh = shadow(vW + Ng * (skin ? .004 : .010), Ng); vec3 Nr = normalize(mix(N, Ng, .65)), dif = vec3(0.), spc = vec3(0.); float tin = dot(T, V);
  for(int i = -1; i < (uLow > .5 ? 3 : 6); i++){ vec3 l, c; if(i < 0){ l = uS; c = uSun * sh * PI; } else { l = uPL[i].xyz - vW; float d2 = dot(l, l), R2 = uPL[i].w * uPL[i].w; if(d2 > R2) continue; l *= inversesqrt(d2 + 1e-6); float q = 1. - d2 / R2; c = uPC[i] * (q * q / (.35 + d2)); }
    float nl = dot(N, l), ng = dot(Ng, l), mic = clamp(ng + ap - (skin || eye ? .72 : .85), 0., 1.); vec3 h = normalize(l + V); float nh = max(dot(N, h), 0.), fr = pow(1. - max(dot(h, V), 0.), 5.);
    if(hair){ float s = dot(T, l), th = sqrt(max(0., 1. - s * s)), jt = (strand - .5) * .55; vec3 T1 = normalize(T + Ng * (.10 + jt)), T2 = normalize(T + Ng * (-.14 + jt)); float a1 = dot(T1, h), b1 = dot(T2, h); float s1 = pow(sqrt(max(0., 1. - a1 * a1)), 90.), s2 = pow(sqrt(max(0., 1. - b1 * b1)), 26.); float w = clamp((ng + .45) / 1.45, 0., 1.); dif += c * w * (.55 + .45 * th) * mix(.25, 1., ao); spc += c * w * mix(.08, 1., ao * ao) * (s1 * .055 * uHair.w + s2 * .22 * alb * (.4 + strand)); }
    else { vec3 ndl = vec3(dot(Nr, l), mix(nl, ng, .25), nl); vec3 d = clamp((ndl + wrap) / ((1. + wrap) * (1. + wrap)), 0., 1.); dif += c * d * mix(vec3(mic), sqrt(vec3(mic)), min(wrap * 2., 1.)); float n0 = max(nl, 0.), F = f0 + (1. - f0) * fr; if(skin){ float r2 = clamp(ro * 1.45, 0., 1.), b = r2 * r2; spc += c * n0 * mic * F * (ggx(nh, a2) * vis(n0, nv, a) * .65 + ggx(nh, b * b) * vis(n0, nv, b) * .35) * uSkin.w; }
      else if(eye){ spc += c * step(.0, ng + .25) * F * min(ggx(nh, a2) * .25, 26.) * mix(.35, 1., cor); }
      else { spc += c * n0 * mic * F * min(ggx(nh, a2) * vis(n0, nv, a), 20.); if(fuzz > 0.) spc += c * alb * fuzz * pow(1. - nv, 3.) * clamp(nl * .6 + .4, 0., 1.) * .30 * mic; } } }
  vec3 lam = lamps(vW, skin ? normalize(mix(N, V, .10)) : N, ro, V); dif += lam * PI * mix(.35, 1., ao); if(skin) dif.r += (dot(lam, vec3(.4)) * wrap.r * .5) * PI * .4;
  vec3 aoc = skin ? pow(vec3(ao), vec3(.72, 1.05, 1.15)) : vec3(ao); vec3 irr = shIrr(skin ? Nr : N); dif += irr * PI * aoc;
  if(eye){ float lu = dot(lam + irr, vec3(.3, .55, .15)); vec3 si = normalize(cross(vec3(0., 1., 0.), V)), ky = normalize(V + vec3(0., .62, 0.) + si * .42); float ct = smoothstep(.955, .982, dot(reflect(-V, N), ky)); dif += PI * vec3(1., .97, .92) * (uEyeL.w * .05 + lu * .30) * ao; spc += vec3(1., .96, .9) * ct * cor * (uEyeL.w * .5 + lu * 2.2); }
  if(hair) spc += irr * alb * .25 * pow(1. - abs(tin), 2.) * ao; if(fuzz > 0.) spc += alb * fuzz * pow(1. - nv, 3.) * (irr + lam) * .5 * ao;
  if(!hair && !lash){ vec3 r = reflect(-V, N); float so = clamp(pow(nv + ao, exp2(-16. * ro - 1.)) - 1. + ao, 0., 1.); vec4 rr = ro * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(rr.x * rr.x, exp2(-9.28 * nv)) * rr.x + rr.y; vec2 ab = vec2(-1.04, 1.04) * a4 + rr.zw; spc += skyLod(r, sqrt(ro) * 7.2) * (f0 * ab.x + ab.y) * so * (eye ? 1.3 : 1.); }
  vec3 Lo = alb * uTint.w * dif / PI + spc; if(!(Lo.r + Lo.g + Lo.b < 900.)) Lo = vec3(0.); Lo = min(fog(Lo, vW, -V, dist), vec3(60.));
#ifdef SOFT
  gl_FragColor = vec4(Lo, lash ? al * smoothstep(3.2, 1.2, dist) : al / .72);
#else
  gl_FragColor = vec4(Lo, dist);
#endif
}`;
