# The director's Development Directive V3.0 (2027-01-02), as working rules

Newest order. Where it differs from STUDIO_V2.md or TEAM.md, this wins; everything else there still holds.

1. **One complete HTML file** per game, with every model, picture and sound inside it, delivered as `drop/<short-name>.html` in github.com/beech80/playmoth on a new branch `game/claude/<short-name>`, by pull request. That repository's AGENTS.md applies, and `node tools/check.mjs <short-name>` must pass. Never push to main, never merge, never touch tools/, store/ or .github/ with a game.
2. **three.js** comes as an ES module from cdn.jsdelivr.net in the version of that repository's package.json (0.187.0, the same as our kit); the store swaps in its own copy. Nothing else from outside except Google Fonts.
3. **A complete game**, not a part: start screen, clear goal, real ending, replay. Short is fine; unfinished is not. Cut scope before quality.
4. **First minute:** 3 s a striking picture and a way in; 10 s the goal and the controls are clear; 20 s a satisfying act; 30 s the loop is clear; 60 s a decision, surprise or win.
5. **The signature mechanic** runs through the whole game: introduce, try out, raise, master.
6. **Look:** chosen art direction, no generic shapes, no empty rooms, no neon or bloom for its own sake, no sliding feet. Good in motion, not only in stills.
7. **Camera** never goes through walls or loses the player. **Enemies** follow rules a player can learn. **Failure** is understandable and restart is quick.
8. **Phone:** targets of 48 px or more, several fingers, safe areas, a layout of its own for each orientation, pause when hidden, clean input after losing focus. Quality: low, balanced, high, auto.
9. **Saves** use keys that start with the short name. Storage may be missing.
10. **Look at real pictures** of: menu, opening, normal play, the heaviest view, a face close up, action, pause, game over, ending, in both shapes. Name the three weakest things, fix, compare with the last version, repeat.
11. **Play it as** a beginner, an expert, a breaker and a returning player. Say what was automatic testing and what was judgement; only people can prove fun.
12. **At least three passes after it is complete:** play, picture, polish. Write down what changed in each.
13. **Sizes to test:** 360x800, 390x844, 430x932, 800x360, 844x390, 932x430 and one desktop size. These are pretend phones: say so.
14. **Score out of 100, by somebody who did not build it, with evidence:** play and fun 25, graphics 20, controls and feel 15, world 10, originality 10, audio and presentation 5, progression 5, performance 5, stability 5. Target 90. Below 85 it goes back. No score excuses a broken control, a missing ending or a serious bug.
15. **Report** with: title, made by, genre, description, signature mechanic, why it should be fun, look, controls, length, progression, ending, replay, techniques, measured speed, the three passes, tests done, not tested, known limits, score and evidence, pull request.

## Posting (the director, 2027-01-02, after V3): "Post a game on the site when done making a game"

For games made by Claude this replaces "never merge" and the yes needed for each game. The Producer, not the game's team, posts it, and only when ALL of this is true: the game is complete; its own tests pass; somebody who did not build it scored it 85 or more, with evidence; the pull request holds only that game; the store's check is green on GitHub. Then merge, wait for the site, open the live game, and tell the director with the link, the score and the weak points. Games by other studios still wait for the director's own yes. Changes to the store itself never ride along.
