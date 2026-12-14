Hook: You stand on a gantry over a 30-storey light-well while the dead climb all four walls toward you, and one tap drops the leader into the glow along with everyone beneath him.
Emotional promise: Vertigo and panic turn into mastery, as the closing ring of hands makes you afraid and patient, precise shots make you feel untouchable.
Signature mechanic: Every kill falls: a shot climber drops down its column and knocks off every climber below it, so waiting for the stack to grow while it climbs closer is the risk that turns one bullet into a six-body avalanche.

# LIGHTWELL: vision

Author: Creative Genius. Working title (see "Originality guardrails"). Status: **proposal, not approved.** The concept was chosen by the Producer on the director's delegation (`decision.md`); the director must still approve this vision (approval kind `vision`, subject `zombie-shooter`).

## The pitch

A shooting game where you kill zombies, played on a phone held upright. You look straight down an old apartment block's light-well, 30 storeys deep. The dead climb toward you up all four walls, out of an orange glow far below. Your finger is the gun. Shoot one and it lets go, and gravity does the rest: it falls, and it takes everyone beneath it in its column. The game is the nerve to let a column stack up while it climbs closer, and then drop the leader.

## The one image

Looking straight down a square shaft of warm lit windows that narrows to a vanishing point of glowing orange fog. Pale figures cling to all four walls, faces turned up toward you. In the centre, one tumbles away into the glow with four more peeling off the wall below it, and a white "x5" floats where it fell.

## The fantasy

You are the last one at the top. You don't run, you don't hide, you hold the rim. The fantasy is not "soldier"; it is **the calm one in the panic**: the person who waits half a second longer than everyone else would, and is right. The player never sees themselves. The headlamp is you, the tracer is you, and the gun-kick is you.

## World and tone

- **The place.** One tall, tired apartment block, the kind built around an open shaft for light and air. Window rhythm, drainpipes, laundry lines cut long ago. The building is the only character with a past: some windows are still lit, a TV still flickers. Nobody is home. We never show who lived here or what happened to them.
- **The glow below.** The bottom of the well is a warm, rotten orange fog. It is never explained. It is where they come from and where they go back to. It makes depth readable and makes every fall land somewhere.
- **The dead.** Climbers, not monsters. Simple, pale, faceless-but-for-eye-sockets figures, arms always reaching up. They are a force of nature, like rising water. They are not people we are asked to mourn, and they are not jokes.
- **Tone: a campfire story with good timing.** The world is melancholy and quiet (wind, a city drone, distant groans). The action has the rhythm of slapstick: a tumble, a pause, a soft thud from far below that arrives late. The player should laugh at a big chain and tense up at a grab. Grim world, comic gravity. If we must choose, we lean toward **cathartic and a little funny**, never toward cruelty.
- **No story in the game.** The well tells it. No dialogue, no lore text, no cutscenes in the small scope.

## Three pillars

1. **Your finger is the crosshair.** Direct touch, shot on `pointerdown`, a reaction in the very next frame. Nothing to learn, nothing between you and the target. Any feature that puts a button, a stick or a menu between the thumb and the dead is cut.
2. **Gravity is the payoff.** Every kill falls, every fall can chain, every chain lands with an honest, late thud. The reward is the tumble, not blood or loot. Any feature that rewards the player with something other than the fall (currencies, unlock pop-ups, gore) dilutes this.
3. **Patience is the risk you choose.** Waiting grows the chain and lets the leader climb closer. Brutes stop short chains; sprinters punish greed. Every lost life is fair, visible and the player's own call. Any threat that takes a life without warning breaks this pillar.

## What the player does, and why it feels the way it does

| Feeling | Made by |
|---|---|
| Vertigo | the straight-down camera, the window rhythm shrinking into fog, the late thud that tells you how deep it is |
| Panic | hands closing in from all four screen edges at once, the grab pulse, a rising tone and a heartbeat |
| Control | zero-spread taps, aim assist that only picks the target, hit-stop and the chain counter |
| Mastery | choosing to wait, then the x5 |

## The 13+ stylised-violence boundary

The violence is **gravity, not injury**. What we show and what we don't:

| We show | We never show |
|---|---|
| a shot climber flinching, flashing white and letting go | blood, wounds, gore, dismemberment, decapitation, exposed bone or organs |
| a body tumbling down the well, arms flung up | a body hitting anything on screen with a visible impact or splat; landings are heard only, far below and out of sight |
| ash-coloured dust bursts on hits | red particles of any kind; red appears only as the danger edge |
| zombies as simple, stylised, non-realistic figures | realistic human faces, recognisable people, children, or living victims |
| grabbing hands on the rim | the player being bitten, hurt or killed on screen; a lost life is a shove, a boom and a camera tip |
| groans and a sprinter's screech | human screams, crying, begging or voices of any kind |

Also: no torture, no lingering on a dying zombie, no slow-motion on a body except the falling silhouette, no gun fetish close-ups, and no real-world weapons by brand or model. Under `#calm`, shake, kick, tip and the red pulse turn off. Flashes stay under 3 Hz.

## What we never do

- **Never a human pyramid.** See guardrails below. This is the line that matters most for originality.
- No gore, no blood, no red particles (see above).
- No loot boxes, no currency, no pay-to-win, no ads aimed at anyone, no energy timers. Monetization, if any ever, is premium only and needs the director's approval.
- No tutorials beyond the word "tap". The first chain teaches the game.
- No buttons or sticks for shooting.
- No cheap deaths: nothing takes a life without the full 1.0 s grab warning, and nothing reaches the rim that wasn't visible climbing for at least 8 s (the frozen opening climbers excepted).
- No narrator, no lore dumps, no named characters in the small scope.
- No second camera. The view is always straight down the well.

## Originality guardrails

The image of "the dead climbing a wall" is strongly tied to a famous film (*World War Z*, 2013), where the dead pile on top of each other into a living ramp. We keep clear of that, on purpose and in every discipline:

1. **Never a human pyramid.** Zombies never climb on, over or onto each other. Each climber holds the wall, alone, in its own window column. Bodies in a column never touch while climbing: if a faster zombie catches up with a slower one in its column, it waits below it (a minimum clear gap; see "Changes to the P1 request"). Contact only ever happens during a fall, and a fall always moves bodies **away** from the player, down and off the wall.
2. **Never a surge, swarm or wave of bodies spilling over the top.** A zombie that reaches the rim grabs it alone, for one second, and is shot or shoved off. No breaching mass, no flood of bodies over the edge.
3. **The point of view is ours.** Straight down from above, looking into a narrowing shaft, in portrait. Never a side view of a wall being scaled, never a city-wall siege.
4. **The verb is ours.** The game is about dropping the leader and the column below, a gravity chain. The film's image is about an unstoppable climb. Ours is about un-climbing.
5. **No borrowing in any discipline.** No characters, designs, sounds, music, names or level layouts from any film or game. The reference games in `concepts.md` (*The House of the Dead*, *Peggle*, *Downwell*) are for feel only. Every asset is procedural or licensed, with a record in `knowledge/asset-registry/registry.json`.
6. **The name.** "LIGHTWELL" is a working title. Before anything public, the Producer must run a name and trademark check and bring it to the director; it is a common architectural word and may already be in use.

## Scope: a small phone-browser game

Target: **scope small**, played in a phone browser (a private claude.ai page: sandboxed iframe, own files only, no CDN, audio after a tap, `#hash` flags only). three.js/ThreeDog now; UE5 is the production engine and is BLOCKED here.

| Step | Contents | Purpose |
|---|---|---|
| **P1 prototype** (building now) | one well, one gun, three zombie types, the 60-second loop, endless waves | answer "does dropping the leader feel great in the first ten seconds?" |
| **Small game** (if P1 passes the director's phone test) | 3 wells, each with one twist: the **apartment block** (the original); a **hospital atrium** (glass walls, you see climbers through two layers of windows); a **stairwell spiral** (columns wind around the shaft, so chains curve). One gun, plus 2 sidegrades that change how chains start, not how much damage you do (a slow heavy round that adds +2 chain mass; a fast light round that never chains). One more zombie type at most. A daily well with a shared seed. In-memory or local best scores only. | 15 to 30 minutes of content, endless replay through seeds and chains |
| **Cut from small scope** | story, characters, a visible player, upgrades or currency, accounts, online leaderboards, multiplayer, more than 3 wells, settings screens beyond mute/calm/haptics | keep the team on the fall |

Run length stays 60 to 180 seconds; restart under 1 s. Performance target on the director's phone is 60 fps with 60 zombies alive, 80 draw calls or fewer.

## Changes to the P1 request

`prototype-request.md` is not edited (the Prototyper is building from it). The vision asks for these changes, routed through the Producer:

1. **No-contact rule in a column (guardrail 1).** The request does not say what happens when a faster zombie (a sprinter) catches up with a slower one in its column. Proposed: a climber never closes to less than a **0.1 m clear gap** (body edge to body edge) below the climber above it; it holds there until the gap opens. Bodies only touch during a fall. Tunable in the JSON. This value was chosen so the scripted chain scenarios in acceptance test 8 (2 m spacing, with a 2.0 m brute: 0.15 m clear) stay valid; a larger gap would change those tests, which must not be weakened, so any larger value needs the Producer to re-plan the test with the Prototyper. Side effect: a sprinter stuck under a climber is slowed, which keeps the 8-second fairness rule safe.
2. **Falling pose.** On the switch to falling, the arms swing up and out (not limp), so the tumble reads as slapstick, not a corpse. Cosmetic only; no test changes.
3. **No new colours or effects beyond the request** are required for P1; the *new* rows in `art-direction.md` (window frame, glow core, UI outline, summary card colours) are optional polish if time allows.

## Honest build notes

- **What's proven:** nothing yet. P1 exists to prove the first tap. If it doesn't make the director grin, my fallback is THROUGHLINE's slow-motion payoff grafted onto LIGHTWELL's falls, before any other concept.
- **Biggest risks:** the wide straight-down camera (95 degrees vertical in portrait) may look distorted or cause discomfort; thumbs may cover the bottom wall; variety after ten minutes depends on the 3 wells and sidegrades; the "wall of dead" association must stay at a distance (guardrails above).
- **Can't be judged here:** feel, tone, comfort and performance on the director's phone. Those are reported as BLOCKED until the director plays it.
- **UE5 production:** BLOCKED (no UE 5.9 workstation in this container). See `art-direction.md` for the production target.
