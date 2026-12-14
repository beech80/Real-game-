"""Review router: every change is reviewed by an agent from a different discipline than its owner.

Routing rules, in order:
1. Changed paths decide the review kind (code, design or art review) when they are known.
2. The reviewer is the first role in the owner's `reviews:` list whose discipline differs from the owner's,
   preferring the role that owns the review kind's domain.
3. Never the owner, never the same discipline. If nothing qualifies, the router raises (no self-approval).
"""
from __future__ import annotations

from fnmatch import fnmatch

from .. import roles

# which role reviews which kind of change (by discipline of the reviewer)
DEFAULT_REVIEWER = {
    "code": "engine-tools-engineer",   # code review
    "design": "game-designer",          # design review
    "art": "technical-artist",          # art review
    "qa": "qa",
    "audio": "audio-designer",
    "ops": "build-release",
    "production": "producer",
    "ui": "ui-ux-designer",
}

PATH_KIND = [
    ("Unreal/*/Source/*", "code"), ("studio/*", "code"), ("pipelines/*", "code"), ("Tools/*", "code"),
    ("proto/*", "code"), ("*.py", "code"), ("*.cpp", "code"), ("*.h", "code"), ("*.gd", "code"), ("*.js", "code"),
    ("knowledge/data/*", "design"), ("knowledge/*GDD*", "design"), ("*.md", "design"),
    ("assets/meshes/*", "art"), ("shaders/*", "art"), ("*.glb", "art"), ("*.fbx", "art"), ("*.png", "art"),
    ("assets/audio/*", "audio"), ("*.wav", "audio"),
]


def review_kind(paths: list[str]) -> str | None:
    kinds = []
    for p in paths:
        for pat, k in PATH_KIND:
            if fnmatch(p, pat):
                kinds.append(k)
                break
    return max(set(kinds), key=kinds.count) if kinds else None


def pick_reviewer(task: dict, changed: list[str] | None = None) -> str:
    owner = roles.get(task["owner"])
    roster = roles.roster()
    candidates: list[str] = []
    kind = review_kind(changed or task.get("outputs", []))
    if kind and kind != owner.discipline:
        candidates.append(DEFAULT_REVIEWER.get(kind, ""))
    for want in owner.reviews:  # disciplines or kinds listed in the owner's file
        candidates.append(DEFAULT_REVIEWER.get(want, want))
    for c in candidates:
        r = roster.get(c)
        if r and r.id != owner.id and r.discipline != owner.discipline:
            return r.id
    for r in roster.values():  # last resort: any other discipline, deterministic order
        if r.discipline != owner.discipline:
            return r.id
    raise ValueError(f"no reviewer from another discipline for {task['id']}")


def check_independent(task: dict, reviewer: str) -> None:
    owner = roles.get(task["owner"])
    rev = roles.get(reviewer)
    if rev.id == owner.id or rev.discipline == owner.discipline:
        raise PermissionError(f"{reviewer} cannot review {task['id']} owned by {owner.id} (same discipline/self)")
