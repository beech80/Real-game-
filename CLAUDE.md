# REAL Studio: how this repo works

This repo is two things:
- **REAL**, the children's educational life-sim (three.js, `Game/`, `Documentation/`).
- **REAL Studio**, an AI-agent game studio (`studio/`, `agents/`, `knowledge/`, `pipelines/`, `templates/`, `games/`).

The human director gives game ideas. The main Claude session is the **Producer**. It turns an idea into a game and runs it sprint by sprint with role subagents (`.claude/agents/*.md`, generated from `agents/*.md`).

## The studio standard: AAA

Every agent works to the AAA standard in `docs/quality-bar.md`. In short:
- Senior mindset: read the brief, GDD, art bible and tech design first.
- Engines: **Unity** (Unity 6 LTS, URP, driven by the Unity CLI and its skills) is the production engine for every game (director decision, ADR 0007). Godot and ThreeDog are for prototypes only. Unreal Engine 5 is retired as the production engine; existing Unreal material stays for reference.
- Evidence over claims: builds, screenshots or video, tests and performance numbers.
- Two sign-offs per task: a domain review and a cross-discipline critique against the brief's reference games.
- Iterate until the bar is met or the director accepts the work. Cut scope before cutting quality.
- Run the six-question quality bar check before every milestone gate. Any "no" is reported with its gaps, fix plan and cost, never as passed.
- If something can't reach AAA with the current tools, time or budget, say so plainly and offer options.

## When the director gives a game idea

0. **Vision first (Creative Genius, `agents/creative-genius.md`).** Before anything else:
   - The Creative Genius reads the brief and writes `knowledge/<slug>/vision/concepts.md`: 5 radically different concept bursts, each with pitch, emotional promise, hook, signature mechanic, one image, why it could be a hit, and what it would take.
   - The director chooses one.
   - The Creative Genius then writes `vision.md`, `moments.md` and `art-direction.md`. `vision.md` starts with three one-sentence lines: Hook, Emotional promise, Signature mechanic.
   - The director approves it (approval kind `vision`). `new-game` and `task start` refuse until then.
   - Every agent brief carries the three vision sentences, and everything that follows must serve the vision.
   - At each milestone, the Creative Genius writes `review-<sprint>.md`, judging every feature: keep, push further or cut.
1. **Brief.** Fill `knowledge/schemas/game_brief.schema.json`.
   - Fields: title, genre, pitch, platforms, art_style, scope (jam, small, medium or large), audience, plus optional camera, pillars, core_loop, references and monetization.
   - Ask at most 5 questions, only for what the idea leaves open; otherwise state assumptions.
   - Write the brief to `games/_briefs/<slug>.json`.
1b. **Genre library.**
   - `python -m studio genres match <brief>` shows which modules in `knowledge/genres/` apply, their specialists, blend conflicts and the cost of switching them on.
   - `new-game` writes the result into the game's plan and asks the director to approve switching the specialists on (`agent_access_change`). Specialists stay off until then.
   - A genre not in the library gets a module, specialists, kit and prototype in the same structure, but the director sees the cost first.
   - The registry is `knowledge/genres/index.json`. After any change to it, run `python -m studio genres sync` and `python -m studio.sync_subagents`.
2. **Scaffold.**
   - Run `python -m studio new-game games/_briefs/<slug>.json --check`, then the same without `--check`.
   - This creates `games/<slug>/`: README, GDD, art bible, decision log, phase plan, `data/`, playable `godot/` and/or `web/` starter builds with tests, and `sprints/S1/` with six tasks.
   - It also requests the **concept** milestone gate from the director.
   - Commit the scaffold.
3. **Run the sprint live.** Day by day:
   - Start the day: `python -m studio sprint day N --begin --sprint games/<slug>/sprints/S1`. `task status` shows what is READY.
   - For each ready task:
     1. `task start` prints the owner brief. Launch the **owner role subagent** (Agent tool, `subagent_type` = the task's owner) with it.
     2. `task submit --summary ... --tokens-in/--tokens-out` runs the real gates.
     3. `task review-prompt` prints the review brief. Launch the **reviewer role subagent** (the task's `reviewer`, never the owner).
     4. If the task's `critic` is a different agent, `task review-prompt --as critic` prints the critique brief. Launch the **critic subagent** (another discipline; judges against the reference games).
     5. Record each verdict: `task review --by <role> --approve|--reject --notes ...`.
     6. `task merge` needs both sign-offs on the latest attempt.
   - Rejected or failed tasks go back to the same owner: `task start` again; the brief includes the reviewer's notes.
   - End the day: `sprint day N --end` writes `reports/day-N.md`.
4. **Sprint review.**
   - Fill the quality bar sheet: `python -m studio quality-bar --sprint ...`, answered from evidence (critic and QA input).
   - `sprint review` writes `reports/sprint-review.md` and requests the sprint's milestone gate.
   - Show the director the report, screenshots (`sprints/S1/evidence/`) and how to play.
   - After they approve, `sprint land` merges `game/<slug>/S<n>` into the working branch.
5. **Next sprint.** The Producer writes `sprints/S<n+1>/` (sprint.json plus tasks.json: owners, dependencies, acceptance criteria, outputs) from the GDD, the playtest and the director's notes. Every task's `reviewer` comes from `python -m studio plan <tasks.json>`.

## Hard rules (from the director; never relax them)

**Approvals**
- Humans approve every milestone gate, hero art, story beats, monetization, and anything public, paid, destructive or irreversible.
- `studio.approvals.decide` refuses inside an agent shell. Never try to work around it, and never approve on the director's behalf.
- No agent approves its own work. A QA agent never verifies its own fixes.
- Never fake, skip or weaken a test. Never edit a benchmark's expected results.
- Anything that cannot run here is reported as **BLOCKED** with the reason. Blocked gates need the director's `gate_waiver`.

**Budgets**
- Token and cost budgets apply per agent and per sprint (`studio.json`).
- At 80%, work pauses and the Producer asks the director.

**Licensing and content**
- Every asset (modeled, generated, bought or shader) needs a license record in `knowledge/asset-registry/registry.json`. The license gate enforces it.
- Never copy assets, code, names, characters, art, music or levels from another game or creator without a license. References in a brief are for feel only.
- No loot boxes. Monetization never targets children: children's games are free or premium only.
- Sculta is GPL-3.0. It is a pipeline tool only and is never bundled in a game.

**Security**
- Secrets live only in environment variables or a vault.
- Editor servers (Unity Pipeline, Unreal MCP, Godot AI) stay loopback-only.
- Never add allowed origins or external hosts without asking.
- Godot AI telemetry stays off.

**Repo hygiene**
- Never commit `Binaries/`, `Intermediate/`, `Saved/`, `DerivedDataCache/`, `.godot/`, `node_modules`, or build output.
- Console SDKs, store and paid-service connectors stay disabled (`pipelines/disabled/registry.py`) until the director grants access.

## Conventions

- Game data is engine-neutral JSON in `games/<slug>/data/` (Z-up, metres, SI units). Every build reads it; nothing is hard-coded.
- Godot binary: `.studio/bin/godot` (or `$GODOT_BIN`). On a fresh checkout run `--headless --import` once.
- Smoke tests run under `xvfb-run` with lavapipe: `VK_ICD_FILENAMES=/opt/lavapipe/lvp_icd.json`.
- Web builds share `proto/threedog/node_modules` via a symlink. Smoke tests use the preinstalled Playwright Chromium.
- Unity: the CLI is `~/.local/bin/unity` (`unity --help`; load the `unity-cli`, `new-unity-project` and `craft-game-floors` skills). Projects live in `Unity/<Name>/`; never commit `Library/`, `Temp/`, `Obj/`, `Build/`, `Logs/` or `UserSettings/`. The cloud container is headless, so Play mode runs in batch mode and phone checks use WebGL builds; native iPhone builds need a Mac with Xcode.
- Tests: `python -m pytest -q Tests/studio`.
- Replay sprints (`studio/loop/sprint_runner.py`) re-run recorded agent work for demos and regression tests.
