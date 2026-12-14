"""Review router: every change is reviewed by an agent other than its owner, preferably the domain expert.

Routing rules, in order:
1. Changed paths decide the review kind (code, design, art, audio...) when they are known, else the task's outputs.
2. The reviewer is that domain's reviewer (code -> engine-tools-engineer, art -> technical-artist, ...), or its
   fallback when the owner IS the domain reviewer, then the roles in the owner's `reviews:` list.
3. Never the owner: no agent approves its own work. If nothing qualifies the router raises.

Every task also gets a **critic** from a different discipline than its owner (pick_critic). The critic judges the work
against the brief's reference games and the quality bar ("is this as good as the best game in this genre?"). When
the domain reviewer is already from another discipline, the same agent does both.
"""
from __future__ import annotations

from fnmatch import fnmatch

from .. import roles

# who reviews which kind of change: [primary, fallback when the primary owns the task]
DEFAULT_REVIEWER = {
    "code": ["engine-tools-engineer", "gameplay-engineer"],
    "design": ["game-designer", "systems-designer"],
    "art": ["technical-artist", "artist-3d"],
    "qa": ["qa", "producer"],
    "audio": ["audio-designer", "game-designer"],
    "ops": ["build-release", "engine-tools-engineer"],
    "production": ["producer", "creative-director"],
    "ui": ["ui-ux-designer", "game-designer"],
}

PATH_KIND = [
    ("games/*/playtests/*", "qa"), ("games/*/art-bible*", "art"), ("games/*/assets/audio/*", "audio"),
    ("games/*/assets/*", "art"), ("games/*/data/levels*", "design"), ("games/*/data/level_*", "design"),
    ("games/*/data/*", "design"), ("games/*/GDD*", "design"), ("games/*/godot/*", "code"), ("games/*/web/*", "code"),
    ("Unreal/*/Source/*", "code"), ("studio/*", "code"), ("pipelines/*", "code"), ("Tools/*", "code"),
    ("proto/*", "code"), ("*.py", "code"), ("*.cpp", "code"), ("*.h", "code"), ("*.gd", "code"), ("*.js", "code"),
    ("knowledge/playtests/*", "qa"), ("knowledge/data/levels/*", "design"),
    ("knowledge/data/*", "design"), ("knowledge/specs/*", "design"), ("knowledge/*GDD*", "design"), ("*.md", "design"),
    ("assets/meshes/*", "art"), ("shaders/*", "art"), ("*.glb", "art"), ("*.fbx", "art"), ("*.png", "art"),
    ("assets/audio/*", "audio"), ("*.wav", "audio"), ("docs/releases/*", "ops"),
]


def review_kind(paths: list[str]) -> str | None:
    kinds = []
    for p in paths:
        for pat, k in PATH_KIND:
            if fnmatch(p, pat):
                kinds.append(k)
                break
    return max(sorted(set(kinds)), key=kinds.count) if kinds else None


def _active() -> dict:
    return {k: r for k, r in roles.roster().items() if r.active}


def pick_reviewer(task: dict, changed: list[str] | None = None) -> str:
    owner = roles.get(task["owner"])
    roster = _active()
    candidates: list[str] = []
    kind = review_kind(changed or task.get("outputs", []))
    if kind:
        candidates += DEFAULT_REVIEWER.get(kind, [])
    for want in owner.reviews:  # disciplines or role ids listed in the owner's file
        candidates += DEFAULT_REVIEWER.get(want, [want])
    candidates += sorted(roster)
    for c in candidates:
        if c in roster and c != owner.id:
            return c
    raise ValueError(f"no reviewer other than the owner for {task['id']}")


# cross-discipline critics per review kind, in order of preference
CRITIC = {
    "code": ["qa", "game-designer", "performance-engineer"],
    "design": ["qa", "gameplay-engineer", "technical-artist"],
    "art": ["creative-director", "game-designer", "qa"],
    "audio": ["game-designer", "qa"],
    "qa": ["game-designer", "gameplay-engineer"],
    "ops": ["qa", "engine-tools-engineer"],
    "production": ["creative-director", "qa"],
    "ui": ["qa", "technical-artist"],
}


def pick_critic(task: dict, changed: list[str] | None = None) -> str:
    """A reviewer from a different discipline than the owner (the reviewer itself when that already holds)."""
    roster = _active()
    owner = roles.get(task["owner"])
    rev = task.get("reviewer")
    if rev and rev in roster and roster[rev].discipline != owner.discipline and rev != owner.id:
        return rev
    kind = review_kind(changed or task.get("outputs", [])) or "design"
    for c in CRITIC.get(kind, []) + sorted(roster):
        if c in roster and c != owner.id and roster[c].discipline != owner.discipline and c != rev:
            return c
    raise ValueError(f"no critic from another discipline for {task['id']}")


def check_independent(task: dict, reviewer: str) -> None:
    roles.get(reviewer)
    if reviewer == task["owner"]:
        raise PermissionError(f"{reviewer} cannot review {task['id']}: no agent approves its own work")
