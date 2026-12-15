// LIGHTWELL post: HDR scene target -> soft-threshold prefilter -> two-level separable Gaussian bloom -> one composite pass
// (bloom + flash + film grain + vignette + ACES + sRGB + dither). 7 full-screen-triangle passes, all at reduced size except
// the composite. The grade maths is the single-source shader shaders/lightwell_grade/lightwell_grade.glsl (GLSL Studies, MIT).
import { WebGLRenderTarget, HalfFloatType, UnsignedByteType, LinearFilter, RGBAFormat, Scene, OrthographicCamera, Mesh, BufferGeometry, Float32BufferAttribute, ShaderMaterial, Vector2, Color } from 'three';
import gradeSrc from '../../../../shaders/lightwell_grade/lightwell_grade.glsl';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// strip the calibration-card entry point; keep the grade functions
const GRADE = gradeSrc.split('\n').filter((l) => !l.startsWith('//')).join('\n').replace(/vec3 effect\([\s\S]*$/, '');

export function createPost(renderer, vis) {
  const VP = vis.post;
  const gl = renderer.getContext();
  const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const type = hdr ? HalfFloatType : UnsignedByteType;
  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  const mkRT = (samples = 0, depth = false) => new WebGLRenderTarget(4, 4, { type, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: depth, stencilBuffer: false, samples: isWebGL2 ? samples : 0 });
  const rtScene = mkRT(vis.quality.msaaSamples, true), a1 = mkRT(), b1 = mkRT(), a2 = mkRT(), b2 = mkRT();
  const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geo.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new Mesh(geo); quad.frustumCulled = false; scene.add(quad);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };

  const prefilter = new ShaderMaterial({
    uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThr: { value: VP.bloomThreshold }, uKnee: { value: VP.bloomKnee } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; uniform float uKnee; varying vec2 vUv;
      vec3 pf(vec3 c){ float br = max(c.r, max(c.g, c.b)); float rq = clamp(br - uThr + uKnee, 0.0, 2.0 * uKnee); rq = rq * rq / (4.0 * uKnee + 1e-4);
        float w = max(rq, br - uThr) / max(br, 1e-4); return c * w / (1.0 + br * 0.25); }
      void main(){ vec2 o = uTexel;
        vec3 c = pf(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) + pf(texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb) + pf(texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb) + pf(texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb);
        gl_FragColor = vec4(c * 0.25, 1.0); }`,
  });
  const blur = new ShaderMaterial({
    uniforms: { tSrc: { value: null }, uDir: { value: new Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;
        c += (texture2D(tSrc, vUv + uDir * 1.3846153846).rgb + texture2D(tSrc, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
        c += (texture2D(tSrc, vUv + uDir * 3.2307692308).rgb + texture2D(tSrc, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const down = new ShaderMaterial({
    uniforms: { tSrc: { value: null }, uTexel: { value: new Vector2() } }, vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv; void main(){ vec2 o = uTexel;
      gl_FragColor = vec4((texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * 0.25, 1.0); }`,
  });
  const comp = new ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, uB1: { value: VP.bloomStrength }, uB2: { value: VP.bloomWideStrength },
      uExposure: { value: VP.exposure / 0.6 }, uGrain: { value: VP.grain }, uFocal: { value: VP.vignetteFocal }, uVig: { value: VP.vignetteStrength },
      uAspect: { value: 1 }, uFrame: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new Color(VP.flashColor) }, uRes: { value: new Vector2() },
    },
    vertexShader: VERT, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D tScene; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uB1; uniform float uB2; uniform float uExposure; uniform float uGrain; uniform float uFocal; uniform float uVig;
      uniform float uAspect; uniform float uFrame; uniform float uFlash; uniform vec3 uFlashCol; uniform vec2 uRes; varying vec2 vUv;
      ${GRADE}
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb + texture2D(tB1, vUv).rgb * uB1 + texture2D(tB2, vUv).rgb * uB2;
        c = c * (1.0 + uFlash) + uFlashCol * uFlash * 0.35;
        vec2 v = (vUv - 0.5) * vec2(uAspect, 1.0) * 1.2;
        gl_FragColor = vec4(grade(c, vUv * uRes, uFrame, v, uExposure, uGrain, uFocal, uVig), 1.0);
      }`,
  });

  const P = { rtScene, hdr, samples: rtScene.samples };
  // s = internal render scale (dynamic resolution step before the low tier); the composite always writes full resolution
  P.setSize = (w, h, s = 1) => {
    rtScene.setSize(Math.max(4, Math.round(w * s)), Math.max(4, Math.round(h * s)));
    const r = vis.post.bloomRes, w1 = Math.max(4, Math.round(w * r)), h1 = Math.max(4, Math.round(h * r));
    a1.setSize(w1, h1); b1.setSize(w1, h1); a2.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1)); b2.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1));
    comp.uniforms.uAspect.value = w / h; comp.uniforms.uRes.value.set(w, h);
  };
  P.setGrain = (g) => { comp.uniforms.uGrain.value = g; };
  // returns the number of post passes drawn
  P.render = (flash, frame) => {
    prefilter.uniforms.tSrc.value = rtScene.texture; prefilter.uniforms.uTexel.value.set(1 / rtScene.width, 1 / rtScene.height); pass(prefilter, a1);
    blur.uniforms.tSrc.value = a1.texture; blur.uniforms.uDir.value.set(1 / a1.width, 0); pass(blur, b1);
    blur.uniforms.tSrc.value = b1.texture; blur.uniforms.uDir.value.set(0, 1 / a1.height); pass(blur, a1);
    down.uniforms.tSrc.value = a1.texture; down.uniforms.uTexel.value.set(0.5 / a1.width, 0.5 / a1.height); pass(down, a2);
    blur.uniforms.tSrc.value = a2.texture; blur.uniforms.uDir.value.set(1.5 / a2.width, 0); pass(blur, b2);
    blur.uniforms.tSrc.value = b2.texture; blur.uniforms.uDir.value.set(0, 1.5 / a2.height); pass(blur, a2);
    comp.uniforms.tScene.value = rtScene.texture; comp.uniforms.tB1.value = a1.texture; comp.uniforms.tB2.value = a2.texture;
    comp.uniforms.uFlash.value = flash; comp.uniforms.uFrame.value = frame % 1024;
    pass(comp, null);
    return 7;
  };
  return P;
}
