"""The creative vision of a game (owned by the Creative Genius, decided by the director).

knowledge/<slug>/vision/vision.md starts with three one-sentence lines:
    Hook: ...
    Emotional promise: ...
    Signature mechanic: ...
Nothing is scaffolded and no sprint task starts until the director approves the vision (approval kind `vision`,
subject `<slug>`). Every agent's brief carries the three sentences, so every agent can say them.
"""
from __future__ import annotations

import re
from pathlib import Path

from . import approvals
from .config import load

KEYS = {"hook": "Hook", "promise": "Emotional promise", "mechanic": "Signature mechanic"}


class VisionError(RuntimeError):
    pass


def folder(slug: str) -> Path:
    return load().root / "knowledge" / slug / "vision"


def sentences(slug: str) -> dict | None:
    f = folder(slug) / "vision.md"
    if not f.exists():
        return None
    text = f.read_text()
    out = {}
    for k, label in KEYS.items():
        m = re.search(rf"^\**{re.escape(label)}\**:\**\s*(.+)$", text, re.M | re.I)
        if m:
            out[k] = m.group(1).strip()
    return out if len(out) == 3 else None


def require(slug: str) -> dict:
    s = sentences(slug)
    if s is None:
        raise VisionError(f"no vision for {slug}: the Creative Genius writes knowledge/{slug}/vision/concepts.md (5 "
                          f"concept bursts), the director chooses, then vision.md with Hook / Emotional promise / "
                          f"Signature mechanic lines")
    if not approvals.is_approved("vision", slug):
        pend = [r["id"] for r in approvals.pending() if r["kind"] == "vision" and r["subject"] == slug]
        if not pend:
            pend = [approvals.request("vision", slug, "creative-genius",
                                      f"approve the vision of {slug}: knowledge/{slug}/vision/vision.md")["id"]]
        raise VisionError(f"the vision of {slug} is waiting for the director's approval ({pend[0]})")
    return s


def brief_lines(slug: str | None) -> str:
    s = sentences(slug) if slug else None
    if not s:
        return ""
    return ("The game's vision (approved by the director; everything you make must serve it):\n"
            f"- Hook: {s['hook']}\n- Emotional promise: {s['promise']}\n- Signature mechanic: {s['mechanic']}\n")
