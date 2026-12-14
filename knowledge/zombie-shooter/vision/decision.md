# ZOMBIE SHOOTER: concept decision record

Author: Creative Genius. Date: 2026-12-14. Status: **record of a delegated choice. This is NOT a recorded approval.**

## What the director said

The Producer showed the director the five concept bursts in `concepts.md` (LIGHTWELL, KEEPER, THROUGHLINE, DEADBEAT, ANTIDOTE). The director replied, verbatim:

> "You choose these"

## What was done with it

- The director delegated the choice of concept to the studio.
- The Producer picked the Creative Genius's recommendation, **LIGHTWELL** (`concepts.md`, "Recommendation: LIGHTWELL").
- On that basis the Creative Genius wrote `vision.md`, `moments.md` and `art-direction.md` for LIGHTWELL.

## What this is not

- **It is not an approval.** No approval was recorded by `studio/approvals.py`, and no agent may record one for the director. The director's words are a delegation of the *choice*, not consent to the vision.
- **The vision gate is still open.** The director must approve the vision themselves (approval kind `vision`; subject `zombie-shooter:concept` for the concept choice and `zombie-shooter` for the vision documents). Until then, `new-game` and `task start` must refuse, and no agent should describe the vision as approved.
- **Interpretation risk.** "You choose these" is short and could be read in more than one way (for example, "you choose among these" or "choose several of these"). We read it as "choose one for me". The Producer should confirm that reading when asking for the vision approval.
- **The choice can be reversed.** If the director, on seeing the vision or playing P1, prefers another concept, LIGHTWELL is dropped without argument and the vision files are rewritten. My standing fallback (from `concepts.md`) is THROUGHLINE's slow-motion payoff grafted onto LIGHTWELL's fall chains.

## What the Producer should ask the director

1. "We read 'You choose these' as 'pick one for me' and picked LIGHTWELL. Is that right?"
2. "Here are the three vision lines (top of `vision.md`). Do you approve this vision?" (approval kind `vision`, recorded by the director only)
