"""JSON Schema validation for every studio and knowledge schema."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

import jsonschema
from referencing import Registry, Resource

HERE = Path(__file__).resolve().parent
SCHEMA_DIRS = [HERE / "schema", HERE.parent / "knowledge" / "schemas"]


@lru_cache(maxsize=1)
def _registry() -> tuple[Registry, dict]:
    by_name, resources = {}, []
    for d in SCHEMA_DIRS:
        for p in sorted(d.glob("*.schema.json")):
            s = json.loads(p.read_text(encoding="utf-8"))
            name = p.name[: -len(".schema.json")]
            by_name[name] = s
            res = Resource.from_contents(s)
            resources.append((s["$id"], res))
            resources.append((p.name, res))  # allow relative $ref by file name
    return Registry().with_resources(resources), by_name


def schema(name: str) -> dict:
    return _registry()[1][name]


def validate(obj, name: str) -> None:
    reg, by_name = _registry()
    s = by_name[name]
    jsonschema.Draft202012Validator(s, registry=reg).validate(obj)


def errors(obj, name: str) -> list[str]:
    reg, by_name = _registry()
    v = jsonschema.Draft202012Validator(by_name[name], registry=reg)
    return [f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}" for e in v.iter_errors(obj)]
