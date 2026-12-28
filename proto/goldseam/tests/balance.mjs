// Plays every duel with bots of three skill levels.  node tests/balance.mjs
import { duel, step, bot, FOES } from '../src/sim.js';
for (const sk of [.97, .7, .45]) for (let ch = 0; ch < 5; ch++) { let w = 0, c = 0, t = 0; for (let s = 1; s <= 30; s++) { const S = duel(ch, { seed: s }), m = { skill: sk }; for (let i = 0; i < 24000 && S.phase === 'fight'; i++) { bot(S, m, 1 / 60); step(S, 1 / 60); } w += S.phase === 'win'; c += S.P.cracks; t += S.t; } console.log(sk, FOES[ch].id, w + '/30', (c / 30).toFixed(1) + ' cracks', (t / 30).toFixed(0) + 's'); }
