// Aim assist: only picks a target when the raw ray missed. Distances in CSS px.
export function pickAssist(zombies, cam, px, py, gun, zcfg) {
  let bestHead = null, best = null;
  for (const z of zombies) {
    if (z.state !== 'climb' && z.state !== 'grab') continue;
    const t = zcfg[z.type], hr = t.headR;
    const hc = [z.x, z.y, -(z.depth + hr)], hp = cam.project(hc[0], hc[1], hc[2]);
    const dh = Math.max(0, Math.hypot(px - hp.x, py - hp.y) - hr * hp.s);
    const cand = { zombie: z, part: 'head', dist: dh, point: hc, depth: z.depth };
    if (dh <= gun.assistHeadPx && (!bestHead || dh < bestHead.dist || (dh === bestHead.dist && z.depth < bestHead.depth))) bestHead = cand;
    if (dh <= gun.assistPx && (!best || dh < best.dist || (dh === best.dist && z.depth < best.depth))) best = cand;
    const top = [z.x, z.y, -(z.depth - zcfg.handsUp)], bot = [z.x, z.y, -(z.depth + t.height)];
    const a = cam.project(top[0], top[1], top[2]), b = cam.project(bot[0], bot[1], bot[2]);
    const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
    let u = L2 > 1e-9 ? ((px - a.x) * vx + (py - a.y) * vy) / L2 : 0; u = Math.min(1, Math.max(0, u));
    const db = Math.max(0, Math.hypot(px - (a.x + vx * u), py - (a.y + vy * u)) - (t.width / 2) * ((a.s + b.s) / 2));
    if (db <= gun.assistPx) {
      const pt = [top[0], top[1], top[2] + (bot[2] - top[2]) * u];
      if (!best || db < best.dist || (db === best.dist && z.depth < best.depth)) best = { zombie: z, part: 'body', dist: db, point: pt, depth: z.depth };
    }
  }
  const pick = bestHead || best;
  return pick ? { zombie: pick.zombie, part: pick.part, point: pick.point } : null;
}
