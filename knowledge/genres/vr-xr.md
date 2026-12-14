---
tags: [genre, vr-xr]
aliases: [VR / XR, VR, XR, Virtual Reality, Mixed Reality]
genre_id: vr-xr
kit: Unreal/REAL/Plugins/GenreVRXR/
prototype: Unreal/REAL/Content/Prototypes/VRXR/ (grey-box map) and proto/genres/vr-xr/ (Godot or ThreeDog first, WebXR if a headset is available)
status: module written; kit not started; prototype not started
---

# VR / XR (future)

> VR is a promise of presence: the player is inside the world, with hands. It also has the harshest quality bar in games, because a dropped frame or a forced camera move makes people ill. The studio must master hand interaction that feels physical, locomotion with real comfort options, UI that lives in space, and a hard 90 fps floor on a headset. This is a future genre: nothing here can be verified in the cloud container, and the studio has no headset hardware on record.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
"I am there, and my hands are my own." The player reaches, grabs, throws, points and is understood. The world answers physically. They choose how to move, and nothing ever moves them against their will.

## Core loop
- Moment to moment (seconds): look, reach, grab or touch an object, see and feel it respond; move through the space by the chosen locomotion.
- Session (minutes): a 20 to 40 minute session with a rest point; the sessions are short on purpose to limit fatigue. A comfort check-in prompt at the start for new players.
- Long term (hours): a campaign or set of experiences designed for repeat visits; comfort settings are remembered; progression never requires one locomotion style.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| OpenXR runtime layer: headset, controllers, hand tracking, tracking space and origin, Quest, PC VR. | `genre_vr-xr_device.schema.json` | OpenXR plugin, Enhanced Input, XR Tracking, `UHeadMountedDisplayFunctionLibrary` | Device-profile test: each declared profile maps all actions; the app starts with no headset and falls back to a flat-screen spectator mode without errors. |
| Hand interactions: grab (hold), pinch, poke, throw, two-handed, distance grab, snap points, haptics. | `genre_vr-xr_interaction.schema.json` (reuses `interactable.schema.json`) | Enhanced Input, physics handles or constraint components, Chaos, Gameplay Tags | Scripted-hand test: a virtual hand grabs, moves and releases every interactable type; no object is lost, stuck in geometry or launched. |
| Locomotion options: teleport, smooth (head- or hand-relative), snap turn, smooth turn, room-scale, seated and standing modes. | `genre_vr-xr_locomotion.schema.json` | Character Movement Component (adapted) or a custom pawn, Navigation (teleport targets), Enhanced Input | Automated pawn tests: each mode reaches the same test destinations; no mode moves the camera without an input; the player can complete the demo using any single mode. |
| Comfort system: vignette (tunnelling), snap-turn angle, speed caps, seated height, dominant hand, a comfort-rating screen, a quick "panic" re-centre. | `genre_vr-xr_comfort.schema.json` | Post-process material, Enhanced Input, SaveGame | Test: every comfort setting persists and applies live; default profile is the most comfortable; "no vignette" is allowed but is opt-in. |
| VR UI: diegetic and world-space menus, laser-pointer or poke, readable text at a set angular size, hand menus. | `genre_vr-xr_ui.schema.json` | Widget Component, Common UI, Slate in 3D, `UWidgetInteractionComponent` | Readability test: text subtends at least [1.2] degrees for body text; menus placed at [0.7 to 1.5] m; no UI locks to the head without an opt-in. |
| XR performance system: dynamic resolution, fixed foveated rendering, reprojection monitoring, per-device quality tiers. | `genre_vr-xr_perf.schema.json` | Forward renderer, MSAA, Instanced Stereo, Mobile Multi-View (standalone), Fixed Foveated Rendering, XR stats | Perf capture: [frame times never exceed 11.1 ms at 90 fps] over a full soak; a dropped-frame counter. |
| Spatial audio: HRTF, distance, occlusion, and sound that confirms interaction. | `genre_vr-xr_audio.schema.json` | Audio spatialization (Steam Audio or built-in), MetaSounds | Test: each interactable has a sound for grab, release and collision; a head-turn test confirms stable positioning. |
| Accessibility: one-handed play, seated play, subtitles in world space, left-handed mapping, colour-independent cues, adjustable height and reach. | `genre_vr-xr_access.schema.json` | Enhanced Input remapping, Common UI | Checklist test; the demo can be completed one-handed and seated. |
| Mixed-reality hooks (later): passthrough, anchors, scene understanding. | `genre_vr-xr_mr.schema.json` | OpenXR extensions, Passthrough plugin | Out of scope for the first prototype; design only. |

## Common pitfalls
- **Dropped frames**: the single greatest cause of discomfort. Fix: a hard 90 fps budget with a safe fallback tier and no heavy effects.
- **Forced camera motion**: cutscenes that move the head, screen shake, head bob, auto-walk, knock-back that moves the camera. Fix: never; show effects on the world or with a fade.
- **Acceleration without a vignette option**: Fix: instant start and stop, and comfort options.
- **Scale and reach errors**: items out of reach, tiny text. Fix: calibrate to the player's height and arm span.
- **Hands passing through objects**: Fix: physical hands with visual cheating (ghost hand) and haptic feedback.
- **Lost objects**: dropped items fall out of the world. Fix: a recall (item return) system.
- **Text at distance and the "floating menu"**: Fix: angular size rules and diegetic menus.
- **Hand tracking jitter**: Fix: filtering and tolerance bands.
- **Long sessions without breaks**: Fix: break reminders (opt-in) and rest points.
- **Treating flat-screen design as VR**: Fix: design in the headset from day one; test in the headset weekly. No agent can do this; a human must.
- **Hygiene and safety**: guardian boundary rules, a "you are near a wall" system, never encouraging unsafe motion.

## AAA quality bar
Measurable targets. Values in [brackets] are the director's to confirm.
- **Frame rate**: 90 fps minimum on the headset target ([Quest-class standalone and PC VR targets to confirm]); the motion-to-photon latency under [20] ms where the runtime reports it; zero dropped frames in a [20] minute soak on the target hardware.
- **No forced camera motion**: 0 instances; verified by an automated scan of the camera and pawn transform for motion not caused by player input or head tracking.
- **Comfort options**: teleport, smooth and snap turn available in every release, plus vignette, seated mode, height calibration, dominant hand and a comfort rating on the store listing.
- **Interaction**: a grab succeeds within [100] ms of the grip input; zero lost or tunnelled objects in a [10,000]-interaction stress test.
- **UI**: readable at the default settings by [95%] of testers without moving closer than [0.5] m.
- **Accessibility**: seated, one-handed, left-handed and subtitle options.
- **Stability**: no crashes when a headset is plugged, unplugged, or sleeps; the app pauses and resumes correctly.
- **Safety**: a boundary and a safe-stop on tracking loss.
- **Evidence**: human testing in a headset is required before any milestone; an agent cannot sign off on comfort.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| Half-Life: Alyx | Interaction design: physical, readable, and forgiving; locomotion choices | Characters, world, puzzle designs or gravity gloves |
| Beat Saber | Simple motion tied to music; clarity; comfort | Sabers, maps, music, art |
| Astro Bot Rescue Mission (VR) | Using the player's head and body as a mechanic; a comfortable platforming camera | Characters, levels or designs |
| Job Simulator | Playful physical interactions with deep systemic responses | Jobs, scenes or characters |
| Moss | A third-person VR camera that does not move the player's head; the player as a helper | The world, the character or the story |
| Resident Evil 4 VR / action VR ports | Comfort options and the adaptation of existing designs | The game itself |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
Per platform: the director's VR rule is 90 fps minimum. Frame-time budget at 90 fps is 11.1 ms for the whole frame, per eye pair, all included.
| Platform | Frame rate | Frame-time budget (ms): game / render / GPU | Memory | Load time |
|---|---|---|---|---|
| PC VR | 90 minimum ([120] optional) | 3 / 3 / 8 (in a 11.1 ms frame, with the work overlapping) | [8] GB VRAM headroom | [under 20 s]; a comfortable loading scene |
| Standalone headset ([device to confirm]) | 90 (or the device's native rate) | 3 / 4 / 8 | [3 to 4] GB | [under 20 s] |
| Console VR | per platform ([TARGET to confirm]) | | | |
- The forward renderer with MSAA ([4x]) is the default; avoid costly post-process, large translucent overdraw and dynamic shadows beyond a budget.
- Draw calls [under 500] on standalone; triangles [under 750k] per frame (to be measured).
- Fixed foveated rendering and dynamic resolution as fallbacks, so quality drops before frame rate does.

## Tests that prove each system
- **Unit**: locomotion step maths, snap-turn angle, comfort profile serialization, grab-state machine transitions.
- **Functional (UE Automation or Gauntlet)**: scripted hand and head input from a recorded stream; locomotion reach test; save and restore of the comfort profile. BLOCKED here for Unreal.
- **Perf**: frame-time capture on the headset ([XR Performance Engineer]); a dropped-frame counter; GPU capture for the worst scene. BLOCKED here; needs hardware.
- **Soak**: [20] minutes of repeated movement and interactions.
- **Human comfort test**: a panel including people sensitive to motion sickness, with a short questionnaire; a human result is required.
- **Prototype tests (runnable here)**: logic only (grab-state machine, comfort settings, reach maths) in the Godot or ThreeDog prototype with simulated pose streams. These say nothing about frame rate or comfort in a headset.

## Specialists
- [[vr-interaction-designer]] VR Interaction Designer (design) [LATER: prototype]. Owns hand interactions and VR UI.
- [[comfort-motion-specialist]] Comfort & Motion Specialist (design) [LATER: prototype]. Owns comfort options and locomotion modes; no forced camera motion.
- [[xr-performance-engineer]] XR Performance Engineer (ops) [LATER: prototype]. Owns XR perf captures; 90 fps minimum.
Existing studio roles that also work here: [[game-designer]], [[mobile-performance-engineer]] (standalone headset budgets share the mobile thermal thinking), [[lighting-mood-specialist]] (forward-renderer-friendly lighting), [[audio-scare-designer]] (spatial audio).

## Systems kit: GenreVRXR
- **Plugin layout**: `Unreal/REAL/Plugins/GenreVRXR/` with `Source/GenreVRXRRuntime` (XR pawn, hand components, grab system, locomotion components, comfort subsystem, VR UI helpers) and `Source/GenreVRXREditor` (device profile editor, comfort preset editor, reach checker). C++ classes (planned): `AXRPawn`, `UXRHandComponent`, `UXRGrabComponent`, `UXRLocomotionComponent`, `UXRComfortSubsystem`, `UXRPerfMonitor`. Blueprint bases: `BP_XRPawn`, `BP_XRGrabbable`, `WBP_XRMenu`.
- **JSON schemas**: `knowledge/schemas/genre_vr-xr_device.schema.json`, `..._interaction`, `..._locomotion`, `..._comfort`, `..._ui`, `..._perf`, `..._audio`, `..._access`, `..._mr`.
- **Unreal MCP toolsets (Python) and Agent Skills**: grey-box VR room skill, XR pawn spawn tool, a comfort-profile validation tool. All through `python -m studio.gw`. BLOCKED here. Editor servers stay loopback only.
- **Status**: nothing built; no headset hardware on record.

## Starter prototype (5 to 10 minutes)
- **Where**: Godot (with the XR add-on, if supported) or ThreeDog/WebXR in `proto/genres/vr-xr/` first; then `Unreal/REAL/Content/Prototypes/VRXR/` (BLOCKED here). A flat-screen spectator mode runs here for the logic only.
- **Minute by minute**: (0-1) comfort set-up: height, dominant hand, comfort rating. (1-3) locomotion: teleport, smooth and snap turn in a small room with markers. (3-6) hand interactions: pick up, throw, use a lever, press a button, and two-handed hold. (6-8) a VR menu using a hand menu and a poke UI. (8-10) change the comfort settings live and observe.
- **What it proves**: OpenXR input mapping, grab, locomotion and comfort all run from data.
- **Automated tests**: scripted pose stream (logic); the grab stress test; settings persistence.
- **Performance capture**: frame-time histogram on the headset (BLOCKED here; needs a headset and a UE workstation).

## Content recipes
1. **A grabbable object**: define it in the interaction JSON (grip type, snap points, mass, haptics); place it in the grey box; test reach from seated and standing heights.
2. **A locomotion zone**: bake teleport targets from navigation; test each locomotion mode; mark comfort-sensitive stairs and slopes.
3. **A VR menu**: layout in world space at 1 m; test angular size; add haptics and sound.
4. **An environment**: modular kit in Blender (not installed here), MifBlender for the pipeline, Sculta as a pipeline tool only; lighting baked or cheap dynamic; test at 90 fps. Fab and Meshy are disabled until access.
5. **A comfort preset**: write comfortable, balanced and intense profiles; verify each against the checklist.
Every asset needs a license record.

## Blending
- **[[shooter]]**: aiming with real hands. Conflict: recoil and aim-assist vs. comfort. Resolve: no camera recoil; use controller haptics and a world-space hit cue.
- **[[horror]]**: strong immersion. Conflict: scare vs. comfort. Resolve: no forced camera or jump-scare locomotion; a "calm mode".
- **[[racing]]**: acceleration and motion sickness. Resolve: a cockpit reference frame, vignette and a stable horizon.
- **[[platformer]]**: jumping and falling are uncomfortable; use teleport hops and no sudden camera drops.
- **[[puzzle-narrative]]**: physical puzzles and environment story; ideal for VR; keep text to a minimum.
- **[[rhythm]]**: motion to beat; keep movement within the player's reach and never move the player.
- **[[sports]]**: motion mapping with fatigue limits.
- **[[survival]]**, **[[stealth]]**: crafting by hand and hiding in space; keep object counts under the budget.
- **[[mobile-web]]**: standalone headsets share the thermal and battery concerns of phones.

## Licensing and ethics
- Real brands, music and celebrities need licenses from the director. Headset-platform SDKs, store connectors and their terms stay disabled until the director grants access.
- Health and safety: motion sickness, falling, collisions with furniture. Include a health notice, boundary prompts and break prompts. Age: many headsets set a minimum age of 13; children's titles need extra review and the director's approval.
- No loot boxes; no pay-to-win; monetization never targets children (children's games are free or premium only).
- Privacy: headset tracking, hand tracking and eye tracking data are sensitive; never collect or send without consent; no telemetry by default.

## Open questions for the director
1. Which headsets are the first targets (PC VR, standalone, console)? This sets the budgets.
2. Does the studio plan to buy headset hardware for human comfort testing?
3. Is the first target a port of an existing game, or a VR-native experience?
4. Hand tracking, controllers, or both?
5. Is mixed reality in scope?
6. Age rating and audience.
