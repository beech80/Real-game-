# ThreeDog web prototype

`npm ci`, `node build.mjs` (reads the registry and knowledge/data, bundles with esbuild into dist/), then
`node tests/vectors.mjs` and `node tests/smoke.mjs`. WebGPU by default, WebGL2 fallback; the panel shader runs as
the generated GLSL in an offscreen WebGL2 context and is copied into a texture (see docs/adr/0009).
