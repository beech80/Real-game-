Hook: A black phone screen, one tap, and a whole drowned cathedral blooms out of nothing in a single ring of light, then answers you a heartbeat later with an echo that sounds exactly as big as it looks.
Emotional promise: You are small in a vast, dark, beautiful place, and you discover that your own voice is a lantern: wonder always beats fear, and by the end the light and the music are yours.
Signature mechanic: You see only by singing, and every echo is honest (its delay is set by distance and its voice by material), so the map you reveal is also the music you make, and singing the right rhythm to a sunken bell wakes it as a permanent light.

# UNDERSONG: vision (one page)

Author: Creative Genius. Status: **proposal, awaiting the director's approval** (approval kind `vision`, subject `undersong`). The concept choice came from the Producer acting on the director's words ("You choose the best choice I give you permission give me a aaa game"); the vision itself is not approved until the director decides in the studio's approval system.

## Pitch
You are a whale calf, lost and glowing faintly, in a city that drowned long ago. The dark is total. Tap to sing a short note and a narrow ring of light races out at the speed of (scaled) sound, drawing every arch, column and bell it touches in hairline light for two seconds before the dark takes it back. Hold to sing a long note and the ring goes wide and slow-fading. Echoes return late from far walls and early from near ones, in the voice of what they hit: stone thuds, glass chimes, bronze rings on. Find a sunken bell, sing its rhythm, and it wakes: a gold light that never goes out. When you leave the district, the game plays back the 20-second song of your swim, made from every note you sang and every echo that answered.

## Three pillars
1. **Your voice is the light.** Nothing is lit unless you sang it into view (or woke it). No ambient fill, no HUD, no text. Every pixel of the world is a consequence of the player.
2. **Honest sound, honest light.** One speed of sound drives both the ring and the echo delay. Distance and material are always truthful, so a player can hear the shape of a room with eyes closed, and see it with sound off. Accessibility is the design, not a setting.
3. **Wonder, never threat.** No enemies, damage, timers or fail states. The dark is mysterious, never hostile. Progress is measured in light you keep and music you made.

## The one image
Portrait, pure black. A tiny warm-gold calf low in the centre. Around it one perfect cyan-white ring, mid-expansion, catching in hairline detail the ribs of a vaulted nave, a fallen column, drifting motes, and high above, the rim of a bell the size of a house. Beyond the ring: nothing. The eye goes to the dark edge and asks what else is out there.

## What is cut (and why)
- **Enemies, damage, fail states, darkness as danger.** They break pillar 3 and would put us next to existing sound-as-light horror games, whose feeling we must not share.
- **Text tutorials, dialogue, HUD, counters, collectables.** Woken bells are the only collectable and they are also the light; the guide is sound.
- **Story beyond one sentence** (a lost calf finding its pod) until the director approves story beats.
- **Accounts, leaderboards, online, monetization.** Free, for everyone. The share is the song.
- **More than one district in sprint 1.** One drowned nave finished to the bar beats four rough ones.
- **The pod-call guidance system, kelp, the share-clip recorder** are deferred to sprint 2 or later (see `moments.md`), not abandoned.

## Sprint 1 scope: one district, the drowned nave
- One space: a nave about 60 m long, 22 m wide, 30 m to the vault, with an apse, a crossing, a west rose window (glass), one fallen column, marine-snow particles, and the great bell (about 8 m tall) hanging over the crossing.
- Swim (drag toward thumb), sing (tap and hold), the echo ring shader, distance-honest echoes with three material voices (stone, glass, bronze), one wakeable bell that stays lit, and the song-of-your-swim playback at the exit.
- Guidance in sprint 1 is the great bell's own faint hum, spatialised; the pod's answer arrives in sprint 2.
- Bar for sprint 1: the **first 30 seconds** feel extraordinary (quality-bar question 2) and it holds **60 fps on the director's phone** (question 3), both with evidence. It will **not** pass questions 1, 5 or 6 after one sprint, and every report must say so.

## Honest build notes
- **Now:** a phone-browser build in three.js with the studio's ThreeDog kit (`proto/threedog`), procedural geometry, shaders, particles and Web Audio. This is a prototype engine per the studio standard, and for this concept it is also a credible shipping path for a free web game.
- **Native UE5 build: BLOCKED.** There is no UE 5.9 workstation; compile, PIE and packaging cannot run here. Concept art through Unreal Canvas is BLOCKED for the same reason; `art-direction.md` replaces it for now.
- **Platform limits to state up front:** iOS Safari has no web vibration API (haptics only on Android Chrome); phone browsers add roughly 20 to 100 ms of audio output latency that we must measure, not assume; the iPhone silent switch can mute web audio, so the game must read fully muted.
- **What a full AAA version would need:** about 12 to 18 months with a team; UE5 (Niagara particles, a custom stylised line renderer, native mobile and console builds); 2 to 3 environment artists for hero ruins and districts; a technical artist for the echo renderer; a human composer and a sound designer for a composed, adaptive score layered over the procedural voices; QA on a real device lab; localization is light (no text) but accessibility certification is not. None of this is needed for a great browser version; all of it is needed for the AAA one.
- **Before anything is public:** a human trademark and store search for the title "Undersong".
