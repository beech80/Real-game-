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
  POLITE: { c: [1.0, .78, .42], css: '#ffdc9c', best: 'coat', gun: 'They say sorry and hand it over', coat: 'They wait their turn', boots: 'They step aside', thrown: 'It hands you its words' },
  // from the Whispering Baths on
  ECHOING: { d: 2, c: [.25, .95, .75], css: '#8dffdc', best: 'gun', gun: 'Every shot comes again', coat: 'What hurts you hurts them', boots: 'Your hop rings out and stuns', thrown: 'Everything hits it twice' },
  SLIPPERY: { d: 2, c: [1.0, .62, .80], css: '#ffc3dc', best: 'coat', gun: 'They slide away', coat: 'Half of it slides off you', boots: 'You glide', thrown: 'Off it slides' },
  // from Lantern Heights on
  HEAVY: { d: 3, c: [.62, .56, .50], css: '#d9cdbd', best: 'gun', gun: 'Shots land like anvils and ground flyers', coat: 'Nothing pushes you. You hardly feel it', boots: 'Your hop lands like a piano', thrown: 'Down it goes, and it stays there' },
  MAGNETIC: { d: 3, c: [.90, .10, .22], css: '#ff7d93', best: 'gun', gun: 'Shots curve and drag them close', coat: 'Loosens the words near you', boots: 'Dropped words fly to you', thrown: 'It pulls its friends into a heap' },
  // from the Hall of Opposites on
  INVISIBLE: { d: 4, c: [.50, .62, .72], css: '#c3d6e6', best: 'gun', gun: 'Nobody sees it coming. First hits count double', coat: 'They lose sight of you', boots: 'They look where you were', thrown: 'It forgets where it is' },
  BACKWARDS: { d: 4, c: [.62, .95, .35], css: '#d2ff9e', best: 'boots', gun: 'Shots come back and hit again', coat: 'Hits go back where they came from', boots: 'Your hop undoes a scratch', thrown: 'It walks away' },
  // from the Street That Was Written Wrong on
  STICKY: { d: 5, c: [.98, .55, .30], css: '#ffc49a', best: 'boots', gun: 'Glues them to the spot', coat: 'Whoever hits you stays stuck', boots: 'You leave paste behind you', thrown: 'It is not going anywhere' },
  CROOKED: { d: 5, c: [.72, .45, 1.0], css: '#d6b5ff', best: 'gun', gun: 'Shots turn corners and find three', coat: 'Their aim goes past you', boots: 'You hop twice as often', thrown: 'It hits its own friends' },
  // from the Margin on
  BRAVE: { d: 6, c: [1.0, .30, .28], css: '#ff9d92', best: 'gun', gun: 'The closer you stand, the harder it hits', coat: 'You do not flinch', boots: 'You are quicker near trouble', thrown: 'It stands up for you' },
  GENTLE: { d: 6, c: [.98, .82, .88], css: '#ffe3ec', best: 'coat', gun: 'Words come off at a touch', coat: 'Everything comes at you slower', boots: 'Walking makes you well', thrown: 'It sits down and is good' } };
// a single letter that has come loose: it goes in the pocket too, but it is for one place only
export const isLetter = (w) => !!w && w.length === 1;
// under UN every word is its own opposite
const PAIRS_ = [['GIANT', 'TINY'], ['BURNING', 'FROZEN'], ['FLYING', 'HEAVY'], ['LOUD', 'SLEEPY'], ['HUNGRY', 'POLITE'], ['TWIN', 'INVISIBLE'], ['GLASS', 'BOUNCING'], ['SLIPPERY', 'MAGNETIC'], ['ECHOING', 'BACKWARDS']];
export const OPP = Object.fromEntries(PAIRS_.flatMap(([a, b]) => [[a, b], [b, a]])), mean = (w, flip) => flip ? OPP[w] || w : w;
export const ALL = Object.keys(WORDS), wordsOf = (n) => ALL.filter((w) => (WORDS[w].d || 1) <= n), NAMES = wordsOf(1);
// two words on one thing make a third. zone = what it leaves on the ground
const PAIR = { 'BURNING+FROZEN': ['STEAMING', 'steam'], 'GIANT+TINY': ['SURPRISING', 'pop'], 'LOUD+SLEEPY': ['SNORING', 'snore'], 'BURNING+GLASS': ['MOLTEN', 'lava'], 'FROZEN+GIANT': ['AVALANCHE', 'ice'], 'TINY+TWIN': ['SWARMING', 'swarm'], 'BURNING+FLYING': ['COMET', 'fire'], 'LOUD+POLITE': ['SINGING', 'song'], 'GIANT+HUNGRY': ['GREEDY', 'gulp'], 'BOUNCING+TWIN': ['JUGGLING', 'swarm'], 'FLYING+SLEEPY': ['DREAMING', 'snore'], 'BOUNCING+GLASS': ['GLITTERING', 'shards'], 'FROZEN+GLASS': ['FROSTED', 'shards'], 'BURNING+GIANT': ['BLAZING', 'fire'], 'HUNGRY+POLITE': ['DINING', 'gulp'],
  'ECHOING+LOUD': ['THUNDEROUS', 'thunder'], 'FROZEN+SLIPPERY': ['SKATING', 'ice'], 'ECHOING+TWIN': ['A CHOIR', 'song'], 'BURNING+SLIPPERY': ['SIZZLING', 'lava'], 'ECHOING+TINY': ['WHISPERING', 'snore'], 'BOUNCING+ECHOING': ['DRUMMING', 'thunder'], 'POLITE+SLIPPERY': ['CHARMING', 'song'], 'GIANT+SLIPPERY': ['A LANDSLIDE', 'swarm'],
  'FLYING+HEAVY': ['ORBITING', 'gulp'], 'GIANT+HEAVY': ['A MOUNTAIN', 'thunder'], 'BURNING+HEAVY': ['A METEOR', 'lava'], 'HEAVY+SLEEPY': ['A SUNDAY', 'snore'], 'BOUNCING+HEAVY': ['AN EARTHQUAKE', 'thunder'], 'HUNGRY+MAGNETIC': ['A WHIRLPOOL', 'gulp'], 'GLASS+MAGNETIC': ['SPARKLING', 'shards'], 'MAGNETIC+TWIN': ['CROWDING', 'swarm'], 'MAGNETIC+SLIPPERY': ['GREASED LIGHTNING', 'fire'],
  'BACKWARDS+BOUNCING': ['A YO-YO', 'pop'], 'BACKWARDS+HUNGRY': ['BURPING', 'gulp'], 'FLYING+INVISIBLE': ['THE WIND', 'swarm'], 'BURNING+INVISIBLE': ['A FEVER', 'lava'], 'INVISIBLE+LOUD': ['HAUNTING', 'thunder'], 'INVISIBLE+TWIN': ['NOBODY AT ALL', 'song'], 'BACKWARDS+LOUD': ['DUOL', 'thunder'], 'BACKWARDS+FROZEN': ['THAWING', 'steam'],
  'BURNING+STICKY': ['TOFFEE', 'lava'], 'FROZEN+STICKY': ['AN ICE LOLLY', 'ice'], 'GIANT+STICKY': ['A JAM', 'snore'], 'FLYING+STICKY': ['A WASP', 'swarm'], 'LOUD+STICKY': ['A HIT SONG', 'song'], 'CROOKED+STICKY': ['A PRETZEL', 'gulp'], 'CROOKED+GIANT': ['A LEANING TOWER', 'thunder'], 'CROOKED+FLYING': ['A BOOMERANG', 'swarm'], 'CROOKED+POLITE': ['A CURTSY', 'song'], 'BACKWARDS+CROOKED': ['A MAZE', 'snore'], 'BURNING+CROOKED': ['LIGHTNING', 'fire'], 'CROOKED+LOUD': ['AN ELBOW', 'thunder'],
  'BRAVE+GENTLE': ['KIND', 'song'], 'BRAVE+TINY': ['A LION', 'thunder'], 'BRAVE+GIANT': ['A HERO', 'pop'], 'BRAVE+BURNING': ['A TORCH', 'fire'], 'GENTLE+LOUD': ['A LULLABY', 'snore'], 'BURNING+GENTLE': ['A CANDLE', 'steam'], 'GENTLE+GIANT': ['A WHALE', 'song'], 'FROZEN+GENTLE': ['SNOW', 'ice'] };
{ const s = {}; for (const k in PAIR) s[k.split('+').sort().join('+')] = PAIR[k]; for (const k in PAIR) delete PAIR[k]; Object.assign(PAIR, s); }
export const pairOf = (ws) => { for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) { const p = PAIR[[ws[i], ws[j]].sort().join('+')]; if (p) return { name: p[0], zone: p[1], a: ws[i], b: ws[j] }; } return null; };
export const PAIRS = PAIR;
// what a gun with these words does
export function gunOf(ws) { const g = { dmg: 1, rate: .36, n: 1, speed: 27, size: 1, splash: 0, range: 14, burn: 0, chill: 0, sleep: 0, manners: 0, steal: 0, chain: 0, crack: 0, cone: 0, knock: .4, home: 0, lift: 0, again: 0, slip: 0, ground: 0, pull: 0, sneak: 0, glue: 0, close: 0, soft: 0, pair: null }; const has = (w) => ws.includes(w);
  if (has('GIANT')) { g.dmg = 3; g.rate *= 1.9; g.splash = 2.6; g.size = 2.6; g.knock = 3; g.speed = 22; } if (has('TINY')) { g.rate *= .36; g.dmg *= .45; g.size *= .55; } if (has('BURNING')) g.burn = 3.5; if (has('FROZEN')) g.chill = .36; if (has('TWIN')) g.n = 2; if (has('BOUNCING')) g.chain = 2; if (has('LOUD')) { g.cone = 9.5; g.range = 9.5; g.dmg *= 1.7; g.rate *= 1.7; g.knock += 2.5; } if (has('HUNGRY')) { g.steal = .10; g.dmg *= 1.15; } if (has('GLASS')) { g.crack = .3; g.dmg *= 1.2; } if (has('SLEEPY')) g.sleep = .30; if (has('FLYING')) { g.home = 1; g.range = Math.max(g.range, 24); g.lift = .3; } if (has('POLITE')) g.manners = .22; if (has('ECHOING')) g.again = 1; if (has('SLIPPERY')) { g.slip = 1; g.knock += 5; g.rate *= .85; } if (has('HEAVY')) { g.dmg *= 1.55; g.rate *= 1.3; g.speed *= .85; g.ground = 1; g.size *= 1.25; } if (has('MAGNETIC')) { g.home = 1; g.pull = 1; g.range += 3; } if (has('INVISIBLE')) { g.sneak = 1; g.dmg *= 1.12; } if (has('BACKWARDS')) { g.again = 1; g.steal += .04; }
  if (has('STICKY')) g.glue = 1.5; if (has('CROOKED')) { g.chain += 2; g.home = 1; g.dmg *= .92; } if (has('BRAVE')) g.close = 1; if (has('GENTLE')) g.soft = 1;
  const p = g.pair = pairOf(ws); if (p) { if (p.zone === 'swarm') { g.n += 1; g.chain += 3; g.home = 1; } if (p.zone === 'pop') { g.dmg = 1; g.rate = .16; g.splash = 0; g.size = .8; } } return g; }
export const css = (w) => WORDS[w]?.css || '#fff6e2';
export const suggest = (w, slots, caps, flip) => { if (!WORDS[w]) return 'gun'; if (flip) { w = mean(w, 1); slots = Object.fromEntries(ITEMS.map((k) => [k, slots[k].map((q) => mean(q, 1))])); } const free = ITEMS.filter((k) => slots[k].length < caps[k]); for (const k of free) if (pairOf([...slots[k], w])) return k; const b = WORDS[w].best; return free.includes(b) || !free.length ? b : free[0]; };
