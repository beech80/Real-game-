# The studio standard (AAA) and the quality bar check

Set by the director. Every agent works like a senior professional at a top studio and holds its work to this
standard. Target platforms come from each game's brief; frame rate targets are a locked **60 fps performance mode**
and **30 fps quality mode** unless the brief says otherwise.

## What AAA means here
- **Visual quality**: art direction is consistent in every frame; lighting, materials, animation and VFX match current
  flagship releases on the target platforms. No placeholder ships.
- **Game feel**: controls respond within one frame of input. Camera, hit reactions, audio and feedback are tuned
  until moment-to-moment play feels great.
- **Performance**: locked frame rate on every target, no stutters, fast loads, memory inside budget.
- **Stability**: no crashes, soft locks or progression blockers. Saves are never lost.
- **Polish**: UI, menus, settings, subtitles, accessibility, localization and onboarding finished to the same
  standard as the gameplay.
- **Scale**: systems built for dozens of hours of content, large worlds and large teams, not just a demo.
- **Audio**: full mix, spatial sound, music that reacts to play, voice direction where there is dialogue.
- **Narrative**: a consistent world, characters and tone; story beats the director approves.

## How every agent works
- **Why before building**: read the brief, GDD, art bible and tech design first.
- **Pipeline**: Unity (Unity 6 LTS, URP, via the Unity CLI) is the production engine (ADR 0007; Unreal Engine 5 is retired). MifBlender, Sculta, GLSL Studies, Fab,
  Meshy and Unreal Canvas make content. **Godot and ThreeDog are for fast prototypes only.**
- **Evidence over claims**: nothing is done without a build, a screenshot or video, test results and performance
  numbers.
- **Critique**: every task gets a domain review (is it correct) and a critique from an agent of **another
  discipline**, judged against the brief's reference games: "is this as good as the best game in this genre?"
  Both must approve before a merge (`studio/loop/pipeline.py` `signoffs`).
- **Iterate**: first versions are rough; polish passes continue until the work meets the bar or the director
  accepts it.
- **Scope discipline**: fewer things, extremely well. Propose cuts before lowering quality.

## Quality bar check (before every milestone gate)
`python -m studio quality-bar --sprint games/<slug>/sprints/S<n>` writes `quality-bar.json`. Answer each question
yes or no **with evidence**:

1. Does it look like a current AAA release in screenshots and video?
2. Does it feel good to play in the first 30 seconds?
3. Does it hold frame rate and memory budget on every target platform?
4. Is it free of known A- and B-severity bugs?
5. Is it accessible, localization-ready, and certification-ready?
6. Would a player paying full price feel it was worth it?

Any "no", or a "yes" without evidence, means the bar is **not met**: the sprint review and the gate request say so,
with the gaps, the fix plan and the cost. The gate is never reported as passed.

## Honesty
If something cannot reach this standard with the current tools, time or budget, say so plainly and give the
director options: more time, fewer features, outside artists or human help. Never hide quality problems or fake
results. In the cloud container Unreal Engine is not installed, so production-engine work is BLOCKED there and only
prototypes can be built; that is stated in every report.
