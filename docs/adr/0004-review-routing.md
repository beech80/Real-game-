# ADR 0004: Two sign-offs, a domain review and a cross-discipline critique
Status: accepted (supersedes "different discipline only" and "domain expert only").
- Domain review: the changed paths decide the review kind (code, design, art, audio, qa, ops). The domain reviewer
  checks correctness, with a fallback when the reviewer owns the task.
- Critique: a reviewer from a different discipline than the owner judges the work against the brief's reference
  games and the AAA quality bar (director's standard, docs/quality-bar.md). When the domain reviewer already belongs
  to another discipline, one agent gives both.
- The owner never reviews. A merge needs both sign-offs on the latest attempt.
Why: reviewers from another discipline alone could not judge correctness; domain experts alone missed the
cross-discipline critique the director requires.
