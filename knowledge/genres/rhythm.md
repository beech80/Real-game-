---
tags: [genre, rhythm]
aliases: [Rhythm & Music, Music Game, Rhythm Game]
genre_id: rhythm
kit: Unreal/REAL/Plugins/GenreRhythm/
prototype: Unreal/REAL/Content/Prototypes/Rhythm/ (grey-box map) and proto/genres/rhythm/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Rhythm & Music

> A rhythm game is a promise that the player's hands and the music are one thing. The player forgives a hard chart; they never forgive a late note. The studio must master audio-clock-driven timing (never the frame clock), per-device latency calibration, honest judgement windows, charts as data with a human-friendly editor, and music rights, which only the director can grant.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
"I am playing the song." Hitting a note feels like making the sound. Flow state: the player predicts, commits, hits, and the music rewards them. Mastery shows on the screen as clean lines and a rising accuracy percentage. A bad run is the player's fault, always, and never the engine's.

## Core loop
- Moment to moment (seconds): see a note approach, hit it in time, hear and feel instant feedback (sound, hit effect, haptics where available), keep a combo.
- Session (minutes): a song of 2 to 4 minutes: warm-up, build, peak, release; result screen with accuracy, judgement counts, and a timing histogram; immediate retry.
- Long term (hours): a library of songs and difficulties; unlockable cosmetic themes; personal bests; skill ladders; daily or weekly challenges that use licensed or original tracks.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Audio-synced clock: the song position comes from the audio device clock, never from the frame delta. | `genre_rhythm_timing.schema.json` | Quartz (audio-thread clock), MetaSounds, Audio Mixer, `UAudioComponent` playback time | Clock drift test: 5 minutes of play; clock minus audio render position stays within [1] ms. Frame-rate independence test at 30, 60 and 144 fps. |
| Latency calibration: audio offset and visual offset per device, measured by the player, stored per output device. | `genre_rhythm_calibration.schema.json` | Quartz, Audio Mixer output latency query, Enhanced Input timestamps, SaveGame | Synthetic-input test: a bot taps at known offsets; after calibration the median error is under [10] ms. Real devices: a human measures with a loopback (BLOCKED here). |
| Note charts from data: charts are JSON (time in ms or beats, lane, type, duration); tempo changes and time signatures supported. | `genre_rhythm_chart.schema.json` | Data Assets, JSON import, Niagara for note visuals, Common UI | Chart validator and round-trip: import then export gives identical charts; no overlapping notes in the same lane; every note is inside the audio duration. |
| Scoring and judgement windows: perfect, great, good, miss as symmetrical windows around the note time, set per difficulty and shown in the options. | `genre_rhythm_judgement.schema.json` | Enhanced Input, Gameplay Tags, C++ judgement function | Table-driven test vectors: input time and note time give a known judgement; boundaries inclusive on one side only (documented). Same vectors run in the Godot or ThreeDog prototype. |
| Input handling: timestamped, buffered, multi-touch, controller, keyboard, plus optional hardware (gamepad, drum, or other). | `genre_rhythm_input.schema.json` | Enhanced Input with raw timestamp capture, platform input threads | Latency test: input event timestamp to judgement is within one audio buffer; no input is dropped under a 10-finger stress test. |
| Hold notes, slides, simultaneous notes, and other note types as data. | chart schema (`type`) | Niagara, Gameplay Tags | Unit tests per type: hold start, hold break, early release, overlapping holds. |
| Chart editor tool: waveform view, beat grid, snapping, playtest, import and export, undo; designed for the Chart/Beatmap Designer. | chart schema | Editor Utility Widget, Slate editor module, Audio Synesthesia (onset analysis), Sequencer for preview | Editor round-trip test; "auto-suggest from onsets" produces a valid chart; the editor's playback uses the same clock as the game. BLOCKED here for Unreal; a web editor in `proto/genres/rhythm/` runs here. |
| Beat-reactive visuals and audio: stage and UI pulses, VFX, camera nudges kept optional. | `genre_rhythm_visuals.schema.json` | Audio Synesthesia, Niagara, MetaSounds | Visual sync test: effect trigger time vs. beat is within one frame; effects disable with the reduce-motion setting. |
| Result analytics: timing histogram, early/late bias, per-section accuracy. | `genre_rhythm_results.schema.json` | UMG or Common UI | Test: histogram bins sum to the note count; bias value matches the input log. |
| Music asset pipeline and rights register: every track has a license record (see Licensing). | `asset_record.schema.json` | Data Assets | Gate: a song without a license record fails the license gate and cannot be loaded in a shipping build. |

## Common pitfalls
- **Timing from the frame clock**: causes drift and jitter. Fix: audio clock only; interpolate for visuals.
- **Ignoring output latency**: Bluetooth audio can add 150 to 250 ms. Fix: calibrate per output device; detect device changes and prompt a recalibration.
- **Visual and audio offset conflated**: Fix: two offsets (audio and visual/input), documented to the player in plain words.
- **Unfair charts**: unreadable patterns, hand-stretching, or notes with no musical reason. Fix: chart rules per difficulty, playtests, and a density report.
- **Window values that "feel off"**: Fix: define windows in ms in data, show them, and ship an "accuracy verification" test.
- **Audio compression adding delay or priming offsets**: Fix: account for encoder delay in the track metadata; test with the shipped format.
- **Judging at frame rate**: Fix: judge on the input timestamp, not on the frame the input was processed.
- **Overstimulation**: flashing visuals. Fix: photosensitivity limits and a reduced-effects setting.
- **Music licensing surprises** (sync, master, territory, term): Fix: license record first, then chart.
- **Mobile touch latency and system gestures**: Fix: see [[mobile-web]].

## AAA quality bar
Measurable targets. Values in [brackets] are the director's to confirm.
- **Timing accuracy**: within [10] ms after calibration, measured as the mean absolute error of the engine's reported hit time against a reference loopback, on each target device class. The studio-wide standard is the director's [10] ms.
- **Jitter**: standard deviation of the measured input-to-judgement time under [3] ms on desktop, [5] ms on mobile (to be measured).
- **Audio clock drift**: under [1] ms over a [5] minute song.
- **Input latency**: a tap becomes a judged hit within one audio buffer ([5] to [10] ms) plus the device's measured offset; visual feedback within one frame at 60 fps.
- **Frame rate**: locked 60 fps performance mode; rhythm timing must not depend on it.
- **Determinism**: a recorded input log plus a chart always reproduces the same score (replay test).
- **Judgement windows** (defaults, director to confirm): perfect [±25] ms, great [±50] ms, good [±90] ms, miss beyond [±120] ms; per-difficulty variants documented.
- **Calibration**: a first-run calibration under [30] s; a manual slider with a live test; auto-detect on device change.
- **Accessibility**: a no-fail mode; adjustable note speed; colour-independent note types (shape plus colour); reduced flashing; audio-only and visual-only cue options; one-handed layouts; haptics optional; large hit zones in touch modes.
- **Charts**: every difficulty reviewed and playtested; density caps per difficulty; no unreadable overlaps.
- **Licensed music only**: every shipped or demoed track has a license record and a human sign-off.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Guitar Hero and Rock Band style note highways | A readable lane approach with a clear hit line; party-friendly difficulty tiers | Instruments, branding, songs or charts |
| Dance-pad arcade rhythm games | Fast lanes, symmetrical windows, and high-skill ceilings | Step charts, songs and cabinet designs |
| osu!-style community charting | A chart editor and a sharing pipeline built on open timing data | Beatmaps, skins or the name |
| Beat Saber (VR) | Motion tied to beat in space; comfort-safe movement | Sabers, maps, music or art |
| Sayonara Wild Hearts or Thumper style music-led action | The music is the level; visuals evolve with the track | Characters, worlds or tracks |
| Hi-Fi Rush style action rhythm | The world pulses on the beat; actions snapped to a pulse | Characters, music, combat design |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance / 30 fps quality unless stated. Rhythm is latency-first: audio and input threads must never starve.
| Platform | Frame rate | Frame-time budget (ms): game / render / GPU | Memory | Load time |
|---|---|---|---|---|
| PC | 60 (144 supported) | 3 / 5 / 8 | [4] GB | [under 3 s] per song after the first load |
| Console | 60 | 3 / 5 / 8 | per-platform budget | [under 5 s] per song |
| Mobile and web | see [[mobile-web]]; prefer 60 fps and the shortest audio path | | | |
| VR | 90 fps minimum, see [[vr-xr]] | | | |
- Audio mixer buffer size on target [256 samples at 48 kHz, 5.3 ms] or less; document the buffer.
- Streaming: the whole song fully loaded (decoded) before start; no streaming hitch during play.
- GC and loading are blocked while a song is in play.

## Tests that prove each system
- **Unit**: judgement function against test vectors; chart parser; tempo map conversions between beats and milliseconds; calibration offset maths.
- **Functional (UE Automation or Gauntlet)**: a bot plays a chart with a known perfect, early and late profile and checks the score. A replay test verifies determinism. BLOCKED here for Unreal.
- **Latency measurement**: an external loopback (a phone camera or an audio-in cable) measures actual input to sound delay. Requires a physical device; the human director or a QA tester does this; BLOCKED here.
- **Perf**: frame time and audio underrun counter over a full song; target zero underruns.
- **Soak**: a 2-hour loop of songs on desktop; no drift, no memory growth over [5%].
- **Prototype tests (runnable here)**: the Godot or ThreeDog prototype uses a synthetic input bot against the Web Audio or Godot audio clock and asserts timing accuracy against the vectors. Headless numbers are sanity checks only and say nothing about real devices.

## Specialists
- [[rhythm-systems-engineer]] Rhythm Systems Engineer (code) [LATER: prototype]. Owns the timing engine and latency calibration.
- [[chart-beatmap-designer]] Chart/Beatmap Designer (design) [LATER: prototype]. Owns charts and the chart editor use.
- [[music-licensing-coordinator]] Music Licensing Coordinator (production) [HUMAN]. Licensed music only; licenses come from the director.
Existing studio roles that also work here: [[game-designer]], [[audio-scare-designer]] (spatial and mix craft), [[vehicle-audio-designer]] (audio engineering, for adaptive music pipelines), [[commentary-presentation-designer]] (UI and presentation, where a show format applies).

## Systems kit: GenreRhythm
- **Plugin layout**: `Unreal/REAL/Plugins/GenreRhythm/` with `Source/GenreRhythmRuntime` (clock subsystem, chart player, judgement, calibration, results) and `Source/GenreRhythmEditor` (chart editor, import and export, onset analysis). C++ classes (planned): `URhythmClockSubsystem`, `URhythmChart` (Data Asset), `URhythmJudge`, `URhythmCalibration`, `ARhythmLane`, `URhythmResults`. Blueprint bases: `BP_RhythmGame`, `BP_NoteVisual`, `WBP_Calibration`, `WBP_Results`.
- **JSON schemas**: `knowledge/schemas/genre_rhythm_chart.schema.json`, `..._timing`, `..._judgement`, `..._calibration`, `..._input`, `..._visuals`, `..._results`.
- **Unreal MCP toolsets (Python) and Agent Skills**: chart import and validation toolset, a grey-box lane scene skill, a calibration smoke test skill. All through `python -m studio.gw`. BLOCKED here.
- **Status**: nothing built.

## Starter prototype (5 to 10 minutes)
- **Where**: `proto/genres/rhythm/` first, in ThreeDog or Godot; then a grey-box map at `Unreal/REAL/Content/Prototypes/Rhythm/` (BLOCKED here).
- **Audio**: only studio-original or properly licensed material. For the prototype, use a short procedurally generated metronome-and-bass loop made inside the prototype (original, no license issue, recorded in the asset registry as studio-generated).
- **Minute by minute**: (0-1) calibration tap test with a measured offset. (1-2) a 4-lane tutorial chart at 90 BPM. (2-5) a 2-minute chart with tempo change and holds. (5-6) results screen with timing histogram. (6-8) the player edits one bar in the chart editor and plays it. (8-10) change the judgement windows in data and confirm the result changes.
- **Proof of the loop**: audio-clock timing, calibration, judging, results, and editor round-trip all from data.
- **Automated tests**: a synthetic-input bot (perfect, early by 30 ms, late by 80 ms) must receive the expected judgement counts; the clock drift test; chart round-trip.
- **Performance capture**: frame time, audio underruns, event-to-judge latency distribution.

## Content recipes
1. **A song**: confirm the license record (human); import the audio (check sample rate and encoder delay); analyse the BPM and tempo map; chart the easiest difficulty first; playtest; add harder difficulties; add a preview cut; add metadata.
2. **A chart**: lay a beat grid; place notes on the strongest musical events; add variation; run the density and readability validator; playtest with two testers; adjust.
3. **A note visual**: author a Niagara system for the hit effect; test at 60 fps with 20 simultaneous hits; make a reduced-motion version.
4. **A stage or theme**: grey-box in Unreal (BLOCKED here); beat-reactive materials using GLSL Studies and Unreal Canvas for UI; assets from Fab or Meshy are disabled until access; Blender not installed here.
5. **A calibration profile**: record offsets from a few device types; store as defaults; allow overrides.
Sculta (GPL-3.0) is a pipeline tool only and is never bundled.

## Blending
- **[[mobile-web]]**: touch-first rhythm and short sessions. Conflict: touch latency and browser audio latency. Resolve: measure and calibrate per device; say so in the UI.
- **[[vr-xr]]**: movement synchronized to music. Conflict: comfort vs. dynamic motion. Resolve: no forced camera motion; the world pulses, the player never moves involuntarily.
- **[[fighting]]**: combos on beat. Conflict: frame-based fixed-tick vs. audio clock. Resolve: convert audio clock to the fixed tick at input time and keep the rule deterministic.
- **[[platformer]]**: music-synced levels. Conflict: physics vs. beat-locked events. Resolve: author hazards from the tempo map, not from physics timing.
- **[[racing]]**: music-driven speed. Conflict: speed variability vs. fixed BPM. Resolve: adaptive stems and a tempo-matched checkpoint rhythm.
- **[[horror]]**: dread and music. Conflict: rhythm clarity vs. unease. Resolve: keep input feedback clean; use dread in the backing layers.
- **[[puzzle-narrative]]**: pattern puzzles. Conflict: timing pressure vs. thinking. Resolve: a no-timing variant.
- **[[roguelike]]**: runs of procedural charts. Conflict: generated charts and fairness. Resolve: validate generated charts with the same density and readability rules.

## Licensing and ethics
- **Licensed music only.** Every track needs master and publishing (sync) rights, territory, term and use (game, trailer, streaming) recorded in `knowledge/asset-registry/registry.json`. Only the director can grant licenses; the [[music-licensing-coordinator]] records them, and the studio never uses a track whose license is unknown, "found" or user-uploaded without a license.
- Never copy a song, a chart or a melody from another work. Original studio music still needs a record (author, tool, license).
- AI-generated music needs a clear license record and the director's approval before it is used in anything public.
- Real artists, brands and celebrities need licenses from the director.
- Streaming and user-generated content (custom songs) need a take-down policy, an age rating and explicit director approval; do not ship it by default.
- No loot boxes; no pay-to-win (no paid timing windows or paid score boosts); monetization never targets children (children's games are free or premium only).
- Photosensitivity and hearing safety: peak loudness and flash limits.

## Open questions for the director
1. Confirm the timing target of [10] ms and the default judgement windows.
2. Which platforms are the first rhythm targets (PC, console, mobile, VR)?
3. Original music or licensed catalogue? (Licenses come from you.)
4. Do we want a player-facing chart editor and community charts?
5. Which input styles matter (tap, keyboard, gamepad, motion)?
6. Budget for music licensing and for a composer.
