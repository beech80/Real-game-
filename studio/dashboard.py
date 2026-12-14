"""A simple status dashboard (Markdown + static HTML) built from the run ledger, task graphs and approvals."""
from __future__ import annotations

import html
import json
from collections import Counter, defaultdict
from pathlib import Path

from . import approvals
from .budgets import agent_limit
from .config import load
from .ledger import Ledger


def build(graph_paths: list[Path] | None = None, out_md: Path | None = None) -> str:
    cfg = load()
    led = Ledger(cfg.path("ledger"))
    entries = list(led.entries())
    spend, tokens = defaultdict(float), defaultdict(int)
    for e in entries:
        spend[e["agent"]] += e.get("usd", 0.0)
        tokens[e["agent"]] += e.get("tokens_in", 0) + e.get("tokens_out", 0)
    gates = [e for e in entries if e["event"] == "gate"][-30:]
    lines = [f"# {cfg.studio_name}: status", "", f"Ledger: `{cfg.raw['paths']['ledger']}` ({len(entries)} entries, "
             f"{len({e['run_id'] for e in entries})} runs)", ""]
    for gp in graph_paths or []:
        g = json.loads(Path(gp).read_text())
        c = Counter(t["status"] for t in g["tasks"])
        lines += [f"## {g['id']}: {g['goal']}", "", "| Task | Owner | Reviewer | Status |", "|---|---|---|---|"]
        lines += [f"| {t['id']} {t['title']} | {t['owner']} | {t.get('reviewer','')} | {t['status']}"
                  f"{' (' + t['blocked_reason'] + ')' if t.get('blocked_reason') else ''} |" for t in g["tasks"]]
        lines += ["", "Totals: " + ", ".join(f"{k} {v}" for k, v in sorted(c.items())), ""]
    lines += ["## Budget by agent", "", "| Agent | Tokens | Spent | Limit | Used |", "|---|---|---|---|---|"]
    for a in sorted(spend):
        lim = agent_limit(a)
        lines.append(f"| {a} | {tokens[a]:,} | ${spend[a]:.2f} | ${lim:.2f} | {spend[a] / lim:.0%} |")
    lines += ["", "## Recent gates", "", "| Task | Gate | Result |", "|---|---|---|"]
    lines += [f"| {g.get('task_id','')} | {g['detail'].get('gate')} | {g['result']} |" for g in gates]
    pend = approvals.pending()
    lines += ["", f"## Waiting on a human ({len(pend)})", ""]
    lines += [f"- `{r['id']}` {r['kind']}: {r['subject']} ({r['detail']})" for r in pend] or ["- nothing"]
    md = "\n".join(lines) + "\n"
    out_md = out_md or cfg.path("dashboard")
    out_md.write_text(md, encoding="utf-8")
    out_md.with_suffix(".html").write_text(
        "<!doctype html><meta charset=utf-8><title>Studio status</title>"
        "<style>body{font:14px system-ui;max-width:1000px;margin:2em auto}pre{white-space:pre-wrap}</style>"
        f"<pre>{html.escape(md)}</pre>", encoding="utf-8")
    return md
