# Photoreal pass: the director's order, one game at a time

**2027-01-02: the director sent a graphics enhancement order (GRAPHICS_MASTER.md). The upgrades are on again, when a team place is free; tested upgrades go to the site by pull request, and we merge when its check is green.**

Order of work: done = released on Playmoth after my own clean build, check.mjs, both controls runs, and a look at the before/after sheet.

1. IT ANSWERS: done 2027-01-01
2. WILDSHOT: done 2027-01-01
3. NAMETAKER: done 2027-01-01, on the site (weak: faces of Dot, Wren, Nadira)
4. TUMBLEDEEP: done 2027-01-02, all tests passed again, playmoth pull request 5 is merged when its check is green (weak: fringe of hair, moustache, crossed grass cards when falling)
5. BOLT THIEF: done 2027-01-01, on the site (weak: bent windows and smooth snow in the ice town, basalt blocks, hair up close)
6. KNOCKWOOD: first round, stopped by the director on 2027-01-01, unfinished and untested.
7. ACCOMPLICE: first round, stopped by the director on 2027-01-01, unfinished and untested.
8. BIG MERCY
9. NIGHT FREIGHT
10. LOW WATER
11. GOLDSEAM
12. SALTGLASS
13. HELIOCLAST (the separate public "Remastered" page needs the director's yes before it changes)

Lessons: compare the player's own view (usually the hero's back) first, it is on screen all game; no silhouette may get worse; check whole-screen lens blur and haze before anything else; the story text rules over the picture.
At most two teams. No new games until this list is done.

Site limit: one claude.ai page holds at most 512 files. Every upgraded game gets `"packs": true` in proto/store/catalog.json (proto/store/packs.mjs bundles pictures that belong together), and the play-through runs once more on that bundled copy before release.
