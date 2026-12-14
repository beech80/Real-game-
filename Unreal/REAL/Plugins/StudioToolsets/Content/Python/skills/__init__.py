"""Python Agent Skills: each module registers itself on import (see Skills/*/SKILL.md for the text sources)."""
import os

import unreal
from toolset_registry.agent_skill import agent_skill

_HERE = os.path.join(os.path.dirname(__file__), "..", "..", "..", "Skills")


def _load(name: str) -> str:
    with open(os.path.join(_HERE, name, "SKILL.md"), encoding="utf-8") as f:
        text = f.read()
    return text.split("---", 2)[2].strip() if text.startswith("---") else text


def _make(skill_name: str, description: str):
    cls = type(skill_name, (unreal.AgentSkill,), {"__doc__": description, "instructions": _load(skill_name)})
    return agent_skill(cls)


for _d in sorted(os.listdir(_HERE)):
    _md = os.path.join(_HERE, _d, "SKILL.md")
    if os.path.isfile(_md):
        _head = open(_md, encoding="utf-8").read().split("---")[1]
        _desc = next(l.split(":", 1)[1].strip() for l in _head.splitlines() if l.startswith("description:"))
        _make(_d, _desc)
