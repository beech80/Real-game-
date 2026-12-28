// Browser smoke test with real touch events. node tests/smoke.mjs <assault|ffa|tdm> <portrait|land>
import { createServer } from 'node:http'; import { readFileSync, mkdirSync } from 'node:fs'; import { join, dirname, extname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const D = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const [mode = 'ffa', shape = 'portrait'] = process.argv.slice(2), [W, H] = shape === 'land' ? [844, 390] : [390, 844];
const srv = createServer((q, r) => { try { const p = q.url.split('?')[0], b = readFileSync(join(D, 'dist', p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), pg = await cx.newPage(), errs = []; let bad = 0;
pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|favicon|404/.test(m.text())) errs.push(m.text().slice(0, 300)); }); pg.on('pageerror', (e) => errs.push(e.message)); await pg.route(/googleapis|gstatic/, (r) => r.abort());
const ok = (c, n, x = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n, x); if (!c) bad++; };
const ev = (s) => pg.evaluate(s), snap = async (n) => { mkdirSync(join(D, 'tests/out'), { recursive: true }); await ev('__h.frame(1/60);__h.snap()'); await pg.screenshot({ path: join(D, `tests/out/s_${mode}_${shape}_${n}.png`) }); };
const run = (n, pre = '') => ev(`(()=>{const h=__h,R=h.G.render;h.G.render=h.G.skip;for(let i=0;i<${n};i++){${pre};h.frame(1/60);}h.G.render=R;})()`);
// visible controls must be on screen and not overlap each other
const layout = async (n, sel) => { const r = await ev(`(()=>{const o=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>{const r=e.getBoundingClientRect();return[e.id||e.textContent.slice(0,14),r.left,r.top,r.right,r.bottom]}).filter(r=>r[3]-r[1]>1);const f=[];o.forEach((a,i)=>{if(a[1]<-1||a[2]<-1||a[3]>innerWidth+1||a[4]>innerHeight+1)f.push('off '+a[0]);o.slice(i+1).forEach(c=>{if(a[1]<c[3]-1&&c[1]<a[3]-1&&a[2]<c[4]-1&&c[2]<a[4]-1)f.push(a[0]+' x '+c[0])})});return{n:o.length,f}})()`); ok(r.n > 1 && !r.f.length, 'layout ' + n, r.n + ' items ' + r.f.join(', ')); };
try {
  await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction('window.__h && __h.state === "title"', null, { timeout: 50000 }); await ev('window.__hold=true'); await run(30);
  await layout('title', '#title button'); await snap('title');
  ok(await ev('document.documentElement.classList.contains("easy")'), 'easy controls are on for a new player'); await pg.tap('#eas'); ok(!(await ev('document.documentElement.classList.contains("easy")')), 'and can be switched off'); // the rest checks the full controls; tests/easy.mjs covers the easy ones
  await pg.tap('#m-' + mode); ok(await ev('__h.S.mode') === mode, 'mode starts'); ok(await pg.isVisible('#gotit'), 'first run shows how to play'); await layout('howto', '#howto button, #howto h2, #howto p'); await snap('howto');
  await pg.tap('#gotit'); await run(150); ok(await ev('__h.S.t') > 1, 'clock runs');
  await layout('hud', '#radar,#s1,#s2,#pause,#b-boost,#b-lance,#b-roll,#hpw');
  const cdp = await cx.newCDPSession(pg), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }), mid = async (id) => { const r = await pg.locator('#' + id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await ev('__h.S.pilots[0].inv=999; __h.set({yaw:0,pitch:0})');
  // stick + look + boost with three fingers at once
  const L = [W * .2, H * .7], K = [W * .6, H * .45], B = await mid('b-boost'); const p0 = await ev('[...__h.S.pilots[0].p]');
  await touch('touchStart', [[...L, 1]]); await touch('touchMove', [[L[0], L[1] - 50, 1]]); ok(await ev('__h.I.my') > .8, 'stick pushes forward', await ev('__h.I.my')); await run(40);
  const p1 = await ev('[...__h.S.pilots[0].p]'); ok(Math.hypot(...p1.map((x, i) => x - p0[i])) > 3, 'pilot flies', Math.hypot(...p1.map((x, i) => x - p0[i])).toFixed(1) + ' m');
  const y0 = await ev('__h.S.pilots[0].yaw'); await touch('touchStart', [[L[0], L[1] - 50, 1], [...K, 2]]); await touch('touchMove', [[L[0], L[1] - 50, 1], [K[0] + 60, K[1], 2]]); await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))'); await run(6); ok(Math.abs(await ev('__h.S.pilots[0].yaw') - y0) > .1, 'second finger turns');
  await touch('touchStart', [[L[0], L[1] - 50, 1], [K[0] + 60, K[1], 2], [...B, 3]]); await run(10); ok(await ev('__h.S.pilots[0].boost'), 'boost button'); await snap('fly'); await touch('touchEnd', []); await run(3); ok(await ev('__h.I.my===0&&!__h.I.boost'), 'controls release');
  await run(60); const R = await mid('b-roll'); await touch('touchStart', [[...R, 4]]); await touch('touchEnd', []); let rolled = 0; for (let i = 0; i < 6; i++) { await run(1); rolled = Math.max(rolled, await ev('__h.S.pilots[0].roll')); } ok(rolled > 0, 'roll button');
  // aim at a live target: auto-fire, then lances
  const AIM = `const S=h.S,p=S.pilots[0]; let q=[...S.pilots.filter(q=>q.alive&&q.team!==0),...S.machines.filter(m=>m.type!=='mine')].filter(q=>S.world.clear([q.p[0]+4,q.p[1]+3,q.p[2]+22],q.p)).sort((a,b)=>Math.hypot(a.p[0]-p.p[0],a.p[1]-p.p[1],a.p[2]-p.p[2])-Math.hypot(b.p[0]-p.p[0],b.p[1]-p.p[1],b.p[2]-p.p[2]))[0]; if(q){p.p=[q.p[0]+4,q.p[1]+3,q.p[2]+22];p.v=[0,0,0];h.set({yaw:Math.atan2(4,22),pitch:-Math.atan2(3,22.4)}); q.hp=Math.max(q.hp,60);} if(p.firing)window.__f=1; p.heat=Math.min(p.heat,.9);`;
  await run(200); await run(90, AIM); ok(await ev('window.__f===1'), 'auto-fire on target'); await snap('fight');
  const C = await mid('b-lance'); await ev('__h.S.pilots[0].heat=.8;__h.S.pilots[0].stall=0'); await touch('touchStart', [[...C, 5]]); await run(50, AIM); const locks = await ev('__h.S.pilots[0].locks.length'); await touch('touchEnd', []); await run(3); ok(locks > 0 && await ev('__h.S.lances.length') > 0, 'hold and release fires lances', locks + ' locks');
  await pg.tap('#pause'); await run(5); const t0 = await ev('__h.S.t'); await run(10); ok(await ev('__h.S.t') === t0 && await pg.isVisible('#resume'), 'pause stops the clock'); await layout('pause', '#pausem button, #pausem input'); await snap('pause'); await pg.tap('#resume'); await run(5); ok(await ev('__h.S.t') > t0, 'resume');
  if (mode === 'assault') { await run(600, 'h.S.machines.forEach(m=>{m.hp=0}); if(h.S.choice)return'); await ev('(()=>{const S=__h.S;S.pilots[0].inv=999;})()');
    let c = false; for (let i = 0; i < 12 && !c; i++) { await run(120, `if(h.S.choice)continue; const S=h.S,p=S.pilots[0]; const m=S.machines[0]; if(m){m.hp=Math.min(m.hp,1);p.p=[m.p[0],m.p[1]+2,m.p[2]+9];p.v=[0,0,0];p.inv=9;p.heat=0;h.set({yaw:0,pitch:-.22});}`); c = await ev('!!__h.S.choice'); } ok(c, 'wave cleared offers upgrades', 'wave ' + await ev('__h.S.wave'));
    if (c) { await pg.waitForSelector('#cards.show', { timeout: 5000 }); await layout('cards', '#cardl button'); await snap('cards'); await pg.tap('#cardl button'); await run(5); ok(await ev('__h.S.upgrades.length') === 1 && !await ev('__h.S.choice'), 'upgrade applied'); } await run(60); await ev('__h.S.lives=1'); await run(3000, 'if(h.S.over)continue; const p=h.S.pilots[0]; p.inv=0; p.hp=Math.min(p.hp,1);'); }
  else await run(30, 'h.S.left=0');
  ok(await ev('!!__h.S.over'), 'match ends'); await pg.waitForSelector('#res.show', { timeout: 9000 }); await layout('results', '#res button, #rh, #rs, #rt'); await snap('results'); await pg.tap('#again'); await run(5); ok(await ev('__h.state==="play"&&!__h.S.over'), 'play again');
} catch (e) { ok(false, 'exception', e.message.slice(0, 400)); }
ok(!errs.length, 'no console errors', errs.slice(0, 3).join(' | ')); console.log(bad ? `${mode} ${shape}: ${bad} FAILED` : `${mode} ${shape}: all passed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
