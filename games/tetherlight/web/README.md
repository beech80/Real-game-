# Web build of Tetherlight (ThreeDog)

Same `../data/*.json` as the Godot project, assembled with ThreeDog/three.js. Only assets that have a record in the
asset registry are copied into `dist/`.

- Build: `node games/tetherlight/web/build.mjs` (node_modules is a link to `proto/threedog/node_modules`; or `npm ci`).
- Smoke: `SMOKE_OUT=<dir> node games/tetherlight/web/tests/smoke.mjs`.
