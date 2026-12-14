"""Game intake: a game brief (knowledge/schemas/game_brief.schema.json) becomes games/<slug>/ with a design doc,
a phase plan with human milestone gates, playable starter builds (Godot and/or web) and a first sprint ready to run.

    python -m studio new-game brief.json          scaffold the game (refuses an existing folder)
    python -m studio new-game brief.json --check  only validate the brief and print the plan

Nothing here approves anything: the concept gate is requested from the human director, and the first sprint's
tasks can start once the scaffold is committed (the Producer commits it on the working branch).
"""
from __future__ import annotations

import json
import re
import shutil
from datetime import date
from pathlib import Path

import jsonschema

from . import approvals
from .config import load
from .loop.review_router import pick_critic, pick_reviewer
from .tasks import TaskGraph

PRODUCER = "producer"

# milestones per scope: (milestone, rough sprints of 1 week, what the human approves at the gate)
PHASES = {
    "jam": [("concept", 0, "brief, pillars and the core loop"),
            ("prototype", 1, "the core loop is fun in a playable build"),
            ("release_candidate", 1, "a complete, polished small game; store page text and art if publishing")],
    "small": [("concept", 0, "brief, pillars, core loop and art direction"),
              ("prototype", 1, "the core loop is fun in a playable build"),
              ("vertical_slice", 2, "one level at final quality: art, audio, UI"),
              ("beta", 2, "all content in; only fixes and tuning left"),
              ("release_candidate", 1, "release build, store assets, ratings")],
    "medium": [("concept", 0, "brief, pillars, core loop and art direction"),
               ("prototype", 2, "the core loop is fun in a playable build"),
               ("vertical_slice", 3, "one level at final quality"),
               ("alpha", 4, "every feature in, placeholder content allowed"),
               ("beta", 3, "all content in; only fixes and tuning left"),
               ("release_candidate", 1, "release build, store assets, ratings")],
    "large": [("concept", 0, "brief, pillars, core loop and art direction"),
              ("pitch", 1, "pitch deck and target budget"),
              ("prototype", 3, "the core loop is fun in a playable build"),
              ("vertical_slice", 6, "one level at final quality"),
              ("alpha", 10, "every feature in"),
              ("beta", 6, "all content in"),
              ("release_candidate", 2, "release build, store assets, ratings, certification")],
}

# camera offset from the player, data space (Z-up, metres, -Y is the camera's side for third person)
CAMERA_TUNING = {"first_person": [0, 0, 0.7], "third_person": [0, -6, 4], "top_down": [0, -0.5, 12],
                 "side_view": [10, 0, 2], "isometric": [8, -8, 8]}


class BriefError(ValueError):
    pass


def slugify(title: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    s = s if s and s[0].isalpha() else f"game-{s}"
    return s[:40].rstrip("-")


def check_brief(brief: dict) -> tuple[dict, list[str]]:
    """Validate a brief against the schema and the studio's policies. Returns (normalized brief, notes)."""
    schema = json.loads((load().root / "knowledge/schemas/game_brief.schema.json").read_text())
    try:
        jsonschema.validate(brief, schema)
    except jsonschema.ValidationError as e:
        raise BriefError(f"brief does not match the schema: {e.message} at {list(e.path)}") from None
    b = dict(brief)
    b.setdefault("slug", slugify(b["title"]))
    b.setdefault("camera", "third_person")
    b.setdefault("monetization", "none")
    b.setdefault("budget_usd_per_sprint", 150)
    if b["audience"] == "children" and b["monetization"] not in ("none", "premium"):
        raise BriefError("a children's game may only be free or premium: monetization must not target children")
    notes = []
    if "engines" not in b:
        eng = []
        if "web" in b["platforms"]:
            eng.append("web")
        if set(b["platforms"]) & {"windows", "linux", "mac", "android", "ios"}:
            eng.append("godot")
        if "console" in b["platforms"] or b["scope"] == "large":
            eng.append("unreal")
        b["engines"] = eng or ["godot"]
    if "console" in b["platforms"]:
        notes.append("console: the SDK adapters stay disabled until you give the studio access")
    if "unreal" in b["engines"]:
        notes.append("unreal: needs a UE 5.9 workstation; until then Unreal work is BLOCKED and prototyped in Godot/web")
    if b.get("references"):
        notes.append("references are for feel only: nothing is copied from them (names, characters, art, music, levels)")
    if b["monetization"] != "none":
        notes.append(f"monetization {b['monetization']}: every monetization design needs your approval")
    return b, notes


def phase_plan(b: dict) -> list[dict]:
    out, week = [], 0
    for m, sprints, gate in PHASES[b["scope"]]:
        week += sprints
        out.append({"milestone": m, "sprints": sprints, "ends_week": week, "human_gate": gate})
    return out


def first_sprint(b: dict) -> dict:
    slug, g = b["slug"], f"games/{b['slug']}"
    prefix = re.sub(r"[^A-Z0-9]", "", b["slug"].upper())[:6] or "GAME"
    engines = b["engines"]
    tid = lambda n: f"{prefix}-{n:03d}"
    tasks = [
        {"id": tid(1), "title": "Core loop, controls and tuning in the GDD and game data", "owner": "game-designer",
         "depends_on": [], "estimate_hours": 4,
         "acceptance_criteria": ["GDD.md describes the core loop, controls, win/lose and the first level's goal",
                                 "data/game.json holds every tunable number the loop needs, in SI units",
                                 "nothing in the design copies a referenced game's names, characters, art, music or levels"],
         "inputs": [f"{g}/brief.json"], "outputs": [f"{g}/GDD.md", f"{g}/data/game.json"]},
        {"id": tid(2), "title": "Art bible and palette", "owner": "creative-director", "depends_on": [tid(1)],
         "estimate_hours": 2,
         "acceptance_criteria": [f"art-bible.md turns the style '{b['art_style']}' into shapes, palette, lighting, "
                                 "materials and what to avoid", "data/game.json palette matches the art bible",
                                 "hero art and key art are listed as needing your approval, not decided"],
         "inputs": [f"{g}/brief.json", f"{g}/GDD.md"], "outputs": [f"{g}/art-bible.md", f"{g}/data/game.json"]},
        {"id": tid(3), "title": "First level blockout as data", "owner": "level-designer", "depends_on": [tid(1)],
         "estimate_hours": 3,
         "acceptance_criteria": ["data/level_01.json lays out the first level's goal, start and blocks (Z-up, metres)",
                                 "the level can be finished using only the controls in the GDD"],
         "inputs": [f"{g}/GDD.md"], "outputs": [f"{g}/data/level_01.json"]},
    ]
    proto_deps = [tid(1), tid(3)]
    if "godot" in engines or "unreal" in engines:
        tasks.append({"id": tid(4), "title": "Playable core loop in Godot", "owner": "prototyper",
                      "depends_on": proto_deps, "estimate_hours": 6,
                      "acceptance_criteria": ["the core loop from the GDD is playable start to finish in level 01",
                                              "run_tests.gd has a test per GDD rule and passes with no warnings",
                                              "smoke.gd plays the loop with scripted input and saves screenshots"],
                      "inputs": [f"{g}/GDD.md", f"{g}/data/"], "outputs": [f"{g}/godot/"]})
    if "web" in engines:
        dep = [tid(4)] if any(t["id"] == tid(4) for t in tasks) else proto_deps
        tasks.append({"id": tid(5), "title": "Playable core loop in the web build", "owner": "gameplay-engineer",
                      "depends_on": dep, "estimate_hours": 5,
                      "acceptance_criteria": ["the web build plays the same loop from the same data",
                                              "tests/smoke.mjs plays the loop with real key presses and saves screenshots"],
                      "inputs": [f"{g}/GDD.md", f"{g}/data/"], "outputs": [f"{g}/web/"]})
    builds = [t["id"] for t in tasks if t["id"] in (tid(4), tid(5))]
    tasks.append({"id": tid(6), "title": "Playtest the prototype builds", "owner": "qa", "depends_on": builds + [tid(2)],
                  "estimate_hours": 2,
                  "acceptance_criteria": ["playtests/PT-S1.md records what was played, on which builds, with screenshots",
                                          "each GDD rule is marked pass/fail with evidence; bugs are filed as tasks",
                                          "anything that could not run is reported as BLOCKED with the reason"],
                  "inputs": [f"{g}/GDD.md"], "outputs": [f"{g}/playtests/"]})
    for t in tasks:
        t.update(status="todo", sprint="S1", milestone="prototype", priority="P1")
        t["reviewer"] = pick_reviewer(t)
        t["critic"] = pick_critic(t)
    return {"id": f"{slug}-S1", "goal": f"{b['title']}: a playable prototype of the core loop", "milestone": "prototype",
            "sprint": "S1", "tasks": tasks}


def _fill(path: Path, b: dict) -> None:
    for f in path.rglob("*"):
        if f.is_file() and f.suffix in (".godot", ".md", ".json", ".gd", ".mjs", ".js", ".tscn"):
            t = f.read_text()
            if "{{" in t:
                f.write_text(t.replace("{{TITLE}}", b["title"]).replace("{{SLUG}}", b["slug"]))


def _docs(b: dict, plan: list[dict], notes: list[str]) -> dict[str, str]:
    pillars = "\n".join(f"- {p}" for p in b.get("pillars", [])) or "- _(game-designer proposes 3; you approve at concept)_"
    refs = ", ".join(b.get("references", [])) or "none"
    phases = "\n".join(f"| {p['milestone']} | {p['sprints']} | week {p['ends_week']} | {p['human_gate']} |" for p in plan)
    return {
        "README.md": f"""# {b['title']}

{b['pitch']}

| | |
|---|---|
| Genre | {b['genre']} |
| Platforms | {', '.join(b['platforms'])} |
| Builds | {', '.join(b['engines'])} |
| Art style | {b['art_style']} |
| Audience | {b['audience']} |
| Scope | {b['scope']} |
| Monetization | {b['monetization']} |

- `brief.json`: the director's brief (only the director changes it).
- `GDD.md`, `art-bible.md`, `decisions.md`, `plan.md`: design, look, decision log, phase plan.
- `data/`: engine-neutral game data (Z-up, metres, SI units). Every build reads it; nobody hard-codes tuning.
- `godot/`, `web/`: playable builds with unit and smoke tests. `assets/`: licensed assets only (registry record each).
- `sprints/S<n>/`: sprint.json, tasks.json, state, ledger and daily reports.
- `playtests/`: QA playtest reports with screenshots.
""",
        "GDD.md": f"""# {b['title']}: game design document

Owner: game-designer. Changes to pillars or story beats need the director's approval.

## Pitch
{b['pitch']}

## Pillars
{pillars}

## Core loop
{b.get('core_loop') or '_(game-designer: what the player does every 30 seconds, every 5 minutes, every session)_'}

## Controls
Default starter controls: WASD move, Space jump, E interact. Camera: {b['camera'].replace('_', ' ')}.

## Rules
_(one numbered rule per line; each becomes a test in godot/tests/run_tests.gd)_

## Level 01
_(goal, start, obstacles; the data is data/level_01.json)_

## Tuning
All numbers live in data/game.json.

## References (feel only, nothing copied)
{refs}
""",
        "art-bible.md": f"""# {b['title']}: art bible

Owner: creative-director. Style from the brief: **{b['art_style']}**.

## Shapes and silhouettes
## Palette
_(hex values; data/game.json "palette" mirrors this)_
## Lighting
## Materials
## Avoid
- Anything resembling a specific existing game's characters, logos or art.

## Needs the director's approval
- Hero art, key art, the player character's final look.
""",
        "decisions.md": f"""# {b['title']}: decision log

| Date | Decision | By | Why |
|---|---|---|---|
| {date.today().isoformat()} | Game started from the brief | director | brief.json |
""",
        "plan.md": f"""# {b['title']}: phase plan

Production engine: Unreal Engine 5 (Unreal MCP). Godot and web builds are prototypes only.
Before every milestone gate the quality bar check runs (`python -m studio quality-bar --sprint ...`,
docs/quality-bar.md); a gate with any "no" is reported with gaps, fix plan and cost, never as passed.

One sprint is a week of agent work. Every milestone ends with a gate that only the director can approve
(`python -m studio approvals`, then `python -m studio approve <id> --by <you>`).

| Milestone | Sprints | Ends | You approve |
|---|---|---|---|
{phases}

Budget per sprint: ${b['budget_usd_per_sprint']:.0f}. The Producer pauses work at 80% and asks you.

## Notes
""" + "\n".join(f"- {n}" for n in notes) + "\n",
        "CHANGELOG.md": f"# Changelog\n\n## S1\n- Scaffolded from the brief.\n",
        "playtests/README.md": "# Playtests\n\nQA writes PT-<sprint>.md here: what was played, on which build, with screenshots.\n",
        "assets/README.md": "# Assets\n\nOnly assets with a license record in knowledge/asset-registry/registry.json. The license "
                            "gate refuses anything else. Pipeline tools (Sculta, GPL) are never bundled.\n",
    }


def new_game(brief_path: Path, check_only: bool = False) -> dict:
    root = load().root
    b, notes = check_brief(json.loads(Path(brief_path).read_text()))
    plan = phase_plan(b)
    from . import genres
    lib = genres.load_for(b)
    out = {"slug": b["slug"], "engines": b["engines"], "plan": plan, "notes": notes, "genre_library": lib}
    if check_only:
        return out
    from . import vision
    try:
        out["vision"] = vision.require(b["slug"])
    except vision.VisionError as e:
        raise BriefError(str(e)) from None
    gdir = root / "games" / b["slug"]
    if gdir.exists():
        raise BriefError(f"games/{b['slug']} already exists; pick another slug or continue that game")
    gdir.mkdir(parents=True)
    (gdir / "brief.json").write_text(json.dumps(b, indent=2) + "\n")
    for rel, text in _docs(b, plan, notes).items():
        (gdir / rel).parent.mkdir(parents=True, exist_ok=True)
        (gdir / rel).write_text(text)
    (gdir / "data").mkdir()
    (gdir / "data/game.json").write_text(json.dumps({
        "title": b["title"], "genre": b["genre"], "camera": b["camera"],
        "camera_offset_m": CAMERA_TUNING[b["camera"]],
        "player": {"speed_mps": 4.0, "jump_mps": 4.5},
        "palette": {"sky": "#1b2030", "floor": "#3a3f4b", "player": "#f2b84b"}}, indent=2) + "\n")
    (gdir / "data/level_01.json").write_text(json.dumps({
        "id": "level_01", "floor_size_m": [20, 20], "player_start_m": [0, 0, 1],
        "blocks": [{"position_m": [0, 6, 0.5], "size_m": [2, 2, 1], "color": "#7aa2f7"}]}, indent=2) + "\n")
    if "godot" in b["engines"] or "unreal" in b["engines"]:
        shutil.copytree(root / "templates/godot-game", gdir / "godot")
    if "web" in b["engines"]:
        shutil.copytree(root / "templates/threedog-game", gdir / "web", ignore=shutil.ignore_patterns("node_modules", "dist"))
    _fill(gdir, b)
    (gdir / "genres.json").write_text(json.dumps(lib, indent=1) + "\n")
    with open(gdir / "plan.md", "a") as f:
        f.write("\n## Genre library\n\n" + ("\n".join(f"- [[{g}]] `knowledge/genres/{g}.md`" for g in lib["genres"])
                                              or "- no genre module matched: the Producer adds one (new genres are costed first)")
                + "\n\nSpecialists (off until you approve the cost): "
                + (", ".join(f"{s['name']} [{s['tag']}]" for s in lib["specialists"]) or "none")
                + f"\nCost to switch on: about ${lib['activation_cost_usd_per_sprint']} per sprint.\n"
                + "".join(f"\nBlend conflict ({c['blend']}): {c['conflict']}. Resolution: {c['resolution']}." for c in lib["conflicts"])
                + "\n")
    if lib["specialists"]:
        out["specialist_approval"] = approvals.request(
            "agent_access_change", f"{b['slug']}:specialists", PRODUCER,
            f"switch on {', '.join(s['id'] for s in lib['specialists'] if s['tag'] != 'HUMAN')} for {b['title']} "
            f"(about ${lib['activation_cost_usd_per_sprint']} per sprint)")["id"]
    sdir = gdir / "sprints/S1"
    sdir.mkdir(parents=True)
    graph = first_sprint(b)
    (sdir / "tasks.json").write_text(json.dumps(graph, indent=1) + "\n")
    TaskGraph.load(sdir / "tasks.json")  # validates schema, dependencies and cycles
    (sdir / "sprint.json").write_text(json.dumps({
        "id": f"{b['slug']}-S1", "game": b["slug"], "goal": graph["goal"], "days": 5,
        "start_date": date.today().isoformat(), "integration_branch": f"game/{b['slug']}/S1",
        "replay": False, "budget_usd": b["budget_usd_per_sprint"]}, indent=1) + "\n")
    req = approvals.request("milestone_gate", f"{b['slug']}:concept", PRODUCER,
                            f"approve the concept of {b['title']}: games/{b['slug']}/README.md, GDD.md, plan.md")
    out.update(folder=str(gdir.relative_to(root)), sprint=str(sdir.relative_to(root)), concept_approval=req["id"],
               tasks=[(t["id"], t["owner"], t["reviewer"], t["title"]) for t in graph["tasks"]])
    return out
