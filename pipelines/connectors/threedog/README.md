# ThreeDog connector

**Status:** working here. **Tool:** npm `threedog@3.2.0` (MIT) on three 0.187, pinned in `proto/threedog/package-lock.json`. **Owner:** prototyper.

- `build()` runs `node build.mjs`. It reads the asset registry and `knowledge/data`, then bundles with esbuild into `dist/` (gitignored).
- `vectors()` runs the shared state-machine vectors in JS.
- `smoke()` runs a Playwright Chromium headless run: real E key press, GLSL panel lit check, and screenshots into `studio/runs/evidence/threedog/`.
- **Renderer:** WebGPU by default, with a WebGL2 fallback. CI here runs WebGL2 on SwiftShader.
- **Contract test:** `test_threedog_vectors`.
