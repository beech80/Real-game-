# UNDERSONG: art and audio direction

Author: Creative Genius. Status: **proposal** (part of the vision the director approves, subject `undersong`).
Audience: a code-only art team (shaders, procedural geometry, particles, light) and whoever builds the audio. Concept art through Unreal Canvas is BLOCKED (no UE workstation), so this document is the reference. All numbers are starting values to tune on the director's phone; they belong in `games/undersong/data/` as engine-neutral JSON, never hard-coded.

## 1. The rule of the look
**Darkness is the canvas; light is the voice.** At rest, at least 85% of the screen is true black. During an echo, at least 60% stays black. Nothing has a filled, textured, lit surface the way a normal 3D game does; the world exists as **lines and edges of light** drawn by sound, plus faint surface fill at the moment of contact. Warm light belongs only to living or woken things (the calf, woken bells); everything the echo reveals is cool. That warm/cool split is the whole emotional grammar of the image.

## 2. Palette

| Role | Hex | Notes |
|---|---|---|
| Void | `#000000` | True black. On OLED phones it is literally off; use it. No vignette, no gradient. |
| Deep water haze | `#020A10` | Only as distance fog inside the lit ring; never as background fill. |
| Wavefront core | `#F2FEFF` | The leading edge of the ring, brightest value in the game. |
| Echo line (near) | `#BFF6FF` | Revealed edges within ~15 m. |
| Echo line (far) | `#2FA8C8` | Revealed edges at the ring's reach; interpolate by distance. |
| Echo surface fill | `#0E3A4A` | Faint face fill at contact, 4 to 8% intensity. |
| Stone | `#8FD9EA` lines | Cool, matte, steady. |
| Glass | `#E6FBFF` lines, sparks `#A8E8FF` / `#FFC9F0` / `#C9FFD8` | The only place a prismatic tint appears. |
| Kelp (S2+) | `#3FD6A6` lines, fill `#0B2E25` | The only green. Soft, never sharp. |
| Bronze (asleep) | `#E0A85A` | A warm hint on bells caught by the ring: a promise. |
| Bronze (woken) | `#FFC46B` lines, core `#FFE3A8`, halo `#FF9E3D` at 20% | The only permanent light in the world. |
| Calf body | `#FFE6B8` rim, `#FFF6E4` core | Warm, small, alive. |
| Calf song (throat glow) | `#FFFFFF` to `#FFE6B8` | Flashes at the moment of singing. |
| Pod answer (S2+) | `#C9C2FF` wavefront, `#8E84E8` lines | Cool violet: other, older, kind. |
| Swim thread (song playback) | `#FFD9A0` | Thin warm line of the path taken. |

Colour-blind safety: materials must also differ in **luminance and line pattern**, not only hue (see section 4 and screenshot test 2).

## 3. The echo reveal: rings, lines and edges

### How the ring expands and fades (one speed of sound for light and sound)
- The ring is a spherical wavefront centred on the calf's head at the moment of singing. It travels at the **play speed of sound, c = 74 m/s** (see section 11). The ring and the echo audio use the same constant; they can never disagree.
- **Tap (short note):** wavefront band width 0.8 m; max reach 40 m, reached in 0.54 s; at max reach it dissolves over 0.15 s. Wavefront brightness falls as (1 - r/reach)^1.5 so the far edge is a whisper.
- **Hold (long note, 0.3 to 1.5 s):** same speed (sound does not go faster because you sing longer). Band width grows with hold time, 1.5 m to 3.0 m; reach grows from 50 m to 70 m (0.68 s to 0.95 s to arrive). Softer, broader wavefront; revealed lines linger longer.
- **What a surface does when the wavefront passes it** (per fragment, from world-space distance to the pulse origin):
  1. **Contact flash:** for 0.06 s the edge burns at 2.5 times its settled brightness in wavefront core colour.
  2. **Afterglow hold:** settled line brightness for 0.6 s (tap) or 1.2 s (hold).
  3. **Fade:** to zero over 1.4 s (tap) or 1.8 s (hold), ease-out, cooling from near colour toward far colour as it fades.
  Total visible life after contact: about 2.0 s (tap), 3.0 s (hold). Then the dark takes it back. Up to 4 overlapping pulses are tracked; older ones are dropped first.
- **The returning echo, visible:** at each echo's honest return time, a faint inward shimmer (a thin ring, 15% brightness) converges on the calf from that surface's direction, and the calf's rim flickers once. Deaf and muted players see the timing that hearing players hear. Haptic tick at the same instant where supported.

### Line and edge treatment
- **Primary edges:** precomputed crease edges (dihedral angle above 25 degrees) drawn as screen-space thick lines, 1.5 px at device pixel ratio, 2.5 px on the wavefront. Not 1-px GL lines: they vanish on 3x phone displays.
- **Fresnel rim on faces:** faces show only a rim term (grazing angles brighten) at 4 to 8% fill, so curved forms (columns, bell, calf) read as volumes without being filled.
- **Procedural detail lines** in the fragment shader, world-space, so we never model them: masonry courses on stone, leading in glass, growth ribs on kelp, sound-bow rings on bronze.
- **Depth:** line brightness and saturation drop with distance from the camera; far lines go toward `#2FA8C8` and thin to 1 px. Three depth layers must always be readable (near, middle, far).
- **Particles (marine snow):** about 2,000 points, 1 to 2 px, drifting down at 0.05 m/s with slow lateral wander. Invisible in the dark; they sparkle only when the wavefront passes and fade with the afterglow. They are what makes the water feel like water.
- **Bubbles:** 6 to 12 tiny rising rings from the calf's blowhole on each sung note.
- **Post-processing:** one cheap bloom on the wavefront and warm lights only (threshold high). No full-screen haze, no film grain, no chromatic aberration, no lens flare. If bloom costs the 60 fps target, it goes and the lines get a baked glow instead.

## 4. How materials read

| Material | Line look | Contact behaviour | Afterglow | Detail lines |
|---|---|---|---|---|
| **Stone** (walls, columns, floor, vault) | Steady, even, matte; medium brightness | Plain flash | Standard timing | Masonry courses and joints, a few cracks |
| **Glass** (rose window, lamps) | Brightest and thinnest; dashed glints along the line | Flash then 3 to 5 prismatic sparks travel along the tracery | Shimmers (brightness wobble 8 Hz, 10%) then fades | Leading pattern, radial tracery |
| **Kelp** (S2+) | Soft, slightly blurred, green | No flash: a slow swell over 0.25 s | Sways with the water; dims what is behind it by 50% | Vertical ribs, gently moving |
| **Bronze** (bells) | Thick, warm hint even asleep | Flash, then a ripple that travels around the rim | Lingers twice as long as stone, pulsing at the bell's rhythm | Sound-bow rings, a raised band, an inscription band of abstract marks (never real text) |

In grayscale, stone is mid-grey solid, glass is bright dashed, kelp is soft and blurred, bronze is thick and pulsing. That must hold.

## 5. The calf
- **Scale:** about 1.2 m long against a 60 m nave and an 8 m bell. Smallness is the point.
- **Form:** procedural: a soft tapered body (lathe or metaball-style SDF), two rounded pectoral fins, a broad fluke, a gentle forehead dome, one small dark eye per side with a single catchlight. No cartoon eyes, no mouth expression, no cute exaggeration beyond a slightly large head (calf proportions).
- **Look:** translucent warm glow, rim `#FFE6B8`, core `#FFF6E4`, lighting only about 1.5 m around itself (a faint pool on nearby stone, never enough to see the room). It is the only warm thing in the first ten seconds.
- **Motion:**
  - Idle: drifts, fluke beats at 0.4 Hz, the whole body breathing light every 4 s (the only invitation to tap).
  - Cruise: fluke at 1.1 Hz; a travelling body wave from mid-body to tail, tail amplitude 8% of body length.
  - Burst (long drag): fluke at 2 Hz, then a glide.
  - Turns: banks up to 25 degrees into the turn, head leads, tail follows with 0.15 s lag. Never snaps.
  - Singing: throat glow flashes, body contracts 4% for 0.1 s then releases; the ring starts from the head, not the centre. Holding a note: the body holds still and glows brighter as the note grows.
  - The response to input is immediate (within one frame) even though the motion eases.

## 6. The woken bell's permanent light
- On waking: a gold bloom spreads from the clapper outward over 1.5 s, the inscription band lights last, and one strong warm ring (gold, not cyan) rolls out to 30 m, lighting the surrounding stone in warm lines as it passes.
- After that, forever: lines in `#FFC46B`, core `#FFE3A8`, a soft halo sprite of radius 6 m at 20%, breathing at 0.25 Hz. The bell permanently lights stone within 12 m at 15% line brightness, warm-tinted. Woken bells are landmarks: from anywhere in the district the player can see them and navigate by them.
- Nothing else in the world is permanently lit. Do not dilute this.

## 7. The pod's answer (S2+)
- Arrives from outside the reveal range as an inward-travelling arc, brightest on the side of its source and fading around the back, `#C9C2FF`. Slower than the player's ring (it travels the same speed, but starts far away, so it takes seconds to arrive: that wait is the drama).
- Lines it reveals are violet, thinner, and fade slowly. It reveals the route toward the pod, not the whole space.
- Never shown as a creature in sprint 1 or 2. The pod is heard and seen as light before it is ever seen as whales.

## 8. Composition in portrait
- Camera: third person, behind and above the calf, 30 to 35 degrees down, 6 to 8 m back, slow follow (0.3 s lag), with a gentle automatic tilt up when the calf is under tall space so the vault and the bell enter the frame. Portrait suits vertical architecture: use it.
- Calf at the horizontal centre, 58% down the screen, so more of the world lies ahead and above.
- The thumb lives in the bottom third; nothing important is placed there. Respect notch and home-indicator safe areas.
- Key compositions to design for: looking up the nave from the floor; the bell's rim above the calf; the rose window behind the calf on the way out.
- No HUD. A tiny debug overlay exists only behind a URL flag.

## 9. What to avoid
- Neon, synthwave grids, magenta-cyan retro palettes, or "hacker" wireframes. This is reverent, not retro.
- Full-screen fog or bloom haze that greys the black. The black must be absolute.
- Filled, textured, conventionally lit surfaces. If a wall can be seen without singing, it is wrong (except near woken bells).
- Any horror language: red, flicker, jump scares, creatures with teeth, heartbeat audio, sudden silence used as threat.
- The flat, top-down white-ripple look of existing sound-as-light horror games. We are 3D, layered in depth, warm against cool, and about architecture.
- A cartoon calf (big glossy eyes, smiles, bouncing). It is a small animal, drawn with dignity.
- Real text, real-world religious symbols or real buildings on the ruins. The architecture is original: invented vaults and bells, abstract inscription marks.
- Anything copied or traced from other games, films or artists. References are for principle only.

## 10. Three screenshot tests (the art must pass all three)
1. **The one-image test.** A frame captured mid-expansion of a hold note in the nave, viewed on a phone at arm's length: a person who has never seen the game says "underwater cathedral" (or equivalent) within 3 seconds; the calf, the ring, a column and the bell's rim are all readable; at least 60% of the frame is true black.
2. **The material test.** One muted frame in which stone, glass and bronze (and kelp from S2) are all lit by the same ring, converted to grayscale: a viewer can tell each material apart by line alone.
3. **The kept-light test.** A frame taken at the far end of the nave after the bell is woken, scaled down to a quarter-size thumbnail: the woken bell is instantly findable as the warmest, only permanent light, and the calf is the only other warm point.

---

## 11. Audio direction

### Principles
Sound and light carry the same information. Every echo is honest in delay, direction and material. Every note is in key, so whatever the player does, it is music. Headphones are the intended experience; the phone speaker must still work; muted must still be fully playable.

### Echo delay honesty, and the scale
- Real speed of sound in water: about **1,480 m/s**. At that speed an echo from a wall 30 m away returns in about 41 ms, which the ear fuses into the original note: it would sound like reverb, not an answer.
- **Play speed of sound: c = 74 m/s, a 1:20 scale (1480 / 20).** World distances stay in real metres; only the speed is scaled. The same c drives the visible ring.
- Echo delay = 2 x distance / c. Examples: a column 5 m away answers in 0.14 s; the 30 m vault in 0.81 s; the apse 55 m away in 1.49 s.
- Per pulse, cast rays (for example 48 directions), group hits by material and 2 m distance bins, and voice at most 8 echoes per pulse, nearest and largest first. Each echo is panned to its true direction (HRTF for the nearest 4, equal-power panning for the rest), loses level with distance (inverse distance), and loses high frequencies with distance (low-pass falling from 8 kHz at 5 m to 1.5 kHz at 70 m) because water swallows highs.
- Never cheat the delay to make a room "feel" better. If a room sounds wrong, change the room.

### The calf's voice
- A warm, rounded, wordless "oo" voice: sine plus a soft formant and a breath of noise at the onset.
- Pitches come from one pentatonic mode in the district's key, so nothing can clash. The pitch follows the player's tap rhythm and position (exact mapping is a design task); the vision requirement is that it is always in key and never random.
- Tap: 0.25 s note. Hold: up to 1.5 s, with a gentle vibrato that grows after 0.5 s.

### Material voices (the echo answers in the voice of what it hit)
- **Stone:** a soft low thud, filtered noise plus a 80 to 140 Hz sine body at the root of the key, decay 0.25 s, dry.
- **Glass:** 2 to 4 inharmonic partials between 1.5 and 4 kHz, bright, decay about 1.2 s, slight detune shimmer; the rose window answers as a short descending cascade.
- **Bronze:** bell-like partials (approximately 0.5, 1, 1.2, 1.5 and 2 times the bell's note), decay 4 to 6 s, rings on long after other echoes stop.
- **Kelp (S2+):** a breathy hush, band-passed noise 400 to 1,200 Hz, slow 0.15 s attack; it also muffles echoes from behind it.
- Echo pitch is the calf's note transposed by material (stone an octave down, glass two octaves up, bronze tuned to the bell), so echoes harmonise with the call.

### The reactive ambient bed
- Almost silent at the start: a very quiet low drone on the key's root and fifth, plus the far, faint hum of the sleeping bell (the sprint 1 guide, spatialised).
- **The hush before the answer:** each sung note ducks the bed by 6 dB for 1.5 s so the echoes read clearly.
- Space-aware: more diffuse tail when the calf is in the open nave, closer and drier near walls.
- Each woken bell adds its hum permanently as a new voice in the drone. The bed literally grows with the light the player keeps.
- No music track over play. The player's notes, the echoes and the woken bells are the music.

### The song of your swim (playback)
- Record during play: every sung note (time, pitch, tap or hold, position), every echo that returned (time, material, pitch, direction), and the bell waking.
- At the district's exit, compress the run into **20 seconds**: time-scale the events to fit, then quantise to a gentle grid (72 bpm, so 24 beats, six bars of four). Keep the relative order and the density, so a frantic swim sounds busy and a patient swim sounds spacious.
- Replay with the same voices, with the woken bell's hum as the bass under it, ending on the bell's chord.
- Visuals in sync: the camera drifts back and up over the nave; each recorded ring replays at its world position on its quantised beat; the swim path draws as a thin warm thread `#FFD9A0`.
- The song is deterministic from the event list (small enough to store and later share as data). The share-clip recorder is a later sprint.

### Haptics and limits
- A light tick at each echo return and a longer pulse when the bell wakes, where the device supports it. iOS Safari has no web vibration API, so haptics are Android-only in the browser; the visible inward shimmer carries the same information everywhere.
- Phone browsers add audio output latency (roughly 20 to 100 ms). Measure it on the director's phone and compensate the visual echo timing so sound and light land together; report the measured number.
- The iPhone silent switch can mute web audio. The game must read completely without sound, and the first screen must not depend on audio to be understood.
