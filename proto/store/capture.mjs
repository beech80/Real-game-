// Clean in-game pictures for the store:  node store/capture.mjs <game> <name> <w> <h> "<js run in the page>"   -> store/art/<game>-<name>.jpg
// Real frames of the real game: only the buttons and words on top are hidden.
import { open } from '../kit/tests/page.mjs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), [game, name, w = 960, h = 540, js = ''] = process.argv.slice(2);
const p = await open(join(here, '..', game), { w: +w, h: +h });
try { await p.pg.evaluate(`(async()=>{const h=window.__h;${js};for(let i=0;i<3;i++)await new Promise(r=>setTimeout(r,30));h.snap&&h.snap();})()`); } catch (e) { p.errs.push(e.message.split('\n')[0]); }
if (!/keep/.test(name)) await p.pg.addStyleTag({ content: 'body *{visibility:hidden!important}canvas{visibility:visible!important}' }); await p.pg.waitForTimeout(60);
await p.pg.screenshot({ path: join(here, 'art', `${game}-${name}.jpg`), type: 'jpeg', quality: 90 }); console.log(game, name, p.errs.join(' | ').slice(0, 300) || 'ok'); await p.close();
