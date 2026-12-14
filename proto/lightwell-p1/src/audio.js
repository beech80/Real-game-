// Procedural WebAudio for LIGHTWELL. Context is created/resumed only from a user gesture (first tap).
import { ThudLimiter } from './feel.js';

export function createAudio(cfg, flags) {
  const A = { ctx: null, muted: !!flags.mute, thudLog: [], voices: [], ready: false };
  const limiter = new ThudLimiter(cfg.audio.thudsPerSecond);
  let master, noiseBuf, ambient = null, lastGroan = 0;
  const db = (x) => Math.pow(10, x / 20);

  A.unlock = () => {
    if (A.muted) return;
    try {
      if (!A.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ctx = (A.ctx = new AC({ latencyHint: 'interactive' }));
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6;
        master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 2147483648) - 1; }
        A.ready = true; startAmbient();
      }
      if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    } catch (e) { /* audio is optional */ }
  };
  A.suspend = () => { try { A.ctx && A.ctx.state === 'running' && A.ctx.suspend(); } catch (e) {} };
  A.resume = () => { try { A.ctx && A.ctx.state !== 'running' && A.ctx.resume().catch(() => {}); } catch (e) {} };
  A.state = () => (A.ctx ? A.ctx.state : null);
  A.latency = () => (A.ctx ? { baseLatency: A.ctx.baseLatency ?? null, outputLatency: A.ctx.outputLatency ?? null } : null);

  const ok = () => A.ctx && A.ctx.state === 'running' && !A.muted;
  const reg = (stopFn, endAt) => {
    A.voices.push({ stopFn, endAt });
    const now = A.ctx.currentTime; A.voices = A.voices.filter((v) => v.endAt > now);
    while (A.voices.length > cfg.audio.maxVoices) { try { A.voices.shift().stopFn(); } catch (e) {} }
  };
  const out = (pan) => {
    const g = A.ctx.createGain();
    if (pan !== undefined && A.ctx.createStereoPanner) { const p = A.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master);
    return g;
  };
  function osc(type, f0, f1, t, dur, peak, pan, att = 0.002) {
    const o = A.ctx.createOscillator(), g = out(pan);
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.02); reg(() => o.stop(), t + dur);
  }
  function noise(t, dur, type, f0, f1, q, peak, pan, att = 0.001) {
    const s = A.ctx.createBufferSource(), f = A.ctx.createBiquadFilter(), g = out(pan);
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); reg(() => s.stop(), t + dur);
  }
  const jit = () => 1 + (Math.random() - 0.5) * 0.1;

  A.gunshot = () => { if (!ok()) return; const t = A.ctx.currentTime, j = jit();
    noise(t, 0.12, 'bandpass', 1800 * j, 1800 * j, 0.8, 0.9); osc('sine', 110 * j, 45, t, 0.08, 0.8);
    noise(t, 0.25, 'lowpass', 600, 600, 0.7, db(-18) * 2.2); };
  A.bodyHit = () => { if (ok()) osc('triangle', 1600, 1600, A.ctx.currentTime, 0.03, 0.35); };
  A.headHit = () => { if (!ok()) return; const t = A.ctx.currentTime; osc('square', 2600, 2600, t, 0.035, 0.18); osc('sine', 3900, 3900, t, 0.06, 0.3); };
  A.kill = () => { if (ok()) osc('sine', 180, 90, A.ctx.currentTime, 0.07, 0.7); };
  const pent = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  A.chainLink = (link, pan) => { if (!ok()) return; const i = link - 1, f = pent[i % 6] * (i >= 6 ? 2 : 1), t = A.ctx.currentTime;
    osc('sine', f, f, t, 0.15, 0.3, pan); osc('triangle', f, f, t, 0.15, 0.15, pan); };
  A.whoosh = (pan) => { if (ok()) noise(A.ctx.currentTime, 1.2, 'bandpass', 1200, 300, 1.2, 0.25, pan, 0.08); };
  // honest delayed thud: scheduled `delay` seconds from now. Logged for the acceptance test.
  A.thud = (delay, arrival, id) => {
    if (!A.ctx) return;
    if (!limiter.accept(arrival)) { A.thudLog.push({ id, delay, dropped: true }); return; }
    const now = A.ctx.currentTime, when = now + delay;
    A.thudLog.push({ id, delay, scheduledDelay: when - now, when, dropped: false });
    if (A.thudLog.length > 400) A.thudLog.shift();
    if (!ok()) return;
    osc('sine', 70, 40, when, 0.2, 0.7, 0, 0.004); noise(when, 0.2, 'lowpass', 300, 300, 0.7, db(-20) * 2, 0, 0.004);
  };
  A.screech = () => { if (!ok()) return; const t = A.ctx.currentTime, c = A.ctx.createOscillator(), m = A.ctx.createOscillator(), mg = A.ctx.createGain(), g = out(0);
    c.frequency.value = 900; m.frequency.value = 37; mg.gain.value = 400; m.connect(mg); mg.connect(c.frequency); c.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    c.start(t); m.start(t); c.stop(t + 0.42); m.stop(t + 0.42); reg(() => { c.stop(); m.stop(); }, t + 0.4); };
  let grabNodes = null;
  A.grabStart = () => { if (!ok()) return; const t = A.ctx.currentTime;
    osc('sine', 300, 600, t, 1.0, 0.25, 0, 0.05);
    for (const dt of [0, 0.25, 0.8, 1.05]) osc('sine', 55, 40, t + dt, 0.15, 0.9, 0, 0.005); grabNodes = t; };
  A.reload = () => { if (!ok()) return; const t = A.ctx.currentTime; noise(t, 0.008, 'highpass', 3000, 3000, 0.7, 0.5); noise(t + 0.75, 0.008, 'highpass', 3000, 3000, 0.7, 0.5); };
  A.dry = () => { if (ok()) noise(A.ctx.currentTime, 0.008, 'highpass', 3000, 3000, 0.7, 0.35); };
  A.lifeLost = () => { if (!ok()) return; const t = A.ctx.currentTime; osc('sine', 80, 35, t, 0.7, 1.0, 0, 0.005); osc('sawtooth', 120, 60, t + 0.1, 0.6, 0.25); };
  A.groan = (pan, near) => { if (!ok()) return; const t = A.ctx.currentTime, o = A.ctx.createOscillator(), g = out(pan), v = A.ctx.createOscillator(), vg = A.ctx.createGain();
    const f1 = A.ctx.createBiquadFilter(), f2 = A.ctx.createBiquadFilter(), f = 95 + Math.random() * 45;
    o.type = 'sawtooth'; o.frequency.value = f; v.frequency.value = 5; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency);
    f1.type = 'bandpass'; f1.frequency.value = 500; f1.Q.value = 4; f2.type = 'bandpass'; f2.frequency.value = 1100; f2.Q.value = 4;
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g);
    const pk = 0.12 * near; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.start(t); v.start(t); o.stop(t + 1); v.stop(t + 1); reg(() => { o.stop(); v.stop(); }, t + 0.9); };
  A.maybeGroan = (nowSec, zombies, cam) => {
    if (!ok() || nowSec - lastGroan < 2 + Math.random() * 3) return; lastGroan = nowSec;
    const live = zombies.filter((z) => z.state === 'climb'); if (!live.length) return;
    const z = live[Math.floor(Math.random() * live.length)], p = cam.project(z.x, z.y, -z.depth);
    A.groan((p.x / cam.w) * 2 - 1, Math.max(0.1, Math.min(1, 12 / (z.depth + 6))));
  };
  function startAmbient() {
    const ctx = A.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = db(-30);
    lfo.frequency.value = 0.15; lg.gain.value = db(-30) * 0.5; lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(master);
    const d = ctx.createOscillator(), dg = ctx.createGain(); d.frequency.value = 55; dg.gain.value = db(-34); d.connect(dg); dg.connect(master);
    s.start(); lfo.start(); d.start(); ambient = { s, d, lfo };
  }
  return A;
}
