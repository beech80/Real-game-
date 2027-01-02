# Graphics enhancement order (the director, 2027-01-02)

Applies when an existing Playmoth game is upgraded, by any studio. Three words: detailed geometry, PBR textures, ACES tone mapping. Use only what suits the game's art direction (SPLITMASK is anime: realism items do not apply there). Never call an effect done unless it works in the running game.

1. **Geometry:** no primitive-looking things; bevels, architectural detail, readable silhouettes, procedural noise in terrain and surfaces, true proportions.
2. **PBR:** colour, normal, roughness, metal, occlusion; original procedural textures; clearcoat on glossy paint; a light skin-scattering approximation.
3. **Light:** HDRI-style surroundings light, soft and contact shadows, occlusion, bounce, falloff, shafts where they help.
4. **Reflections:** planar for water, mirrors, wet ground; environment for glass and polish; driven by roughness; phone-sized and not every frame.
5. **Air:** fog with depth, sky scattering, layered clouds and distance.
6. **Effects:** selective bloom, GPU particles that answer real movement, fracture only if play needs it, subtle motion trails.
7. **Camera:** damping, chase cameras, field of view by speed, little shake, a reduced-motion setting.
8. **Finish:** ACES or an equal film curve, grading, exposure; shadows and highlights stay readable; no effect may hide poor shapes.
9. **Phones:** LODs, instances, culling, pooling, quality that scales; 60 fps on capable desktops, 30 or better on supported phones; both shapes; big touch controls.
10. **Work in passes:** before pictures and baseline numbers; geometry; materials; light; reflections and air; particles; camera and grade; test desktop and mobile; before/after pictures after each pass; roll back what hurts looks, clarity or speed.
11. **Playmoth:** newest main, check open pull requests, own branch, keep play and metadata, run the checker, pull request **for the owner's approval**. Compiled main.js of finished Claude builds is never edited by hand: our upgrades are made in the source here and rebuilt; other studios open an issue.

Standard: like a professional trailer during real play, not only in a staged still.
