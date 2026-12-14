# Org chart

The human director leads. The Producer (main Claude session) runs production; the Creative Genius owns the vision; every task has an owner, a domain reviewer and a critic from another discipline.

```mermaid
flowchart TB
  D[Human director]
  D --> CG[Creative Genius]
  D --> P[Producer]
  CG --- CD[Creative Director]
  P --> design[Design: Creative Director, Game Designer, Environment/Level Designer, Localization, Narrative Designer, Systems Designer, UI/UX Designer]
  P --> art[Art: Animator, 3D Artist, Technical Artist, VFX Artist]
  P --> audio[Audio: Audio Designer]
  P --> code[Code: Engine/Tools Engineer, Gameplay Engineer, Network Engineer, Prototyper]
  P --> qa[Qa: QA]
  P --> ops[Ops: Build & Release, Performance Engineer]
  P --> G[Genre specialists: off until their genre starts]
```

## Core roles (active)

| Role | Discipline | Model | Budget |
|---|---|---|---|
| [[animator]] Animator | art | sonnet | $10 |
| [[artist-3d]] 3D Artist | art | sonnet | $15 |
| [[technical-artist]] Technical Artist | art | opus | $15 |
| [[vfx-artist]] VFX Artist | art | sonnet | $10 |
| [[audio-designer]] Audio Designer | audio | sonnet | $8 |
| [[engine-tools-engineer]] Engine/Tools Engineer | code | opus | $25 |
| [[gameplay-engineer]] Gameplay Engineer | code | opus | $25 |
| [[network-engineer]] Network Engineer | code | opus | $15 |
| [[prototyper]] Prototyper | code | sonnet | $10 |
| [[creative-director]] Creative Director | design | opus | $10 |
| [[game-designer]] Game Designer | design | sonnet | $10 |
| [[level-designer]] Environment/Level Designer | design | sonnet | $10 |
| [[localization]] Localization | design | haiku | $5 |
| [[narrative]] Narrative Designer | design | sonnet | $8 |
| [[systems-designer]] Systems Designer | design | opus | $10 |
| [[ui-ux-designer]] UI/UX Designer | design | sonnet | $10 |
| [[build-release]] Build & Release | ops | sonnet | $8 |
| [[performance-engineer]] Performance Engineer | ops | sonnet | $10 |
| [[producer]] Producer | production | opus | $15 |
| [[qa]] QA | qa | sonnet | $15 |
| [[creative-genius]] Creative Genius (Chief Creative Visionary) | vision | opus | $15 |

## Genre specialists

Tags: [NOW] active, [LATER: milestone] switched on when a game in the genre reaches that milestone and the director approves the cost, [HUMAN] a person, never an agent.

### Shooter ([[shooter]])
- [[weapons-designer]] Weapons Designer [LATER: prototype]
- [[ballistics-hitreg-engineer]] Ballistics & Hit-Registration Engineer [LATER: prototype]
- [[netcode-specialist]] Netcode Specialist [LATER: vertical_slice]
- [[recoil-gunfeel-tuner]] Recoil & Gunfeel Tuner [LATER: prototype]
- [[competitive-map-designer]] Map Designer (competitive layouts) [LATER: prototype]

### Racing ([[racing]])
- [[vehicle-physics-engineer]] Vehicle Physics Engineer [LATER: prototype]
- [[track-designer]] Track Designer [LATER: prototype]
- [[ai-driver-engineer]] AI Driver Engineer [LATER: prototype]
- [[vehicle-audio-designer]] Vehicle Audio Designer [LATER: vertical_slice]
- [[licensing-coordinator]] Licensing Coordinator [HUMAN]

### Sports ([[sports]])
- [[sports-simulation-designer]] Sports Simulation Designer [LATER: prototype]
- [[player-animation-lead]] Player Animation Lead (motion matching) [LATER: vertical_slice]
- [[commentary-presentation-designer]] Commentary & Presentation Designer [LATER: vertical_slice]
- [[team-ai-engineer]] Team AI Engineer [LATER: prototype]
- [[licensing-coordinator]] Licensing Coordinator [HUMAN]

### RPG / Open World ([[rpg]])
- [[quest-systems-engineer]] Quest Systems Engineer [LATER: prototype]
- [[dialogue-systems-engineer]] Dialogue Systems Engineer [LATER: prototype]
- [[itemization-designer]] Itemization Designer [LATER: prototype]
- [[companion-ai-designer]] Companion AI Designer [LATER: vertical_slice]
- [[open-world-content-planner]] Open-World Content Planner [LATER: vertical_slice]
- [[character-progression-designer]] Character Progression Designer [LATER: prototype]

### Horror ([[horror]])
- [[atmosphere-tension-designer]] Atmosphere & Tension Designer [LATER: prototype]
- [[audio-scare-designer]] Audio Scare Designer [LATER: prototype]
- [[creature-ai-designer]] Creature AI Designer [LATER: prototype]
- [[lighting-mood-specialist]] Lighting Mood Specialist [LATER: prototype]

### Fighting ([[fighting]])
- [[frame-data-designer]] Frame Data Designer [LATER: prototype]
- [[rollback-netcode-engineer]] Rollback Netcode Engineer [LATER: vertical_slice]
- [[combo-movelist-designer]] Combo & Move-List Designer [LATER: prototype]
- [[character-balance-lead]] Character Balance Lead [LATER: alpha]
- [[training-mode-designer]] Training Mode Designer [LATER: vertical_slice]

### Strategy & Simulation ([[strategy]])
- [[simulation-engineer]] Simulation Engineer [LATER: prototype]
- [[ai-opponent-designer]] AI Opponent Designer [LATER: prototype]
- [[economy-simulation-designer]] Economy Simulation Designer [LATER: prototype]
- [[ui-information-designer]] UI Information Designer [LATER: prototype]
- [[large-scale-performance-engineer]] Large-Scale Performance Engineer [LATER: prototype]

### Platformer & Action-Adventure ([[platformer]])
- [[traversal-movement-designer]] Traversal & Movement Designer [LATER: prototype]
- [[combat-designer]] Combat Designer [LATER: prototype]
- [[level-pacing-designer]] Level Pacing Designer [LATER: prototype]
- [[boss-designer]] Boss Designer [LATER: vertical_slice]

### Survival & Crafting ([[survival]])
- [[survival-systems-designer]] Survival Systems Designer [LATER: prototype]
- [[crafting-recipe-designer]] Crafting & Recipe Designer [LATER: prototype]
- [[base-building-engineer]] Base Building Engineer [LATER: prototype]
- [[ecosystem-wildlife-ai-designer]] Ecosystem & Wildlife AI Designer [LATER: vertical_slice]

### Stealth ([[stealth]])
- [[ai-perception-designer]] AI Perception Designer [LATER: prototype]
- [[stealth-level-designer]] Stealth Level Designer [LATER: prototype]
- [[systemic-interaction-designer]] Systemic Interaction Designer [LATER: prototype]

### Multiplayer at Scale ([[multiplayer-scale]])
- [[server-architecture-engineer]] Server Architecture Engineer [LATER: vertical_slice]
- [[anti-cheat-specialist]] Anti-Cheat Specialist [LATER: alpha]
- [[matchmaking-engineer]] Matchmaking Engineer [LATER: alpha]
- [[live-economy-analyst]] Live Economy Analyst [LATER: beta]

### Roguelike / Roguelite ([[roguelike]])
- [[procedural-run-designer]] Procedural Run Designer [LATER: prototype]
- [[synergy-build-designer]] Synergy & Build Designer [LATER: prototype]

### Puzzle & Narrative Adventure ([[puzzle-narrative]])
- [[puzzle-designer]] Puzzle Designer [LATER: prototype]
- [[hint-system-designer]] Hint System Designer [LATER: prototype]
- [[interactive-narrative-designer]] Interactive Narrative Designer [LATER: prototype]

### Rhythm & Music ([[rhythm]])
- [[rhythm-systems-engineer]] Rhythm Systems Engineer [LATER: prototype]
- [[chart-beatmap-designer]] Chart/Beatmap Designer [LATER: prototype]
- [[music-licensing-coordinator]] Music Licensing Coordinator [HUMAN]

### VR / XR (future) ([[vr-xr]])
- [[vr-interaction-designer]] VR Interaction Designer [LATER: prototype]
- [[comfort-motion-specialist]] Comfort & Motion Specialist [LATER: prototype]
- [[xr-performance-engineer]] XR Performance Engineer [LATER: prototype]

### Mobile & Web Spin-offs ([[mobile-web]])
- [[mobile-ux-designer]] Mobile UX Designer [LATER: prototype]
- [[mobile-performance-engineer]] Mobile Performance Engineer [LATER: prototype]

21 core roles, 62 genre specialists (2 human).
