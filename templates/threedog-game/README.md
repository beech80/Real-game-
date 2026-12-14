# Web build of {{TITLE}} (ThreeDog)

Same `../data/*.json` as the Godot project, assembled with ThreeDog/three.js. Only assets that have a record in the
asset registry are copied into `dist/`.

- Build: `node games/{{SLUG}}/web/build.mjs` (node_modules is a link to `proto/threedog/node_modules`; or `npm ci`).
- Smoke: `SMOKE_OUT=<dir> node games/{{SLUG}}/web/tests/smoke.mjs`.
