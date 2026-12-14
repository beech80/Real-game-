"""Generate Claude Code subagent definitions (.claude/agents/<id>.md) from /agents/<id>.md.

The /agents file is the single source of truth; the subagent is a thin loader that tells Claude Code which model
and tools to use and makes the agent read its role file first. Run after editing any /agents file:

    python -m studio.sync_subagents          # write
    python -m studio.sync_subagents --check  # CI: fail if out of date
"""
from __future__ import annotations

import sys

from . import roles
from .config import ROOT

# Claude Code tools per discipline. Editor MCP servers are NOT listed: agents reach editors only through the
# gateway CLI (Bash: python -m studio.gw ...). .claude/settings.json also denies the editor MCP servers outright.
TOOLS = {
    "production": "Read, Grep, Glob, Write, Edit, Bash",
    "vision": "Read, Grep, Glob, Write, Edit",   # writes only knowledge/<title>/vision/ (role file); no shell, no code
    "design": "Read, Grep, Glob, Write, Edit, Bash",
    "code": "Read, Grep, Glob, Write, Edit, Bash",
    "art": "Read, Grep, Glob, Write, Edit, Bash",
    "audio": "Read, Grep, Glob, Write, Edit, Bash",
    "qa": "Read, Grep, Glob, Write, Bash",
    "ops": "Read, Grep, Glob, Write, Edit, Bash",
}


def render(r: roles.Role) -> str:
    text = r.path.read_text(encoding="utf-8")
    scope = text.split("## Identity and scope", 1)[1].strip().split("\n\n", 1)[0].replace("\n", " ")
    return f"""---
name: {r.id}
description: "{r.name} of the studio. {scope.replace('"', "'")[:300]} Use for tasks whose owner or reviewer is {r.id}."
tools: {TOOLS[r.discipline]}
model: {r.model}
---

You are the studio's {r.name}. Before anything else, read `agents/{r.id}.md` and `CLAUDE.md` and follow them
exactly: they define your scope, what you must never touch, your tools, your procedure, your definition of done
and when to stop and ask. Editor work (Unreal, Blender, Godot, Sculta) goes only through
`python -m studio.gw`. Never approve your own work. End with one line: `RESULT_JSON: {{...}}`.
"""


def main(check: bool = False) -> int:
    out_dir = ROOT / ".claude" / "agents"
    out_dir.mkdir(parents=True, exist_ok=True)
    stale = []
    for r in roles.roster().values():
        p = out_dir / f"{r.id}.md"
        want = render(r)
        if check:
            if not p.exists() or p.read_text(encoding="utf-8") != want:
                stale.append(p.name)
        else:
            p.write_text(want, encoding="utf-8")
    if check and stale:
        print("out of date:", ", ".join(stale))
        return 1
    print(f"{len(roles.roster())} subagents {'checked' if check else 'written'}")
    return 0


if __name__ == "__main__":
    sys.exit(main("--check" in sys.argv))
