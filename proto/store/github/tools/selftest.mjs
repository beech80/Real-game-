// Does the check catch bad games and let good ones through? Uses temporary files in drop/ and removes them again.
import { writeFileSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { root } from './games.mjs';
const page = (t, body, head = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title>${head}</head><body style="margin:0;background:linear-gradient(#123,#e84)">${body}</body></html>`;
const cases = {
  'zz-good': [true, page('Zz Good', `<script type="module">import * as T from 'three';import{OrbitControls}from'three/addons/controls/OrbitControls.js';const r=new T.WebGLRenderer();r.setSize(innerWidth,innerHeight);document.body.append(r.domElement);const s=new T.Scene(),c=new T.PerspectiveCamera(60,innerWidth/innerHeight,.1,50);c.position.z=3;s.background=new T.Color('#357');s.add(new T.Mesh(new T.TorusKnotGeometry(),new T.MeshNormalMaterial()));new OrbitControls(c,r.domElement);r.setAnimationLoop(()=>r.render(s,c))</script>`, `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>`)],
  'zz-error': [/error/, page('Zz Error', '<h1>Hi</h1><script>setTimeout(()=>nothing.here(),500)</script>')],
  'zz-blank': [/stays empty/, page('Zz Blank', '<div style="position:fixed;inset:0;background:#000"></div>')],
  'zz-calls': [/another site/, page('Zz Calls', '<h1>Hi</h1><script>fetch("https://example.com/track?x=1").catch(()=>{})</script>')],
  'zz-asks': [/password/, page('Zz Asks', '<h1>Hi</h1><input type="password">')],
  'zz-notitle': [/no "title"/, '<!DOCTYPE html><html><body>Hi</body></html>'],
};
let failed = 0;
for (const [n, [want, html]] of Object.entries(cases)) { const f = join(root, 'drop', n + '.html'); let code = 0; writeFileSync(f, html);
  try { execFileSync('node', ['tools/check.mjs', n], { cwd: root, stdio: 'pipe' }); } catch (e) { code = e.status; } finally { rmSync(f); }
  const rep = readFileSync(join(root, '.work/report.md'), 'utf8'), ok = want === true ? code === 0 : code === 1 && want.test(rep); if (!ok) { failed++; console.log(rep); } console.log(ok ? 'ok    ' : 'FAILED', n); }
process.exit(failed ? 1 : 0);
