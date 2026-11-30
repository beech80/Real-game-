# REAL in Unreal Engine 5: porting plan

The web version (three.js, in `src/`) stays the main game: it runs in any browser with no install.
This plan is for a separate Unreal Engine 5 build for PC (Steam), Xbox and PlayStation, made by a developer on a
Windows or Mac machine with a capable graphics card (Unreal cannot be built in a browser or on a headless server).

## What carries over unchanged (export as data)

Most of REAL is content, and content is engine-neutral. Export it to JSON once and load it in Unreal as Data Tables.

| Content | Where it lives now | Unreal target |
|---|---|---|
| Skills (≈237) and question banks | `src/edu.js`, `src/curriculum*.js` (`NEW_SKILLS`, `GEN`) | Data Tables + a small C++ question generator (many questions are generated from templates with random numbers) |
| Story chapters, scenes, goals | `src/story.js`, `src/scenes.js` | Data Assets per chapter; goals as Blueprint conditions |
| Writing Lab, Pre-K and college-prep lessons | `src/writelab.js`, `src/curriculum14.js`, `src/curriculum15.js` | Data Tables |
| Spanish text | `src/i18n/*.json` | Unreal String Tables (Localization Dashboard) |
| Heart’s recorded voice | `public/voice/` (Opus/MP3 packs + `manifest.json`, `times.json` word timings) | Sound Waves, with word timings kept for read-along highlighting |
| Newtown buildings, careers, businesses | `src/newtown.js`, `src/careers.js`, `src/expansion.js` | Data Tables + Blueprints |
| Tests for content quality | `tests/*.mjs` | Keep running them on the exported JSON |

A script that imports each module in Node and writes JSON (the content tests already do this) is the first task.

## What gets rebuilt

| System | Web version | Unreal |
|---|---|---|
| World and districts | glTF models in `public/assets/`, `src/world.js`, `src/districts.js` | Import the same glTF/FBX; rebuild with Nanite meshes, Lumen lighting, World Partition streaming for the districts |
| Characters | glTF REALs + animations | Skeletal meshes, Animation Blueprints, Control Rig for expressions |
| Player and camera | `src/controls.js` | Character Movement Component + Spring Arm camera; Enhanced Input (keyboard, Xbox, PlayStation) |
| Menus, phone, lessons, Classroom | HTML/CSS (`src/ui.js`, `src/style.css`) | UMG widgets with CommonUI (built-in controller focus and button hints) |
| Save | localStorage JSON | SaveGame objects; platform cloud saves |
| Mini-games (race, park jog, pet race) | `src/race.js`, `src/jog.js`, `src/arenas.js` | Chaos Vehicles for the race; Blueprints for the others |
| Day/night, weather | `src/engine.js` (sky shader, color grading, rain) | Sky Atmosphere, Volumetric Clouds, Niagara rain and leaves, Post Process Volume |

## Order of work (each step ends playable)

1. **Data export and loader.** JSON export script; Unreal Data Tables; a debug menu that asks any question from any skill.
2. **Starting District walkable.** Import the district, player movement, camera, interact prompts, a controller.
3. **Lessons and the phone in UMG.** The question screen (choice, number pad, order, sort, write, trace), the phone home screen, Learn and School apps.
4. **Story Chapter 1.** Prologue, the road, arrival, the first job and shift, bills, the Chapter 1 goals.
5. **Heart.** Voice playback with word highlighting, Spanish voice, captions.
6. **The rest of the city.** Midtown, Opportunity District, The Heights; bus travel; interiors.
7. **Systems.** Careers, business, Newtown building, Classroom, Writing Lab, mini-games.
8. **Ending and polish.** Chapters 2–7, the REAL decision, epilogue, credits; performance passes per platform.
9. **Platforms.** Steam first (no certification). Xbox and PlayStation need developer accounts (ID@Xbox, PlayStation Partners) and certification, plus age ratings (ESRB/PEGI) and privacy review because players are children.

## Things to decide before starting

- Whether the Unreal build is a separate product or a "premium" version of the free web game.
- Children’s privacy rules (COPPA, GDPR-K) for any online features on consoles.
- Rough size: steps 1–3 are weeks for one experienced Unreal developer; the full port is many months.
