// GLSL for UNDERSONG P1. One shared `reveal()` chunk: every surface fragment asks, per pulse,
// "when did the wavefront touch me, and how long ago?" from its world-space distance to the pulse origin.
export const REVEAL = /* glsl */ `
#define NP 4
uniform float uTime;
uniform float uC;
uniform vec4 uP[NP];   // origin.xyz, start time
uniform vec4 uQ[NP];   // reach, band, afterglow, fade
uniform vec4 uR[NP];   // flash seconds, flash gain, dissolve seconds, unused
uniform vec4 uK;       // front exponent, settled falloff, fade exponent, unused
struct Rv { float env; float front; float cool; };
Rv reveal(vec3 wp, float linger) {
  Rv o; o.env = 0.0; o.front = 0.0; o.cool = 0.0;
  for (int i = 0; i < NP; i++) {
    float reach = uQ[i].x;
    if (reach <= 0.0) continue;
    float since = uTime - uP[i].w;
    if (since < 0.0) continue;
    float r = distance(wp, uP[i].xyz);
    float age = since - r / uC;
    if (age > 0.0 && r < reach) {
      float flash = uR[i].x, gain = uR[i].y;
      float hold = uQ[i].z * linger, fade = uQ[i].w * linger;
      float e = 1.0 + (gain - 1.0) * (1.0 - smoothstep(flash * 0.6, flash * 2.2, age));
      float x = clamp((age - hold) / fade, 0.0, 1.0);
      e *= pow(1.0 - x, uK.z);
      e *= pow(max(1.0 - r / reach, 0.0), uK.y);
      o.env += e;
      o.cool = max(o.cool, clamp(smoothstep(2.0, reach, r) * 0.85 + 0.5 * x, 0.0, 1.0) * step(0.001, e));
    }
    float rf = min(uC * since, reach);
    float dis = 1.0 - clamp((since - reach / uC) / max(uR[i].z, 0.001), 0.0, 1.0);
    float d = (rf - r) / max(uQ[i].y, 0.05);
    float shape = exp(-d * d * 2.2);
    o.front += shape * pow(max(1.0 - rf / reach, 0.0), uK.x) * dis;
  }
  return o;
}
vec3 palMix(vec3 near, vec3 far, float cool) { return mix(near, far, cool); }
`;

export const FACE_VERT = /* glsl */ `
attribute float aMat; attribute vec2 aUv;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vMat;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = aUv; vMat = aMat;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FACE_FRAG = /* glsl */ `
precision highp float;
${REVEAL}
uniform vec3 uCore, uNear, uFar, uFill, uStone, uGlass, uBronze, uBronzeFar, uDotRim;
uniform float uFillGain, uRimGain, uMasonry, uFront, uGlassHz, uGlassDepth, uBronzeLinger;
uniform vec3 uDot; uniform float uPoolR, uPoolGain, uGlow;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vMat;
float gridLine(float v, float period, float w) { float f = abs(fract(v / period + 0.5) - 0.5) * period; float fw = fwidth(v); return 1.0 - smoothstep(w, w + fw * 1.2, f); }
void main() {
  int m = int(vMat + 0.5);
  float linger = m == 2 ? uBronzeLinger : 1.0;
  Rv rv = reveal(vW, linger);
  vec3 V = normalize(cameraPosition - vW);
  float rim = pow(1.0 - abs(dot(normalize(vN), V)), 2.5);
  float flat_ = abs(normalize(vN).y) > 0.9 ? 0.35 : 1.0;   // floors read as a whisper, walls and vault carry the image
  vec3 col = vec3(0.0);
  float mask;
  vec3 nearC = uStone, farC = uFar;
  if (m == 0) {
    float course = 1.25, blk = 2.5;
    float row = floor(vUv.y / course);
    float hz = gridLine(vUv.y, course, 0.018);
    float vt = gridLine(vUv.x + mod(row, 2.0) * blk * 0.5, blk, 0.018);
    mask = max(hz, vt * step(0.0, vUv.y));
    // sparse hairline cracks from a hash of the course cell
    float cell = floor(vUv.x / blk) + row * 17.0;
    float h = fract(sin(cell * 12.9898) * 43758.5453);
    float crack = step(0.93, h) * (1.0 - smoothstep(0.0, 0.05, abs(fract(vUv.y * 0.5 + h * 3.0) - 0.5) * 0.4 - (fract(vUv.x / blk) - 0.5) * 0.0));
    mask = max(mask, crack * 0.0);
  } else if (m == 1) {
    // leading: radial spokes and concentric rings in (angle, radius)
    float spokes = gridLine(vUv.x, 6.2831853 / 16.0, 0.012);
    float rings = gridLine(vUv.y, 0.9, 0.03);
    mask = max(spokes * step(0.3, vUv.y), rings);
    nearC = uGlass; farC = mix(uGlass, uFar, 0.4);
  } else {
    // sound-bow rings: raised bands around the bell
    mask = gridLine(vUv.y, 0.32, 0.03);
    nearC = uBronze; farC = uBronzeFar;
  }
  vec3 lineC = palMix(nearC, farC, rv.cool);
  float shimmer = m == 1 ? 1.0 + uGlassDepth * sin(6.2831853 * uGlassHz * uTime) : 1.0;
  col += rv.env * shimmer * (uFill * uFillGain * flat_ * (m == 2 ? 0.5 : 1.0) + lineC * (mask * uMasonry * flat_) + lineC * rim * uRimGain * 0.35 * flat_);
  col += rv.front * uCore * uFront * (m == 0 ? 0.55 : 0.7) * (0.35 + 0.65 * mask + rim * 0.5);
  // the calf lights only itself: a faint warm pool while it sings
  float pool = smoothstep(uPoolR, 0.0, distance(vW, uDot));
  col += uDotRim * pool * pool * uPoolGain * uGlow * (0.4 + 0.6 * mask);
  gl_FragColor = vec4(col, 1.0);
}`;

export const LINE_VERT = /* glsl */ `
attribute vec2 corner; attribute vec3 iA; attribute vec3 iB; attribute float iMat;
uniform vec2 uRes; uniform float uDpr, uW, uWFar, uWFadeNear, uWFadeFar, uBias;
varying vec3 vW; varying float vAcross; varying float vLen; varying float vMat; varying float vHalf;
void main() {
  vec4 ca = projectionMatrix * viewMatrix * vec4(iA, 1.0), cb = projectionMatrix * viewMatrix * vec4(iB, 1.0);
  vec3 wa = iA, wb = iB; float e = 0.05;
  if (ca.w < e && cb.w < e) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (ca.w < e) { float t = (e - ca.w) / (cb.w - ca.w); ca = mix(ca, cb, t); wa = mix(iA, iB, t); }
  if (cb.w < e) { float t = (e - cb.w) / (ca.w - cb.w); cb = mix(cb, ca, t); wb = mix(iB, iA, t); }
  vec2 sa = ca.xy / ca.w * uRes * 0.5, sb = cb.xy / cb.w * uRes * 0.5;
  vec2 dir = sb - sa; float len = length(dir); dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float cd = 0.5 * (ca.w + cb.w);
  float wpx = mix(uW, uWFar, smoothstep(uWFadeNear, uWFadeFar, cd)) * uDpr;
  float half_ = wpx * 0.5 + 2.2 * uDpr;        // quad is wider than the line so the fragment shader can widen on the wavefront
  vec4 cl = mix(ca, cb, corner.x);
  vec2 off = nrm * corner.y * half_ + dir * (corner.x * 2.0 - 1.0) * half_;
  gl_Position = cl; gl_Position.xy += off / (uRes * 0.5) * cl.w; gl_Position.z -= uBias * cl.w;
  vW = mix(wa, wb, corner.x); vAcross = corner.y * half_; vLen = corner.x * length(wb - wa) + length(wa - iA); vMat = iMat; vHalf = wpx * 0.5;
}`;

export const LINE_FRAG = /* glsl */ `
precision highp float;
${REVEAL}
uniform vec3 uCore, uNear, uFar, uStone, uGlass, uBronze, uBronzeFar;
uniform float uDpr, uLineGain, uFront, uFrontPx, uGlassHz, uGlassDepth, uBronzeLinger, uDFNear, uDFFar, uDFMin;
varying vec3 vW; varying float vAcross; varying float vLen; varying float vMat; varying float vHalf;
void main() {
  int m = int(vMat + 0.5);
  float linger = m == 2 ? uBronzeLinger : 1.0;
  Rv rv = reveal(vW, linger);
  if (rv.env + rv.front < 0.002) discard;
  float hw = vHalf + rv.front * (uFrontPx - 1.5) * 0.5 * uDpr;
  float a = 1.0 - smoothstep(hw - 0.9 * uDpr, hw + 0.9 * uDpr, abs(vAcross));
  float core = exp(-pow(vAcross / (hw + 0.5 * uDpr), 2.0) * 1.6);
  a = max(a, core * 0.55);
  vec3 nearC = uStone, farC = uFar; float bright = 1.0;
  if (m == 1) {
    nearC = uGlass; farC = mix(uGlass, uFar, 0.35);
    float dash = smoothstep(0.30, 0.38, fract(vLen * 1.7)) * (1.0 - smoothstep(0.78, 0.86, fract(vLen * 1.7)));
    bright = (0.45 + 0.75 * dash) * (1.0 + uGlassDepth * sin(6.2831853 * uGlassHz * uTime));
    a *= 0.75;
  } else if (m == 2) { nearC = uBronze; farC = uBronzeFar; bright = 1.1; a = min(1.0, a * 1.15); }
  float cd = distance(vW, cameraPosition);
  float depthFade = mix(1.0, uDFMin, smoothstep(uDFNear, uDFFar, cd));
  vec3 lc = palMix(nearC, farC, rv.cool);
  vec3 col = lc * rv.env * bright + uCore * rv.front * uFront;
  gl_FragColor = vec4(col * a * uLineGain * depthFade, 1.0);
}`;

export const SNOW_VERT = /* glsl */ `
${REVEAL}
attribute vec4 aSeed;
uniform float uPx, uHeight, uFall, uWander, uGain; uniform vec3 uBox;
varying float vB;
void main() {
  vec3 p = aSeed.xyz * uBox;
  p.z -= uBox.z * 0.5;
  p.y = mod(p.y - uFall * uTime, uHeight);
  p.x += sin(uTime * 0.13 + aSeed.w * 40.0) * uWander * 2.0;
  p.z += cos(uTime * 0.11 + aSeed.w * 55.0) * uWander * 2.0;
  Rv rv = reveal(p, 1.0);
  float tw = 0.55 + 0.45 * sin(uTime * 2.6 + aSeed.w * 90.0);
  vB = (rv.env * 0.55 + rv.front * 0.9) * tw * uGain;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vB > 0.003 ? uPx : 0.0;
}`;
export const SNOW_FRAG = /* glsl */ `
precision highp float; uniform vec3 uCol; varying float vB;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.3, 1.0, d); gl_FragColor = vec4(uCol * vB * a, 1.0); }`;

export const DOT_VERT = /* glsl */ `
varying vec2 vUv;
uniform float uSize;
void main() {
  vUv = position.xy;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * uSize;
  gl_Position = projectionMatrix * c;
}`;
export const DOT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv; uniform vec3 uRim, uCoreC; uniform float uCoreR, uGlowR, uLevel, uFlick;
void main() {
  float r = length(vUv) ;       // vUv in [-1,1]*... scaled so r=1 at uSize
  float coreK = 1.0 - smoothstep(uCoreR * 0.6, uCoreR, r);
  float glow = exp(-r * r / (uGlowR * uGlowR) * 2.2);
  vec3 c = mix(uRim, uCoreC, coreK) * (coreK * 1.0 + glow * 0.55) * uLevel;
  c += uRim * uFlick * glow * 0.5;
  gl_FragColor = vec4(c, 1.0);
}`;

export const SHIMMER_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uGain, uLead; uniform vec4 uE[16];  // dirX, dirY (screen), return time, size
void main() {
  float r = length(vUv); if (r > 1.0) discard;
  vec2 u = vUv / max(r, 1e-4);
  float acc = 0.0;
  for (int i = 0; i < 16; i++) {
    float tr = uE[i].z; if (tr <= 0.0) continue;
    float p = (uTime - (tr - uLead)) / uLead;           // 0 -> 1 as the echo comes home
    if (p < 0.0 || p > 1.0) continue;
    float R = mix(0.95, 0.12, p);
    float line = exp(-pow((r - R) / 0.028, 2.0));
    float arc = pow(max(dot(u, uE[i].xy), 0.0), 2.0) * 0.85 + 0.15;
    acc += line * arc * (0.35 + 0.65 * uE[i].w) * sin(3.14159 * p);
  }
  gl_FragColor = vec4(vec3(0.75, 0.97, 1.0) * acc * uGain, 1.0);
}`;

export const FS_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const BRIGHT_FRAG = /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform float uThr; uniform vec2 uTexel;
void main(){ vec3 c = texture2D(tex, vUv + uTexel * vec2(-1.,-1.)).rgb + texture2D(tex, vUv + uTexel * vec2(1.,-1.)).rgb + texture2D(tex, vUv + uTexel * vec2(-1.,1.)).rgb + texture2D(tex, vUv + uTexel * vec2(1.,1.)).rgb; c *= 0.25;
  float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uThr, uThr + 0.35, l), 1.0); }`;
export const BLUR_FRAG = /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D tex; uniform vec2 uDir;
void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.2270; 
  c += (texture2D(tex, vUv + uDir * 1.3846).rgb + texture2D(tex, vUv - uDir * 1.3846).rgb) * 0.3162;
  c += (texture2D(tex, vUv + uDir * 3.2308).rgb + texture2D(tex, vUv - uDir * 3.2308).rgb) * 0.0703;
  gl_FragColor = vec4(c, 1.0); }`;
export const COMPOSE_FRAG = /* glsl */ `precision highp float; varying vec2 vUv; uniform sampler2D tex, bloom; uniform float uStrength;
void main(){ vec3 c = texture2D(tex, vUv).rgb + texture2D(bloom, vUv).rgb * uStrength; gl_FragColor = vec4(min(c, vec3(1.0)), 1.0); }`;
