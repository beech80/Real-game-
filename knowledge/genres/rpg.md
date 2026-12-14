---
tags: [genre, rpg, open-world]
aliases: [RPG, Open World, Action RPG, CRPG, JRPG]
genre_id: rpg
kit: Unreal/REAL/Plugins/GenreRPG/
prototype: Unreal/REAL/Content/Prototypes/RPG/ (grey-box map) and proto/genres/rpg/ (Godot or ThreeDog first)
status: module written; kit not started; prototype not started
---

# RPG / Open World

> RPGs and open-world adventures promise a place, a character who grows, and choices that matter. The studio must master systems that hold dozens of hours without breaking: a quest framework with branching and persistence, dialogue with conditions and consequences, itemization and progression with balanced curves, and a world that streams without hitches. A single broken quest or an ignored choice breaks trust.
> Every system in this file is data-driven and reusable across games, never hard-coded for one game.

## Player fantasy
- Becoming: a character who grows from weak to powerful through your choices.
- Agency: choices with real consequences in story, factions and the world.
- Discovery: a world worth exploring, where curiosity is rewarded.
- Build identity: a distinct playstyle through stats, skills and gear.

## Core loop
- Moment to moment (seconds): explore, fight or talk, pick a target or response, use a skill, loot.
- Session (minutes): 30 to 90 min: accept a quest, travel, resolve it (combat, dialogue, stealth, puzzle), get rewards, upgrade, save.
- Long term (hours): main and side quests across 30 to 100+ hours, build refinement, faction reputation, base or companion growth, endgame.

## Must-have systems
| System | Data (schema) | UE5 features | Proof test |
|---|---|---|---|
| Quest system: states (inactive, active, completed, failed, blocked), objectives, branching, timers, world-state hooks | `genre_rpg_quest.schema.json` | Data Assets, StateTree, Gameplay Tags, subsystem | `RPG.Quest.GraphWalk`: automated walker visits every branch of every quest; zero dead ends, zero unreachable states; `RPG.Quest.Order`: all event orders (kill before talk etc.) reach a valid state |
| Dialogue with conditions and choices (graph, conditions, effects, voice and localization keys) | `genre_rpg_dialogue.schema.json` | Data Assets, Gameplay Tags, Common UI, localization (String Tables) | `RPG.Dialogue.Conditions`: condition evaluator vectors pass; `RPG.Dialogue.Reach`: every node reachable, every choice has at least one valid path |
| Inventory and equipment (slots, weight, stacking, sets) | `genre_rpg_item.schema.json` | GAS (Gameplay Effects for equip), Data Assets | `RPG.Inventory.Fuzz`: 100,000 random add/remove/equip operations keep invariants (no duplication, no negative stacks) |
| Stats and leveling (attributes, derived stats, XP curves) | `genre_rpg_stats.schema.json` | GAS Attribute Sets | `RPG.Stats.Curve`: level 1 to cap curve matches the design sheet; `RPG.Stats.Overflow`: no integer overflow at cap |
| Skill trees (nodes, prerequisites, respec, builds) | `genre_rpg_skilltree.schema.json` | GAS abilities, Data Assets | `RPG.Skills.Builds`: simulate 1,000 random builds, no build under [70]% of the median clear speed (director to confirm) |
| Loot tables (weighted, pity-free by design, rarity curves) | `genre_rpg_loot.schema.json` | Data Tables, seeded random streams | `RPG.Loot.Sim`: 1 million simulated drops match target rarity within 0.5% points; no paid randomized items |
| Crafting (recipes, stations, materials, quality) | `genre_rpg_crafting.schema.json` | Data Assets | `RPG.Craft.NoLoop`: no recipe cycle yields net-positive resources; every recipe input is obtainable |
| Save system with world state (quests, NPCs, containers, time, weather, faction) | `genre_rpg_save.schema.json` | Save game subsystem, World Partition persistence, Data Layers | `RPG.Save.RoundTrip`: save, quit, load restores world state identically (hash compare); `RPG.Save.Migration`: older save versions load after a schema bump |
| Factions and reputation (standing, thresholds, consequences, hostile and ally toggles) | `genre_rpg_faction.schema.json` | Gameplay Tags, StateTree | `RPG.Faction.Matrix`: no state where required quest givers are all hostile without a recovery path |
| Fast travel, map and journal (discovery, markers, quest log, codex) | `genre_rpg_map.schema.json` | World Partition, Common UI, minimap capture | `RPG.Map.Discovery`: every location is reachable and has a marker; fast travel blocked only by data conditions |
| Open-world streaming and content placement (cells, density maps, PCG recipes) | `genre_rpg_world.schema.json` | World Partition, Data Layers, PCG, Mass (crowds), HLOD | `RPG.World.Stream`: traverse the world path at max speed with no hitch over 50 ms and no pop-in of gameplay actors |
| Companion AI (follow, assist, comment, never block) | `genre_rpg_companion.schema.json` | StateTree, EQS, Smart Objects | `RPG.Companion.NoBlock`: companions never block doors or choke points in 100 traversal tests; teleport-catch-up when over [25] m (director to confirm) |
| Combat layer (action or turn-based, per sub-genre) | `genre_rpg_combat.schema.json` | GAS, Enhanced Input | `RPG.Combat.TTK`: enemy time-to-kill by level matches the design sheet within 10% |

## Common pitfalls
- Quest flags scattered across Blueprints; use one quest subsystem and data.
- Choices that look different but reconverge with no consequence ("illusion of choice"); track each choice's tagged consequences and require at least one visible one.
- Sequence breaks: killing or locking an NPC that holds a quest. Every NPC needs a failure or fallback rule; essential NPCs are flagged in data.
- Save files that drift: no versioning or migration.
- Exponential stat scaling that breaks at level cap; infinite crafting loops.
- Level scaling that makes progression feel flat; or fixed levels that block exploration.
- Open-world filler: copy-paste activities, empty space, map icon spam. Density and pacing are designed.
- Streaming hitches from loading large actors, HLOD popping, and Data Layer toggling during combat.
- Loot designed around monetization.
- Lore contradictions between quests and dialogue (no tooling yet; see Open questions).

## AAA quality bar
- No broken quests: automated quest walker passes every release; zero A- or B-severity quest blockers.
- Choices with real consequences: each branching quest has at least one consequence visible within [2] hours or [2] quests (director to confirm), recorded in a consequence ledger test.
- Stable streaming across a large world: no hitch over 33 ms during traversal at max mount speed; streaming memory bounded; world size of [8 x 8 km] default (director to confirm).
- Consistent lore: every quest and dialogue passes the lore check (see Open questions: Lore Keeper is a gap).
- Frame rate: 60 fps on performance mode, 30 fps quality; no loading screen on fast travel over 8 s, none in normal traversal.
- Save safety: autosave and rotating backups; save never lost; load under 10 s.
- Accessibility: subtitles with speaker names, dialogue history, adjustable text size, colorblind-safe markers, quest tracker with a compass, full remap, combat difficulty and assist options, hold/toggle options.
- Localization-ready: every string in String Tables, no concatenated sentences.

## Reference games (principles only)
| Game | Principle studied | What we never copy |
|---|---|---|
| The Witcher 3 | Side quests with consequences, grey morality | Characters, story, monsters, names |
| Baldur's Gate 3 | Systemic reactivity and dialogue conditions | Rules text, characters, setting |
| Zelda: Breath of the Wild / Tears of the Kingdom | Curiosity-driven exploration, "see it, go there" design | Characters, items, art |
| Skyrim / Fallout (Bethesda style) | Emergent stories, radiant quests, world state | Names, factions, items |
| Elden Ring | Open-world discovery, optional challenge, minimal hand-holding | Bosses, lore, art |
| Persona / Final Fantasy (JRPG) | Party systems, calendar and bonds, turn-based clarity | Characters, music, names |
| Disco Elysium | Skill-driven dialogue | Setting, characters, text |
Never copy characters, stories, worlds, levels, art, music, names or trademarks.

## Performance targets
60 fps = 16.67 ms.
| Platform | Frame rate | Game thread | Render thread | GPU | Memory | Load time |
|---|---|---|---|---|---|---|
| Console performance | 60 | 9.0 ms | 7.0 ms | 14.5 ms | platform budget minus 10%; streaming pool 2 GB | initial load under 25 s; fast travel under 8 s |
| Console quality | 30 | 18 ms | 14 ms | 30 ms | same | same |
| PC high | 60 (120 optional) | 8.0 ms | 6.0 ms | 14.5 ms | 16 GB RAM, 8 GB VRAM | initial under 15 s on SSD |
| PC low | 60 | 9.0 ms | 7.0 ms | 14.5 ms | 8 GB RAM, 4 GB VRAM | under 30 s |
Sub-budgets (game thread, 60 fps): AI and StateTree 2.0 ms, GAS 0.8 ms, Mass crowds 1.5 ms (up to 2,000 agents LOD'd), World Partition streaming 1.0 ms, quest/dialogue/UI 0.5 ms, physics 1.5 ms. Save write under 500 ms in a background thread.

## Tests that prove each system
- Unit: quest state machine, dialogue condition evaluator, stat curves, loot probability, crafting graph, save schema migration.
- Shared vectors: `knowledge/data/rpg_condition_vectors.json` (state + condition to expected result) run by Unreal and prototype.
- Automated quest walker: a bot completes the main path and every side quest, in randomized orders; coverage report of every branch.
- Simulations: loot (1 million drops), builds (1,000 random builds), economy (item prices vs drops), XP pacing (target hours per level).
- Streaming perf: Unreal Insights traces for four traversal routes; hitch histogram.
- Soak: 8 h session with fast travel loops; memory growth under 2% per hour; save/load 500 times.
- Playtests: choice-consequence recall test; "stuck" tracker.
- BLOCKED here: World Partition, PCG, Mass, StateTree runs (no UE install). Prototype logic and data tests run here.

## Specialists
- [[quest-systems-engineer]] [LATER: prototype]
- [[dialogue-systems-engineer]] [LATER: prototype]
- [[itemization-designer]] [LATER: prototype]
- [[companion-ai-designer]] [LATER: vertical_slice]
- [[open-world-content-planner]] [LATER: vertical_slice]
- [[character-progression-designer]] [LATER: prototype]
- Existing roles: [[narrative]], [[game-designer]], [[systems-designer]], [[level-designer]], [[gameplay-engineer]], [[localization]], [[ui-ux-designer]], [[performance-engineer]], [[qa]].
- Gaps: a Lore Keeper role (checks every quest for lore consistency) and an open-world factory (Add-on C) do not exist yet; see Open questions.

## Systems kit: GenreRPG
- Plugin layout: `Unreal/REAL/Plugins/GenreRPG/` Runtime module `GenreRPG` (URPGQuestSubsystem, URPGDialogueRuntime, URPGConditionEvaluator, URPGInventoryComponent, URPGStatsAttributeSet, URPGSkillTreeComponent, URPGLootTable, URPGCraftingComponent, URPGSaveSubsystem, URPGFactionSubsystem, URPGWorldStateSubsystem, URPGCompanionController) and Editor module `GenreRPGEditor` (quest graph validator, dialogue preview, loot simulator, content density heatmap). Blueprint bases: `BP_RPGCharacter`, `BP_RPGNPC`, `BP_RPGQuestGiver`.
- Schemas: `knowledge/schemas/genre_rpg_quest.schema.json`, `_dialogue`, `_item`, `_stats`, `_skilltree`, `_loot`, `_crafting`, `_save`, `_faction`, `_map`, `_world`, `_companion`, `_combat`.
- Unreal MCP toolsets (Python via `python -m studio.gw`): create quest from JSON, place NPCs and Data Layers, PCG density graphs, quest-walker bot run, streaming traversal capture. Agent Skills: "new quest from data", "region grey-box", "loot simulation".
- Open-world factory (Add-on C): does not exist yet; listed as a gap. Until it exists, grey-box regions are placed with the grey-box Skill and PCG graphs by hand.
- Status: BLOCKED for compile, PIE, World Partition and PCG here.

## Starter prototype (5 to 10 minutes)
- Grey-box: `Unreal/REAL/Content/Prototypes/RPG/L_RPGBox` (a 1 km x 1 km region with a hub village, a road, a cave, two NPCs, a faction rivalry; later World Partition cells) and `proto/genres/rpg/` (ThreeDog).
- Minute by minute: 0-1 move, talk to NPC, accept quest; 1-3 fight or sneak, loot, equip; 3-6 branching choice with faction consequence; 6-8 level up and pick a skill; 8-10 save, quit, reload, see the consequence and the journal.
- Proves the core loop: explore, quest, choose, fight, loot, grow, save. Automated tests: quest graph walk, condition vectors, save round trip, loot sim. Performance capture: traversal at 60 fps.
- Prototype first in ThreeDog (runs here), then Unreal (BLOCKED).

## Content recipes
1. New quest: Narrative writes beats (director approves story beats); Quest Systems Engineer enters graph JSON with failure states; Dialogue entries with condition and effect tags; Lore check (gap); quest walker run; localization keys.
2. New item: JSON with affixes and rarity; Itemization Designer's loot table entry; icon via Canvas; model via MifBlender (BLOCKED if Blender is not installed); license record.
3. New region: Open-World Content Planner's density map; PCG graph and Data Layers; grey-box via Skill; streaming capture; Sculta (GPL-3.0, pipeline only) for terrain.
4. New companion behavior: StateTree asset from data; test `RPG.Companion.NoBlock`.
5. Fab and Meshy remain disabled until director grants access.

## Blending
- RPG + [[shooter]] (looter shooter): loot versus competitive fairness; keep PvP stat-normalized.
- RPG + [[survival]]: crafting and needs; reuse crafting data.
- RPG + [[stealth]]: dialogue and approach options per quest.
- RPG + [[horror]]: tension director in dungeons.
- RPG + [[multiplayer-scale]]: persistent world state and authority; quest state per player vs shared world.
- RPG + [[puzzle-narrative]]: branching narrative tooling and hint ladders.
- Conflict: open-world freedom vs authored story. Resolve with quest gating by tags and world-state conditions, and with failure states for every order.

## Licensing and ethics
- Real brands, music, voices, celebrities and any third-party mythology that is trademarked need licenses from the director.
- No loot boxes; no pay-to-win; monetization never targets children; children's games are free or premium only. Loot drops are earned in-game, never sold as randomized items.
- Story beats need the director's approval.
- Sensitive themes follow rating decisions by the director.

## Open questions for the director
- Sub-genre first: action RPG, CRPG, JRPG or open-world adventure? Sets combat and camera.
- World size and quest count targets: [8 x 8 km], [30] main-path hours.
- Gap: the Lore Keeper role (checks every quest for lore consistency) does not exist in the studio. Decide whether to add it; until then the Narrative role checks lore manually and a lore-consistency test is not available.
- Gap: Add-on C (the open-world factory) does not exist in the studio. Decide whether to build it; this module's world pipeline assumes it and falls back to manual grey-boxing.
- Online co-op or single player?
- Voice acting scope and localization languages.
- Confirm [70]% build viability, [2]-hour consequence visibility and [25] m companion catch-up thresholds.
