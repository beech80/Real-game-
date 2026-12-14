"""The agent roster, read from the front matter of /agents/<role>.md.

Each agent file starts with YAML-like front matter (simple `key: value` lines, lists as `[a, b]`):

    ---
    id: gameplay-engineer
    name: Gameplay Engineer
    discipline: code
    model: opus
    budget_usd: 25
    reviews: [design, art]
    ---
"""
from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from .config import ROOT

AGENTS_DIR = ROOT / "agents"
DISCIPLINES = {"production", "vision", "design", "code", "art", "audio", "qa", "ops"}


@dataclass(frozen=True)
class Role:
    id: str
    name: str
    discipline: str
    model: str
    budget_usd: float
    reviews: tuple[str, ...]
    path: Path
    status: str = "now"            # now | later | human (genre specialists stay off until their genre starts)
    genres: tuple[str, ...] = ()

    @property
    def active(self) -> bool:
        return self.status == "now"


def _parse_front_matter(text: str) -> dict:
    if not text.startswith("---\n"):
        raise ValueError("missing front matter")
    body = text[4:].split("\n---\n", 1)[0]
    out: dict = {}
    for line in body.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        k, _, v = line.partition(":")
        v = v.strip()
        if v.startswith("[") and v.endswith("]"):
            out[k.strip()] = tuple(x.strip() for x in v[1:-1].split(",") if x.strip())
        else:
            out[k.strip()] = v
    return out


@lru_cache(maxsize=1)
def roster(agents_dir: Path = AGENTS_DIR) -> dict[str, Role]:
    roles = {}
    for p in sorted(Path(agents_dir).glob("*.md")):
        if p.name.startswith("_") or p.name == "README.md":
            continue
        fm = _parse_front_matter(p.read_text(encoding="utf-8"))
        disc = fm["discipline"]
        if disc not in DISCIPLINES:
            raise ValueError(f"{p.name}: unknown discipline {disc}")
        roles[fm["id"]] = Role(fm["id"], fm["name"], disc, fm.get("model", "sonnet"),
                               float(fm.get("budget_usd", 10)), tuple(fm.get("reviews", ())), p,
                               fm.get("status", "now"), tuple(fm.get("genres", ())))
    return roles


def get(role_id: str) -> Role:
    r = roster()
    if role_id not in r:
        raise KeyError(f"no agent definition for role {role_id!r} in /agents")
    return r[role_id]
