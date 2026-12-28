// REAL — the picture after the 3D is drawn: soft contact shade (ambient occlusion, n8ao by N8python, CC0), glow, tone
// mapping and the colour grade. The shade is full on high/ultra, half size on medium, off on low, and it is the first
// thing to go when a device slows down. If a device can't do it, the older path (RenderPass) takes over.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { N8AOPass } from 'n8ao';

const phone = matchMedia('(pointer: coarse)').matches;
const smooth = THREE.MathUtils.smoothstep;

const GRADE = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / 640, 1 / 360) }, vibrance: { value: 0.22 }, contrast: { value: 0.16 }, vignette: { value: 0.26 }, warm: { value: 0.035 }, wet: { value: 0 },
    night: { value: 0 }, dusk: { value: 0 }, sharp: { value: phone ? 0.3 : 0.2 }, lift: { value: 0.012 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform float vibrance, contrast, vignette, warm, wet, night, dusk, sharp, lift; varying vec2 vUv;
    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
      {   // gentle sharpening by brightness only, held inside the neighbours' range so edges never ring
        float a = luma(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb), b = luma(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb);
        float d = luma(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb), e = luma(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb), m = luma(col);
        float s = clamp(m + (m - (a + b + d + e) * 0.25) * sharp * 2.0, min(m, min(min(a, b), min(d, e))), max(m, max(max(a, b), max(d, e))));
        col *= clamp((s + 0.02) / (m + 0.02), 0.8, 1.25);
      }
      float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
      col = clamp(mix(vec3(luma(col)), col, 1.0 + vibrance * (1.0 - sat)), 0.0, 1.0);   // vibrance: lift dull colours, leave bright ones
      col = mix(col, col * col * (3.0 - 2.0 * col), contrast);                      // filmic S-curve: more punch, black and white stay put
      float l = luma(col), sh = 1.0 - smoothstep(0.0, 0.55, l), hi = smoothstep(0.45, 1.0, l);
      col += warm * (vec3(0.8, 0.36, -0.2) * sh * (1.0 - night) + vec3(-0.25, 0.0, 0.3) * hi * (1.0 - dusk));   // day: warm shade, clean light
      col += dusk * (vec3(0.012, -0.004, 0.03) * sh + vec3(0.03, 0.01, -0.03) * hi);   // dusk: violet shade, gold light
      col += night * (vec3(-0.006, 0.006, 0.03) * sh + vec3(0.025, 0.012, -0.015) * hi);   // night: blue shade you can still see into, warm lamps
      col = col * (1.0 - lift) + lift;                                             // blacks keep a little detail
      col = mix(col, col * vec3(0.88, 0.92, 1.0), wet);                            // rainy days: cooler and a little darker
      vec2 q = vUv - 0.5; col *= 1.0 - vignette * smoothstep(0.35, 0.9, length(q * vec2(1.1, 1.0)));
      col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;   // hides colour bands in the sky
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export function setupPost(E) {
  // Half-float targets keep bloom smooth, but some mobile GPUs can't render to them: fall back to 8-bit.
  const r = E.renderer, ext = r.extensions, gl2 = r.capabilities.isWebGL2;
  const halfOK = E.halfOK = gl2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: gl2 ? 4 : 0 });
  const comp = E.composer = new EffectComposer(r, rt);
  comp.addPass(E.renderPass = new RenderPass(E.scene, E.camera));
  E.aoOK = !!(halfOK && ext.has('EXT_color_buffer_float')); E.aoOff = false; E.ao = null;
  comp.addPass(E.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.45, 2.2));
  comp.addPass(new OutputPass());
  comp.addPass(E.grade = new ShaderPass(GRADE));
  postQuality(E);
}

function makeAO(E) {
  const p = new N8AOPass(E.scene, E.camera, 4, 4), C = p.configuration;
  // See-through things (rain, light beams, outlines) never write depth here, so they cast no shade. The library's own
  // transparency mode would draw the whole scene twice more each frame; the shade is soft enough not to need it.
  p.autoDetectTransparency = false; C.transparencyAware = false;
  p.beautyRenderTarget.samples = 4;     // smooth edges: the scene and its depth are multisampled, then resolved
  C.gammaCorrection = false;            // OutputPass does tone mapping and colour space
  C.aoRadius = 1.5; C.distanceFalloff = 0.8; C.intensity = 2.8; C.color = new THREE.Color(0x14101f);   // metres; a cool dark, not pure black
  E.composer.insertPass(p, 0);
  return p;
}

/** choose the passes for the current quality level */
export function postQuality(E) {
  const q = E.quality, top = q === 'high' || q === 'ultra';
  E.bloom.enabled = E.halfOK && (top || (q === 'medium' && !phone));   // the glow costs a lot on phones
  E.grade.enabled = q !== 'low';
  if (E.aoOK && !E.aoOff && q !== 'low') {
    try {
      const p = E.ao || (E.ao = makeAO(E)), want = q === 'ultra' ? 'High' : top ? 'Medium' : 'Performance';
      if (p.configuration.halfRes !== !top) p.configuration.halfRes = !top;
      if (p._mode !== want) { p.setQualityMode(want); p._mode = want; }
    } catch (e) { console.warn('soft shade off', e); E.aoOK = false; dropAO(E); }
  } else dropAO(E);
  const use = !!E.ao;
  E.renderPass.enabled = !use;
  // with the shade on, only the scene's own target needs smoothing; the full-screen passes after it get lighter
  const s = use || !E.renderer.capabilities.isWebGL2 ? 0 : 4;
  // the scene is drawn into renderTarget2 (two swaps a frame bring it back there); renderTarget1 only holds a full-screen picture
  const c = E.composer; c.writeBuffer = c.renderTarget1; c.readBuffer = c.renderTarget2;
  for (const [t, n] of [[c.renderTarget1, 0], [c.renderTarget2, s]]) if (t.samples !== n) { t.samples = n; t.dispose(); }
}
function dropAO(E) {
  const p = E.ao; if (!p) return; E.ao = null; E.composer.removePass(p);
  for (const k of ['beautyRenderTarget', 'writeTargetInternal', 'readTargetInternal', 'accumulationRenderTarget', 'depthDownsampleTarget']) if (p[k]) { if (p[k].depthTexture) p[k].depthTexture.dispose(); p[k].dispose(); }
  if (p.depthMipAtlas && p.depthMipAtlas.releaseTarget) p.depthMipAtlas.releaseTarget();
}

/** the shade is the first thing to go on a slow device; true when there was something to turn off */
export function shedAO(E) { if (!E.ao) return false; E.aoOff = true; postQuality(E); return true; }

/** the look follows the time of day (called every frame; numbers only) */
export function renderPost(E) {
  const g = E.grade.uniforms, h = E.timeOfDay, t = E.composer;
  const night = Math.max(1 - smooth(h, 5, 6.6), smooth(h, 19, 20.6)), dusk = Math.max(smooth(h, 16.8, 18.4) * (1 - smooth(h, 19.2, 20.6)), smooth(h, 5.4, 6.4) * (1 - smooth(h, 6.8, 8.2)) * 0.7);
  g.night.value = night; g.dusk.value = dusk;
  g.contrast.value = 0.2 - night * 0.14; g.lift.value = 0.01 + night * 0.014; g.vibrance.value = 0.22 + dusk * 0.06;
  g.px.value.set(1 / (t._width * t._pixelRatio), 1 / (t._height * t._pixelRatio));
  if (!E.ao) { t.render(); return; }
  try { t.render(); }
  catch (e) { console.warn('soft shade off', e); E.aoOK = false; postQuality(E); t.render(); }
}
