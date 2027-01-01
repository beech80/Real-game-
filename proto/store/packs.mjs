// A claude.ai page holds at most 512 files. packs(dir): the pictures that are always used together (x_a, x_b, x_o .jpg) go into one tex/x.json,
// and a small script in the game's page hands them out when the game asks for tex/x_a.jpg. Nothing is loaded earlier than before. Returns how many files were saved.
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'; import { join } from 'node:path';
const shim = (names) => `<script>(()=>{const P=new Set(${JSON.stringify(names)}),C={},d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,enumerable:true,get(){return d.get.call(this)},set(v){const m=/^tex\\/(.+)_([abo])\\.jpg(\\?.*)?$/.exec(v);if(!m||!P.has(m[1])){this._w=0;return d.set.call(this,v)}
const n=m[1],t=this._w={};(C[n]||(C[n]=fetch('tex/'+n+'.json'+(m[3]||'')).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{setTimeout(()=>{delete C[n]},3000);return j},e=>{delete C[n];throw e}))).then(j=>{if(this._w===t)d.set.call(this,'data:image/jpeg;base64,'+j[m[2]])}).catch(()=>{if(this._w===t)this.dispatchEvent(new Event('error'))})}})})()</script>`;
export function packs(dir) {
  const t = join(dir, 'tex'), G = {}; let saved = 0; for (const f of readdirSync(t)) { const m = /^(.+)_([abo])\.jpg$/.exec(f); if (m) (G[m[1]] ||= {})[m[2]] = f; }
  const names = Object.keys(G).filter((n) => Object.keys(G[n]).length > 1); if (!names.length) return 0;
  for (const n of names) { const o = {}; for (const [k, f] of Object.entries(G[n])) { o[k] = readFileSync(join(t, f)).toString('base64'); rmSync(join(t, f)); saved++; } writeFileSync(join(t, n + '.json'), JSON.stringify(o)); saved--; }
  const p = join(dir, 'index.html'), h = readFileSync(p, 'utf8'), at = h.indexOf('<style'); if (at < 0) throw new Error(dir + ': no place for the picture script'); writeFileSync(p, h.slice(0, at) + shim(names) + '\n' + h.slice(at)); return saved;
}
