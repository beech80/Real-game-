// The speed guard: a slow phone sheds effects, one held at 30 (Low Power Mode) keeps its picture, a loading pause changes nothing.
import fs from 'fs';
const src = fs.readFileSync(new URL('../src/engine.js', import.meta.url), 'utf8');
const i = src.indexOf('  adapt(dt) {'), j = src.indexOf('\n  }\n', i);
const make = new Function('shedAO', 'postQuality', `return new (class { ${src.slice(i, j + 4)} })()`);
let bad = 0; const ok = (n, c) => { console.log(c ? 'ok  ' : 'FAIL', n); if (!c) bad++; };
const phone = () => { const E = make((e) => { if (!e.ao) return false; e.aoOff = true; e.ao = null; return true; }, (e) => { e.ao = e.aoOff ? null : {}; });
  return Object.assign(E, { quality: 'medium', manualQuality: false, ao: {}, resScale: 1, resize() {}, setQuality(q) { this.quality = q; } }); };
const run = (E, fps, secs) => { for (let t = 0; t < secs; t += 1 / (typeof fps === 'function' ? fps(E) : fps)) E.adapt(1 / (typeof fps === 'function' ? fps(E) : fps)); };
let E = phone(); run(E, 60, 60); ok('fast phone: nothing changes', E.ao && E.resScale === 1 && E.quality === 'medium');
E = phone(); run(E, 30, 90); ok('held at 30: keeps shade and sharpness', E.ao && E.resScale === 1 && E.quality === 'medium');
E = phone(); run(E, 30, 60); run(E, 20, 90); ok('held at 30, then really slow: still steps down', !E.ao && E.quality === 'low');
E = phone(); run(E, (e) => (e.ao ? 30 : 45), 90); ok('slow because of the shade: shade goes, the rest stays', !E.ao && E.resScale === 1 && E.quality === 'medium');
E = phone(); run(E, 18, 120); ok('very slow: ends on low', E.quality === 'low');
E = phone(); for (let k = 0; k < 20; k++) { run(E, 60, 2); E.adapt(4); } ok('loading pauses: nothing changes', E.ao && E.resScale === 1);
console.log(bad ? 'ADAPT FAILED' : 'ADAPT PASSED'); process.exit(bad ? 1 : 0);
