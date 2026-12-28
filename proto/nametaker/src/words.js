// The words. Every one works on the gun, the coat, the boots, on any enemy, and thrown at anything. c = letter colour (linear), css = the same for buttons, best = where Easy suggests it.
export const ITEMS = ['gun', 'coat', 'boots'];
export const WORDS = {
  GIANT: { c: [1.0, .50, .05], css: '#ffb52e', best: 'gun', gun: 'Fires cannonballs', coat: 'You are huge. Small things bounce off', boots: 'Your steps shake the ground', thrown: 'It grows' },
  TINY: { c: [.55, .95, .20], css: '#c4f56a', best: 'boots', gun: 'A stream of little shots', coat: 'You are hard to hit', boots: 'Quick little feet', thrown: 'It shrinks' },
  BURNING: { c: [1.0, .20, .04], css: '#ff7a3c', best: 'gun', gun: 'Sets things on fire', coat: 'Burns whatever comes close', boots: 'Leaves a trail of fire', thrown: 'It catches fire' },
  FROZEN: { c: [.30, .80, 1.0], css: '#8fe3ff', best: 'coat', gun: 'Freezes them solid', coat: 'Ice takes the next hit', boots: 'Walk on water', thrown: 'It freezes' },
  TWIN: { c: [.95, .25, .60], css: '#ff86bf', best: 'gun', gun: 'Two shots at once', coat: 'A second you helps', boots: 'Leaves a copy to fool them', thrown: 'Now there are two' },
  BOUNCING: { c: [.95, .85, .10], css: '#fff04d', best: 'boots', gun: 'Shots hop to the next one', coat: 'Attackers bounce away', boots: 'Hops out of trouble', thrown: 'Off it goes' },
  LOUD: { c: [1.0, .33, .22], css: '#ff9a83', best: 'coat', gun: 'One great blast', coat: 'You shout when you are hit', boots: 'Every step booms', thrown: 'It deafens its friends' },
  HUNGRY: { c: [.70, .32, .95], css: '#cf9bff', best: 'coat', gun: 'Every hit feeds you', coat: 'Eats what is thrown at you', boots: 'Pulls words to you', thrown: 'It eats a friend' },
  GLASS: { c: [.55, 1.0, .85], css: '#b9ffe9', best: 'gun', gun: 'Goes through and cracks', coat: 'Shots shine back', boots: 'Leaves sharp splinters', thrown: 'Its words fall at a touch' },
  SLEEPY: { c: [.42, .50, 1.0], css: '#a9b6ff', best: 'gun', gun: 'Puts them to sleep', coat: 'They slow down near you', boots: 'They do not hear you', thrown: 'Good night' },
  FLYING: { c: [.80, .95, 1.0], css: '#e6f7ff', best: 'boots', gun: 'Shots find their own way', coat: 'You float. Pinches miss', boots: 'Skim over water', thrown: 'Up it goes' },
  POLITE: { c: [1.0, .78, .42], css: '#ffdc9c', best: 'coat', gun: 'They say sorry and hand it over', coat: 'They wait their turn', boots: 'They step aside', thrown: 'It hands you its words' } };
export const NAMES = Object.keys(WORDS);
// two words on one thing make a third. zone = what it leaves on the ground
const PAIR = { 'BURNING+FROZEN': ['STEAMING', 'steam'], 'GIANT+TINY': ['SURPRISING', 'pop'], 'LOUD+SLEEPY': ['SNORING', 'snore'], 'BURNING+GLASS': ['MOLTEN', 'lava'], 'FROZEN+GIANT': ['AVALANCHE', 'ice'], 'TINY+TWIN': ['SWARMING', 'swarm'], 'BURNING+FLYING': ['COMET', 'fire'], 'LOUD+POLITE': ['SINGING', 'song'], 'GIANT+HUNGRY': ['GREEDY', 'gulp'], 'BOUNCING+TWIN': ['JUGGLING', 'swarm'], 'FLYING+SLEEPY': ['DREAMING', 'snore'], 'BOUNCING+GLASS': ['GLITTERING', 'shards'], 'FROZEN+GLASS': ['FROSTED', 'shards'], 'BURNING+GIANT': ['BLAZING', 'fire'], 'HUNGRY+POLITE': ['DINING', 'gulp'] };
export const pairOf = (ws) => { for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const p = PAIR[[ws[i], ws[j]].sort().join('+')]; if (p) return { name: p[0], zone: p[1], a: ws[i], b: ws[j] }; } return null; };
export const PAIRS = PAIR;
// what a gun with these words does
export function gunOf(ws) { const g = { dmg: 1, rate: .36, n: 1, speed: 27, size: 1, splash: 0, range: 14, burn: 0, chill: 0, sleep: 0, manners: 0, steal: 0, chain: 0, crack: 0, cone: 0, knock: .4, home: 0, lift: 0, pair: null }; const has = (w) => ws.includes(w);
  if (has('GIANT')) { g.dmg = 3; g.rate *= 1.9; g.splash = 2.6; g.size = 2.6; g.knock = 3; g.speed = 22; } if (has('TINY')) { g.rate *= .36; g.dmg *= .45; g.size *= .55; } if (has('BURNING')) g.burn = 3.5; if (has('FROZEN')) g.chill = .36; if (has('TWIN')) g.n = 2; if (has('BOUNCING')) g.chain = 2; if (has('LOUD')) { g.cone = 9.5; g.range = 9.5; g.dmg *= 1.7; g.rate *= 1.7; g.knock += 2.5; } if (has('HUNGRY')) { g.steal = .10; g.dmg *= 1.15; } if (has('GLASS')) { g.crack = .3; g.dmg *= 1.2; } if (has('SLEEPY')) g.sleep = .30; if (has('FLYING')) { g.home = 1; g.range = Math.max(g.range, 24); g.lift = .3; } if (has('POLITE')) g.manners = .22;
  const p = g.pair = pairOf(ws); if (p) { if (p.zone === 'swarm') { g.n += 1; g.chain += 3; g.home = 1; } if (p.zone === 'pop') { g.dmg = 1; g.rate = .16; g.splash = 0; g.size = .8; } } return g; }
export const css = (w) => WORDS[w]?.css || '#fff6e2';
export const suggest = (w, slots, caps) => { const free = ITEMS.filter((k) => slots[k].length < caps[k]); for (const k of free) if (pairOf([...slots[k], w])) return k; const b = WORDS[w].best; return free.includes(b) || !free.length ? b : free[0]; };
