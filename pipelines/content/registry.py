"""The asset registry (knowledge/asset-registry/registry.json): one license + lifecycle record per asset.

Lifecycle: requested > built > validated > imported > reviewed > approved > locked. Each step has an owning agent
(see LIFECYCLE). Hero assets cannot pass `approved` without a human approval record.
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from studio import approvals, schemas
from studio.config import load

ORDER = ["requested", "built", "validated", "imported", "reviewed", "approved", "locked"]
LIFECYCLE = {
    "requested": "producer", "built": "artist-3d", "validated": "technical-artist",
    "imported": "engine-tools-engineer", "reviewed": "creative-director", "approved": "human-or-creative-director",
    "locked": "build-release",
}


def path() -> Path:
    return load().path("asset_registry")


def load_registry() -> dict:
    p = path()
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"version": 1, "assets": []}


def save_registry(reg: dict) -> None:
    for a in reg["assets"]:
        schemas.validate(a, "asset_record")
    ids = [a["id"] for a in reg["assets"]]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate asset ids")
    path().parent.mkdir(parents=True, exist_ok=True)
    path().write_text(json.dumps(reg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def find(asset_id: str) -> dict | None:
    return next((a for a in load_registry()["assets"] if a["id"] == asset_id), None)


def find_by_path(rel: str) -> dict | None:
    rel = rel.replace("\\", "/")
    return next((a for a in load_registry()["assets"] if rel in a["paths"]), None)


def upsert(record: dict) -> dict:
    record.setdefault("date", date.today().isoformat())
    schemas.validate(record, "asset_record")
    reg = load_registry()
    reg["assets"] = [a for a in reg["assets"] if a["id"] != record["id"]] + [record]
    reg["assets"].sort(key=lambda a: a["id"])
    save_registry(reg)
    return record


def advance(asset_id: str, to: str) -> dict:
    rec = find(asset_id)
    if rec is None:
        raise KeyError(asset_id)
    if ORDER.index(to) != ORDER.index(rec["status"]) + 1:
        raise ValueError(f"{asset_id}: cannot go from {rec['status']} to {to}")
    if to == "approved" and rec.get("hero") and not approvals.is_approved("hero_art", asset_id):
        raise PermissionError(f"{asset_id} is a hero asset: needs human approval (hero_art)")
    rec["status"] = to
    return upsert(rec)


def unlicensed(paths: list[str]) -> list[str]:
    """Asset files among `paths` that have no license record. Used by the license gate."""
    asset_ext = (".glb", ".fbx", ".wav", ".ogg", ".png", ".exr", ".glsl", ".gdshader", ".hlsl", ".uasset", ".blend",
                 ".sculta")
    out = []
    for p in paths:
        if not p.endswith(asset_ext) or "/generated/" in p or p.startswith(("Tests/", "studio/", "Renders/", "knowledge/playtests/")):
            continue
        rec = find_by_path(p)
        if not rec or not rec.get("license"):
            out.append(p)
    return out


if __name__ == "__main__":
    import sys
    if len(sys.argv) == 4 and sys.argv[1] == "advance":
        print(json.dumps(advance(sys.argv[2], sys.argv[3]), indent=1))
    elif len(sys.argv) == 2 and sys.argv[1] == "unlicensed-all":
        paths = [p for r in load_registry()["assets"] for p in r["paths"]]
        print(json.dumps(unlicensed(paths)))
    else:
        print("usage: python -m pipelines.content.registry advance <AST-id> <status>")
        sys.exit(2)
