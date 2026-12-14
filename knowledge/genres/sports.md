---
tags: [genre, sports]
aliases: [Sports, Football, Basketball, Soccer, Extreme Sports]
genre_id: sports
kit: Unreal/REAL/Plugins/GenreSports/
prototype: Unreal/REAL/Content/Prototypes/Sports/ (grey-box map) and proto/genres/sports/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# Sports

> Sports games let players feel like athletes and managers inside a fair, readable contest. The studio must master a rules engine per sport, believable motion-matched animation, team AI that positions and plays like a team without cheating, ball or puck physics that behave, and broadcast-quality presentation. Realism is judged by feel: weight in the player's motion, a ball that obeys physics, and an opponent that is beatable on merit.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
- Skillful play: dribble, pass, shoot, tackle, with timing and spacing that rewards mastery.
- Team leadership: control, call plays, manage a squad and a season.
- Spectacle: TV-style replays, crowds, commentary, big moments.
- Extreme sports variant: flow, trick lines and risk.

## Core loop
- Moment to moment (seconds): read the play, move, pass or shoot, contest the ball, switch player. Decisions every 0.3 to 1 s.
- Session (minutes): a match of 6 to 20 min scaled game time (or a run in extreme sports) with broadcast intro, halves, replays, stats screen.
- Long term (hours): career or season mode, roster management, player development, tournaments, online leagues. No pay-to-win.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Rules engine per sport (pure rules state machine, no rendering) | `genre_sports_rules.schema.json` | C++ module with no engine dependencies in the core, Data Assets | `Sports.Rules.Vectors`: shared event-stream test vectors (event list to expected score, clock, possession, fouls) pass identically in Unreal and the prototype |
| Team AI and formations (roles, zones, off-ball movement, set plays) | `genre_sports_formation.schema.json`, `genre_sports_tactics.schema.json` | StateTree, EQS (positioning queries), Mass optional for crowds | `Sports.TeamAI.Shape`: over 90 simulated minutes team shape stays within formation tolerance of 4 m; `Sports.TeamAI.Fair`: no AI reads player input (checked by a test that scrambles inputs) |
| Player ratings and attributes (ratings drive probabilities and speeds, not magic) | `genre_sports_ratings.schema.json` | Data Assets, Attribute Sets | `Sports.Ratings.Sim`: 10,000 simulated matches between equal teams give 50% +/- 1.5% win rate; star-vs-average gives expected rating gap results |
| Motion-matched locomotion (starts, stops, pivots, strafing, contact) | `genre_sports_motionmatch.schema.json` | Motion Matching (Pose Search), Animation Warping, Control Rig, IK | `Sports.Anim.Blend`: foot-slide under 2 cm/s average in locomotion; pose-search cost under 0.15 ms per character; no pop larger than 5 cm in the pelvis between frames |
| Ball/puck physics (drag, spin/Magnus, bounce, friction, contact with players) | `genre_sports_ball.schema.json` | Chaos physics with custom ball model, fixed-step | `Sports.Ball.Bounce`: drop and kick tests match data within 3%; `Sports.Ball.Stability`: 1 h of play without tunneling or energy gain |
| Broadcast cameras and replay director | `genre_sports_broadcast.schema.json` | Sequencer, Cine Camera, Replay system, Camera Director | `Sports.Cam.Cut`: action stays in frame 98%+ of match time; replay triggers within 2 s of an event |
| Commentary and overlays (original lines, stat-driven triggers) | `genre_sports_commentary.schema.json` | MetaSounds, Common UI | `Sports.Commentary.NoRepeat`: no line repeats within 20 events; every event type has at least [6] lines (director to confirm) |
| Career and season modes (calendar, fixtures, standings, progression, injuries, transfers, finances) | `genre_sports_season.schema.json` | Save system, Data Assets | `Sports.Season.Sim`: 100 simulated seasons produce realistic standings spread, no negative budgets, and save/load round trip is identical |
| Roster data (original fictional teams and athletes) | `genre_sports_roster.schema.json` | Data Tables | `Sports.Roster.Original`: validator fails any name that matches the real-name blocklist; every roster entry has a license field "original" or a license ID |
| Input and control scheme (context-sensitive actions, player switching, gesture) | `genre_sports_input.schema.json` | Enhanced Input | `Sports.Input.Latency`: input to animation response within 1 frame at 60 fps (start of response, not full action) |
| Online play (lockstep or rollback for 2-player; server for leagues; interfaces only until access) | `genre_sports_net.schema.json` | Iris replication, Online Subsystem (disabled until access) | `Sports.Net.Ping100`: no player-visible desync at 100 ms; ball authority rules respected |

## Common pitfalls
- Rules baked into animation or physics; a rules engine decoupled from presentation is needed for testing and for simulation.
- Animation that looks good but ignores gameplay: committed animations feel unresponsive. Motion matching with responsive cancel windows.
- AI that reads input or gets rubber-band help; players detect it instantly. "Fair AI" is a gate.
- Ratings applied as hidden dice rolls rather than physical consequences.
- Ball physics that jitter or get stuck between players; need clean possession logic.
- Camera that hides the play. Test the cut logic against recorded play.
- Real leagues, teams and athletes (names, likenesses, logos) without license.
- Season modes with exploitable trade or economy loops.
- Commentary repeating after the third match.

## AAA quality bar
- Realistic animation blending: foot sliding under 2 cm/s average, no pops, contact animations synced to the physics event within 1 frame.
- Fair AI: same rules and information as the player; difficulty levels change execution and decisions, not rules; blind tests with 90%+ of testers rating "felt fair" (director to confirm).
- TV-quality presentation: broadcast intro, cuts, replays, overlays, crowd and commentary at current flagship-release level; measured by checklist and director review.
- Frame rate: 60 fps minimum (30 fps quality only if the brief allows); input response under 1 frame; physics at fixed 120 Hz.
- Determinism: the rules engine and season sim run headless and reproducibly from a seed.
- Accessibility: assist modes (auto-pass, auto-defend), full remap, colorblind-safe team kits and contrast checks, commentary subtitles, slower game speed option.
- Never use real league, team or athlete names or likenesses without a license the director provides.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| EA Sports FC / FIFA-style football | Motion-matched locomotion, team AI shape, broadcast presentation | Leagues, teams, players, kits, commentary |
| NBA 2K-style basketball | Ratings-driven simulation, career mode depth | Players, leagues, teams, art, monetization pressure |
| Madden-style American football | Playbook and formation data, play calling | Plays names, teams, players |
| Rocket League | Simple physics sport, readable camera, skill ceiling | Cars, arenas, names |
| Tony Hawk / Skate-style extreme sports | Trick lines, flow, input expression | Skaters, parks, brands |
| Mario Strikers / casual arcade sports | Exaggerated rules, fun first | Characters, names |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
60 fps = 16.67 ms. Up to 22 athletes plus ball.
| Platform | Frame rate | Game thread | Render thread | GPU | Memory | Load time |
|---|---|---|---|---|---|---|
| Console performance | 60 | 8.0 ms | 6.5 ms | 14.5 ms | platform budget minus 10% | match load under 20 s |
| Console quality | 30 | 16 ms | 12 ms | 30 ms | same | under 25 s |
| PC high | 120 | 4.0 ms | 3.5 ms | 7.5 ms | 12 GB RAM, 8 GB VRAM | under 15 s on SSD |
| PC low | 60 | 8.0 ms | 6.5 ms | 14.5 ms | 8 GB RAM, 4 GB VRAM | under 25 s |
Sub-budgets (game thread, 60 fps): motion matching 22 x 0.15 = 3.3 ms, team AI 1.5 ms, ball/physics 1.0 ms, rules 0.1 ms, broadcast camera 0.4 ms, crowd (Mass) 1.0 ms. Replay buffer: last 30 s at 30 Hz state in under 20 MB.

## Tests that prove each system
- Unit: rules engine event vectors per sport, rating math, standings, season sim.
- Shared vectors: `knowledge/data/sports_rules_vectors_<sport>.json`.
- Functional: full match with 22 bots to the final whistle; set plays; replay trigger.
- Simulations: 10,000 headless matches for balance; 100 seasons for economy.
- Animation tests: foot-slide, pop and pose-search cost captures.
- Perf capture: Unreal Insights with full match, crowd on; 1% lows.
- Soak: 2 h of continuous matches; no memory growth over 2% per hour.
- Playtests: AI fairness survey, camera readability review.
- BLOCKED here: Motion Matching, Sequencer, and all other UE-dependent tests (no UE install); the prototype and rules engine tests run here.

## Specialists
- [[sports-simulation-designer]] [LATER: prototype]
- [[player-animation-lead]] [LATER: vertical_slice]
- [[commentary-presentation-designer]] [LATER: vertical_slice]
- [[team-ai-engineer]] [LATER: prototype]
- [[licensing-coordinator]] [HUMAN]: leagues, teams, athletes; licenses only the director provides.
- Existing roles: [[gameplay-engineer]], [[animator]], [[audio-designer]], [[ui-ux-designer]], [[systems-designer]], [[network-engineer]], [[performance-engineer]], [[qa]].

## Systems kit: GenreSports
- Plugin layout: `Unreal/REAL/Plugins/GenreSports/` Runtime module `GenreSports` (USportsRulesEngine as an engine-free core library with a thin UObject wrapper, USportsFormationComponent, USportsPlayerRatings, USportsBallComponent, ASportsBroadcastDirector, USportsReplayBuffer, USportsSeasonManager) and Editor module `GenreSportsEditor` (formation editor, roster validator, motion-matching database builder). Blueprint bases: `BP_SportsAthlete`, `BP_SportsBall`, `BP_SportsGameMode`.
- Schemas: `knowledge/schemas/genre_sports_rules.schema.json`, `_formation`, `_tactics`, `_ratings`, `_motionmatch`, `_ball`, `_broadcast`, `_commentary`, `_season`, `_roster`, `_input`, `_net`.
- Unreal MCP toolsets (Python via `python -m studio.gw`): build pitch or court from sport data, import rosters, place cameras, run AI match and export stats. Agent Skills: "new sport rules pack", "motion matching database".
- Status: BLOCKED for compile and PIE here.

## Starter prototype (5 to 10 minutes)
- Grey-box: `Unreal/REAL/Content/Prototypes/Sports/L_SportsBox` (a small-sided fictional 5 v 5 court sport with a ball and two goals) and `proto/genres/sports/` (ThreeDog).
- Minute by minute: 0-1 movement and ball control; 1-3 pass and shoot drills; 3-8 a match against team AI (3 min halves) with formations; 8-10 replay, stats screen.
- Proves the core loop: read, move, pass, shoot, score, replay. Automated tests: rules vectors, 1,000 simulated matches, team shape, replay trigger. Performance capture: 10 athletes at 60 and 120 fps.
- Prototype first in ThreeDog (runs here), then Unreal (BLOCKED).

## Content recipes
1. New sport: rules JSON and event vectors then formations then ball data then animation set list then broadcast camera set; start with a fictional sport to avoid licenses.
2. New athlete: original name from the generator; ratings sheet; appearance via MifBlender (BLOCKED if Blender is not installed); motion data from the studio's own capture or licensed packs (license record required).
3. New stadium: Blender plus Sculta modules (GPL-3.0, pipeline only), crowd via Mass.
4. Commentary pack: original script, original voice or TTS with license record; no real commentator likeness.
5. Fab and Meshy remain disabled until director grants access.

## Blending
- Sports + [[racing]]: motorsport league licensing and shared replay tech.
- Sports + [[rpg]]: career narrative and character progression; keep match rules deterministic.
- Sports + [[fighting]]: combat sports use frame data and rollback; reuse the fixed-tick approach.
- Sports + [[multiplayer-scale]]: leagues and matchmaking.
- Conflict: motion-matched realism vs responsive control. Resolve by cancel windows and input buffers defined as data.
- Conflict: physics ball vs deterministic rules. Resolve by letting the rules engine own results and physics own presentation, with authoritative events.

## Licensing and ethics
- Never use real league, team or athlete names or likenesses without a license the director provides. Default content is fictional.
- Music, commentary voices and stadium or brand logos also need licenses.
- No loot boxes (no card packs sold for randomized players); no pay-to-win; monetization never targets children; children's games are free or premium only.
- Avoid simulated betting mechanics.

## Open questions for the director
- Which sport first? A fictional sport is recommended for the first prototype.
- Real leagues or athletes: do you plan to provide licenses? When?
- Online head-to-head at launch?
- Confirm [6] lines per commentary event and the fairness survey threshold.
- Gap: no Lore Keeper role exists for career narrative consistency; do not invent one.
