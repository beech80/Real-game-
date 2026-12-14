"""The quality bar check, run before any milestone gate (docs/quality-bar.md).

Six questions, each answered "yes" or "no" with evidence (screenshots, videos, test results, perf numbers). Any "no"
or unanswered question means the bar is NOT met: the gate request says so and lists the gaps, the fix plan and the
cost. Nothing here can pass a gate; only the director approves gates.

    python -m studio quality-bar --sprint DIR            create the sheet if missing, else print its verdict
"""
from __future__ import annotations

import json
from pathlib import Path

QUESTIONS = [
    ("look", "Does it look like a current AAA release in screenshots and video?"),
    ("feel", "Does it feel good to play in the first 30 seconds?"),
    ("performance", "Does it hold frame rate and memory budget on every target platform?"),
    ("bugs", "Is it free of known A- and B-severity bugs?"),
    ("readiness", "Is it accessible, localization-ready, and certification-ready?"),
    ("value", "Would a player paying full price feel it was worth it?"),
]


def sheet_path(sprint_dir: Path) -> Path:
    return Path(sprint_dir) / "quality-bar.json"


def template(milestone: str) -> dict:
    return {"milestone": milestone, "answered_by": [], "questions": [
        {"id": k, "question": q, "answer": None, "evidence": [], "gaps": [], "fix_plan": "", "cost": ""}
        for k, q in QUESTIONS]}


def verdict(sheet: dict) -> dict:
    qs = sheet.get("questions", [])
    ids = {q["id"] for q in qs}
    missing = [k for k, _ in QUESTIONS if k not in ids]
    no = [q for q in qs if q.get("answer") != "yes" or not q.get("evidence")]
    met = not missing and not no
    return {"met": met, "missing": missing,
            "gaps": [{"id": q["id"], "answer": q.get("answer") or "unanswered", "gaps": q.get("gaps", []),
                      "fix_plan": q.get("fix_plan", ""), "cost": q.get("cost", "")} for q in no]}


def summary(sprint_dir: Path) -> tuple[dict | None, list[str]]:
    p = sheet_path(sprint_dir)
    if not p.exists():
        return None, ["Quality bar check: NOT RUN (no quality-bar.json). The gate cannot be called passed."]
    v = verdict(json.loads(p.read_text()))
    if v["met"]:
        return v, ["Quality bar check: all six answers are yes, with evidence."]
    lines = ["Quality bar check: NOT MET. Do not treat this gate as passed.", "",
             "| Question | Answer | Gaps | Fix plan | Cost |", "|---|---|---|---|---|"]
    for g in v["gaps"]:
        lines.append(f"| {g['id']} | {g['answer']} | {'; '.join(g['gaps']) or '-'} | {g['fix_plan'] or '-'} | "
                     f"{g['cost'] or '-'} |")
    return v, lines
