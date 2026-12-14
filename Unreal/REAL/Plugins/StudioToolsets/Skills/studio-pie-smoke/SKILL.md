---
name: studio-pie-smoke
description: Run a Play-in-Editor smoke test on a studio level and collect evidence: no errors in the log, interactables respond, screenshots before and after.
---
1. Save all, then open the level named in the task.
2. Capture CAM_ screenshots (state: before).
3. Start PIE with StudioSmokeTest.run_pie_smoke and poll the PIE state until it is running. Time out after 60 s and report BLOCKED with the log tail.
4. Drive the test: for each interactable in the task, call its TryInteract through the automation test Studio.Interactable.PIE (preferred) or teleport the pawn within range and send the Interact action.
5. Capture screenshots (state: after). Stop PIE.
6. Read the output log since PIE started. Any Error line fails the smoke; Warning lines are listed in the report.
7. Never report pass without the screenshots and the log excerpt attached as evidence.
