// Procedural textures for LIGHTWELL. Everything is generated in code at start-up (no image files, no downloads).
// Brick albedo / normal / roughness are tileable; the noise texture is a tileable fBm used by cloth tears, haze and grime.
import { DataTexture, CanvasTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType, SRGBColorSpace, NoColorSpace, Color } from 'three';

// integer hash -> [0,1)
const ih = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// tileable value noise on a lattice of period p
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const m = (v) => ((v % p) + p) % p;
  const a = ih(m(xi), m(yi), s), b = ih(m(xi + 1), m(yi), s), c = ih(m(xi), m(yi + 1), s), d = ih(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x, y, p, oct = 4, s = 1) { let v = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { v += a * vnoise(x, y, p, s + o * 17); n += a; x *= 2; y *= 2; p *= 2; a *= 0.5; } return v / n; }

function finish(tex, srgb, aniso) {
  tex.wrapS = tex.wrapT = RepeatWrapping; tex.generateMipmaps = true; tex.minFilter = LinearMipmapLinearFilter; tex.magFilter = LinearFilter;
  tex.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; tex.anisotropy = aniso; tex.needsUpdate = true; return tex;
}

// Brick wall set: running bond, per-brick colour/value variation, chipped edges, speckle, mortar recess, efflorescence.
export function brickSet(vw, aniso) {
  const N = vw.texSize, cols = 7, rows = 22, bw = N / cols, bh = N / rows, mort = Math.max(2, Math.round(N / 190));
  const alb = new Uint8Array(N * N * 4), hgt = new Float32Array(N * N), rgh = new Uint8Array(N * N * 4);
  const cB = new Color(vw.brick), cM = new Color(vw.mortar), tmp = new Color();
  const bHSL = {}; cB.getHSL(bHSL);
  for (let y = 0; y < N; y++) {
    const row = Math.floor(y / bh), ly = y - row * bh, off = (row % 2) * bw * 0.5;
    for (let x = 0; x < N; x++) {
      const xs = (x + off) % N, col = Math.floor(xs / bw), lx = xs - col * bw, id = (row * 31 + col) % 997;
      const r0 = ih(col, row, 3), r1 = ih(col, row, 5), r2 = ih(col, row, 9);
      const chip = (fbm(x / 6, y / 6, N / 6, 2, 7) - 0.5) * 3.2;     // ragged mortar edge
      const ex = Math.min(lx, bw - lx) + chip, ey = Math.min(ly, bh - ly) + chip * 0.6;
      const inMortar = ex < mort || ey < mort;
      const sp = fbm(x / 3, y / 3, N / 3, 2, 11), big = fbm(x / 64, y / 64, N / 64, 3, 13);
      const i = (y * N + x) * 4;
      let h, r;
      if (inMortar) {
        tmp.copy(cM).multiplyScalar(0.85 + sp * 0.3 + (big - 0.5) * 0.2);
        h = 0.18 + sp * 0.12; r = vw.roughMortar;
      } else {
        const burnt = r2 < 0.12 ? 0.62 : 1, pale = r2 > 0.93 ? 1.25 : 1;
        tmp.setHSL(bHSL.h + (r0 - 0.5) * 0.05, bHSL.s * (0.8 + r1 * 0.5), bHSL.l * (1 + (r0 - 0.5) * 2 * vw.brickVar) * burnt * pale);
        tmp.multiplyScalar(0.86 + sp * 0.26 + (big - 0.5) * 0.25);
        // efflorescence (pale salt bloom) near the bottom edge of some bricks
        const eff = r1 > 0.8 ? Math.max(0, 1 - ly / (bh * 0.8)) * 0.18 * fbm(x / 5, y / 2, N / 5, 2, 19) : 0;
        tmp.lerp(cM, eff);
        const bevel = Math.min(1, Math.min(ex - mort, ey - mort) / 3.5);
        h = 0.55 + 0.35 * Math.max(0, bevel) + (sp - 0.5) * 0.18 + (r0 - 0.5) * 0.08;
        r = vw.roughBrick - sp * 0.08;
      }
      alb[i] = Math.min(255, tmp.r * 255); alb[i + 1] = Math.min(255, tmp.g * 255); alb[i + 2] = Math.min(255, tmp.b * 255); alb[i + 3] = 255;
      hgt[y * N + x] = h; rgh[i] = 255; rgh[i + 1] = Math.round(Math.min(1, r) * 255); rgh[i + 2] = 0; rgh[i + 3] = 255;
      void id;
    }
  }
  // tileable normal map from the height field (wrapped Sobel)
  const nrm = new Uint8Array(N * N * 4), k = vw.normalStrength;
  const H = (x, y) => hgt[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * k, ny = dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4; nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const mk = (arr, srgb) => finish(new DataTexture(arr, N, N, RGBAFormat, UnsignedByteType), srgb, aniso);
  return { map: mk(alb, true), normalMap: mk(nrm, false), roughnessMap: mk(rgh, false) };
}

// Tileable fBm noise (R = fBm, G = fine fBm, B = ridged streaks, A = 255).
export function noiseTexture(N = 256) {
  const a = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, f = fbm(x / 32, y / 32, N / 32, 5, 1), g = fbm(x / 8, y / 8, N / 8, 3, 41), s = 1 - Math.abs(fbm(x / 16, y / 64, N / 16, 4, 77) * 2 - 1);
    a[i] = f * 255; a[i + 1] = g * 255; a[i + 2] = Math.pow(s, 3) * 255; a[i + 3] = 255;
  }
  return finish(new DataTexture(a, N, N, RGBAFormat, UnsignedByteType), false, 1);
}

// Canvas sprites
export function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
// muzzle star: a hot core plus 6 tapered spikes of uneven length
export function starTexture(size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), m = size / 2;
  g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(m, m, 0, m, m, m * 0.55); core.addColorStop(0, 'rgba(255,255,240,1)'); core.addColorStop(0.35, 'rgba(255,230,160,0.8)'); core.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = core; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.2, len = m * (i % 2 ? 0.62 : 0.98), w = m * 0.07;
    g.save(); g.translate(m, m); g.rotate(a);
    const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, 'rgba(255,245,210,0.95)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w); g.lineTo(len, 0); g.lineTo(0, w); g.closePath(); g.fill(); g.restore();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
