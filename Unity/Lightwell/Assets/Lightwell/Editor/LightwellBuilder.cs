// Builds LIGHTWELL's generated content in one idempotent pass: procedural textures (PNG), URP material templates,
// the post-processing Volume profile, pipeline settings, the scene, player settings and the build list.
// Run: Tools > LIGHTWELL > Build Everything, or `unity command script eval` -> Lightwell.EditorTools.LightwellBuilder.BuildAll().
using System.IO;
using Lightwell.Game;
using Unity.Cinemachine;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.UI;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Lightwell.EditorTools
{
    public static class LightwellBuilder
    {
        const string Gen = "Assets/Lightwell/Generated";
        const string ScenePath = "Assets/Scenes/Lightwell.unity";

        [MenuItem("Tools/LIGHTWELL/Build Everything")]
        public static string BuildAll()
        {
            Directory.CreateDirectory(Gen); Directory.CreateDirectory(Gen + "/Materials");
            var look = new Look(Lightwell.Sim.Json.Parse(File.ReadAllText("Assets/Lightwell/Data/lightwell.tunables.json")));
            var tex = Textures(look);
            var mats = Materials(look, tex);
            var profile = PostProfile(look);
            Pipeline();
            Scene(look, tex, mats, profile);
            Player();
            AssetDatabase.SaveAssets();
            return "built " + ScenePath;
        }

        // ------------------------------------------------------------------ textures
        sealed class Tex { public Texture2D brick, brickN, grime, windows, radial, softDot, star, ring, edge; }

        static float Hash(int x, int y, int s) { unchecked { int h = x * 374761393 + y * 668265263 + s * 982451653; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) & 0xffffff) / 16777215f; } }
        static float Value(float x, float y, int s, int period)
        {
            int xi = Mathf.FloorToInt(x), yi = Mathf.FloorToInt(y); float fx = x - xi, fy = y - yi;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            int x0 = ((xi % period) + period) % period, y0 = ((yi % period) + period) % period, x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
            return Mathf.Lerp(Mathf.Lerp(Hash(x0, y0, s), Hash(x1, y0, s), fx), Mathf.Lerp(Hash(x0, y1, s), Hash(x1, y1, s), fx), fy);
        }
        static float Fbm(float x, float y, int s, int basePeriod, int oct = 4)
        {
            float a = 0.5f, t = 0, n = 0; int p = basePeriod;
            for (int i = 0; i < oct; i++) { t += a * Value(x * p, y * p, s + i * 17, p); n += a; a *= 0.5f; p *= 2; }
            return t / n;
        }

        static Texture2D Save(string name, int w, int h, System.Func<int, int, Color> f, bool srgb, bool normal = false, bool repeat = true, bool mips = true)
        {
            var t = new Texture2D(w, h, TextureFormat.RGBA32, false, !srgb);
            var px = new Color[w * h];
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) px[y * w + x] = f(x, y);
            t.SetPixels(px); t.Apply();
            string path = Gen + "/" + name + ".png";
            File.WriteAllBytes(path, t.EncodeToPNG()); Object.DestroyImmediate(t);
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
            var imp = (TextureImporter)AssetImporter.GetAtPath(path);
            imp.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
            imp.sRGBTexture = srgb && !normal; imp.alphaIsTransparency = !normal && !repeat; imp.mipmapEnabled = mips;
            imp.wrapMode = repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp; imp.anisoLevel = repeat ? 4 : 1; imp.filterMode = FilterMode.Bilinear;
            imp.textureCompression = TextureImporterCompression.CompressedHQ;
            imp.SaveAndReimport();
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        static Tex Textures(Look look)
        {
            var t = new Tex(); int S = (int)look.VF("wall", "texSize");
            Color brick = look.VC("wall", "brick"), mortar = look.VC("wall", "mortar"), concrete = look.VC("wall", "concrete");
            float bvar = look.VF("wall", "brickVar"), grime = look.VF("wall", "grime"), streak = look.VF("wall", "streak");
            const int cols = 8, rows = 16; int bw = S / cols, bh = S / rows, mort = Mathf.Max(2, S / 170);
            float Height(int x, int y, out float id, out bool isMortar)
            {
                int row = y / bh; int off = (row % 2) * (bw / 2); int col = ((x + off) / bw) % cols;
                int lx = (x + off) % bw, ly = y % bh; isMortar = lx < mort || ly < mort; id = Hash(col, row, 3);
                float n = Fbm((float)x / S, (float)y / S, 11, 8, 3);
                if (isMortar) return 0.25f + 0.1f * n;
                float edge = Mathf.Min(Mathf.Min(lx - mort, bw - lx), Mathf.Min(ly - mort, bh - ly)) / 3f;
                return Mathf.Min(1, 0.65f + 0.35f * Mathf.Clamp01(edge)) - 0.12f * n - 0.08f * Fbm((float)x / S, (float)y / S, 21, 32, 2);
            }
            t.brick = Save("T_BrickAlbedo", S, S, (x, y) =>
            {
                Height(x, y, out var id, out var m);
                float n = Fbm((float)x / S, (float)y / S, 5, 4); float g = Fbm((float)x / S, (float)y / S * 0.25f, 7, 2, 3);
                Color c = m ? mortar : Color.Lerp(brick, concrete, 0.25f) * (1 + (id - 0.5f) * 2 * bvar);
                // plaster patches, vertical grime streaks running down the shaft
                float plaster = Mathf.SmoothStep(0.55f, 0.62f, Fbm((float)x / S, (float)y / S, 13, 2, 3));
                c = Color.Lerp(c, concrete * (0.95f + 0.1f * n), plaster * 0.8f);
                float st = Mathf.Pow(Value((float)x / S * 48, (float)y / S * 2, 31, 48), 3) * streak;
                c *= 1 - grime * 0.35f * g - st * 0.45f;
                c *= 0.9f + 0.2f * n; c.a = 1; return c;
            }, true);
            t.brickN = Save("T_BrickNormal", S, S, (x, y) =>
            {
                float h0 = Height(x, y, out _, out _), hx = Height((x + 1) % S, y, out _, out _), hy = Height(x, (y + 1) % S, out _, out _);
                float k = look.VF("wall", "normalStrength"); var n = new Vector3((h0 - hx) * k, (h0 - hy) * k, 1).normalized;
                return new Color(n.x * 0.5f + 0.5f, n.y * 0.5f + 0.5f, n.z * 0.5f + 0.5f, 1);
            }, false, true);
            t.grime = Save("T_Grime", 256, 256, (x, y) => { float n = Fbm(x / 256f, y / 256f, 41, 4); float st = Mathf.Pow(Value(x / 256f * 24, y / 256f * 2, 43, 24), 3); float v = 0.78f + 0.22f * n - st * 0.2f; return new Color(v, v * 0.98f, v * 0.97f, 1); }, true);
            // window atlas: [0,0] dark glass, [1,0] TV room, [0,1] lit room, [1,1] curtained room
            t.windows = Save("T_WindowAtlas", 256, 256, (x, y) =>
            {
                int q = (x / 128) + 2 * (y / 128); float u = (x % 128) / 127f, v = (y % 128) / 127f;
                float n = Fbm(u, v, 61 + q, 4, 3);
                switch (q)
                {
                    case 0: { float refl = Mathf.SmoothStep(0.1f, 0, Mathf.Abs(u - v * 0.7f - 0.2f)) * 0.5f + Mathf.SmoothStep(0.05f, 0, Mathf.Abs(u - v * 0.7f + 0.15f)) * 0.25f; float c = 0.55f + 0.25f * n + refl; return new Color(c * 0.9f, c * 0.95f, c, 1); }
                    case 1: { float glow = Mathf.Exp(-((u - 0.55f) * (u - 0.55f) * 9 + (v - 0.4f) * (v - 0.4f) * 12)); float c = 0.18f + 0.95f * glow + 0.05f * n; return new Color(c, c, c, 1); }
                    case 2: { float lamp = Mathf.Exp(-((u - 0.7f) * (u - 0.7f) * 14 + (v - 0.65f) * (v - 0.65f) * 10)); float floorShade = Mathf.Lerp(0.55f, 1f, v); float furn = (u > 0.12f && u < 0.45f && v < 0.38f) ? 0.45f : 1f; float c = (0.5f + 0.35f * lamp + 0.1f * n) * floorShade * furn; return new Color(c, c * 0.93f, c * 0.85f, 1); }
                    default: { float fold = 0.75f + 0.25f * Mathf.Sin(u * 38f + n * 3); float gap = Mathf.SmoothStep(0.06f, 0f, Mathf.Abs(u - 0.5f)) * 0.6f; float c = Mathf.Clamp01(0.62f * fold + gap + 0.08f * n) * Mathf.Lerp(0.7f, 1f, v); return new Color(c, c * 0.88f, c * 0.74f, 1); }
                }
            }, true);
            t.radial = Save("T_Radial", 128, 128, (x, y) => { float d = new Vector2(x / 63.5f - 1, y / 63.5f - 1).magnitude; float a = Mathf.Clamp01(1 - d); a = a * a * (3 - 2 * a); return new Color(a, a, a, a); }, false, false, false, false);
            t.softDot = Save("T_SoftDot", 64, 64, (x, y) => { float d = new Vector2(x / 31.5f - 1, y / 31.5f - 1).magnitude; float a = Mathf.Exp(-d * d * 4.5f) * Mathf.Clamp01(1 - d); return new Color(1, 1, 1, a); }, false, false, false, false);
            t.star = Save("T_MuzzleStar", 128, 128, (x, y) =>
            {
                var p = new Vector2(x / 63.5f - 1, y / 63.5f - 1); float d = p.magnitude, ang = Mathf.Atan2(p.y, p.x);
                float rays = Mathf.Pow(Mathf.Abs(Mathf.Cos(ang * 3f)), 18f) * Mathf.Clamp01(1 - d) + Mathf.Pow(Mathf.Abs(Mathf.Cos(ang * 2f + 0.4f)), 30f) * Mathf.Clamp01(1 - d * 1.3f) * 0.7f;
                float core = Mathf.Exp(-d * d * 18f); float a = Mathf.Clamp01(core + rays); return new Color(1, 1, 1, a);
            }, false, false, false, false);
            t.ring = Save("T_Ring", 128, 128, (x, y) => { float d = new Vector2(x / 63.5f - 1, y / 63.5f - 1).magnitude; float a = Mathf.Clamp01(1 - Mathf.Abs(d - 0.8f) / 0.09f); a = a * a * (3 - 2 * a); return new Color(1, 1, 1, a); }, false, false, false, false);
            t.edge = Save("T_DangerEdge", 16, 128, (x, y) => { float v = 1 - y / 127f; return new Color(1, 1, 1, v * v * v); }, false, false, false, false);
            return t;
        }

        // ------------------------------------------------------------------ materials
        sealed class Mats { public Material lit, unlit, add, alpha, wall; }

        static Material MakeMat(string name, string shader)
        {
            string path = Gen + "/Materials/" + name + ".mat";
            var sh = Shader.Find(shader); if (sh == null) throw new System.Exception("shader not found: " + shader);
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null) { m = new Material(sh); AssetDatabase.CreateAsset(m, path); } else m.shader = sh;
            return m;
        }

        static Mats Materials(Look look, Tex t)
        {
            var o = new Mats();
            o.lit = MakeMat("M_LitTemplate", "Universal Render Pipeline/Lit");
            o.lit.SetColor("_BaseColor", look.Wall); o.lit.SetFloat("_Smoothness", 0.2f); o.lit.SetColor("_EmissionColor", Color.black);
            o.lit.EnableKeyword("_EMISSION"); o.lit.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeIndirectEmission;
            BaseShaderGUI.SetMaterialKeywords(o.lit, UnityEditor.Rendering.Universal.ShaderGUI.LitGUI.SetMaterialKeywords); o.lit.EnableKeyword("_EMISSION"); o.lit.enableInstancing = true;

            o.wall = MakeMat("M_Wall", "Universal Render Pipeline/Lit");
            o.wall.SetTexture("_BaseMap", t.brick); o.wall.SetColor("_BaseColor", Color.white); o.wall.SetTexture("_BumpMap", t.brickN); o.wall.SetFloat("_BumpScale", 1.0f);
            o.wall.SetFloat("_Smoothness", 1 - look.VF("wall", "roughBrick")); o.wall.SetColor("_EmissionColor", Color.black);
            BaseShaderGUI.SetMaterialKeywords(o.wall, UnityEditor.Rendering.Universal.ShaderGUI.LitGUI.SetMaterialKeywords);

            o.unlit = MakeMat("M_UnlitTemplate", "Universal Render Pipeline/Unlit");
            o.unlit.SetColor("_BaseColor", look.WindowLit); BaseShaderGUI.SetMaterialKeywords(o.unlit);

            o.add = MakeMat("M_AdditiveTemplate", "Universal Render Pipeline/Particles/Unlit");
            o.add.SetFloat("_Surface", 1); o.add.SetFloat("_Blend", (float)BaseShaderGUI.BlendMode.Additive); o.add.SetTexture("_BaseMap", t.softDot); o.add.SetColor("_BaseColor", Color.white);
            BaseShaderGUI.SetMaterialKeywords(o.add, null, UnityEditor.Rendering.Universal.ShaderGUI.ParticleGUI.SetMaterialKeywords);

            o.alpha = MakeMat("M_AlphaTemplate", "Universal Render Pipeline/Particles/Unlit");
            o.alpha.SetFloat("_Surface", 1); o.alpha.SetFloat("_Blend", (float)BaseShaderGUI.BlendMode.Alpha); o.alpha.SetTexture("_BaseMap", t.softDot); o.alpha.SetColor("_BaseColor", Color.white);
            BaseShaderGUI.SetMaterialKeywords(o.alpha, null, UnityEditor.Rendering.Universal.ShaderGUI.ParticleGUI.SetMaterialKeywords);
            foreach (var m in new[] { o.lit, o.wall, o.unlit, o.add, o.alpha }) EditorUtility.SetDirty(m);
            return o;
        }

        // ------------------------------------------------------------------ post-processing (values: craft-game-floors scene-lighting, moody variant + tunables "visual.post")
        static T Over<T>(VolumeProfile p) where T : VolumeComponent
        {
            if (p.TryGet<T>(out var c)) return c;
            c = p.Add<T>(true); AssetDatabase.AddObjectToAsset(c, p); return c;
        }

        static VolumeProfile PostProfile(Look look)
        {
            string path = Gen + "/LightwellPost.asset";
            var p = AssetDatabase.LoadAssetAtPath<VolumeProfile>(path);
            if (p == null) { p = ScriptableObject.CreateInstance<VolumeProfile>(); AssetDatabase.CreateAsset(p, path); }
            var tm = Over<Tonemapping>(p); tm.mode.overrideState = true; tm.mode.value = TonemappingMode.ACES;
            var b = Over<Bloom>(p);
            b.threshold.overrideState = true; b.threshold.value = 1.0f; b.intensity.overrideState = true; b.intensity.value = look.VF("post", "bloomStrength") * 1.1f;
            b.scatter.overrideState = true; b.scatter.value = 0.72f; b.tint.overrideState = true; b.tint.value = Look.Hex("#FFE2C4");
            b.highQualityFiltering.overrideState = true; b.highQualityFiltering.value = false;
            var ca = Over<ColorAdjustments>(p);
            ca.postExposure.overrideState = true; ca.postExposure.value = Mathf.Log(look.VF("post", "exposure") / 0.6f, 2); // three.js ACESFilmic pre-scales by exposure / 0.6
            ca.contrast.overrideState = true; ca.contrast.value = 14f; ca.saturation.overrideState = true; ca.saturation.value = 6f;
            var st = Over<SplitToning>(p); // warm rot from below, cold small light from above
            st.shadows.overrideState = true; st.shadows.value = Look.Hex("#6B619E"); st.highlights.overrideState = true; st.highlights.value = Look.Hex("#F0A060"); st.balance.overrideState = true; st.balance.value = 0f;
            var v = Over<Vignette>(p); v.intensity.overrideState = true; v.intensity.value = 0.34f; v.smoothness.overrideState = true; v.smoothness.value = 0.45f;
            v.color.overrideState = true; v.color.value = look.WindowDark;
            var fg = Over<FilmGrain>(p); fg.type.overrideState = true; fg.type.value = FilmGrainLookup.Medium1; fg.intensity.overrideState = true; fg.intensity.value = 0.22f; fg.response.overrideState = true; fg.response.value = 0.8f;
            var wb = Over<WhiteBalance>(p); wb.temperature.overrideState = true; wb.temperature.value = 6f;
            EditorUtility.SetDirty(p); AssetDatabase.SaveAssets();
            return p;
        }

        static void Pipeline()
        {
            // WebGL and phones use the lowest tier (Mobile); the editor matches it so captures show what ships
            foreach (var path in new[] { "Assets/Settings/Mobile_RPAsset.asset", "Assets/Settings/PC_RPAsset.asset" })
            {
                var a = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(path); if (a == null) continue;
                a.supportsHDR = true; a.maxAdditionalLightsCount = 8;
                var so = new SerializedObject(a); var mode = so.FindProperty("m_AdditionalLightsRenderingMode"); if (mode != null) { mode.intValue = (int)LightRenderingMode.PerPixel; so.ApplyModifiedPropertiesWithoutUndo(); }
                if (path.Contains("Mobile")) a.renderScale = 1f;
                EditorUtility.SetDirty(a);
            }
            QualitySettings.SetQualityLevel(0, true);
        }

        // ------------------------------------------------------------------ scene
        static void Scene(Look look, Tex t, Mats m, VolumeProfile profile)
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camGo = new GameObject("Main Camera"); camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>(); camGo.AddComponent<AudioListener>();
            cam.clearFlags = CameraClearFlags.SolidColor; cam.backgroundColor = look.Fog; cam.fieldOfView = 95; cam.nearClipPlane = 0.05f; cam.farClipPlane = 140f;
            camGo.transform.SetPositionAndRotation(new Vector3(0, 7, 0), Quaternion.LookRotation(Vector3.down, Vector3.forward));
            var cd = camGo.AddComponent<UniversalAdditionalCameraData>(); cd.renderPostProcessing = true; cd.antialiasing = AntialiasingMode.FastApproximateAntialiasing; cd.dithering = true;
            camGo.AddComponent<CinemachineBrain>();

            var vcGo = new GameObject("WellCam"); var vc = vcGo.AddComponent<CinemachineCamera>();
            vcGo.transform.SetPositionAndRotation(camGo.transform.position, camGo.transform.rotation);
            var lens = vc.Lens; lens.FieldOfView = 95; lens.NearClipPlane = 0.05f; lens.FarClipPlane = 140f; vc.Lens = lens;
            var listener = vcGo.AddComponent<CinemachineImpulseListener>(); listener.Gain = 1f; listener.UseCameraSpace = true;
            var r = listener.ReactionSettings; r.AmplitudeGain = 1f; r.FrequencyGain = 1f; r.Duration = 0.3f; listener.ReactionSettings = r;

            var impGo = new GameObject("Impulse"); var imp = impGo.AddComponent<CinemachineImpulseSource>();
            imp.ImpulseDefinition.ImpulseType = CinemachineImpulseDefinition.ImpulseTypes.Uniform; imp.ImpulseDefinition.ImpulseShape = CinemachineImpulseDefinition.ImpulseShapes.Bump;

            var lampGo = new GameObject("Headlamp"); var lamp = lampGo.AddComponent<Light>(); lamp.type = LightType.Spot; lamp.color = look.Headlamp; lamp.range = 45; lamp.spotAngle = 110;
            lampGo.transform.SetPositionAndRotation(camGo.transform.position, camGo.transform.rotation);

            var volGo = new GameObject("Global Volume"); var vol = volGo.AddComponent<Volume>(); vol.isGlobal = true; vol.sharedProfile = profile; vol.priority = 1;

            var esGo = new GameObject("EventSystem"); esGo.AddComponent<UnityEngine.EventSystems.EventSystem>(); esGo.AddComponent<InputSystemUIInputModule>();

            var gameGo = new GameObject("Lightwell");
            var ga = gameGo.AddComponent<GameAssets>();
            ga.tunables = AssetDatabase.LoadAssetAtPath<TextAsset>("Assets/Lightwell/Data/lightwell.tunables.json");
            ga.tunablesAlt = AssetDatabase.LoadAssetAtPath<TextAsset>("Assets/Lightwell/Data/lightwell.tunables.alt.json");
            ga.actions = AssetDatabase.LoadAssetAtPath<InputActionAsset>("Assets/InputSystem_Actions.inputactions");
            ga.litOpaque = m.lit; ga.unlitOpaque = m.unlit; ga.additive = m.add; ga.alphaBlend = m.alpha; ga.wall = m.wall;
            ga.windowAtlas = t.windows; ga.radial = t.radial; ga.softDot = t.softDot; ga.star = t.star; ga.ring = t.ring; ga.edge = t.edge; ga.grime = t.grime;
            var game = gameGo.AddComponent<LightwellGame>();
            game.assets = ga; game.mainCamera = cam; game.wellCam = vc; game.impulse = imp; game.headlamp = lamp;

            RenderSettings.skybox = null; RenderSettings.fog = true; RenderSettings.fogColor = look.Fog; RenderSettings.fogMode = FogMode.Exponential;
            RenderSettings.fogDensity = (float)look.L["fogDensity"].D; RenderSettings.ambientMode = AmbientMode.Trilight;
            float hi = (float)look.L["hemiIntensity"].D; // same values LightwellGame.SetupScene applies at runtime
            RenderSettings.ambientSkyColor = look.HemiSky * hi * 2.3f; RenderSettings.ambientEquatorColor = look.VC("wall", "fill") * look.VF("wall", "fillIntensity") * 0.44f; RenderSettings.ambientGroundColor = look.HemiGround * hi * 1.15f;

            Directory.CreateDirectory("Assets/Scenes");
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }

        // ------------------------------------------------------------------ player settings (portrait; WebGL per optimize-web, hosted as static files)
        static void Player()
        {
            PlayerSettings.productName = "LIGHTWELL"; PlayerSettings.companyName = "REAL Studio";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;
            PlayerSettings.runInBackground = false; // a hidden tab stops the sim
            PlayerSettings.WebGL.template = "PROJECT:Lightwell";
            // static hosting with no Content-Encoding headers, CSP without blob: scripts: ship uncompressed
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = false;
            PlayerSettings.WebGL.dataCaching = false; // sandboxed iframe: no IndexedDB
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;
            PlayerSettings.WebGL.debugSymbolMode = WebGLDebugSymbolMode.Off;
            PlayerSettings.WebGL.memoryGrowthMode = WebGLMemoryGrowthMode.Geometric;
            PlayerSettings.WebGL.showDiagnostics = false;
            var target = NamedBuildTarget.WebGL;
            PlayerSettings.SetManagedStrippingLevel(target, ManagedStrippingLevel.High);
            PlayerSettings.SetIl2CppCodeGeneration(target, Il2CppCodeGeneration.OptimizeSize);
            PlayerSettings.stripEngineCode = true; PlayerSettings.stripUnusedMeshComponents = true;
            AssetDatabase.SaveAssets();
        }
    }
}
