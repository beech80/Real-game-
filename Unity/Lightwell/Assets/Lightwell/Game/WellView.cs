// The light-well: walls, windows, trims, pipes, roof, rim, the glowing abyss and its haze. Built in code from the
// tunables (well size, columns, storey spacing) and the palette. Sim Z-up (x, y, z) maps to Unity (x, z, y).
using System.Collections.Generic;
using Lightwell.Sim;
using UnityEngine;

namespace Lightwell.Game
{
    public sealed class WellView
    {
        readonly Tunables cfg; readonly Look look; readonly GameAssets assets; readonly Transform root;
        Material tvMat, litMat; readonly List<(Transform t, float spin)> haze = new List<(Transform, float)>();
        readonly List<(Light l, float baseI, float phase)> windowLights = new List<(Light, float, float)>();
        Color tvBase, litBase;

        public static Vector3 U(double x, double y, double z) => new Vector3((float)x, (float)z, (float)y);

        public WellView(Tunables cfg, Look look, GameAssets assets, Transform parent)
        {
            this.cfg = cfg; this.look = look; this.assets = assets;
            root = new GameObject("Well").transform; root.SetParent(parent, false);
            Build();
        }

        Material Lit(Color c, float smooth = 0.15f, Texture tex = null)
        {
            var m = new Material(assets.litOpaque); m.SetColor("_BaseColor", c); m.SetFloat("_Smoothness", smooth);
            m.SetColor("_EmissionColor", Color.black); if (tex) m.SetTexture("_BaseMap", tex); return m;
        }

        Material Unlit(Color c, float intensity, Texture tex = null)
        {
            var m = new Material(assets.unlitOpaque); m.SetColor("_BaseColor", c * intensity); if (tex) m.SetTexture("_BaseMap", tex); return m;
        }

        GameObject Obj(string name, Mesh mesh, Material mat, Transform parent = null)
        {
            var go = new GameObject(name); go.transform.SetParent(parent ? parent : root, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = mat;
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false;
            return go;
        }

        void Build()
        {
            float hx = (float)cfg.SizeX / 2, hy = (float)cfg.SizeY / 2, depth = (float)cfg.Depth;
            float texM = look.VF("wall", "texMeters");
            var rnd = new System.Random(4242);

            // --- walls: four inward-facing quads, brick texture tiled in metres ---
            var wb = new MeshGen.Builder();
            void WallQuad(Vector3 a, Vector3 b, Vector3 n, float width)
            {
                // a = top-left, b = top-right (seen from the shaft), extends down to -depth
                wb.Quad(a + Vector3.down * depth, b + Vector3.down * depth, b, a, n, Vector2.zero, new Vector2(width / texM, depth / texM));
            }
            WallQuad(new Vector3(-hx, 0, hy), new Vector3(-hx, 0, -hy), Vector3.right, 2 * hy);   // L
            WallQuad(new Vector3(hx, 0, -hy), new Vector3(hx, 0, hy), Vector3.left, 2 * hy);      // R
            WallQuad(new Vector3(hx, 0, hy), new Vector3(-hx, 0, hy), Vector3.back, 2 * hx);      // N
            WallQuad(new Vector3(-hx, 0, -hy), new Vector3(hx, 0, -hy), Vector3.forward, 2 * hx); // S
            Obj("Walls", wb.ToMesh("walls"), assets.wall);

            // --- windows, frames, sills ---
            var lit = new MeshGen.Builder(); var dark = new MeshGen.Builder(); var tv = new MeshGen.Builder(); var trim = new MeshGen.Builder();
            float ww = (float)cfg.WindowW, wh = (float)cfg.WindowH, every = (float)cfg.WindowEvery;
            float litFrac = (float)look.L["windowLitFrac"].D, tvFrac = (float)look.L["windowTvFrac"].D, curtainFrac = look.VF("windows", "curtainFrac");
            int storeys = Mathf.FloorToInt(depth / every);
            var walls = new (string w, double[] lats)[] { ("N", cfg.EndColumns), ("S", cfg.EndColumns), ("L", cfg.SideColumns), ("R", cfg.SideColumns) };
            var litWindows = new List<Vector3>();
            foreach (var (w, lats) in walls)
            {
                Vector3 n; Vector3 along;
                switch (w) { case "N": n = Vector3.back; along = Vector3.left; break; case "S": n = Vector3.forward; along = Vector3.right; break; case "L": n = Vector3.right; along = Vector3.back; break; default: n = Vector3.left; along = Vector3.forward; break; }
                foreach (var lat in lats)
                    for (int k = 0; k < storeys; k++)
                    {
                        float cy = -(1.9f + k * every);
                        Vector3 basePos = w == "N" ? new Vector3((float)lat, cy, hy) : w == "S" ? new Vector3((float)lat, cy, -hy) : w == "L" ? new Vector3(-hx, cy, (float)lat) : new Vector3(hx, cy, (float)lat);
                        Vector3 c = basePos + n * 0.004f;
                        double r = rnd.NextDouble();
                        // the top storey on the opening walls stays dark so the first climbers read clearly
                        MeshGen.Builder target; Vector2 uv0;
                        if (r < tvFrac) { target = tv; uv0 = new Vector2(0.5f, 0f); }
                        else if (r < tvFrac + litFrac) { target = lit; uv0 = rnd.NextDouble() < curtainFrac ? new Vector2(0.5f, 0.5f) : new Vector2(0f, 0.5f); if (k < 8) litWindows.Add(c); }
                        else { target = dark; uv0 = new Vector2(0f, 0f); }
                        Vector3 hu = along * (ww / 2), hv = Vector3.up * (wh / 2);
                        target.Quad(c - hu - hv, c + hu - hv, c + hu + hv, c - hu + hv, n, uv0, uv0 + new Vector2(0.5f, 0.5f));
                        // frame (four thin bars), sill and lintel, protruding from the wall
                        var rot = Quaternion.LookRotation(n, Vector3.up);
                        float fd = 0.05f, ft = 0.07f;
                        trim.Box(basePos + n * (fd / 2) + hv + Vector3.up * (ft / 2), new Vector3(ww + 2 * ft, ft, fd), rot);
                        trim.Box(basePos + n * (fd / 2) - hu - along * (ft / 2), new Vector3(ft, wh, fd), rot);
                        trim.Box(basePos + n * (fd / 2) + hu + along * (ft / 2), new Vector3(ft, wh, fd), rot);
                        trim.Box(basePos + n * 0.07f - hv - Vector3.up * 0.05f, new Vector3(ww + 0.3f, 0.1f, 0.14f), rot);
                        // cross mullion
                        trim.Box(basePos + n * 0.02f, new Vector3(0.035f, wh, 0.03f), rot);
                    }
            }
            var atlas = assets.windowAtlas;
            litBase = look.WindowLit; litMat = Unlit(litBase, look.VF("windows", "litIntensity"), atlas);
            Obj("WindowsLit", lit.ToMesh("windowsLit"), litMat);
            var darkMat = Lit(look.WindowDark, 0.92f, atlas); darkMat.SetFloat("_Metallic", 0.2f);
            Obj("WindowsDark", dark.ToMesh("windowsDark"), darkMat);
            tvBase = look.WindowTv; tvMat = Unlit(tvBase, look.VF("windows", "tvIntensity"), atlas);
            Obj("WindowsTv", tv.ToMesh("windowsTv"), tvMat);

            // --- storey bands, rim coping, roof, drainpipes ---
            float band = 0.22f;
            for (int k = 1; k < storeys; k += 3)
            {
                float y = -(k * every + 0.35f);
                trim.Box(new Vector3(-hx + 0.06f, y, 0), new Vector3(0.12f, band, 2 * hy), Quaternion.identity);
                trim.Box(new Vector3(hx - 0.06f, y, 0), new Vector3(0.12f, band, 2 * hy), Quaternion.identity);
                trim.Box(new Vector3(0, y, hy - 0.06f), new Vector3(2 * hx, band, 0.12f), Quaternion.identity);
                trim.Box(new Vector3(0, y, -hy + 0.06f), new Vector3(2 * hx, band, 0.12f), Quaternion.identity);
            }
            Obj("Trims", trim.ToMesh("trims"), Lit(look.VC("windows", "frame"), 0.2f, assets.grime));

            var rim = new MeshGen.Builder(); float cw = 0.45f, ch = 0.35f;
            rim.Box(new Vector3(-hx - cw / 2, ch / 2, 0), new Vector3(cw, ch, 2 * hy + 2 * cw), Quaternion.identity, 1f);
            rim.Box(new Vector3(hx + cw / 2, ch / 2, 0), new Vector3(cw, ch, 2 * hy + 2 * cw), Quaternion.identity, 1f);
            rim.Box(new Vector3(0, ch / 2, hy + cw / 2), new Vector3(2 * hx, ch, cw), Quaternion.identity, 1f);
            rim.Box(new Vector3(0, ch / 2, -hy - cw / 2), new Vector3(2 * hx, ch, cw), Quaternion.identity, 1f);
            Obj("RimCoping", rim.ToMesh("rim"), Lit(look.VC("props", "coping"), 0.1f, assets.grime));

            var roof = new MeshGen.Builder(); float ext = 9f;
            roof.Quad(new Vector3(-hx - ext, 0, -hy - ext), new Vector3(-hx - ext, 0, hy + ext), new Vector3(-hx, 0, hy + ext), new Vector3(-hx, 0, -hy - ext), Vector3.up, Vector2.zero, new Vector2(4, 8));
            roof.Quad(new Vector3(hx, 0, -hy - ext), new Vector3(hx, 0, hy + ext), new Vector3(hx + ext, 0, hy + ext), new Vector3(hx + ext, 0, -hy - ext), Vector3.up, Vector2.zero, new Vector2(4, 8));
            roof.Quad(new Vector3(-hx, 0, hy), new Vector3(-hx, 0, hy + ext), new Vector3(hx, 0, hy + ext), new Vector3(hx, 0, hy), Vector3.up, Vector2.zero, new Vector2(3, 4));
            roof.Quad(new Vector3(-hx, 0, -hy - ext), new Vector3(-hx, 0, -hy), new Vector3(hx, 0, -hy), new Vector3(hx, 0, -hy - ext), Vector3.up, Vector2.zero, new Vector2(3, 4));
            // rooftop clutter: vents and a low rail, read at the screen edges
            roof.Tint = Color.white;
            roof.Box(new Vector3(-hx - 1.6f, 0.35f, 4.2f), new Vector3(1.1f, 0.7f, 1.4f), Quaternion.Euler(0, 8, 0), 1f);
            roof.Box(new Vector3(hx + 1.9f, 0.25f, -5.1f), new Vector3(1.6f, 0.5f, 0.9f), Quaternion.Euler(0, -12, 0), 1f);
            roof.Box(new Vector3(hx + 1.2f, 0.45f, 2.4f), new Vector3(0.7f, 0.9f, 0.7f), Quaternion.Euler(0, 30, 0), 1f);
            roof.Box(new Vector3(-0.8f, 0.3f, hy + 1.7f), new Vector3(2.2f, 0.6f, 0.8f), Quaternion.identity, 1f);
            Obj("Roof", roof.ToMesh("roof"), Lit(look.VC("props", "roof"), 0.05f, assets.grime));

            var pipes = new MeshGen.Builder();
            foreach (var p in new[] { new Vector3(-hx + 0.16f, 0, hy - 0.4f), new Vector3(hx - 0.16f, 0, -hy + 0.45f), new Vector3(hx - 0.16f, 0, 4.2f), new Vector3(1.05f, 0, hy - 0.16f) })
            {
                pipes.Cylinder(p + Vector3.down * 55f, 0.075f, 110f, 10);
                for (int k = 0; k < storeys; k++) pipes.Box(p + Vector3.down * (k * every + 0.9f), new Vector3(0.22f, 0.05f, 0.22f), Quaternion.identity);
            }
            Obj("Pipes", pipes.ToMesh("pipes"), Lit(look.VC("props", "pipe"), 0.35f, assets.grime));

            // --- the abyss: emissive floor, hot core, layered additive haze that deepens toward the glow ---
            var floor = new MeshGen.Builder();
            floor.Quad(new Vector3(-hx, -depth, -hy), new Vector3(hx, -depth, -hy), new Vector3(hx, -depth, hy), new Vector3(-hx, -depth, hy), Vector3.up, Vector2.zero, Vector2.one);
            Obj("AbyssFloor", floor.ToMesh("abyss"), Unlit(look.Glow, look.VF("abyss", "glowIntensity")));

            float fogD = (float)look.L["fogDensity"].D, camZ = (float)cfg.CamZ;
            var hazeDepths = look.V["abyss"]["hazeDepths"].Doubles(); float hazeI = look.VF("abyss", "hazeIntensity");
            Color deep = look.VC("fog", "deep"); float deepStart = look.VF("fog", "deepStart"), deepEnd = look.VF("fog", "deepEnd");
            for (int i = 0; i < hazeDepths.Length; i++)
            {
                float d = (float)hazeDepths[i];
                float w = Mathf.Clamp01((d - deepStart * 0.5f) / (deepEnd - deepStart * 0.5f));
                Color col = Color.Lerp(look.Fog, deep, w) * Mathf.Lerp(0.5f, 1.3f, w);
                // counteract the exponential fog so each slice keeps its designed weight at its depth
                float comp = Mathf.Min(14f, Mathf.Exp(fogD * (d + camZ)) * 0.35f);
                var m = new Material(assets.additive); m.SetTexture("_BaseMap", assets.radial); m.SetColor("_BaseColor", col * hazeI * comp);
                var q = new MeshGen.Builder(); float s = 1.15f;
                q.Quad(new Vector3(-hx * s, 0, -hy * s), new Vector3(hx * s, 0, -hy * s), new Vector3(hx * s, 0, hy * s), new Vector3(-hx * s, 0, hy * s), Vector3.up, Vector2.zero, Vector2.one);
                var go = Obj("Haze" + i, q.ToMesh("haze"), m); go.transform.localPosition = new Vector3(0, -d, 0);
                haze.Add((go.transform, (i % 2 == 0 ? 1 : -1) * look.VF("abyss", "hazeScroll") * 60f));
            }
            // the glow core: a hot additive bloom source deep in the well, sized to read as the vanishing point
            {
                float d = 62f; float comp = Mathf.Exp(fogD * (d + camZ)) * 0.25f;
                var m = new Material(assets.additive); m.SetTexture("_BaseMap", assets.radial); m.SetColor("_BaseColor", look.GlowCore * look.VF("abyss", "coreIntensity") * comp);
                var q = new MeshGen.Builder(); float s = 3.2f;
                q.Quad(new Vector3(-s, 0, -s * 1.6f), new Vector3(s, 0, -s * 1.6f), new Vector3(s, 0, s * 1.6f), new Vector3(-s, 0, s * 1.6f), Vector3.up, Vector2.zero, Vector2.one);
                var go = Obj("GlowCore", q.ToMesh("core"), m); go.transform.localPosition = new Vector3(0, -d, 0);
            }

            // --- lights: the glow's uplight bounce and a few warm rooms near the top ---
            var up = new GameObject("GlowBounce").AddComponent<Light>(); up.transform.SetParent(root, false);
            up.type = LightType.Point; up.color = look.Glow; up.range = look.VF("wall", "glowBounceFalloff") * 2.2f; up.intensity = look.VF("wall", "glowBounce") * 5f;
            up.transform.localPosition = new Vector3(0, -46f, 0); up.shadows = LightShadows.None;
            int nLights = 0;
            foreach (var p in litWindows)
            {
                if (nLights >= 3 || p.y < -14f) continue;
                if (nLights > 0 && Mathf.Abs(p.y - windowLights[nLights - 1].l.transform.localPosition.y) < 2f) continue;
                var l = new GameObject("WindowLight").AddComponent<Light>(); l.transform.SetParent(root, false);
                l.type = LightType.Point; l.color = look.WindowLit; l.range = 4.5f; l.intensity = 2.2f; l.shadows = LightShadows.None;
                Vector3 inward = new Vector3(-Mathf.Sign(p.x) * (Mathf.Abs(p.x) > hx - 0.1f ? 1 : 0), 0, -Mathf.Sign(p.z) * (Mathf.Abs(p.z) > hy - 0.1f ? 1 : 0));
                l.transform.localPosition = p + inward * 0.8f;
                windowLights.Add((l, l.intensity, nLights * 1.7f)); nLights++;
            }
        }

        public void Update(float t)
        {
            // TV windows flicker at under 1 Hz; lit rooms breathe very slightly; haze slowly turns
            float tvK = 0.75f + 0.25f * Mathf.Sin(t * 2.1f) * Mathf.Sin(t * 0.7f + 1f);
            tvMat.SetColor("_BaseColor", tvBase * look.VF("windows", "tvIntensity") * tvK);
            foreach (var (tr, spin) in haze) tr.localRotation = Quaternion.Euler(0, t * spin, 0);
            foreach (var (l, bi, ph) in windowLights) l.intensity = bi * (0.92f + 0.08f * Mathf.Sin(t * 0.9f + ph));
        }
    }
}
