// Falling water: two loose skins per stream, see-through where it is thin, white where it tears, brighter against the light.
import { T } from '../../kit/src/gfx.js'; import { COMMON } from '../../kit/src/glsl.js'; import { FOG } from './look.js';
const VS = `attribute vec4 aux; varying vec3 vW; varying vec3 vN; varying vec3 vA; ${COMMON}
void main(){ float k = aux.w, r = aux.y; vec3 w = position; float a = textureLod(tNz, vec2(r * 2. + k * .3, aux.x * .06), 0.).r, b = textureLod(tNz, vec2(r * 5. + .4, aux.x * .17 + k), 0.).r; w += normal * ((a - .5) * .75 + (b - .5) * .30) * aux.z; vW = w; vN = normal; vA = vec3(aux.xy, k); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
// tells the lens how far away the water is, and changes nothing else
export const waterDepth = (G) => new T.ShaderMaterial({ uniforms: G.U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor, vertexShader: VS, fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec3 vA; uniform vec3 uK; void main(){ float d = length(uK - vW); if(vA.z > .5 || abs(dot(normalize(vN), uK - vW)) < d * .25) discard; gl_FragColor = vec4(0., 0., 0., d); }` });
export function waterMat(G, U) { return new T.ShaderMaterial({ uniforms: G.U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  vertexShader: VS,
  fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec3 vA; ${COMMON} ${FOG}
void main(){ vec3 V = uK - vW; float dist = length(V); V /= dist; vec3 N = normalize(vN); if(dot(N, V) < .0) discard; float l = vA.x, r = vA.y + (nz2(vec2(vA.y * 3., l * .22)) - .5) * .16 + (nz2(vec2(vA.y * 9., l * .7 + 3.)) - .5) * .05, veil = step(.5, vA.z), nr = smoothstep(60., 12., dist);
  float s1 = nz2(vec2(r * 2., l * .030 + vA.z * .37)), s2 = nz2(vec2(r * 6. + .3, l * .11 + .2)), s3 = nz2(vec2(r * 19., l * .42)), s4 = nz2(vec2(r * 4., l * .85)), s5 = nz2(vec2(r * 11., l * 1.9 + s1)); // long threads, and knots that ride down them
  float th = s1 * .26 + s2 * .26 + mix(.5, s3, nr) * .22 + s4 * .16 + s5 * .10, foam = smoothstep(.30, .55, th + (s4 - .5) * .22), nv = dot(N, V), edge = smoothstep(.0, .80, nv + (s2 - .5) * .7 + (s5 - .5) * .7);
  float hx = nz2(vec2(r * 6. + .33, l * .11 + .2)) - s2; N = normalize(N + cross(N, vec3(uG0.xyz)) * hx * 5.);
  float a = mix(mix(.34, .95, foam), foam * .85 * smoothstep(.40, .58, s4 * .5 + s1 * .5), veil) * edge; if(a < .02) discard;
  float back = pow(max(dot(-V, uS), 0.), 3.), wrap = .45 + .55 * max(dot(N, uS), 0.); vec3 irr = shIrr(N) * .75 + shIrr(-N) * .25;
  vec3 white = vec3(.86, .92, .95) * (irr + uSun * (.34 * wrap + .55 * back)); float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.); vec3 deep = vec3(.05, .15, .17) * (irr + uSun * (.10 + .5 * back)) + skyLod(reflect(-V, N), 2.) * fr;
  vec3 h = normalize(uS + V); float sp = pow(max(dot(N, h), 0.), 90.) * (.3 + s3 * 1.2); vec3 c = mix(deep, white, foam) + uSun * sp * .8; c = fog(c, vW, -V, dist); gl_FragColor = vec4(min(c, vec3(12.)) * a, a); }` }); }
