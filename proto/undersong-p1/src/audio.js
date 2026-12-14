// Web Audio for P1. Created only inside the first user gesture. Every echo is scheduled at pulseTime + 2d/c.
export function createAudio(cfg) {
  let ctx = null, master, duck, noiseBuf;
  const A = cfg.audio;
  const api = {
    get available() { return !!ctx; },
    get state() { return ctx ? ctx.state : 'none'; },
    now() { return ctx ? ctx.currentTime : null; },
    latency() { return ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0; },
    info() { return ctx ? { state: ctx.state, sampleRate: ctx.sampleRate, baseLatency: ctx.baseLatency, outputLatency: ctx.outputLatency } : null; },
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC({ latencyHint: 'interactive' });
        const comp = ctx.createDynamicsCompressor();
        master = ctx.createGain(); master.gain.value = A.masterGain;
        duck = ctx.createGain(); duck.gain.value = 1;
        duck.connect(master); master.connect(comp); comp.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; }
        ctx.resume().catch(() => {});
      } catch (e) { ctx = null; }
    },
    noteFreq(xNorm, yNorm) {
      const n = Math.min(9, Math.floor(xNorm * 5) + (yNorm < 0.5 ? 5 : 0));
      return A.rootHz * Math.pow(2, (A.scale[n % 5] + 12 * Math.floor(n / 5)) / 12) / 2 * (n >= 5 ? 1 : 1);
    },
    // sung "oo": sine + soft formant + breath of noise; holds until release()
    startNote(f) {
      if (!ctx) return null;
      const t = ctx.currentTime, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 0.8;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(A.noteGain, t + 0.03);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.frequency.value = f; o2.frequency.value = f * 2; o2.type = 'triangle'; g2.gain.value = 0.22;
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.setValueAtTime(0, t + 0.5); depth.gain.linearRampToValueAtTime(f * 0.012, t + 1.3);
      lfo.connect(depth); depth.connect(o1.frequency); depth.connect(o2.frequency);
      o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(duck);
      const nz = ctx.createBufferSource(), nb = ctx.createBiquadFilter(), ng = ctx.createGain();
      nz.buffer = noiseBuf; nb.type = 'bandpass'; nb.frequency.value = 1500; nb.Q.value = 1;
      ng.gain.setValueAtTime(0.08, t); ng.gain.linearRampToValueAtTime(0, t + 0.09);
      nz.connect(nb); nb.connect(ng); ng.connect(duck);
      o1.start(t); o2.start(t); lfo.start(t); nz.start(t); nz.stop(t + 0.12);
      return {
        release(after = 0) {
          const n = ctx.currentTime + after;
          g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(A.noteGain, n); g.gain.linearRampToValueAtTime(0, n + 0.18);
          o1.stop(n + 0.22); o2.stop(n + 0.22); lfo.stop(n + 0.22);
        },
      };
    },
    // duck the bed (none in P1: no bed) - kept as a no-op so the hook exists
    duckBed() {},
    // schedule one echo voice at absolute context time `when`; returns the context time actually used
    echo(e, when, f, index, listenerDir) {
      if (!ctx) return null;
      const lvl = A.echoGain * Math.min(1, 5 / Math.max(e.distance, 1)) * (0.35 + 0.65 * Math.sqrt(e.size));
      const k = Math.min(1, Math.max(0, Math.log(e.distance / A.lowpassNearM) / Math.log(A.lowpassFarM / A.lowpassNearM)));
      const cutoff = A.lowpassNearHz * Math.pow(A.lowpassFarHz / A.lowpassNearHz, k);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.5;
      const out = ctx.createGain(); out.gain.value = lvl;
      let pan;
      if (index < (cfg.rays.hrtfVoices || 4)) {
        pan = ctx.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0;
        pan.positionX.value = listenerDir[0] * 2; pan.positionY.value = listenerDir[1] * 2; pan.positionZ.value = listenerDir[2] * 2;
      } else { pan = ctx.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, listenerDir[0])); }
      lp.connect(out); out.connect(pan); pan.connect(duck);
      const env = (node, at, peak, dec) => { node.gain.setValueAtTime(0.0001, at); node.gain.linearRampToValueAtTime(peak, at + 0.008); node.gain.exponentialRampToValueAtTime(0.0001, at + dec); };
      const osc = (fr, type, at, peak, dec, tgt = lp) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(fr, at);
        env(g, at, peak, dec); o.connect(g); g.connect(tgt); o.start(at); o.stop(at + dec + 0.05); return o;
      };
      const w = when;
      if (e.material === 'stone') {
        let b = f; while (b > 140) b /= 2; while (b < 70) b *= 2;
        const o = osc(b * 1.25, 'sine', w, 1.0, A.stoneDecay); o.frequency.exponentialRampToValueAtTime(b, w + 0.08);
        const nz = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
        nz.buffer = noiseBuf; nf.type = 'lowpass'; nf.frequency.value = 500; env(ng, w, 0.5, 0.09);
        nz.connect(nf); nf.connect(ng); ng.connect(lp); nz.start(w); nz.stop(w + 0.12);
      } else if (e.material === 'glass') {
        let b = f * 4; while (b > 2600) b /= 2; while (b < 1500) b *= 2;
        [1, 1.52, 2.17, 2.89].slice(0, 3 + (index & 1)).forEach((r, i) => {
          const fr = Math.min(4000, b * r) * (1 + (i % 2 ? 0.003 : -0.004));
          osc(fr, 'sine', w + i * 0.012, 0.5 / (1 + i * 0.6), A.glassDecay);
        });
      } else {
        [0.5, 1, 1.2, 1.5, 2].forEach((r, i) => osc(A.bellHz * r, 'sine', w, 0.6 / (1 + i * 0.5), A.bronzeDecay * (i === 0 ? 1 : 0.8)));
      }
      return w;
    },
  };
  return api;
}
