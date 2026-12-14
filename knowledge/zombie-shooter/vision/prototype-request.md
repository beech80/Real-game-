# LIGHTWELL: prototype request P1

From: Creative Genius. To: the Prototyper, **through the Producer**. The Producer schedules it and sets the build location; once the game is scaffolded I suggest `games/zombie-shooter/web/`, with tunables in `games/zombie-shooter/data/lightwell.tunables.json`.
Status: **request**. It assumes the director chooses LIGHTWELL in `concepts.md`. Nothing here is approved by the director yet; if they choose another concept, this request is void and I will rewrite it.

## The request in one line
**One light-well, one tap, one falling leader, a whole column going with him.**

## Why this first
The whole concept rests on one moment: you drop the top climber and the ones below go with it. If that does not feel great with a thumb on the director's phone in the first ten seconds, no building, gun or zombie type can save it. P1 answers that question, checks whether the chain-timing risk makes players wait, and measures whether the phone holds 60 fps.

## Platform and hosting rules (hard)
- three.js with the studio's ThreeDog kit (`proto/threedog`), running in a phone browser. Prototype engine only; the UE5 version is BLOCKED here (no UE workstation).
- Hosted as a private claude.ai page: sandboxed iframe, scripts and data **only from its own files** (no CDN, no fonts, no remote calls, no WebAssembly). Audio starts only after a tap. Flags are `#hash` only, never query strings.
- Everything is procedural: geometry, materials, particles and sound. No external assets. If anything is borrowed (code, shader, sound), it needs a license record in `knowledge/asset-registry/registry.json` first.
- Data is engine-neutral JSON: **Z-up, metres, seconds**. Convert to three.js Y-up in one place, the loader. All numbers below live in the tunables JSON, never in code.

## The space
- **The well:** a rectangular open shaft, **6.4 m (X) by 14 m (Y)** inside, **110 m deep**. The rim is at Z = 0 and the bottom at Z = -110.
  - Walls have windows every 3 m of height (one per storey) in each column, 1.2 m wide and 1.5 m tall. Draw them as one `InstancedMesh` with an unlit emissive material.
- **Columns:** zombies climb in fixed columns, one per window column.
  - The end walls (Y = ±7) have 3 columns each, at X = -2.1, 0, 2.1.
  - The side walls (X = ±3.2) have 5 columns each, at Y = -5.6, -2.8, 0, 2.8, 5.6.
  - That makes 16 columns. A climber hangs 0.35 m off the wall face.
- **Camera:** at (0, 0, +7), looking straight down (-Z), with no gantry model.
  - Screen-up follows the shaft's long axis in both orientations: +Y in portrait; in landscape, rotate so the long axis is horizontal.
  - The field of view is computed per aspect ratio so the rim rectangle fits the screen with an 8% margin on every side. That is about 95 degrees vertical on a 390 x 844 portrait screen.
  - Both orientations must work. Portrait is primary.
- **The thumb wall:** the end wall at the bottom of the screen sits under the thumbs, so its spawn weight is 0.6 against 1.0 for the other walls (tunable).

## Controls
- **Tap** anywhere: fires one shot at the touch point, with zero spread. The shot goes off on `pointerdown`, not on release.
- **Hold** (finger down for 180 ms or more): automatic fire at a reticle drawn **64 CSS px above the finger**, so the thumb does not cover the target. It follows the finger as it drags.
- **Multi-touch:** both thumbs can fire. All fingers share one fire-rate cap.
- **Aim assist:** a tap snaps to the nearest zombie hitbox within **36 CSS px**. Heads win if a head is within **18 CSS px**. The assist only picks the target; it never moves a shot that already hit.
- **No sticks, no buttons** except a pause button (48 x 48 CSS px minimum, top-right, inside the safe area).
- **Canvas behaviour:** `touch-action: none`, no double-tap zoom, no page scroll.

## The 60-second loop
1. **0 s, the open.** The well is already alive. On the left side wall, middle column (Y = 0), three climbers hang at depths 3.0, 5.5 and 8.0 m. They sway in place and are frozen until the first tap. On the right side wall, middle column, two more hang at 9 and 11 m. A soft pulsing ring marks the top climber. The only text is "tap".
2. **First tap.** It unlocks audio, fires and starts the clock. If it hits the marked climber, a 3-link chain follows within about 1.5 s, and the first distant thud arrives about 4.4 s later.
3. **2 to 60 s.** Waves (table below) rise out of the fog. Climbers come in stacks, so chains are always on offer. Sprinters punish waiting. Brutes stop short chains.
4. **The grab.** A zombie that reaches the rim (Z >= -0.3) grabs it for **1.0 s**. Its hands come over the edge, that screen edge pulses red, and a rising tone plays. It can still be shot: any hit kills a grabbing zombie, the last-chance shot. If the second runs out, you lose 1 of **3 lives** and the zombie is shoved off with no chain.
5. **Fail.** At 0 lives the run ends. The camera tips forward 10 degrees over 0.6 s (a fade under `#calm`), then a card shows: time held, zombies dropped, best chain, score.
6. **Restart.** One tap on the card starts a new run in under 1 s, with no page reload. The open is the same every run, so the first chain is guaranteed every time.

## Exact tunables (starting values; tune on the director's phone)

### Zombies
| Type | Climb speed | HP | Size (height x width) | Head radius | Readability cue (not colour alone) |
|---|---|---|---|---|---|
| Climber | 1.5 m/s | 2 | 1.7 x 0.55 m | 0.26 m | baseline silhouette, arms reaching up |
| Sprinter | 3.0 m/s | 1 | 1.7 x 0.40 m (thin) | 0.24 m | thin, glowing eyes, a 400 ms screech when it leaves the fog |
| Brute | 0.75 m/s | 10 | 2.0 x 0.90 m (wide) | 0.30 m | wide shoulders, a pale band, a slower heavy sway |

- **Damage:** body hit 1, head hit 2. A grabbing zombie dies to any hit.
- **Spawn depth:** 26 to 34 m below the rim, emerging from the fog, so the fog is the warning.
- **Stacks:** climbers in a stack are 2.5 m apart in one column.
- **Max alive:** 60. Spawns wait while the cap is reached.

### Gun
| Tunable | Value |
|---|---|
| Fire-rate cap (all fingers) | 8 shots/s (minimum 125 ms between shots) |
| Tap buffer | one tap within 60 ms of the cap is queued, not dropped |
| Hold auto-fire rate | 7 shots/s |
| Hold threshold | 180 ms |
| Spread, tap | 0 degrees |
| Spread, hold | 0.5 degrees base, +0.3 degrees per shot, 2.0 degrees max, recovers at 6 degrees/s |
| Magazine | 12 |
| Reload | automatic when empty, 0.9 s; a dry click on taps during reload |
| Camera kick | 0.35 degrees per shot, recovers in 90 ms |

### Falls and chains (the signature)
- **The fall:** a killed zombie lets go and falls along its wall with g = 9.81 m/s² from rest. It has a cosmetic spin (random 2 to 5 rad/s) and drifts at most 0.6 m off the wall.
- **Knock-off rule:** during the fall, any climber on the **same wall** within **0.7 m laterally**, inside the Z interval the body swept this tick, is knocked off. It becomes falling and joins the same chain.
- **Chain mass:** each link adds 1. A falling body with chain mass below **4** that reaches a brute bounces off it and stops knocking anyone. At mass **4 or more** the brute is knocked too and adds **3** to the mass.
- **Chain display:** for chains of 2 or more, a white "xN" counter floats at the first kill's position for 1.2 s.
- **Removal:** falling bodies are removed once they enter the fog beyond 45 m depth.
- **The thud:** each landing thud is honest. Its delay is `sqrt(2 x (110 - d) / 9.81) + 110 / 343` seconds, where d is the depth where the body started falling. At most 4 thuds per second play; the rest are dropped.

### Feel
| Tunable | Value |
|---|---|
| Hit flash (non-lethal) | zombie emissive white for 50 ms, no hit-stop |
| Hit-stop, body kill | 40 ms |
| Hit-stop, head kill | 60 ms |
| Hit-stop, chain reaches link 3 | +20 ms, once per chain |
| Hit-stop, brute kill | 110 ms |
| Hit-stop cap | 160 ms total in any 1 s window |
| Screen shake (trauma model) | offset = trauma² x 12 CSS px, rotation = trauma² x 1.5 degrees, decay 2.0 per second |
| Trauma added | shot 0.06, kill 0.12, head kill 0.18, brute kill 0.45, life lost 0.7 (capped at 1.0) |
| Tracer | from a gun point just below the bottom-centre of the screen to the hit, 45 ms fade |
| Dust burst | 24 particles on a kill, 40 on a head kill, 0.6 s life |

During hit-stop the simulation pauses. Rendering, the flash, particles starting and audio carry on.

### Waves (times from the first tap)
| Wave | Starts at | Climbers | Sprinters | Brutes | Pattern |
|---|---|---|---|---|---|
| Open | 0 s | 5 (placed) | 0 | 0 | see "The 60-second loop" |
| 1 | 2 s | 6 | 0 | 0 | two stacks of 3 |
| 2 | 12 s | 10 | 2 | 0 | stacks of 2 to 4 |
| 3 | 24 s | 12 | 3 | 1 | the brute sits in the middle of a stack |
| 4 | 36 s | 16 | 5 | 1 | stacks of 3 to 5 |
| 5 (surge) | 48 s | 20 | 6 | 2 | stacks of 4 to 6 on every wall |
| Endless | every 12 s after 60 s | previous x 1.2 | previous x 1.2 | +1 every 2 waves | climb speed +3% per wave, capped at +30% |

- Spawns within a wave are staggered 0.3 s apart.
- Everything is seeded (`#seed=N`, default 1) on a **fixed 60 Hz simulation step**, so a run is exactly reproducible.

### Scoring
- A kill scores 100 x its link number in the chain (the first link scores 100, the fifth 500).
- A head kill adds 50.
- No currency, no unlocks, no store.

## The feel checklist (the build must pass all of these)
- **Hit feedback, in layers:** the muzzle flash and tracer appear in the frame after the tap, plus a hit tick sound, a white flash, a dust burst, hit-stop, trauma shake and the chain counter. Every audio cue has a visual twin, and Android haptics are a bonus only.
- **Readable threats:**
  - The headlamp lights the nearest climbers brightest, so closeness reads as brightness.
  - Sprinters and brutes read by silhouette as well as colour.
  - The grab shows hands on the rim, a red edge pulse at 2 Hz (under the 3 Hz flash limit) and a rising tone.
  - No zombie can take a life without the full 1.0 s grab warning first.
- **Fair fail state:** every lost life traces back to a zombie the player could see climbing for at least 8 s (a sprinter from the fog at the minimum spawn depth takes about 8.6 s to reach the rim). The opening climbers are the exception: they are visible and frozen before the clock starts.
- **Fast restart:** one tap, under 1 s, with the same guaranteed opening chain.
- **Pause:** the game pauses on `visibilitychange` and on the pause button. Resuming needs a tap, which also resumes audio.

## The look (procedural only)
**Idea:** a warm, rotten glow rising from far below, and a cold, small headlamp from above. Threat is lit from beneath like a campfire story; anything close to you is caught in your own light.

| Role | Hex | Notes |
|---|---|---|
| Wall | `#5E5A63` | Lambert material, the only lit surface besides the zombies |
| Window, lit (30%) | `#FFC46B` | emissive; makes the storey rhythm and depth readable |
| Window, dark (65%) | `#1A1820` | |
| Window, TV flicker (5%) | `#6FA8FF` | slow flicker, at most 1 Hz |
| Fog | `#3A2232` | exponential; a climber at 30 m depth is about 70% fogged |
| Bottom glow | `#F07A3A` | emissive plane at Z = -110 plus a big additive radial sprite seen through the fog |
| Climber body / head | `#9DB5A8` / `#C9D6C4` | pale sage; dark eye sockets `#101014` |
| Sprinter | body `#B7AE93`, eyes `#FF4A5E` emissive | also thinner (shape cue) |
| Brute | body `#6E7F78`, band `#D9D2BF` | also wider (shape cue) |
| Headlamp | `#FFF1D6` | SpotLight at the camera, 55 degree angle, penumbra 0.6, distance 45 m, no shadows |
| Hemisphere | sky `#3A3550`, ground `#F07A3A`, intensity 0.6 | the uplight from the glow |
| Muzzle and tracer | `#FFE08A`, `#FFF4C2` | additive |
| Dust | `#E6D8BC` | ash, not blood: no red particles anywhere |
| Danger edge | `#E0303F` | the grab pulse only |

- **Geometry:** zombies are boxes and capsules (torso, head sphere, two arm boxes reaching up). Draw them with one `InstancedMesh` per part per type, about 9 draw calls in total.
- **Budget:** 80 draw calls or fewer, 80k triangles or fewer, device pixel ratio capped at 2.
- **Post-processing:** none by default. `#bloom` turns on one bloom pass for measurement only; it is the first thing cut.

## Audio (procedural WebAudio only)
- **Mix and limits:** master gain, then a DynamicsCompressor (threshold -12 dB, ratio 6), then the output. At most 24 voices; the oldest is stolen. The context is created or resumed on the first tap only.

| Cue | Recipe |
|---|---|
| Gunshot | 120 ms white noise through a bandpass at 1.8 kHz (Q 0.8), 1 ms attack, exponential decay of 90 ms; plus a sine thump falling from 110 to 45 Hz over 80 ms; plus a well tail of noise lowpassed at 600 Hz for 250 ms at -18 dB. Pitch and filter vary by ±5% per shot. |
| Body hit tick | triangle wave, 1.6 kHz, 30 ms |
| Head hit | square wave at 2.6 kHz for 35 ms plus a sine "ping" at 3.9 kHz for 60 ms |
| Kill | sine "thock" falling from 180 to 90 Hz over 70 ms |
| Chain link | rising pentatonic notes, one per link (C5 D5 E5 G5 A5 C6, then repeat an octave up), sine plus triangle, 150 ms, panned by screen X |
| Fall whoosh | noise through a bandpass sweeping from 1,200 to 300 Hz over 1.2 s, fading, panned |
| Landing thud | sine falling from 70 to 40 Hz over 200 ms plus lowpassed noise, -20 dB, delayed by the honest fall time (see above) |
| Groan | sawtooth at 95 to 140 Hz through two formant bandpasses (500 and 1,100 Hz) with slow vibrato, every 2 to 5 s from a random zombie, volume set by distance |
| Sprinter screech | FM synthesis, carrier 900 Hz, modulator 37 Hz, 400 ms |
| Grab | heartbeat (two 55 Hz thumps every 0.8 s) plus a sine rising from 300 to 600 Hz over the 1.0 s |
| Reload | two noise clicks (8 ms, highpassed at 3 kHz) at 0 and 0.75 s |
| Life lost | a low boom, then a downward detune |
| Ambient bed | wind (noise lowpassed at 300 Hz with a slow LFO) at -30 dB, and a city drone (55 Hz sine) at -34 dB |

- **Haptics:** only if `'vibrate' in navigator`: 12 ms on a kill, 40 ms on a lost life. Off with `#nohaptic`.

## Flags (`#hash` only)
- `#debug`: fps, frame time p50/p95/p99, draw calls, live zombie count and the measured `baseLatency`/`outputLatency`.
- `#seed=N`: the run's random seed.
- `#calm`: no shake, no camera kick, no camera tip, and no red pulse (the hands still show).
- `#mute`: no audio.
- `#nohaptic`: no vibration.
- `#bloom`: one bloom pass, for measuring its cost.
- `#test`: exposes test hooks on `window.__lightwell` (state, event log, the projected screen position of any zombie, live tunables, frame counter).
- `#tune=alt`: loads `lightwell.tunables.alt.json`, for tests.

## Acceptance tests (Playwright Chromium, headless under xvfb with lavapipe)
**Setup:** touch emulation (`hasTouch`, `isMobile`) at 390 x 844 and 844 x 390, URL flags `#test#seed=1`. These tests prove logic only. Do not weaken any test to make it pass.

1. **Load:** the page reaches its ready state, there are zero console errors, every request is same-origin, and no URL carries a query string.
2. **Audio gate:** before the first tap there is no AudioContext, or it is `suspended`. After `touchscreen.tap`, it is `running`.
3. **The opening chain:** tap at the hook-reported screen position of the marked opening climber. That climber is `falling` within 2 frames, and the chain reaches exactly 3 links within 3.0 s of game time.
4. **Input to flash:** the frame index of the muzzle flash minus the frame index of `pointerdown` is 1 or less.
5. **Fire-rate cap:** 30 taps spread evenly over 1.0 s produce 9 shots or fewer (8 plus one buffered), and no two shots are less than 124 ms apart.
6. **Hit-stop:** a head kill freezes the simulation clock for 60 ms (± one frame). Over a scripted 1 s burst of kills, total hit-stop is 160 ms or less.
7. **Damage table:** using scripted rays at known hitboxes:
   - a climber dies to 1 head hit or 2 body hits;
   - a sprinter dies to 1 hit;
   - a brute dies to 10 body hits;
   - a grabbing zombie dies to any hit.
8. **Chain rules:** two scripted scenarios on one column, each run twice with the same seed, giving identical event logs:
   - **A:** climbers at 2, 4, 6 and 8 m, a brute at 10 m and a climber at 12 m. Kill the top climber: the chain has 4 links, the brute stops it, and the climber at 12 m survives.
   - **B:** the same column with a fifth climber above the brute. Kill the top climber: the brute and the climber at 12 m are knocked off.
9. **Honest thud:** each landing thud's scheduled time equals the fall-time formula (to within 1 ms).
10. **Fail and restart:** after a first tap at the screen centre (empty shaft, which hits nothing), with no further input, the opening climbers reach the rim at about 2.8, 4.5 and 6.1 s, so the run ends between 5.0 and 8.0 s of game time and the summary card is visible. One tap starts a new run within 1.0 s with score 0 and 3 lives, with no page navigation.
11. **No hard-coding:** the live tunables deep-equal the JSON file. With `#tune=alt` (climber speed 3.0 m/s), the climb speed measured over 1 s is within 2% of 3.0.
12. **Interruption:** a hidden `visibilitychange` stops the simulation clock and suspends audio. Becoming visible plus a tap resumes both.
13. **Layout:** in both orientations:
    - the projected rim corners are inside the viewport with a margin of 5% or more;
    - the pause button is 48 x 48 CSS px or larger and positioned with `env(safe-area-inset-*)` padding;
    - the canvas has `touch-action: none`;
    - a swipe does not scroll the page.
14. **Calm mode:** with `#calm`, the camera offset stays 0 through a scripted brute kill and a lost life.
15. **Payload:** the first load is under 3 MB uncompressed, all from own files.
16. **Perf sanity (no pass/fail on fps):**
    - Log p50 and p95 frame time over 20 s of scripted play with 60 zombies alive, and the draw call count.
    - Assert only that draw calls are 80 or fewer.
    - Label the frame times "headless lavapipe sanity check, not a phone number".

**Screenshots for the evidence folder, in both orientations:** the open, the first chain mid-fall, 40 s in with a brute on screen, a grab warning, and the summary card.

## What only the director can judge
These are judged on the director's own phone, as a human. Agents attach evidence and never answer for the director.

1. **Does the first tap make you grin?** Does dropping the leader feel great, with sound and muted?
2. **Tone:** do the falls read as cathartic and a bit funny, or grim? Is the violence level right for 13+?
3. **The risk:** did you ever *choose* to wait for a column to stack up? Did it pay off?
4. **Comfort:** does the straight-down wide camera give pleasant vertigo or nausea? Do your thumbs hide threats?
5. **Phone performance:** turn on `#debug` and report the phone model and browser, average fps, p95 and p99 frame time during the wave 5 surge, with and without `#bloom`, and the audio latency reported.
6. **One more run?** Did you restart without being asked?

Anything that cannot be measured here (for example, the director's phone) is reported as **BLOCKED** with the reason, never estimated as if measured.

## What NOT to build
- No menus, settings screen, title screen or tutorial text beyond "tap".
- No guns beyond the one, no upgrades, currency, unlocks, store, ads, accounts or leaderboards.
- No saves, except an in-memory best score.
- No story, no gantry or character model, no gore and no red particles.
- No physics engine: falls are kinematic and the knock-off rule is the one written above.
- No post-processing by default.
- No external assets or code without a license record.

## Timebox and hand-back
- **Timebox:** about 1 day of Prototyper time.
- **If time runs short, cut in this order:** the ambient bed, groans, dust particle counts, landscape support, then sprinters.
- **Never cut:** tap-to-shoot, the opening chain, the fall and knock-off rule, hit-stop, the grab warning, fail and restart.
- **If it misses 60 fps:** stop polishing and report the numbers and the costliest systems. I will propose cuts before the look is lowered.
- **Hand back:** the build, how to open it on the phone, the test results, the screenshots, and an honest list of what did not work.
- **Review:** the Prototyper never reviews its own build. I give the vision check ("does dropping the leader feel great in the first ten seconds?"). A reviewer from another discipline gives the domain review. The director answers the questions above.
