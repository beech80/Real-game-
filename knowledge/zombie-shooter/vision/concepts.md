# ZOMBIE SHOOTER (working slug `zombie-shooter`): concept bursts

Author: Creative Genius. Status: **proposal**. The director chooses one (approval kind `vision`, subject `zombie-shooter:concept`). Nothing here is approved.

The director's words: "I want a shooting game where I kill zombies".

Producer's assumptions (the director can override): played on the director's phone in a browser (a private claude.ai page: sandboxed iframe, own files only, audio after a tap, `#hash` flags only); teens and adults (13+); stylised rather than gory violence; no loot boxes, no pay-to-win; UE5 for production (BLOCKED here), three.js/ThreeDog for prototypes.

## The emotion first

The director wants to shoot zombies. The feeling under that is **panic turning into control**: the horde is too many and too close, and then your shots start landing and you are the one in charge. On a phone, that feeling has to arrive within ten seconds, with a thumb, on a small screen, maybe with the sound off. So every concept below was tested against one question: **what does the first tap feel like?**

## How these five were chosen

Fourteen seeds, including four risky or strange ones: a doorway shooting gallery, a moving-train rail shooter, a convenience-store night shift, a sniper with one bullet, a rhythm march of the dead, a lighthouse keeper, a cure gun that turns zombies back into people, a light-well under siege, a zombie choir you silence voice by voice (strange), a drive-by on a skateboard, a mirror maze where only reflections are real (strange), a zombie you control that shoots other zombies (strange, and it drifts from the director's words), a tower-defence clerk, and a falconer whose bird marks targets (strange). The five below are the most different from each other in **emotion, verb, camera and rhythm**. Sources outside games: Hitchcock's vertigo shot and Escher-like stairwells (1), lighthouse logbooks and the Bell Rock light (2), the patience of a long-exposure photograph and pool trick shots (3), New Orleans second-line funerals and marching drums (4), triage nursing and the end of a fever (5).

---

## 1. LIGHTWELL

**Orientation and controls:** portrait, one or two thumbs. Tap a zombie to shoot exactly there; hold to fire continuously at the finger. No sticks, no buttons.

**Pitch:** You stand on a steel gantry over the top of a 30-storey light-well, the open shaft in the middle of an old apartment block. The dead are climbing all four walls toward you, up the window frames, out of an orange fog far below. Shoot one and it lets go. It falls, and it knocks off every climber below it in its column. The ring of hands closes in from the edges of the screen. Hold your nerve, let a column stack up, then drop the leader and watch six of them tumble away into the glow.

**Emotional promise:** Vertigo and panic turn into mastery. The closing ring of reaching hands makes you afraid; patient, precise shots make you feel untouchable.

**Hook:** One tap drops the leader into the abyss, and he takes everyone beneath him with him.

**Signature mechanic:** *Every kill falls.* A shot climber falls straight down its column and knocks off every climber below it. A chain grows heavier as it falls, so a long chain can even knock off a brute that would stop a short one. The skill is timing: wait for the column to stack (while it climbs closer to you), then fire.

**The one image:** Looking straight down a square shaft of warm lit windows that narrows to a vanishing point of glowing orange fog. Pale figures cling to all four walls, faces turned up toward you. In the centre, one tumbles away into the glow with four more peeling off the wall below it, and a white "x5" floats where it fell.

**First 10 seconds:** The start screen already shows one column with three climbers stacked close below the rim. The first tap (which also unlocks the audio) is on the top one: a crack, a 70 ms hit-stop, a dust burst, and three bodies tumble away. About four seconds later a soft, distant thud arrives from the bottom of the well. The player has a three-body chain and has understood the whole game before the first wave arrives.

**Why it could be a hit:**
- Direct touch is the phone's native gun: your finger is the crosshair, so there is nothing to learn.
- Gravity does the job gore does in other games. Falling is cathartic, readable, a bit slapstick and fine for 13+ without blood.
- It has a real skill ceiling (timing chains under pressure) inside a 60 to 180 second run. That is ideal for a phone session and very clippable.
- The image is new for the genre: the threat comes from all four edges of a portrait screen, not from the far end of a corridor.

**What it would take (honest):**
- *Prototype here in one day:* yes. Procedural boxes and capsules, one instanced window grid, fog, one spotlight, simple kinematic falls (no physics engine), and WebAudio noise and oscillators. A headless Playwright test can check chains deterministically from a seed.
- *Risks:* thumbs cover the bottom wall. This is reduced because threats come from all four edges, and hold-fire uses a reticle offset above the finger. The wide camera (about 90 to 100 degrees vertical field of view looking straight down) may look distorted and needs tuning on the real phone. Zombies piling up a wall are a famous film image (World War Z, 2013). Ours are separate climbers on window columns, seen from above, never a human pyramid; the art direction must keep that distance.
- *Production (UE5, BLOCKED here):* Chaos ragdolls for falls, Niagara dust, MetaSounds for the honest delayed thud, more buildings (a hospital atrium, a lighthouse stair, a car-park spiral), sidegrade guns, and a daily well with a shared seed. Roughly a medium scope.

**Reference games (feel only):** light-gun arcades such as *The House of the Dead* (direct aim, arcade pressure); *Peggle* (the joy of a gravity chain and the pause before it pays off); *Downwell* (vertical portrait play and how readable one thumb can be).

---

## 2. KEEPER

**Orientation and controls:** landscape, two thumbs. The left thumb drags the lighthouse beam around the sea; the right thumb taps to fire along the beam.

**Pitch:** You keep the last lighthouse on a rock in a black sea. Every night the drowned walk up out of the water toward the tower. You can only see, and only shoot, what your beam touches. The light also draws them in. You have twelve shells and a long night.

**Emotional promise:** Lonely dread, then the dawn. You feel small, hunted and resourceful, and the sunrise feels like you earned it.

**Hook:** Your light is both your gun and their bait.

**Signature mechanic:** *Light is aim and lure.* The beam reveals zombies and marks your line of fire, but every lit zombie turns toward the tower. Sweep wide to see everything and pull the whole sea at you, or keep it narrow and stay blind.

**The one image:** A thin white beam cuts through rain. In it, frozen mid-step in the surf, three soaked figures, and a fourth whose eyes catch the light just outside the beam's edge.

**First 10 seconds:** Slower by design. You sweep, see nothing, sweep back, and then there is one. The first shot is a relief, not a thrill. This fails the director's ten-second test on purpose; it buys dread instead.

**Why it could be a hit:** It is atmospheric, streamable, made for headphones, and a strong horror identity on a phone.

**What it would take (honest):**
- *Prototype here in one day:* the beam, fog, ocean plane and shooting are buildable. The dread is not: it needs a tension director, audio and pacing, which take days of tuning.
- *Risks:* darkness on a phone outdoors is unreadable (see `mobile-web.md`, horror blend). A volumetric beam is expensive on mobile GPUs. Two-thumb landscape play cuts out casual one-handed sessions.
- *Production:* the horror kit (tension director, creature perception), Lumen night lighting and a binaural mix.

**Reference games (feel only):** *Alan Wake* (light as a combat verb); *Alien: Isolation* (a threat you must learn, and pacing); *Darkwood* (a limited view that makes the night dangerous).

---

## 3. THROUGHLINE

**Orientation and controls:** portrait, one thumb. Drag to aim through a scope, release to fire. One bullet per wave.

**Pitch:** A ruined town square, seen from a clock tower. A horde shuffles through it. You have one bullet per wave, and it goes through everything soft. Line up the shot so it passes through as many heads as possible, then watch it in slow motion as it threads them like beads on a string.

**Emotional promise:** The held breath and the gasp. You feel cold, clever patience, then disbelief when it works.

**Hook:** One bullet, nine zombies, if you can find the line.

**Signature mechanic:** *Collateral geometry.* The bullet passes through soft targets, ricochets off metal and is stopped by stone. Each wave is a moving puzzle: you wait for the horde to line up.

**The one image:** A bullet-time frame: a straight tracer line through five heads in a row, each bursting into a puff of grey ash, the tower's shadow lying across the cobbles.

**First 10 seconds:** One aim and one shot, then a three-second slow-motion payoff. A big moment, but you only shoot once. Less "shooting game", more "shot game".

**Why it could be a hit:** Shareable replays, a daily puzzle seed, and calm play on a train.

**What it would take (honest):**
- *Prototype here in one day:* yes, easily: raycasts, a slow-motion camera and crowd paths.
- *Risks:* there is so little shooting that it may not answer the director's wish. Its depth depends on level authoring.
- *Production:* a level authoring pipeline and a replay system.

**Reference games (feel only):** *Hitman: Sniper* (the patience puzzle of a sniper on mobile); *SUPERHOT* (time as tension); *Angry Birds* (drag, release and the trajectory payoff).

---

## 4. DEADBEAT

**Orientation and controls:** landscape or portrait, tap. Tap a zombie to shoot it; shots on the beat are stronger.

**Pitch:** A brass-band funeral march that never ends. The dead shamble toward you in time with the drum. Shoot on the beat and the shot pierces, the band answers, and your gunfire becomes the snare. Miss the beat and the music sours while the march speeds up.

**Emotional promise:** Flow and swagger. You stop thinking and start playing the horde like an instrument.

**Hook:** The horde marches to the music, and your gun plays the drums.

**Signature mechanic:** *On-beat shots pierce and harmonise.* Off-beat shots still hit but do half damage and add dissonance. The zombies' footsteps are the beat grid, so you can see the beat even with the sound off.

**The one image:** A narrow street lit by paper lanterns. A line of swaying figures steps forward in unison, and a gold ring pulses outward from the gun on every downbeat.

**First 10 seconds:** Strong if the latency is right, and miserable if it is not.

**Why it could be a hit:** A distinct audio identity and very shareable.

**What it would take (honest):**
- *Prototype here in one day:* a WebAudio-clocked beat and the shooting, yes.
- *Risks:* phone browser audio latency varies by device and has never been measured by the studio (`mobile-web.md`). It needs a calibration step before it is fair, and that step is not something the director can play in their first ten seconds. All the music must be original. This is a niche taste.
- *Production:* a composer, a music system and per-device calibration.

**Reference games (feel only):** *Crypt of the NecroDancer* (moving to the beat); *BPM: Bullets Per Minute* (rhythm shooting); *Thumper* (rhythm as violence and physical force).

---

## 5. ANTIDOTE (the risky one)

**Orientation and controls:** portrait, tap. Tap a zombie to shoot it with cure rounds.

**Pitch:** Your rounds don't kill; they cure. A shot zombie collapses, the grey drains out of it, and a dazed person staggers up and runs behind your barricade. Your crowd of the saved grows behind you, and it is both your score and your weakness: if the line breaks, they turn again.

**Emotional promise:** Hope under pressure. Every shot saves someone, and the crowd behind you is the reason you hold.

**Hook:** Every zombie you shoot gets up as a person you now have to protect.

**Signature mechanic:** *The cured join you.* The cured stand behind the line, cheer and pass you ammo (faster reloads). If one gets bitten, it turns, inside your line.

**The one image:** A barricade of buses at dusk. In front of it, grey figures lurch forward. Behind it, a growing crowd in coloured clothes, one waving at a child just pulled back from the dead.

**First 10 seconds:** Good: a tap, a collapse, and a person getting up. But it reframes the director's words.

**Why it could be a hit:** It is fresh, warm and good for families, and nobody else does it.

**What it would take (honest):**
- *Prototype here in one day:* yes.
- *Risks:* **it directly reinterprets "kill zombies"**. The director asked to kill them, and this saves them. I include it as the strange option because it may be the most original idea here, but it is not what was asked for. Crowd AI is more expensive in production.
- *Production:* a crowd system and character variety.

**Reference games (feel only):** *Plants vs. Zombies* (lane readability for zombie defence); *Pikmin* (a crowd you care about); *Lemmings* (protecting a crowd from itself).

---

## Recommendation: LIGHTWELL

I recommend **LIGHTWELL**. The director decides.

1. **It wins the first ten seconds.** It is the only concept where the very first tap, the one that also unlocks the audio, produces a multi-kill payoff with no tutorial. Direct-touch aim means nothing to learn, and the pre-placed column guarantees the chain. KEEPER and THROUGHLINE trade those ten seconds for other feelings; DEADBEAT gambles them on unmeasured audio latency.
2. **It is exactly what was asked for.** It is a shooting game where you kill zombies, constantly, at a fire rate of up to 8 shots a second. ANTIDOTE reinterprets the request, and THROUGHLINE hardly shoots.
3. **It is made for the phone.** It is portrait, works with one thumb or two, and a run lasts 60 to 180 seconds. Threats come from all four screen edges, so thumbs cover less of the danger than in a corridor shooter. It plays with the sound off: falls and chains are fully visual.
4. **It has depth after the first ten seconds.** Waiting builds bigger chains but lets the leader climb closer. Brutes stop short chains. Sprinters break your patience. The risk is always your own choice, which is the shooter module's fairness rule.
5. **It is right for the audience.** Gravity, ash-coloured dust and tumbling bodies give the catharsis without gore. The tone can lean slapstick or grim through art and audio alone.
6. **It is buildable now.** A one-day three.js prototype answers the only question that matters ("does dropping the leader feel great?"), and its logic can be tested headless from a seed.

**What it risks:** the wide straight-down camera needs tuning on a real phone. Thumbs still cover part of the bottom wall. Variety after ten minutes needs new wells, sidegrade guns and new zombie types; that is sprint 2 or later, not the prototype. The "zombies climbing a wall" association with a well-known film must be kept at a distance through the art direction. If the prototype's first tap does not make the director grin, I would move to THROUGHLINE's slow-motion payoff grafted onto LIGHTWELL's fall chains before trying any other concept.

**Draft vision lines (only if the director chooses LIGHTWELL):**
- Hook: You stand on a gantry over a 30-storey light-well while the dead climb all four walls toward you, and one tap drops the leader into the glow along with everyone beneath him.
- Emotional promise: Vertigo and panic turn into mastery, as the closing ring of hands makes you afraid and patient, precise shots make you feel untouchable.
- Signature mechanic: Every kill falls: a shot climber drops down its column and knocks off every climber below it, so waiting for the stack to grow while it climbs closer is the risk that turns one bullet into a six-body avalanche.

The P1 prototype request for LIGHTWELL is `knowledge/zombie-shooter/vision/prototype-request.md`. It assumes the director chooses LIGHTWELL; if they choose another concept, I will rewrite it.
