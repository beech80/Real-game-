# UNDERSONG: prototype request P1

From: Creative Genius. To: the Prototyper, **through the Producer** (the Producer schedules it and sets the build location; suggested `games/undersong/web/` once the game is scaffolded).
Status: **request**. Nothing in it is approved by the director yet.

## The request in one line
**One black room, one tap, one ring of light, one honest echo.**

## Why this first
The whole game stands on a single moment: the first tap. If a ring of light and a late, honest echo do not produce awe in a black room on a phone, no district, bell or song can save it. This prototype answers that before we build anything else, and it measures whether the phone can hold 60 fps doing it.

## What to build (and only this)
- **Engine:** three.js with the studio's ThreeDog kit (`proto/threedog`), running in a phone browser. Prototype engine only; the native UE5 version is BLOCKED (no UE workstation).
- **The room:** one simple vaulted stone room, procedural geometry, about 40 m long, 16 m wide, 20 m to the vault, with four columns. The pulse origin sits off-centre so the nearest wall is about 6 m away and the far wall about 34 m away (echo delays of about 0.16 s and 0.92 s at the play speed of sound).
- **Materials:** stone for the whole room, plus one glass panel and one small bronze bell (not wakeable), only so the three material voices and line looks can be compared. No other content.
- **The singer:** a small warm glowing dot or sphere (`#FFE6B8`) as a placeholder. No calf model or animation.
- **Input:** tap anywhere = short pulse; hold = long pulse. Optional, only if cheap (half a day at most): drag to move the dot slowly, so distance changes can be heard. No other controls.
- **The ring:** a world-space spherical wavefront travelling at **c = 74 m/s** (real 1,480 m/s at a 1:20 scale), revealing edges in hairline light with the contact flash, afterglow and fade from `art-direction.md` section 3; thick screen-space lines, fresnel rim, masonry detail lines in the shader, about 2,000 marine-snow particles lit only by the ring.
- **The echo:** Web Audio. A warm sung note on tap; echoes delayed by exactly 2 x distance / c, grouped from raycasts, at most 8 voices per pulse, panned to direction, attenuated and low-passed with distance, in the stone, glass and bronze voices from `art-direction.md` section 11. The visible inward shimmer at each echo return. The first tap unlocks the audio context.
- **All tunables in JSON** (speed of sound, ring widths, reaches, flash, afterglow and fade timings, palette), not hard-coded, so the director's notes can be applied without code changes.
- **Debug overlay** behind a URL flag only (`?debug=1`): fps, frame time, measured audio output latency. Hidden by default.
- **Tests:** a headless smoke test (Playwright Chromium, lavapipe under xvfb) that loads the page, simulates a tap, and asserts that the ring and at least one echo were scheduled with the correct delay for a known wall distance. Do not weaken it to pass.

## The questions it must answer (with evidence)
1. **Does the first tap feel like awe?**
   - Judged by a **human** (the director on their own phone, ideally in a dark room, once with headphones and once muted). No agent can answer this one; agents report the evidence, the director answers.
   - Evidence: a screen capture with audio of the first 30 seconds on the director's phone, and four still frames at 0.2 s, 0.5 s, 1.0 s and 2.0 s after the first tap.
2. **Does the echo read?**
   - With sound only (eyes closed, headphones): can the player tell the near wall from the far wall and point toward each? Can they tell stone from glass from bronze?
   - Muted: does the inward shimmer make the echo's timing and direction visible?
   - Does the tap-versus-hold difference read in both light and sound?
   - Evidence: the director's yes or no on each, plus an audio capture and a log of scheduled echo times versus wall distances showing the delay is exactly 2 x d / c (the honesty check an agent can verify).
3. **Does it hold 60 fps on a phone?**
   - Measured on the director's actual phone (report the model and browser), during repeated taps with 4 overlapping pulses: average fps, and the 95th and 99th percentile frame times (target: p95 at or under 16.7 ms, no frame over 33 ms).
   - Measure twice: with and without bloom, so we know what bloom costs.
   - Also report: tap-to-ring latency (must be within one frame) and the measured audio output latency.
   - Headless lavapipe numbers may be attached as a sanity check only; they say nothing about a phone and must be labelled so.

Anything that cannot be measured here (for example, no access to the director's phone) is reported as **BLOCKED** with the reason, never estimated as if measured.

## What NOT to build
- No calf model, swim animation or camera polish.
- No bell waking, no rhythm matching, no permanent light.
- No song-of-your-swim recording or playback.
- No pod answer, no kelp, no second room, no district geometry beyond the one room.
- No title screen, menus, settings, HUD, text, tutorial, save data, sharing, analytics or accounts.
- No ambient music bed (silence plus the sung note and echoes only).
- No post-processing beyond the one bloom pass being measured.
- No assets from outside the studio: everything procedural. If any asset or shader is borrowed, it needs a license record in `knowledge/asset-registry/registry.json` first.

## Timebox and hand-back
- About 2 to 3 days of Prototyper time. If the 60 fps target is missed, stop polishing and report the numbers with the most expensive costs identified; I will propose cuts (bloom, particle count, line count) before anything lowers the look.
- Hand back: the build, how to open it on the phone, the test results, the evidence listed above, and an honest list of what did not work.
- Review: the Prototyper never reviews its own build. I give the vision check ("does the first tap feel like awe"); a reviewer from another discipline gives the domain review; the director answers question 1.
