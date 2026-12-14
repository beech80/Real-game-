// Straight-down pinhole camera shared by input, aim assist, UI and the tests. Z-up metres in, CSS pixels out.
export function makeCamera(w, h, cfg) {
  const landscape = w > h, hx = cfg.well.sizeX / 2, hy = cfg.well.sizeY / 2, cz = cfg.camera.z;
  const occ = 1 - 2 * cfg.camera.margin;
  const right = landscape ? [0, 1, 0] : [1, 0, 0], up = landscape ? [-1, 0, 0] : [0, 1, 0];
  const eU = landscape ? hx : hy, eR = landscape ? hy : hx, aspect = w / h;
  const halfV = Math.max(eU / occ, eR / (occ * aspect));
  const tanH = halfV / cz, f = (h / 2) / tanH;
  const project = (x, y, z) => {
    const vd = cz - z;
    return { x: w / 2 + (f * (right[0] * x + right[1] * y)) / vd, y: h / 2 - (f * (up[0] * x + up[1] * y)) / vd, s: f / vd };
  };
  const ray = (sx, sy) => {
    const a = (sx - w / 2) / f, b = -(sy - h / 2) / f;
    let dx = right[0] * a + up[0] * b, dy = right[1] * a + up[1] * b, dz = -1;
    const n = Math.hypot(dx, dy, dz);
    return { o: [0, 0, cz], d: [dx / n, dy / n, dz / n] };
  };
  const atDepth = (sx, sy, vd) => {
    const a = ((sx - w / 2) / f) * vd, b = (-(sy - h / 2) / f) * vd;
    return [right[0] * a + up[0] * b, right[1] * a + up[1] * b, cz - vd];
  };
  // wall that sits at the bottom of the screen (the thumb wall)
  const thumbWall = landscape ? 'R' : 'S';
  const edgeOf = (wall) => {
    const v = { N: [0, 1], S: [0, -1], L: [-1, 0], R: [1, 0] }[wall];
    const sx = right[0] * v[0] + right[1] * v[1], sy = up[0] * v[0] + up[1] * v[1];
    return Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : (sy > 0 ? 'top' : 'bottom');
  };
  return { w, h, landscape, right, up, fovDeg: (2 * Math.atan(tanH) * 180) / Math.PI, tanH, f, project, ray, atDepth, thumbWall, edgeOf };
}
