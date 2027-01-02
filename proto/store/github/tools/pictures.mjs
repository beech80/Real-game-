// Makes a cover, icons and one picture for every game that came without them, from the game's own screen.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allGames, root } from './games.mjs';
import { makePlay } from './play.mjs';
import { serve, phone } from './browser.mjs';
const need = ['cover.jpg', 'icon-180.png', 'icon-192.png', 'icon-512.png'], todo = allGames().filter((g) => need.some((n) => !g.dir || !existsSync(join(g.dir, n))));
if (todo.length) {
  const br = await phone();
  for (const g of todo) {
    const dir = join(root, '.work/pic', g.id), out = join(root, '.work/pictures', g.id); makePlay(g, join(dir, 'play')); mkdirSync(out, { recursive: true }); const s = await serve(dir);
    const shot = async (width, height, tap) => { const cx = await br.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), pg = await cx.newPage(); pg.on('dialog', (d) => d.dismiss().catch(() => {})); await pg.goto(s.at + 'play/', { timeout: 60000 }); await pg.waitForTimeout(6000); if (tap) { await pg.touchscreen.tap(width / 2, height / 2); await pg.waitForTimeout(4000); } const b = await pg.screenshot({ type: 'jpeg', quality: 86, timeout: 60000 }); await cx.close(); return b; };
    const cover = await shot(1280, 720), one = await shot(1280, 720, true); writeFileSync(join(out, 'cover.jpg'), cover); writeFileSync(join(out, 'shot1.jpg'), one);
    const pg = await br.newPage({ viewport: { width: 512, height: 512 } }); for (const n of [180, 192, 512]) { await pg.setViewportSize({ width: n, height: n }); await pg.setContent(`<body style="margin:0;background:url(data:image/jpeg;base64,${cover.toString('base64')}) center/cover"></body>`); writeFileSync(join(out, `icon-${n}.png`), await pg.screenshot()); } await pg.close();
    s.close(); console.log('pictures made for', g.title);
  } await br.close();
} else console.log('every game has its pictures');
