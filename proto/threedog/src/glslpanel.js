// Runs a studio GLSL ES 3.00 shader exactly as generated (shaders/<effect>/generated/<effect>.web.frag) in an
// offscreen WebGL2 context, and exposes the result as a texture. ThreeDog renders with WebGPU/TSL, which cannot
// take GLSL, so this keeps one shader source for the web without hand-porting to TSL (see docs/adr/0009).
import { THREE } from 'threedog';

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

export class GlslPanel {
  constructor(src, w, h) {
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h;
    const gl = this.gl = this.canvas.getContext('webgl2', { preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is required for GLSL panels');
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('GLSL compile: ' + gl.getShaderInfoLog(o)); return o; };
    const prog = this.prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, src.frag));
    gl.bindAttribLocation(prog, 0, 'p'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('GLSL link: ' + gl.getProgramInfoLog(prog));
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.uniforms = src.uniforms;
    // copy pixels into a DataTexture: three's WebGPU renderer (and its WebGL2 fallback) cannot sample a canvas
    // that belongs to another GL context reliably, so CanvasTexture rendered black in tests
    this.pixels = new Uint8Array(w * h * 4);
    this.texture = new THREE.DataTexture(this.pixels, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    this.compiled = true;
  }
  render(t, open = 0) {
    const gl = this.gl; gl.useProgram(this.prog); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform1f(gl.getUniformLocation(this.prog, 'uTime'), t);
    for (const [name, u] of Object.entries(this.uniforms)) {
      const loc = gl.getUniformLocation(this.prog, name);
      const v = name === 'uOpen' ? [open] : u.default;
      if (v.length === 1) gl.uniform1f(loc, v[0]); else if (v.length === 3) gl.uniform3fv(loc, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, this.canvas.width, this.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, this.pixels);
    this.texture.needsUpdate = true;
  }
}
