"""Studio configuration: one place that knows where things live.

Everything reads studio.json at the repo root. Paths in it are relative to the root.
"""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Config:
    raw: dict
    root: Path

    def path(self, key: str) -> Path:
        p = self.root / self.raw["paths"][key]
        return p

    @property
    def studio_name(self) -> str:
        return self.raw["studio_name"]

    @property
    def allowed_hosts(self) -> list[str]:
        return list(self.raw["allowed_hosts"])

    @property
    def budgets(self) -> dict:
        return self.raw["budgets"]

    def editor(self, name: str) -> dict:
        return self.raw["editors"][name]


@lru_cache(maxsize=4)
def _load(root: str) -> Config:
    r = Path(root)
    with open(r / "studio.json", encoding="utf-8") as f:
        return Config(json.load(f), r)


def load(root: Path | str | None = None) -> Config:
    """Load studio.json. STUDIO_ROOT overrides the root (tests use a temp copy)."""
    root = root or os.environ.get("STUDIO_ROOT") or ROOT
    return _load(str(Path(root).resolve()))
