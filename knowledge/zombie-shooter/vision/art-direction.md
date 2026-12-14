# LIGHTWELL: art direction, lighting, camera, VFX and audio mood

Author: Creative Genius. Status: **proposal, not approved** (see `decision.md`). Concept art through Unreal Canvas is BLOCKED (no UE 5.9 machine), so this document is written direction only. **Everything in the "now" sections is achievable procedurally in three.js** (ThreeDog kit, no external assets, no post-processing by default). The colours match `prototype-request.md`; the additions here are marked *new*.

## The one rule

**Warm rot from below, cold small light from above.** Threat is lit from beneath like a campfire story. Anything close to you is caught in your own headlamp. Distance reads as orange and fog; closeness reads as pale and bright.

## Palette

| Role | Hex | Notes |
|---|---|---|
| Wall concrete | `#5E5A63` | Lambert; the only lit surface besides the zombies |
| Window, lit (30%) | `#FFC46B` | emissive; storey rhythm and depth |
| Window, dark (65%) | `#1A1820` | |
| Window, TV flicker (5%) | `#6FA8FF` | at most 1 Hz |
| Window frame / sill *new* | `#47434C` | a slightly darker band around each window instance, baked into the same instanced mesh or a second one |
| Fog | `#3A2232` | exponential; about 70% at 30 m depth |
| Bottom glow | `#F07A3A` | emissive plane plus additive radial sprite |
| Glow core *new* | `#FFB070` | small hot centre of the radial sprite, so the vanishing point reads as a source |
| Climber body / head | `#9DB5A8` / `#C9D6C4` | pale sage |
| Eye sockets | `#101014` | |
| Sprinter | body `#B7AE93`, eyes `#FF4A5E` emissive | also thinner |
| Brute | body `#6E7F78`, band `#D9D2BF` | also wider |
| Headlamp | `#FFF1D6` | |
| Hemisphere | sky `#3A3550`, ground `#F07A3A` | intensity 0.6 |
| Muzzle / tracer | `#FFE08A` / `#FFF4C2` | additive |
| Dust (ash) | `#E6D8BC` | no red particles anywhere |
| Hit flash | `#FFFFFF` | 50 ms emissive |
| Danger edge | `#E0303F` | the grab pulse only, 2 Hz |
| UI text and chain counter *new* | `#FFFFFF` with a `#1A1820` 2 px outline | readable on lit windows and fog alike |
| Summary card *new* | panel `#1A1820` at 85% opacity, text `#F4EEE2`, best-chain number `#FFC46B` | |

**Colour discipline:** red (`#E0303F`, `#FF4A5E`) is reserved for danger: the grab edge and sprinter eyes. Gold/amber is reward (windows, glow, counter highlights). Sage is the dead. No other hue families. Every gameplay cue also has a shape or motion cue, so colour-blind players lose nothing.

## Lighting (three.js now)

- **Headlamp:** one `SpotLight` at the camera, 55 degree cone, penumbra 0.6, 45 m range, no shadows. Its falloff is the gameplay: the nearest climbers are the brightest.
- **Uplight:** one `HemisphereLight` (sky `#3A3550`, ground `#F07A3A`, 0.6). It makes the undersides of zombies warm, like a campfire.
- **Windows:** unlit emissive, no lights. They are the storey ruler and must stay visible through the fog for about the top 30 m.
- **No real-time shadows, no post-processing** by default. `#bloom` is measurement only and the first thing cut.

## Silhouettes (read at 40 px tall, from above)

Seen straight down, a figure is mostly a head, shoulders and two arms. So silhouettes are designed **from above**:

| Type | From-above read | Build (procedural) |
|---|---|---|
| Climber | a round head with two arms reaching up past it in a "V" | capsule torso, sphere head, two thin boxes for arms |
| Sprinter | narrow, arms tucked closer, two red eye points | thinner torso and arms, emissive eyes |
| Brute | very wide shoulders, a pale band across them, arms short and spread | wide box torso, band strip, slower heavier sway |
| Falling body *new* | arms flung up and out, spinning, never limp | rotate the arm boxes outward on the switch to "falling"; cosmetic spin 2 to 5 rad/s |
| Grabbing hands | two pale hands and forearms over the screen edge | the arm boxes plus two flat hand boxes, drawn on the rim |

**Pose rules:** arms always reach **up toward the player**. Climbers in a column never touch, overlap or reach for each other (originality guardrail: never a human pyramid). The sway is a slow pendulum, out of phase per climber, so a column never moves as one mass.

## Camera

- Straight down the shaft (-Z), from 7 m above the rim, about 95 degrees vertical on a 390 x 844 portrait screen; the field of view fits the rim with an 8% margin per side.
- Screen-up follows the shaft's long axis. Portrait is primary; landscape rotates the view.
- No gantry or player model. The player is the headlamp, the tracer and the kick.
- Motion: kick 0.35 degrees per shot; trauma-model shake; a 10 degree forward tip over 0.6 s on the last life lost. All off under `#calm`.
- **Comfort note:** a wide straight-down view can feel distorted at the edges. If the director reports discomfort, try (in order) a narrower FOV with the rim allowed to crop slightly at the long ends, then a 3 to 5 degree forward tilt. Never add camera bob.

## VFX (procedural, cheap)

| Effect | Look | Budget |
|---|---|---|
| Muzzle flash | a short additive star from the bottom-centre gun point | 1 sprite, one frame after the tap |
| Tracer | a thin additive line to the hit, 45 ms fade | 1 line |
| Hit flash | the zombie turns white for 50 ms | per-instance colour |
| Dust burst | ash puff, 24 particles (40 on a head kill), 0.6 s, drifts down the well | one `Points` pool |
| Chain counter | white "xN" at the first kill, scales up 10% on each new link, 1.2 s | DOM or sprite text |
| Fall trail *new* | none, on purpose: the falling silhouette against the glow is the effect | 0 |
| Grab | hands on the rim, red edge pulse at 2 Hz | a CSS edge or a screen quad |
| Fog swallow | falling bodies fade into the fog and are removed past 45 m | 0 |

No blood, no decals, no splats, no gibs. Landings are never shown.

## Audio mood

- **The bed:** wind down a concrete shaft and a low city drone. Lonely, not scary. Quiet enough that the gun is loud.
- **The gun:** a dry crack with a short concrete-well tail. Punchy, not militaristic.
- **The reward:** chain links play a rising pentatonic phrase, so a long chain is literally a little melody. This is where the slapstick lives: the music of the tumble.
- **The depth:** the honest, late, soft thud from far below. Never loud, never gory.
- **The threat:** formant groans from random climbers, a sprinter screech, the grab heartbeat and rising tone.
- **Never:** human screams, voices, crying, or wet/gore sounds. All synthesised in WebAudio (recipes in `prototype-request.md`); any sample or borrowed code needs a license record first.
- **Sound off:** every cue has a visual twin, so the game plays fully muted.

## UE5 production target (BLOCKED here)

Unreal Engine 5 is the production engine. It cannot run in this container (no UE 5.9); compile, PIE and package are BLOCKED and would run on a UE workstation through `Tools/unreal/build/build.py`. The direction carries over unchanged; the tools improve:

- **Lighting:** Lumen with the glow as a real emissive source, so the orange actually bounces up the walls; a volumetric fog column; the headlamp as a spot with soft shadows on near climbers only.
- **Characters:** stylised (not realistic) zombie meshes keeping the same from-above silhouettes and palette; Chaos ragdolls blended from a scripted "arms flung up" pose for falls, kept non-gory.
- **VFX:** Niagara ash, dust and a heat shimmer over the glow core. Still no blood.
- **Audio:** MetaSounds for the procedural gun, chain melody and honest delayed thuds; convolution reverb sampled from a real concrete shaft (licensed or recorded by us).
- **Environments:** the three small-scope wells (apartment block, hospital atrium, stairwell spiral), modular kits, each asset with a license record.
- **Platform:** a phone-browser build is not a UE5 strength; production platform choice (native mobile versus keeping a web build) is a director decision to raise before production.
- **Concept art** via Unreal Canvas is requested through the Producer once a UE workstation exists; hero art needs the director's approval.
