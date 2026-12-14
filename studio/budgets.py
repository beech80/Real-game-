"""Token and cost budgets per agent and per sprint. At 80% the Producer pauses and asks the human."""
from __future__ import annotations

from dataclasses import dataclass

from .config import load
from .ledger import Ledger


@dataclass
class BudgetStatus:
    scope: str
    spent: float
    limit: float

    @property
    def fraction(self) -> float:
        return self.spent / self.limit if self.limit else 1.0

    @property
    def paused(self) -> bool:
        return self.fraction >= load().budgets["pause_at_fraction"]


def usd_for_tokens(tokens_in: int, tokens_out: int) -> float:
    rate = load().budgets["usd_per_mtok"]
    return tokens_in / 1e6 * rate["input"] + tokens_out / 1e6 * rate["output"]


def agent_limit(agent: str) -> float:
    per = load().budgets["per_agent_usd"]
    return float(per.get(agent, per["default"]))


class BudgetGuard:
    def __init__(self, ledger: Ledger, sprint_run_ids: set[str] | None = None, sprint_limit: float | None = None):
        self.ledger = ledger
        self.run_ids = sprint_run_ids or {ledger.run_id}
        self.sprint_limit = sprint_limit if sprint_limit is not None else float(load().budgets["sprint_usd"])

    def agent(self, agent: str) -> BudgetStatus:
        return BudgetStatus(agent, self.ledger.spent(agent, self.run_ids), agent_limit(agent))

    def sprint(self) -> BudgetStatus:
        return BudgetStatus("sprint", self.ledger.spent(None, self.run_ids), self.sprint_limit)

    def may_start(self, agent: str) -> tuple[bool, str]:
        s, a = self.sprint(), self.agent(agent)
        if s.paused:
            return False, f"sprint budget at {s.fraction:.0%} of ${s.limit:.2f}"
        if a.paused:
            return False, f"{agent} budget at {a.fraction:.0%} of ${a.limit:.2f}"
        return True, "ok"
