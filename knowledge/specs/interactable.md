# Spec: interactable open/close state machine (doors, crate lids)

Owner: game-designer. Version 1. Every engine implements this exactly and must pass
`interop/test_vectors/interactable.json`. Tuning values come from `knowledge/data/interactables.json`.

## States

`closed` → `opening` → `open` → `closing` → `closed`. `progress` goes from 0 (closed) to 1 (open).

## Inputs

* `interact(distance_m)`: the player pressed the interact action (`IA_Interact`) at that distance from the
  interactable's interaction point.
* `tick(dt)`: time passes, in seconds.

## Rules

1. `distance_m > interact_range_m` → no state change, event `out_of_range`. (Equal to the range is in range.)
2. `locked` → no state change, event `locked` (play `sounds.locked` if set).
3. `closed` + interact → `opening`, events `open_started` (play `sounds.open`).
4. `open` + interact → `closing`, events `close_started` (play `sounds.close`, else `sounds.open`).
5. `opening` / `closing` + interact → ignored, event `ignored_busy`. No re-trigger mid-motion.
6. `tick` while `opening`: `progress = min(1, progress + dt / open_seconds)`; on reaching 1 → `open`, event `opened`,
   `open_time = 0`. Leftover time in the tick is discarded.
7. `tick` while `closing`: `progress = max(0, progress - dt / open_seconds)`; on reaching 0 → `closed`, event `closed`.
8. `tick` while `open` and `auto_close_seconds > 0`: `open_time += dt`; when `open_time >= auto_close_seconds` →
   `closing`, event `close_started`.
9. Displayed rotation: `angle = open_amount * s(progress)` with `s(p) = p²(3 − 2p)` (smoothstep), in degrees around
   `open_axis`, about the `pivot`.

Events are reported in the order they happen within one input. Sounds are played by the engine on the events above;
they are not part of the vectors.
