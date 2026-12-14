"""Genre library: knowledge/genres/index.json drives the genre specialists (agents/), docs/org-chart.md,
docs/genre-library.md, and which genre modules a new game brief loads.

    python -m studio genres sync          write specialist agent files, org chart and library table
    python -m studio genres match brief.json

Specialists stay OFF (status later) until a game in their genre starts AND the director approves the cost
(approval kind agent_access_change). HUMAN roles are people, never agents.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from .config import load

REVIEWS = {"design": "[code, qa]", "code": "[design, qa]", "art": "[design, code]", "audio": "[design, qa]",
           "ops": "[code, qa]", "production": "[design]"}

# known blend conflicts: (genre a, genre b) -> (conflict, resolution)
CONFLICTS = {
    ("fighting", "platformer"): ("frame-perfect deterministic combat vs physics-driven movement and combat",
                                 "run combat on the deterministic fixed tick; keep physics cosmetic (ragdolls, debris)"),
    ("fighting", "multiplayer-scale"): ("rollback needs full determinism; large servers rely on authority + interest management",
                                        "rollback only for small matches; server authority for the hub"),
    ("strategy", "shooter"): ("lockstep determinism vs client-predicted shooting",
                              "separate the simulation layer (lockstep) from the player avatar layer (predicted, server-authoritative)"),
    ("horror", "multiplayer-scale"): ("authored tension pacing vs many players breaking it",
                                      "per-group tension director; scares scale with group size"),
    ("roguelike", "rpg"): ("permadeath and short runs vs long persistent progression and quests",
                           "meta-progression carries character growth; quests live in the hub, runs stay short"),
    ("survival", "horror"): ("resource scarcity grind vs dread pacing",
                             "the tension director also paces scarcity; no grind walls in calm phases"),
    ("rhythm", "shooter"): ("audio-locked timing vs network latency",
                            "judge timing locally with latency calibration; the server validates results, not timing"),
    ("racing", "sports"): ("physics vehicles vs rules-engine sports outcomes", "rules engine owns scoring; physics owns motion"),
    ("vr-xr", "platformer"): ("forced camera motion vs comfort", "comfort options first: teleport/snap turn, no camera shake"),
    ("mobile-web", "multiplayer-scale"): ("thermal and battery budgets vs constant networking and high tick rates",
                                          "low-rate updates, session-based play, server authority"),
}


def index() -> dict:
    return json.loads((load().root / "knowledge/genres/index.json").read_text())


def specialists() -> dict[str, dict]:
    """Unique specialists with the genres they serve."""
    out: dict[str, dict] = {}
    for g in index()["genres"]:
        for s in g["specialists"]:
            e = out.setdefault(s["id"], dict(s, genres=[]))
            e["genres"].append(g["id"])
    return out


def _status(tag: str) -> str:
    return "human" if tag == "HUMAN" else ("now" if tag == "NOW" else "later")


def agent_file(s: dict) -> str:
    status = _status(s["tag"])
    engineer = s["discipline"] in ("code", "ops")
    tag = f"[{s['tag']}]"
    genres = ", ".join(s["genres"])
    owns = "\n".join(f"- {o}" for o in s["owns"])
    head = (f"---\nid: {s['id']}\nname: {s['name']}\ndiscipline: {s['discipline']}\nmodel: {'opus' if engineer else 'sonnet'}\n"
            f"budget_usd: {12 if engineer else 10}\nreviews: {REVIEWS[s['discipline']]}\nstatus: {status}\n"
            f"genres: [{genres}]\ntag: {s['tag']}\n---\n\n# {s['name']} {tag}\n\n")
    if status == "human":
        return head + f"""## Identity and scope

{s['scope']} This is a **person**, not an agent: no subagent exists for this role. Agents never act for it.

## What this person owns
{owns}

## How agents work with it
- Until a license record exists (`knowledge/asset-registry/registry.json`), use only original or placeholder content.
- The Producer files an approval request when a game needs real-world IP; the director provides the license.
- Genre modules: {", ".join(f"[[{g}]]" for g in s["genres"])}.
"""
    return head + f"""## Identity and scope

{s['scope']} Genre specialist for: {", ".join(f"[[{g}]]" for g in s["genres"])}.

**Status: {tag}.** Off until a game in one of these genres starts and the director approves the cost (approval kind
`agent_access_change`). When off, no task may name this role as owner or reviewer.

**Never:**
- Copy another game's characters, story, world, levels, art, music, names or trademarks (principles only).
- Hard-code systems for one game: kits are data-driven (schemas in `knowledge/schemas/`) and reusable.
- Approve its own work, or merge anything (Build & Release merges after gates, review and critique).
- Call an editor MCP server directly: every Unreal, Blender, Godot or Sculta call goes through `python -m studio.gw`.
- Commit secrets; publish, spend money, delete shared data or do anything irreversible without a human approval.

## Studio standard (AAA)

Work like a senior professional at a top studio. Follow `docs/quality-bar.md` and the genre module's AAA quality bar:
- Back every claim with evidence: a build, screenshots or video, tests and performance numbers.
- When you review or critique, judge the work against the module's reference games (principles only).
- Propose cuts before lowering quality.
- Unreal Engine 5 is the production engine; Godot and ThreeDog are prototypes only.

## What this role owns
{owns}

## Inputs

- The genre module(s): {", ".join(f"`knowledge/genres/{g}.md`" for g in s["genres"])}.
- The game's brief, vision (`knowledge/<title>/vision/`), GDD, art bible and tech design.
- The task JSON and `CLAUDE.md`.

## Standard procedure

1. Read the genre module's systems, quality bar and tests for your area, then the game's vision.
2. Build or tune through data first; code only where the kit lacks a system (and add it to the kit, not the game).
3. Prove it with the module's tests and a performance capture; attach screenshots or video.
4. Report: `RESULT_JSON:` with ok, summary, files_touched, evidence, blocked_reason.

## Definition of done

The module's tests for your systems pass at the target frame rate, with evidence attached; a domain reviewer and
a critic from another discipline approve.

## Stop and ask the Producer or a human when

- Real-world IP (brands, cars, leagues, athletes, music) is needed: only licensed content.
- Unreal Engine work is needed and no UE workstation exists (BLOCKED).
- Your budget reaches 80%.
"""


def write_agents(overwrite: bool = False) -> list[str]:
    root = load().root
    written = []
    for s in specialists().values():
        p = root / "agents" / f"{s['id']}.md"
        if p.exists() and not overwrite and "\ntag: " not in p.read_text():
            continue   # an existing core role: extend it by hand, never overwrite
        p.write_text(agent_file(s))
        written.append(s["id"])
    return written


def org_chart() -> str:
    from . import roles
    rs = roles.roster()
    core = [r for r in rs.values() if r.status == "now"]
    lines = ["# Org chart", "", "The human director leads. The Producer (main Claude session) runs production; the Creative Genius "
             "owns the vision; every task has an owner, a domain reviewer and a critic from another discipline.", "",
             "```mermaid", "flowchart TB", "  D[Human director]", "  D --> CG[Creative Genius]", "  D --> P[Producer]",
             "  CG --- CD[Creative Director]"]
    for disc in ("design", "art", "audio", "code", "qa", "ops"):
        members = [r for r in core if r.discipline == disc]
        if members:
            lines.append(f"  P --> {disc}[{disc.title()}: {', '.join(m.name for m in members)}]")
    lines += ["  P --> G[Genre specialists: off until their genre starts]", "```", "", "## Core roles (active)", "",
              "| Role | Discipline | Model | Budget |", "|---|---|---|---|"]
    lines += [f"| [[{r.id}]] {r.name} | {r.discipline} | {r.model} | ${r.budget_usd:.0f} |" for r in sorted(core, key=lambda r: (r.discipline, r.id))]
    lines += ["", "## Genre specialists", "",
              "Tags: [NOW] active, [LATER: milestone] switched on when a game in the genre reaches that milestone and the "
              "director approves the cost, [HUMAN] a person, never an agent.", ""]
    sp = specialists()
    for g in index()["genres"]:
        lines.append(f"### {g['name']} ([[{g['id']}]])")
        lines += [f"- [[{s['id']}]] {s['name']} [{s['tag']}]" for s in g["specialists"]]
        lines.append("")
    lines.append(f"{len(core)} core roles, {len(sp)} genre specialists "
                 f"({sum(s['tag'] == 'HUMAN' for s in sp.values())} human).")
    return "\n".join(lines) + "\n"


def library_table() -> str:
    lines = ["# Genre library", "",
             "Each genre has a module (`knowledge/genres/<id>.md`), specialists (`agents/`), a systems kit "
             "(`Unreal/REAL/Plugins/Genre<Name>/`) and a starter prototype (`Unreal/REAL/Content/Prototypes/<Genre>/`, first "
             "in `proto/genres/<id>/`). Generated from `knowledge/genres/index.json` by `python -m studio genres sync`.", "",
             "| Genre | Module | Specialists | Kit | Prototype | Known gaps |", "|---|---|---|---|---|---|"]
    root = load().root
    for g in index()["genres"]:
        mod = "written" if (root / g["module"]).exists() else "missing"
        sp = ", ".join(f"{s['name']} [{s['tag']}]" for s in g["specialists"])
        gaps = "; ".join(g.get("gaps", [])) or "UE verification BLOCKED (no UE workstation)"
        lines.append(f"| [[{g['id']}]] {g['name']} | {mod} | {sp} | {g['kit_status']} | {g['prototype_status']} | {gaps} |")
    lines += ["", "## Build order", "", "1. Modules for all 16 genres (done when every row says written).",
              "2. The director picks the first [3] genres; each gets its kit and starter prototype, one at a time, shown to the "
              "director before the next.", "", "## Blends", "",
              "When a brief mixes genres, every matching module loads and these known conflicts are listed in the game's plan:", "",
              "| Blend | Conflict | Resolution |", "|---|---|---|"]
    lines += [f"| {a} + {b} | {c} | {r} |" for (a, b), (c, r) in CONFLICTS.items()]
    return "\n".join(lines) + "\n"


def match(brief: dict) -> list[str]:
    """Genre ids for a brief: its explicit `genres`, else keyword matches in genre, pitch, core loop and platforms."""
    ids = [g["id"] for g in index()["genres"]]
    if brief.get("genres"):
        return [g for g in brief["genres"] if g in ids]
    def hits(text: str) -> list[str]:
        text = text.lower()
        return [g["id"] for g in index()["genres"]
                if any(re.search(rf"(?<![a-z]){re.escape(k)}(?![a-z])", text) for k in g["keywords"])]
    # the brief's genre and platforms decide; the pitch is only a fallback (it is full of ordinary words)
    found = hits(str(brief.get("genre", "")) + " " + " ".join(brief.get("platforms", [])))
    if not [f for f in found if f != "mobile-web"]:
        found += [f for f in hits(" ".join(str(brief.get(k, "")) for k in ("pitch", "core_loop"))) if f not in found]
    return found


def load_for(brief: dict) -> dict:
    """What a new game gets from the library: modules, specialists to switch on (with cost) and blend conflicts."""
    ids = match(brief)
    gs = {g["id"]: g for g in index()["genres"]}
    sp = {}
    for i in ids:
        for s in gs[i]["specialists"]:
            sp.setdefault(s["id"], s)
    agents = [s for s in sp.values() if s["tag"] != "HUMAN"]
    cost = sum(12 if s["discipline"] in ("code", "ops") else 10 for s in agents)
    conflicts = [{"blend": f"{a} + {b}", "conflict": c, "resolution": r}
                 for (a, b), (c, r) in CONFLICTS.items() if a in ids and b in ids]
    return {"genres": ids, "modules": [gs[i]["module"] for i in ids],
            "specialists": [{"id": s["id"], "name": s["name"], "tag": s["tag"]} for s in sp.values()],
            "activation_cost_usd_per_sprint": cost, "humans": [s["name"] for s in sp.values() if s["tag"] == "HUMAN"],
            "conflicts": conflicts}


def sync() -> dict:
    root = load().root
    written = write_agents()
    from . import roles
    roles.roster.cache_clear()
    (root / "docs/org-chart.md").write_text(org_chart())
    (root / "docs/genre-library.md").write_text(library_table())
    return {"agents_written": len(written), "org_chart": "docs/org-chart.md", "library": "docs/genre-library.md"}
