// Shared GLSL snippets and the global fog override.
import { ShaderChunk, Color } from 'three';

// Float-only hash (Dave Hoskins "hash without sine" style, written here); safe at mediump-ish ranges.
export const GLSL_HASH = 'float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }';

// Window light modulation, identical in the wall spill and the window interior so they always agree.
// typ 0 dark, 1 lit, 2 TV. TV changes at most once per second (smoothly); failing tubes dip at most 3 times a second.
export const GLSL_FLICK = (frac) => `float flick(float seed, float t, float typ) {
  if (typ > 1.5) { float k = floor(t) + seed * 97.0; float a = h11(k), b = h11(k + 1.0); return 0.45 + 0.55 * mix(a, b, smoothstep(0.0, 0.3, fract(t))); }
  if (typ > 0.5 && seed < ${frac.toFixed(4)}) { float n = h11(floor(t * 3.0) + seed * 131.0); return n > 0.7 ? 0.3 : 1.0; }
  return 1.0;
}`;

let fogConsts = null;
// Depth-tinted exponential fog: cool plum near the rim, glowing rot-orange deep in the well. Applied in linear HDR,
// before the tone map, in every built-in material (via the opaque chunk) and in the custom shaders (applyFog).
export function installFog(vis) {
  const d = new Color(vis.fog.deep);
  fogConsts = `vec3(${d.r.toFixed(5)}, ${d.g.toFixed(5)}, ${d.b.toFixed(5)})`;
  const s = vis.fog.deepStart.toFixed(2), e = vis.fog.deepEnd.toFixed(2);
  ShaderChunk.fog_fragment = '';
  ShaderChunk.opaque_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float lwFog = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float lwFog = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  outgoingLight = mix( outgoingLight, mix( fogColor, ${fogConsts}, smoothstep( ${s}, ${e}, vFogDepth ) ), lwFog );
#endif
` + ShaderChunk.opaque_fragment;
}
export const fogGLSL = (vis) => {
  const d = new Color(vis.fog.deep);
  return `uniform vec3 uFogColor; uniform float uFogDensity;
  vec3 applyFog(vec3 c, float fd) { float f = 1.0 - exp(-uFogDensity * uFogDensity * fd * fd);
    vec3 fc = mix(uFogColor, vec3(${d.r.toFixed(5)}, ${d.g.toFixed(5)}, ${d.b.toFixed(5)}), smoothstep(${vis.fog.deepStart.toFixed(2)}, ${vis.fog.deepEnd.toFixed(2)}, fd));
    return mix(c, fc, f); }`;
};
