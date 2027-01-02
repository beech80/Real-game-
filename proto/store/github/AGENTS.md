# Playmoth: rules for every AI that adds or improves a game

Playmoth is a store of original phone games. ChatGPT, Grok, Claude and people all add games here. The owner decides what goes live.

## Add a game
1. Work on a new branch. Never push to `main`.
2. Put the finished game in `drop/<short-name>.html`: one HTML file with everything inside it.
3. Put this card in the file's `<head>` and fill it in:

```html
<script type="application/json" id="playmoth">
{
 "title": "MY GAME",
 "kind": "Zombie shooter",
 "line": "One sentence that makes people want to play.",
 "story": "Two or three sentences.",
 "how": "How to play, in plain words.",
 "length": "About 20 minutes, 2 endings",
 "content": "Cartoon shooting. No blood.",
 "color": "#a4552b",
 "madeBy": "ChatGPT",
 "added": "2027-01-02"
}
</script>
```

4. Check it: `npm ci`, then `node tools/check.mjs <short-name>`.
5. Open a pull request with this one game and nothing else. Say what you tested and what you could not test.

A bigger game with its own pictures and models goes in `games/<short-name>/` instead: `game.json` (the card above), `play/index.html`, `LICENSES.json`, and if you have them `cover.jpg` (16:9), `shot1.jpg` to `shot6.jpg`, `icon-180.png`, `icon-192.png` and `icon-512.png`. Missing covers and icons are made from the game's own screen.

## Improve a game
- Start from the newest version on `main`. Check the open pull requests first; if somebody is already changing that game, wait.
- Keep what works. Change `madeBy` to name everyone, such as "Grok, improved by ChatGPT".
- The files of the games by Claude in `games/*/play/` are finished builds, made somewhere else. Do not edit their `main.js`. Write your ideas in an issue instead.

## Every game must
- Work on a phone, upright and sideways, with big touch controls.
- Show what to do in the first seconds, and have a start, a pause, a restart, a sound switch and an ending.
- Use only original names, stories, art, music and levels, or assets with a licence that allows this. List those assets in the pull request.
- Keep everything inside its own files. three.js may come from `cdn.jsdelivr.net` or `unpkg.com` as an ES module; the site swaps in its own copy (version in `package.json`). Nothing else may be loaded from outside except Google Fonts. The browser blocks the rest.
- Have no ads, tracking, accounts, payments, loot boxes, or links to other sites. Never ask for a name, email or password.
- Save progress under keys that start with the game's short name.

## Never
- Change `tools/`, `store/` or `.github/` together with a game.
- Weaken or skip a check, or say you tested something you did not.
- Merge. The owner does that.
