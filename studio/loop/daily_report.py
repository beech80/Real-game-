"""Daily report and sprint review, written from the sprint ledger and task graph (never from memory).

Days are delimited in the ledger by `note` entries with detail kind=day_start / day_end and day=N.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from .. import approvals
from ..budgets import agent_limit


def _day_entries(entries: list[dict], day: int) -> list[dict]:
    out, inside = [], False
    for e in entries:
        d = e.get("detail", {})
        if e["event"] == "note" and d.get("kind") == "day_start":
            inside = d.get("day") == day
            continue
        if e["event"] == "note" and d.get("kind") == "day_end" and d.get("day") == day:
            break
        if inside:
            out.append(e)
    return out


def _spend(entries: list[dict]) -> dict[str, float]:
    s: dict[str, float] = {}
    for e in entries:
        if e.get("usd"):
            s[e["agent"]] = s.get(e["agent"], 0) + e["usd"]
    return s


def _pending_for(sprint) -> list[dict]:
    ids = set(sprint.graph.tasks) | {sprint.meta["id"]}
    return [r for r in approvals.pending() if r["subject"].split(":")[0] in ids]


def daily(sprint, day: int, plan_tomorrow: list[str]) -> Path:
    entries = list(sprint.ledger.entries())
    today = _day_entries(entries, day)
    g = sprint.graph
    merged = [e["task_id"] for e in today if e["event"] == "merge" and e.get("result") == "ok"]
    held = [e for e in today if e["event"] == "merge" and e.get("result") == "blocked"]
    failed = [e for e in today if e["event"] == "task_finished" and e.get("result") == "fail"]
    rejected = [e for e in today if e["event"] == "review" and e.get("result") == "fail"]
    gates_today = [e for e in today if e["event"] == "gate"]
    lines = [f"# {sprint.meta['id']} daily report: day {day} of {sprint.meta['days']}", "",
             f"Sprint goal: {sprint.meta['goal']}", "",
             "## Done today (merged into " + f"`{sprint.integration}`)", ""]
    lines += [f"- **{t}** {g.tasks[t]['title']} (owner {g.tasks[t]['owner']}, reviewed by {g.tasks[t]['reviewer']})"
              for t in merged] or ["- nothing merged today"]
    lines += ["", "## Sent back today", ""]
    lines += [f"- **{e['task_id']}** failed gates {e['detail'].get('failed_gates')}: back to "
              f"{g.tasks[e['task_id']]['owner']}" for e in failed]
    lines += [f"- **{e['task_id']}** review by {e['agent']} asked for changes: {e['detail'].get('notes')}" for e in rejected]
    if not failed and not rejected:
        lines.append("- nothing")
    lines += ["", "## Held or blocked", ""]
    lines += [f"- **{e['task_id']}** merge held: {', '.join(e['detail']['unwaived'])} could not run here "
              f"(approval requests {', '.join(e['detail'].get('approval_requests', [])) or 'already open'})" for e in held]
    other = [t for t in g.tasks.values() if t["status"] == "blocked" and t["id"] not in {e["task_id"] for e in held}]
    lines += [f"- **{t['id']}** {t.get('blocked_reason')}" for t in other]
    if not held and not other:
        lines.append("- nothing")
    c = Counter((e["detail"]["gate"], e["result"]) for e in gates_today)
    lines += ["", "## Gates that fired today", "", "| gate | ok | fail | blocked |", "|---|---|---|---|"]
    for gate in sorted({k[0] for k in c}):
        lines.append(f"| {gate} | {c[(gate, 'ok')]} | {c[(gate, 'fail')]} | {c[(gate, 'blocked')]} |")
    if not c:
        lines.append("| (none) | | | |")
    spend_all = _spend(entries)
    total = sum(spend_all.values())
    limit = sprint.budget.sprint_limit
    lines += ["", "## Budget", "",
              f"Sprint spend so far: ${total:.2f} of ${limit:.2f} ({(total / limit if limit else 0):.0%}); the Producer "
              f"pauses work and asks you at 80%."]
    for a, v in sorted(spend_all.items()):
        lines.append(f"- {a}: ${v:.2f} of ${agent_limit(a):.2f}")
    if sprint.meta.get("replay"):
        lines.append("- Replay sprint: the agents' work was replayed from recorded steps, so no model tokens were "
                     "spent; tools, gates, reviews and merges ran for real.")
    lines += ["", "## Waiting for you", ""]
    pend = _pending_for(sprint)
    lines += [f"- `{r['id']}` {r['kind']} for {r['subject']}: {r['detail'][:160]}" for r in pend] or ["- nothing"]
    lines += ["", "## Status", "", "| task | owner | status |", "|---|---|---|"]
    lines += [f"| {t['id']} | {t['owner']} | {t['status']} |" for t in g.tasks.values()]
    lines += ["", "## Plan for tomorrow", ""] + ([f"- {p}" for p in plan_tomorrow] or ["- sprint review"])
    out = sprint.dir / "reports" / f"day-{day}.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n")
    sprint.ledger.record("report", "producer", None, "ok", kind="daily", day=day, path=str(out.name))
    return out


def sprint_review(sprint, extra: list[str] | None = None) -> Path:
    entries = list(sprint.ledger.entries())
    g = sprint.graph
    gate_counts = Counter((e["detail"]["gate"], e["result"]) for e in entries if e["event"] == "gate")
    lines = [f"# {sprint.meta['id']} sprint review", "", f"**Goal:** {sprint.meta['goal']}", ""]
    if sprint.meta.get("replay"):
        lines += ["> **How this sprint ran.** The agents' work was replayed from recorded steps written in this "
                  "session, starting from a base branch with the sprint's outputs removed. Every tool, gate, review "
                  "check and git merge in this report actually ran. Nothing marked BLOCKED was run.", ""]
    lines += ["## Tasks", "", "| task | owner | reviewer | attempts | status | merge commit |", "|---|---|---|---|---|---|"]
    for t in g.tasks.values():
        s = sprint.st(t["id"])
        lines.append(f"| {t['id']} {t['title']} | {t['owner']} | {t['reviewer']} | {s['attempts']} | {t['status']} | "
                     f"{(s['merged'] or '')[:10]} |")
    lines += ["", "## Acceptance criteria", ""]
    for t in g.tasks.values():
        mark = {"done": "met", "blocked": "not verified here", "changes_requested": "not met"}.get(t["status"], t["status"])
        for c in t["acceptance_criteria"]:
            lines.append(f"- [{ 'x' if t['status'] == 'done' else ' ' }] {t['id']}: {c} ({mark})")
    lines += ["", "## Gates over the sprint", "", "| gate | ok | fail | blocked |", "|---|---|---|---|"]
    for gate in sorted({k[0] for k in gate_counts}):
        lines.append(f"| {gate} | {gate_counts[(gate, 'ok')]} | {gate_counts[(gate, 'fail')]} | {gate_counts[(gate, 'blocked')]} |")
    lines += ["", "## Things the loop caught", ""]
    caught = [e for e in entries if (e["event"] == "task_finished" and e.get("result") == "fail")
              or (e["event"] == "review" and e.get("result") == "fail")]
    lines += [f"- {e['task_id']}: " + (f"gates {e['detail'].get('failed_gates')}" if e["event"] == "task_finished"
                                         else f"review by {e['agent']}: {e['detail'].get('notes')}") for e in caught] or ["- nothing"]
    lines += ["", "## Waiting for you", ""]
    lines += [f"- `{r['id']}` {r['kind']} for {r['subject']}" for r in _pending_for(sprint)] or ["- nothing"]
    lines += [""] + (extra or [])
    out = sprint.dir / "reports" / "sprint-review.md"
    out.write_text("\n".join(lines) + "\n")
    sprint.ledger.record("report", "producer", None, "ok", kind="sprint_review", path=out.name)
    return out
