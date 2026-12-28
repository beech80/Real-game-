// All sound is synthesised. Music: one slow song that each chapter plays in its own key and dress.
import { createAudio } from '../../kit/src/audio.js';
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
// per chapter: root (midi), chord offsets for 8 bars, scale for the harp, brightness
const SONG = [
  { r: 50, ch: [[0, 7, 14, 17], [-2, 5, 12, 17], [-4, 8, 12, 15], [-5, 7, 10, 14]], sc: [0, 2, 3, 7, 10, 12, 14, 15, 19], br: 3, drum: .5 },
  { r: 53, ch: [[0, 7, 12, 16], [-3, 7, 12, 16], [-7, 5, 9, 12], [-5, 7, 11, 14]], sc: [0, 2, 4, 7, 9, 12, 14, 16, 19], br: 4.4, drum: .8 },
  { r: 47, ch: [[0, 7, 15, 19], [1, 8, 13, 17], [-4, 8, 12, 15], [-2, 5, 10, 14]], sc: [0, 1, 3, 7, 8, 12, 13, 15, 19], br: 2.4, drum: .7 },
  { r: 45, ch: [[0, 7, 12, 15], [0, 6, 12, 15], [-4, 8, 12, 15], [-5, 7, 11, 14]], sc: [0, 3, 5, 6, 7, 12, 15, 17, 18], br: 3.6, drum: 1.2 },
  { r: 43, ch: [[0, 7, 12, 19], [-4, 8, 15, 20], [-2, 5, 14, 17], [-5, 7, 14, 17]], sc: [0, 3, 7, 10, 12, 15, 19, 22, 24], br: 2.6, drum: 1 },
  { r: 50, ch: [[0, 7, 14, 16], [-3, 9, 12, 16], [-7, 5, 12, 16], [-5, 7, 14, 17]], sc: [0, 2, 4, 7, 9, 12, 14, 16, 19], br: 4, drum: 0 },
];
let song = SONG[0], seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
export const snd = createAudio({ bpm: 92, musicGain: .5, reverb: 3.4, wet: .4,
  loops: { wind: { f: 420, q: .5 }, water: { f: 1900, q: .6 }, sheet: { f: 3200, q: .5, type: 'highpass' }, storm: { f: 90, q: .7, type: 'lowpass' }, crust: { f: 760, q: 2.2 }, radio: { f: 2300, q: 3 } },
  sfx: {
    carve(t, v, p, k) { k.N(t, .5, 900, 5200, .34 * v, { type: 'bandpass', pan: p, at: .05, q: .5 }); k.O(t, .22, 190, 90, .16 * v, { type: 'triangle', pan: p }); },
    level(t, v, p, k) { for (const m of [0, 7]) k.P(t + m * .004, hz(74 + v * 5 + m), .10, { h: 4, dur: .7, inh: .002, wet: .5 }); },
    burst(t, v, p, k) { k.N(t, .9, 300, 5600, .5 * v, { type: 'bandpass', q: .4, at: .03 }); k.N(t, .5, 180, 60, .7 * v); k.O(t, .6, 70, 190, .4 * v, { type: 'sawtooth', at: .02 }); k.O(t, .35, 110, 40, .6 * v); },
    mote(t, v, p, k) { const s = song.sc, n = Math.round(v) % 16, m = s[n % s.length] + (n >= s.length ? 12 : 0); k.P(t, hz(song.r + 24 + m), .10, { h: 5, dur: 1.5, inh: .0012, wet: .7, pan: p }); },
    letter(t, v, p, k) { k.N(t, .16, 5200, 2600, .22, { type: 'highpass' }); k.N(t + .1, .12, 4200, 1900, .2, { type: 'highpass' }); [0, 4, 7, 12, 16].forEach((m, i) => k.P(t + .06 + i * .085, hz(song.r + 24 + song.sc[Math.min(8, i * 2)]), .15, { h: 6, dur: 2.8, inh: .001, wet: .9 })); },
    beacon(t, v, p, k) { for (const [d, f] of [[0, 392], [.02, 588.5], [.55, 392]]) k.P(t + d, f, .24, { h: 7, dur: 3.6, inh: .013, damp: .35, wet: .9, pan: p }); },
    hit(t, v, p, k) { k.N(t, .3, 2600, 160, .9 * v, { pan: p }); k.O(t, .32, 130, 38, .9 * v); k.N(t + .02, .5, 5200, 900, .25 * v, { type: 'highpass', pan: p }); for (const f of [311, 477, 713]) k.O(t, .5, f, f * .97, .06 * v, { type: 'square', wet: .4 }); },
    clash(t, v, p, k) { k.N(t, .2, 4200, 500, .8 * v, { pan: p }); for (const f of [220, 347, 533, 881]) k.O(t, .7, f, f * .985, .09 * v, { type: 'sawtooth', wet: .5, pan: p }); k.O(t, .25, 100, 36, .8 * v); },
    land(t, v, p, k) { k.N(t, .7, 2400, 260, .8 * v, { at: .008 }); k.O(t, .3, 86, 30, .9 * v); },
    jump(t, v, p, k) { k.N(t, .8, 500, 1800, .22, { type: 'bandpass', q: .7, at: .2 }); },
    glow(t, v, p, k) { k.V(t, 1.5, hz(song.r + 31), .07, { f0: 600, f1: 3800, type: 'triangle', dst: k.sfx, pan: p }); k.V(t, 1.5, hz(song.r + 32), .05, { f0: 600, f1: 4200, type: 'triangle', dst: k.sfx, pan: p }); },
    bolt(t, v, p, k) { k.N(t, .12, 9000, 2000, 1 * v, { type: 'highpass', pan: p }); k.N(t + .02, 2.6, 900, 40, 1 * v, { wet: .6 }); k.O(t, .6, 60, 24, .9 * v); },
    thunder(t, v, p, k) { k.N(t, 3.4, 240, 40, .7 * v, { at: .3, wet: .5, pan: p }); k.N(t + .7, 2.6, 160, 36, .5 * v, { at: .4 }); },
    zap(t, v, p, k) { k.N(t, .5, 7000, 300, .8, { type: 'bandpass', q: 2 }); k.O(t, .4, 900, 60, .3, { type: 'sawtooth' }); },
    rear(t, v, p, k) { k.O(t, .7, 90, 240, .3, { type: 'sawtooth', at: .1, pan: p }); k.N(t, .7, 400, 1500, .3, { type: 'bandpass', at: .2, pan: p }); },
    dash(t, v, p, k) { k.N(t, .5, 1600, 300, .5, { type: 'bandpass', q: .5, pan: p }); k.O(t, .4, 200, 80, .3, { type: 'sawtooth', pan: p }); },
    wrecked(t, v, p, k) { k.N(t, 1.4, 2200, 60, 1, { wet: .4, pan: p }); k.O(t, .7, 90, 26, 1); for (let i = 0; i < 6; i++) k.N(t + .1 + i * .11, .12, 5000 - i * 500, 1200, .22, { type: 'bandpass', q: 5, pan: p }); },
    caught(t, v, p, k) { k.N(t, 3.6, 1200, 40, 1, { at: .4 }); k.V(t, 4, hz(song.r - 12), .2, { dst: k.sfx, f0: 300, f1: 90 }); },
    blip(t, v, p, k) { const m = v > .5 ? 118 : 205; k.O(t, .055, m * (1 + (Math.random() - .5) * .22), m * .92, .10, { type: v > .5 ? 'sawtooth' : 'triangle' }); if (v > .5) k.N(t, .05, 2300, 2100, .03, { type: 'bandpass', q: 4 }); },
    squelch(t, v, p, k) { k.N(t, .10, 2600, 1500, .16, { type: 'bandpass', q: 2.5 }); k.N(t + .13, .05, 1800, 2400, .10, { type: 'bandpass', q: 3 }); },
    tap(t, v, p, k) { k.P(t, 523, .10, { h: 3, dur: .3 }); }, far(t, v, p, k) { k.P(t, 196, .08 * v, { h: 7, dur: 5, inh: .013, damp: .3, wet: 1, pan: p }); },
  },
  music(t, step, k, A) { const s = step % 16, bar = Math.floor(step / 16), c = song.ch[Math.floor(bar / 2) % 4], I = A.intensity, r = song.r; if (step % 32 === 0) { c.forEach((n, i) => k.V(t, 6.2, hz(r + n + (i > 1 ? 0 : 0)), .034, { f0: 200 + 90 * song.br, f1: 260 * song.br + 500 * I })); k.V(t, 6, hz(r + c[0] - 12), .07, { type: 'triangle', f0: 200, f1: 500 }); }
    // harp: a wandering line with rests, denser as you go faster
    if (s % 2 === 0 && rnd() < .16 + .42 * I) k.P(t + rnd() * .012, hz(r + 12 + song.sc[Math.floor(rnd() * song.sc.length)]), .045 + .03 * rnd(), { h: 6, dur: 2.6, inh: .0009, wet: .8, dst: k.mus, pan: rnd() * 1.2 - .6 }); if (s === 0 && bar % 2 === 0) k.P(t, hz(r + 12 + c[2]), .09, { h: 7, dur: 4, inh: .0008, wet: .8, dst: k.mus });
    const d = song.drum * Math.max(0, I - .35) * 1.5; if (d > .02) { if (s === 0 || s === 6 || s === 10) k.O(t, .28, 105, 42, .5 * d, { dst: k.mus }); if (s % 4 === 2) k.N(t, .06, 5200, 3800, .10 * d, { type: 'highpass', dst: k.mus }); if (s === 4 || s === 12) k.N(t, .16, 1500, 420, .22 * d, { type: 'bandpass', dst: k.mus }); if (s % 2 === 0) k.O(t, .16, hz(r - 12 + c[0]), hz(r - 12 + c[0]), .16 * d, { type: 'sawtooth', dst: k.mus }); } } });
snd.song = (i) => { song = SONG[i]; };
