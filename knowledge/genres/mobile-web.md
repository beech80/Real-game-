---
tags: [genre, mobile-web]
aliases: [Mobile & Web Spin-offs, Mobile, Web, Casual, One-thumb, Hyper-casual]
genre_id: mobile-web
kit: Unreal/REAL/Plugins/GenreMobileWeb/
prototype: Unreal/REAL/Content/Prototypes/MobileWeb/ (grey-box map) and proto/genres/mobile-web/ (Godot or ThreeDog first; this is the one genre where the prototype engine can also be the shipped engine)
status: module written; kit not started; prototype not started
---

# Mobile & Web Spin-offs

> A phone game is played one-handed, on a train, in a minute, on a device that gets hot and runs out of battery. A web game also has to start fast from a link. The studio must master touch controls that respect thumb reach and safe areas, sessions that are good at 90 seconds and still good at 20 minutes, thermal and battery budgets that keep 60 fps from collapsing after ten minutes, small downloads, and monetization that is fair.
> The studio is already doing this for real: web builds with three.js and ThreeDog published as private claude.ai pages, and the Undersong phone-browser prototype. This module records what that experience taught us; where we have no measurement yet, it says so.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
"A great game fits in my pocket and my life." Open it, play a satisfying minute, put it away without guilt, and come back tomorrow because I want to, never because a timer nags me. It works with one thumb, in portrait or landscape, with sound off, on my own phone, and it never makes the phone hot.

## Core loop
- Moment to moment (seconds): tap, swipe, drag or hold; instant response (within one frame) with visual and optional haptic feedback.
- Session (minutes): [90 seconds to 5 minutes] per run or level; resumable instantly after an interruption (call, notification, app switch). A natural stopping point every [2 to 3] minutes.
- Long term (hours): daily goals and collections that never expire punishingly; progress saved locally (and in the cloud when the director enables an account system); content updates; no streak penalties for children's titles.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Touch control schemes: tap, drag, swipe, hold, virtual stick, gesture; one-thumb portrait; left- and right-hand layout; large hit targets. | `genre_mobile-web_controls.schema.json` | Enhanced Input (touch), Touch Interface, Common UI; in web builds: Pointer Events | Hit-target test: every interactive element at least [48 x 48 dp (about 9 mm)]; thumb-reach map shows primary actions in the bottom [40%] of a portrait screen; no gesture conflicts with OS edge gestures. |
| Safe areas and layout: notches, rounded corners, home indicators, dynamic islands, browser chrome that resizes. | `genre_mobile-web_layout.schema.json` | `FDisplayMetrics` safe zone, Common UI, DPI scaling; in web: `env(safe-area-inset-*)`, `100dvh` | Screenshot matrix: [6] device profiles (portrait and landscape), asserting no critical UI inside an inset. |
| Session and interruption model: instant resume, autosave on every checkpoint, pause on blur and on visibility change. | `genre_mobile-web_session.schema.json` | App lifecycle events, SaveGame | Test: kill the app at a random time; relaunch resumes within [3] s with at most [10] s of progress lost. |
| Performance governor: adaptive quality tiers, frame-time watcher, dynamic resolution, a thermal-aware cap (drop to 30 fps before the device throttles hard). | `genre_mobile-web_perf.schema.json` | Scalability groups, Device Profiles, Dynamic Resolution, mobile renderer; in web: `requestAnimationFrame` timing and render scale | Soak test: [20] minutes of play; frame time p95 within budget, and no more than [10%] fps drop from minute 2 to minute 20 (the thermal drift measure). |
| Battery and thermal budget: target drain and heat per hour, limits on CPU, GPU, radio and screen brightness requirements. | `genre_mobile-web_budget.schema.json` | Mobile profiling, Device Profiles | On-device test: [at most 15% battery per 30 minutes] on [TARGET DEVICES]; surface temperature rise recorded; BLOCKED here (no devices). |
| Download and asset budget: initial payload, streamed chapters, compression. | `genre_mobile-web_assets.schema.json` | ASTC textures, Chunked packaging, Asset Manager; in web: gzip, quantized meshes, lazy loading | CI check: the first-load payload under [10 MB (web)] and [150 MB (store, initial)]; a size report on every build. |
| Audio on phones: gesture unlock, low-latency path, interruptions, silent switch, headphones. | `genre_mobile-web_audio.schema.json` | Audio Mixer, MetaSounds; in web: Web Audio `AudioContext` | Test: first gesture resumes the context; measured `baseLatency` and `outputLatency` logged per device (see below). |
| Fair monetization layer: premium or free, cosmetic-only purchases, no loot boxes, no pay-to-win, no dark patterns; rewarded ads only when the director approves, never in children's games. | `genre_mobile-web_money.schema.json` | Online Subsystem (disabled until access) | Policy test: no purchase affects power; every price visible before purchase; no countdown pressure; ads (if any) are opt-in and never interrupt play. Store connectors stay disabled until access. |
| Accessibility on phones: dynamic text size, colour-independent cues, reduced motion, haptics off switch, one-handed. | `genre_mobile-web_access.schema.json` | Common UI | Checklist test, plus screenshots at [200%] text. |
| Web delivery shell: loading screen, fallbacks, hash-based state, local storage, error reporting. | `genre_mobile-web_web.schema.json` | (Godot or ThreeDog build) | Playwright smoke test (Chromium, lavapipe under xvfb): loads, taps, asserts an expected state; see below. |

## What the studio has learned on the web (measured or confirmed)
These are facts from the studio's own web builds. Treat anything else as untested.
- **Where web builds live**: three.js/ThreeDog builds are published as private claude.ai pages. They run in a **sandboxed iframe with a CSP that allows only own files**. So: no CDNs, no external fonts, no external analytics, no remote calls, and nothing that needs WebAssembly or a blocked MIME type. Decision D-022 (`Documentation/04_DecisionLog.md`) chose quantized and gzip assets inflated with `DecompressionStream`, with base64 `.txt` copies for the hosted build, because the host serves only text and media types and may block WebAssembly decoders.
- **Audio only after a gesture**: the `AudioContext` stays suspended until the first tap or key press. The Undersong prototype therefore uses the first tap to unlock audio (its design makes the first tap the key moment, so this costs nothing). Rule: never rely on audio before the first gesture, and always show a visible "tap to start" if the game would otherwise be silent.
- **`navigator.vibrate` is missing on iOS** (Safari and WebKit browsers on iPhone). Haptics are a bonus on Android only. Every haptic cue must have a visual and audio twin. Test the feature with `'vibrate' in navigator`; never assume it.
- **Query strings do not reach the page, only the `#hash`.** So URL flags such as `?debug=1` do not work in the hosted build; use `#debug`, `#seed=…`, `#level=…`. Note: the Undersong prototype request (`knowledge/undersong/vision/prototype-request.md`) names a `?debug=1` flag; on the hosted page it should be `#debug`. Local builds can accept both. This is a documentation fix for the Producer, not done here.
- **Headless numbers are not phone numbers.** Smoke tests under xvfb with lavapipe prove logic only; they say nothing about fps, heat or latency on a phone. Label any such numbers as a sanity check.
- **No on-device measurement exists yet.** As of this writing the Undersong P1 prototype is a request; no phone model, fps percentile or audio latency result is on record. Every device number in this module is a target, in [brackets], to be replaced by a measurement.

### Undersong as the worked example
The Undersong phone-browser prototype (`knowledge/undersong/vision/`) is the studio's reference for a phone-first build: three.js with ThreeDog, tap and hold only, a debug overlay, a ring effect with about 2,000 particles, and Web Audio echoes (at most 8 voices per pulse). Its own targets are the template for this genre:
- **60 fps on the director's real phone**: p95 frame time at or under 16.7 ms, no frame over 33 ms, with 4 overlapping pulses.
- **Tap-to-ring latency within one frame** and the measured audio output latency reported.
- **Cut order if it misses 60 fps**: bloom, then particle count, then line count, before the look is reduced.

## Common pitfalls
- **Treating a phone like a small PC**: thermal throttling drops fps after minutes, not seconds. Fix: soak tests of 20 minutes, a thermal-aware governor.
- **Controls under the thumb hiding the action**: Fix: the thumb zone is for controls, the view for the play.
- **Ignoring safe areas and dynamic browser chrome (`100vh` bug)**: Fix: `env(safe-area-inset-*)`, `100dvh`, and a resize handler.
- **Audio that never starts**: Fix: gesture unlock and a visible prompt; resume on visibility change.
- **Audio latency assumed**: phone web audio latency varies by device and output (built-in speaker, wired, Bluetooth). Fix: read `baseLatency` and `outputLatency` where available, calibrate for rhythm-style games (see [[rhythm]]), and label the number as measured on this device.
- **Dependence on vibration**: not on iOS. Fix: always a visual twin.
- **Big downloads and long first loads**: Fix: load a playable first scene in under [5] s on a mid-range phone on [4G], stream the rest.
- **Memory pressure killing the tab**: mobile browsers have tight limits. Fix: a memory budget (see targets), texture compression, and disposing of geometry.
- **Unfair monetization and dark patterns**: Fix: premium or free and fair; no pressure.
- **Interruptions**: Fix: autosave and pause on `visibilitychange`.
- **Pointer events and scroll or zoom gestures fighting the game**: Fix: `touch-action: none` on the canvas, prevent double-tap zoom, and avoid system edge gestures.
- **Relying on local storage in a sandboxed iframe**: it may be blocked. Fix: wrap storage in a safe layer with an in-memory fallback and the `#hash` for tiny state.

## AAA quality bar
Measurable targets. Values in [brackets] are the director's to confirm. **[TARGET DEVICES] is a placeholder: the director chooses the device list.**
- **Frame rate**: 60 fps on [TARGET DEVICES]; p95 frame time at or under 16.7 ms and no frame over 33 ms in a [20]-minute soak; a documented fallback to 30 fps (a locked cap, not a stutter) on devices below the list.
- **Thermal**: fps drop from minute 2 to minute 20 under [10%]; surface temperature rise under [8 °C] in the soak (measured on the device).
- **Battery**: drain at or under [15%] per 30 minutes at default brightness on [TARGET DEVICES].
- **Input latency**: touch to visible response in one frame (16.7 ms at 60 fps) plus the display's latency; tap-to-sound within [100] ms on the built-in speaker (measured; rhythm modes need calibration).
- **Download size**: first load under [10 MB] for web (compressed), initial store download under [150 MB], with the rest streamed; a size budget report in each build.
- **Load time**: first interaction under [5] s on [4G] on a mid-range device; resume under [3] s.
- **Layout**: no critical UI inside a safe-area inset on any profile; portrait and landscape both usable, or one locked deliberately.
- **Touch**: all targets at least [48 dp]; primary actions inside the thumb zone.
- **Stability**: no crash after [1,000] suspend and resume cycles in a test; saves never lost.
- **Accessibility**: text scaling to [200%], reduced motion, colour-independent cues, one-handed play, sound-off play.
- **Fair monetization only**: free, premium, or cosmetic-only purchases; no loot boxes, no pay-to-win; none that targets children.
- **Privacy**: no tracking by default; no third-party scripts.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Monument Valley style mobile puzzlers | Touch-native puzzle design, short and beautiful sessions, a premium price with no extras | The art, levels, characters or the specific illusions |
| Alto's Adventure style one-thumb runners | One-input depth and calm pacing; polished feedback | Characters, art, music or levels |
| Threes or 2048 style minimalist puzzles | A rule set that is learned in seconds and plays for hours | The tile rules as a product, the art and the names |
| Crossy Road style endless hoppers | A tiny loop that is endlessly replayable; fair, cosmetic-only monetization | Characters, art or tile designs |
| Wordle style daily web games | A shared daily puzzle, a tiny payload, no account | The word list or the name or layout |
| Vampire Survivors style auto-battlers on mobile ports | A deep systemic game with minimal controls | The characters, the art, the items |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: 60 fps performance / 30 fps quality unless stated. Mobile has no "quality 30" excuse for stutter: lock the rate.
| Platform | Frame rate | Frame-time budget (ms): game / render / GPU | Memory | Load time |
|---|---|---|---|---|
| Mid-range phone [TARGET DEVICES] (native, UE mobile renderer or Godot) | 60 performance / 30 battery-saver | 4 / 5 / 9 (in a 16.7 ms frame; plan for headroom against throttling) | [under 1.5 GB] total | [under 5 s] |
| Phone browser (three.js or ThreeDog, Godot web) | 60; 30 fallback | 4 / 4 / 9 | [under 400 MB] page memory (tab limits are tight) | [under 5 s] first interaction |
| Tablet | 60 | as above, with higher resolution scaling | [under 2 GB] | [under 5 s] |
| Desktop browser | 60 | 3 / 3 / 6 | [under 1 GB] | [under 3 s] |
- Draw calls [under 150] on a phone browser; triangles [under 200k] per frame; textures compressed (ASTC on native, KTX2 or quantized on web where allowed); shadows and post-processing costed one by one (bloom is the first thing cut).
- Thermal: a cap at the render scale step (down to [0.7]) before the frame rate drops.
- Package size: see the download budget above.

## Tests that prove each system
- **Unit**: layout maths for safe areas; session save and restore; the quality governor's state machine (feeding synthetic frame times); the money policy checker.
- **Playwright smoke tests (run here)**: Chromium under xvfb with lavapipe. Load the page, simulate taps and swipes with touch emulation across the device profiles, assert state, check no critical UI is inside an inset, check the first-load payload size, check that nothing fetches from outside the page (CSP rehearsal). Headless numbers are a sanity check only.
- **Godot headless tests (run here)**: `.studio/bin/godot --headless` with xvfb, the same vectors as the web build.
- **On-device tests (BLOCKED here: no phones)**: a human with [TARGET DEVICES] runs the 20-minute soak; records fps percentiles, battery, surface temperature, audio latency (`baseLatency`, `outputLatency`, plus a loopback tap-to-sound measurement) and reports the model and browser.
- **Unreal mobile tests (BLOCKED here: UE not installed)**: packaging for Android and iOS, device profiles, the mobile renderer capture.
- **Hosted-build check**: the published page loads in the sandboxed iframe with only its own files; audio waits for a gesture; the `#hash` flags work and the query ones are not relied on.

## Specialists
- [[mobile-ux-designer]] Mobile UX Designer (design) [LATER: prototype]. Owns touch control schemes and session design.
- [[mobile-performance-engineer]] Mobile Performance Engineer (ops) [LATER: prototype]. Owns device perf captures and the download size budget.
Existing studio roles that also work here: [[game-designer]], [[xr-performance-engineer]] (standalone headset budgets), [[ui-information-designer]] (clear UI with deep information), and the Prototyper for ThreeDog builds. Monetization decisions always need the director.

## Systems kit: GenreMobileWeb
- **Plugin layout**: `Unreal/REAL/Plugins/GenreMobileWeb/` with `Source/GenreMobileWebRuntime` (touch scheme component, safe-area subsystem, session and lifecycle subsystem, quality governor, budget reporter) and `Source/GenreMobileWebEditor` (device profile editor, size report, layout preview). C++ classes (planned): `UTouchSchemeComponent`, `USafeAreaSubsystem`, `USessionSubsystem`, `UQualityGovernor`, `UBudgetReporter`. Blueprint bases: `BP_TouchHUD`, `WBP_SafeAreaRoot`.
- **JavaScript and GDScript counterparts**: the same data feeds the ThreeDog kit and a Godot starter in `proto/genres/mobile-web/` (touch scheme, safe-area helper, quality governor, a `#hash` state parser, a gesture-unlock audio helper).
- **JSON schemas**: `knowledge/schemas/genre_mobile-web_controls.schema.json`, `..._layout`, `..._session`, `..._perf`, `..._budget`, `..._assets`, `..._audio`, `..._money`, `..._access`, `..._web`.
- **Unreal MCP toolsets (Python) and Agent Skills**: a device-profile apply tool, an Android and iOS packaging check, and a size-report skill. All through `python -m studio.gw`. BLOCKED here. The web side needs no editor server.
- **Status**: nothing built; the studio already ships ThreeDog web builds.

## Starter prototype (5 to 10 minutes)
- **Where**: `proto/genres/mobile-web/` in ThreeDog (web) and Godot; a grey-box map at `Unreal/REAL/Content/Prototypes/MobileWeb/` is BLOCKED here. Published as a private claude.ai page for the director's phone, within the sandbox and CSP rules above.
- **Minute by minute**: (0-0.5) "tap to start", which unlocks audio. (0.5-2) a one-thumb tutorial: tap, drag, hold, on a simple scene with feedback. (2-5) a 3-minute run with an obvious stopping point and a result card. (5-6) pause on app switch and resume. (6-8) a safe-area test card showing insets with a `#layout` debug flag. (8-10) quality tiers: the governor drops render scale when frame time rises, shown in a `#debug` overlay.
- **What it proves**: touch controls, safe areas, sessions, the governor and the size budget all run from data.
- **Automated tests**: the Playwright smoke test; the safe-area matrix; a payload size assertion; an offline-from-CSP check; a synthetic frame-time test of the governor.
- **Performance capture**: the `#debug` overlay shows fps, frame time and the measured audio latency; the director captures it on their phone (model and browser reported). Headless numbers are labelled as a sanity check.

## Content recipes
1. **A one-thumb level**: place the action in the upper 60% of a portrait screen; put controls in the thumb zone; author difficulty from data; playtest on a real phone (human).
2. **A touch control scheme**: define zones, dead zones and gestures in JSON; test with Pointer Events emulation; write the left-hand mirror.
3. **A phone-sized asset**: model low-poly in Blender (not installed here); export GLB; quantize and gzip it, inflate it with `DecompressionStream`, and add a base64 `.txt` copy for the hosted build (as D-022); record the license in the registry. Fab and Meshy are disabled until access; Sculta is a pipeline tool only.
4. **A shader for phones**: write it in GLSL Studies, budget it at [under 2 ms] on the target GPU, keep a cheaper fallback; no loops that depend on uniform counts.
5. **A loading and first-run flow**: first interaction in [5] s; progressive loading behind a short playable scene.
6. **A store listing and a build**: store and paid-service connectors stay disabled until the director grants access; the build is produced by Build & Release only.
Every asset needs a license record.

## Blending
- **[[rhythm]]**: tap-rhythm games on phones. Conflict: audio output latency and touch latency vary widely. Resolve: per-device calibration, and say plainly in the settings that the numbers are measured.
- **[[puzzle-narrative]]**: ideal for short, resumable sessions. Conflict: long story vs. short sessions. Resolve: a scene is one session; the hint ladder is free.
- **[[roguelike]]**: runs fit sessions. Conflict: permadeath vs. interruptions. Resolve: save and resume mid-run.
- **[[platformer]]**: one-thumb movement. Conflict: precision vs. touch. Resolve: simplified inputs, auto-run or assisted jump.
- **[[strategy]]**: low-APM, turn-based variants; careful touch UI (see [[ui-information-designer]]).
- **[[vr-xr]]**: standalone headsets share thermal and battery thinking; WebXR is possible but out of scope now.
- **[[horror]]**, **[[stealth]]**: darkness on a bright, outdoor phone screen is unreadable. Resolve: a brightness and gamma aid.
- **[[multiplayer-scale]]**: networking on cellular networks; keep it asynchronous and fair; no pay-to-win.
- **[[racing]]**, **[[sports]]**, **[[shooter]]**: touch controls are the barrier; use assists and a controller option.

## Licensing and ethics
- Real brands, music and celebrities need licenses from the director. Every asset, including shaders and generated assets, needs a license record in `knowledge/asset-registry/registry.json`.
- **No loot boxes. No pay-to-win. Monetization never targets children: children's games are free or premium only.** No ads, in-app purchases, or rewarded-video prompts in children's games.
- Fair monetization for others: prices visible before purchase; no fake urgency; no energy timers that block play; no manipulative streaks; spending limits and parental controls respected.
- Privacy: no third-party trackers; no personal data stored without consent; secrets only in environment variables or a vault.
- Store, console and paid-service connectors stay disabled (`pipelines/disabled/registry.py`) until the director grants access. Publishing to a public store is irreversible and needs the director's approval.
- Never add allowed origins or external hosts to a hosted page without asking.

## Open questions for the director
1. What are [TARGET DEVICES]? A list of phones (and browsers) to measure on, for example the director's own phone plus a low-end Android.
2. Web-only (ThreeDog or Godot), native mobile (Godot or Unreal), or both? Which is the shipping engine for a spin-off?
3. Premium, free or a cosmetic-only model? Who is the audience (children's titles are free or premium only)?
4. Is a cloud save or account system wanted (this needs approvals and a privacy review)?
5. Confirm the budgets: first load [10 MB] web, [150 MB] store, 60 fps, [15%] battery per 30 minutes.
6. Which spin-offs first (for example an Undersong phone version, a Real mini-game)?
