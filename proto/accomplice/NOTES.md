# ACCOMPLICE: notes for the next pair of hands
- Rules: src/sim.js (10 ticks a second, one minute is 600; same plans give the same minute). Heists and their solutions: src/heists.js. Words: src/story.js.
- Game, camera, touch, ribbon, guide, menus: src/main.js. People: src/rig.js. Rooms and light: src/world.js (LOOK). Figures on stage: src/stage.js. Surfaces: src/look.js. Sound: src/audio.js.
- Models are code: tools/cast.mjs, tools/rooms.mjs, then ../kit/tools/build-models.mjs, then tools/pack.mjs (always last). Needs SCULTA set.
- Check: node ../kit/tools/check.mjs . and also node tests/live.mjs portrait|land (real loop, Easy off, scrub, take over, snap, pause).
- Stills: window.__h.force(id, selves, tick), h.scene(id, 'INTRO'|'OUTRO'|'FINALE'|'LETGO', line), h.takeShot(id, selves, tick), then h.run(14).
- Guide: guide() in main.js matches what each self did against the scripts in heists.js. A new heist needs its scripts, or Easy has nothing to show.
- Balance: node tests/try.mjs <id> 15 plays every solution up to 1.5 s late.
- Unproven: real phone speed, how it sounds, and that heists 2 to 6 cannot be done alone (only the cloakroom is proven).
- Wanted next: a real phone session; more banter while playing; instruments held more closely in the Interval.
