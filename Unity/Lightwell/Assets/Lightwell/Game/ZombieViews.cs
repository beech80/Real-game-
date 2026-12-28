// Procedural zombies: built from generated primitives, animated procedurally (climb cycle, sway, flinch, grab,
// slapstick fall with arms flung up). Stylised, 13+, no gore: hits flash white and puff ash, nothing else.
using System.Collections.Generic;
using Lightwell.Sim;
using UnityEngine;

namespace Lightwell.Game
{
    public sealed class ZombieRig
    {
        public GameObject Go; public Transform Root, Body, Neck, Head, ArmL, ArmR, LegL, LegR;
        public readonly List<Renderer> Renderers = new List<Renderer>();
        public readonly List<Material> BaseMats = new List<Material>();
        public string Type; public int Id = -1; public float Seed; public float FlashUntil, FlinchAt = -10; public bool Flashing;
        public float ArmBaseOut, ShoulderY, HipY; public Vector3 WallN; public float FallAge; public bool WasFalling;
        public ZombieRigRef Ref; public bool Limbs = true; public int AnimState = -1;
    }

    public sealed class ZombieViews
    {
        readonly Tunables cfg; readonly Look look; readonly GameAssets assets; readonly Transform root;
        readonly Dictionary<int, ZombieRig> live = new Dictionary<int, ZombieRig>();
        readonly Dictionary<string, Stack<ZombieRig>> pool = new Dictionary<string, Stack<ZombieRig>>();
        readonly Dictionary<Color, Material> matCache = new Dictionary<Color, Material>();
        readonly Dictionary<string, Mesh> meshes = new Dictionary<string, Mesh>();
        readonly HashSet<int> seenSet = new HashSet<int>(); readonly List<int> gone = new List<int>();
        Material flashMat, eyeMat, sprinterEyeMat, ringMat; Transform ring; System.Random rnd = new System.Random(77);
        readonly Color[] skins, cloth, pants, hair, sprCloth, bruteCloth;
        readonly float flinchMs, flinchDeg, stride, hairChance;

        public ZombieViews(Tunables cfg, Look look, GameAssets assets, Transform parent)
        {
            this.cfg = cfg; this.look = look; this.assets = assets;
            root = new GameObject("Zombies").transform; root.SetParent(parent, false);
            skins = look.VList("zombies", "skin"); cloth = look.VList("zombies", "cloth"); pants = look.VList("zombies", "pants"); hair = look.VList("zombies", "hair");
            sprCloth = look.VList("zombies", "sprinterCloth"); bruteCloth = look.VList("zombies", "bruteCloth");
            flinchMs = look.VF("zombies", "flinchMs"); flinchDeg = look.VF("zombies", "flinchDeg"); stride = look.VF("zombies", "climbStride"); hairChance = look.VF("zombies", "hairChance");
            flashMat = new Material(assets.litOpaque); flashMat.SetColor("_BaseColor", Color.white); flashMat.SetColor("_EmissionColor", Color.white * look.VF("zombies", "flashIntensity"));
            eyeMat = Mat(look.EyeSocket); eyeMat.SetFloat("_Smoothness", 0.6f);
            sprinterEyeMat = new Material(assets.unlitOpaque); sprinterEyeMat.SetColor("_BaseColor", look.SprinterEyes * look.VF("zombies", "sprinterEyeIntensity"));
            ringMat = new Material(assets.additive); ringMat.SetTexture("_BaseMap", assets.ring); ringMat.SetColor("_BaseColor", look.WindowLit * 2.2f);
            var rb = new MeshGen.Builder(); rb.Quad(new Vector3(-0.6f, 0, -0.6f), new Vector3(0.6f, 0, -0.6f), new Vector3(0.6f, 0, 0.6f), new Vector3(-0.6f, 0, 0.6f), Vector3.up, Vector2.zero, Vector2.one);
            var rg = new GameObject("MarkRing"); rg.transform.SetParent(root, false); rg.AddComponent<MeshFilter>().sharedMesh = rb.ToMesh("ring");
            var rr = rg.AddComponent<MeshRenderer>(); rr.sharedMaterial = ringMat; rr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; ring = rg.transform; rg.SetActive(false);
            meshes["sphere"] = MeshGen.Sphere(0.5f, 14, 10); meshes["eye"] = MeshGen.Sphere(0.5f, 8, 6);
            meshes["capsule"] = MeshGen.Capsule(0.5f, 1f, 12, 1f); meshes["limb"] = MeshGen.Capsule(0.5f, 1f, 8, 0.8f);
            meshes["box"] = MeshGen.Box(Vector3.one);
        }

        Material Mat(Color c)
        {
            if (matCache.TryGetValue(c, out var m)) return m;
            m = new Material(assets.litOpaque); m.SetColor("_BaseColor", c); m.SetFloat("_Smoothness", 0.18f); m.SetColor("_EmissionColor", c * look.VF("zombies", "selfLight") * 0.35f);
            matCache[c] = m; return m;
        }

        Transform Part(ZombieRig z, Transform parent, string mesh, Vector3 pos, Vector3 scale, Material mat, string name)
        {
            var go = new GameObject(name); go.transform.SetParent(parent, false); go.transform.localPosition = pos; go.transform.localScale = scale;
            go.AddComponent<MeshFilter>().sharedMesh = meshes[mesh];
            var r = go.AddComponent<MeshRenderer>(); r.sharedMaterial = mat; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false;
            z.Renderers.Add(r); z.BaseMats.Add(mat);
            return go.transform;
        }

        // reuses the prefab's pivot when it has one, otherwise makes it; either way it is placed from the tunables
        static Transform Pivot(Transform existing, Transform parent, Vector3 pos, string name)
        {
            var t = existing != null ? existing : new GameObject(name).transform;
            t.SetParent(parent, false); t.localPosition = pos; t.localRotation = Quaternion.identity; return t;
        }

        ZombieRig Build(string type)
        {
            var t = cfg.T(type); float H = (float)t.Height, W = (float)t.Width, hr = (float)t.HeadR, th = (float)t.Thickness, up = (float)cfg.HandsUp;
            float sv = look.VF("zombies", "scaleVar");
            var z = new ZombieRig { Type = type, Seed = (float)rnd.NextDouble() * 100f };
            // the per-type prefab is the swap point (ZombieRigRef); without one, a bare skeleton is made here
            var prefab = type == "sprinter" ? assets.sprinterPrefab : type == "brute" ? assets.brutePrefab : assets.climberPrefab;
            z.Go = prefab != null ? Object.Instantiate(prefab, root, false) : new GameObject();
            z.Go.name = "Zombie_" + type; z.Go.transform.SetParent(root, false); z.Root = z.Go.transform;
            var rr = z.Go.GetComponent<ZombieRigRef>(); if (rr == null) { rr = z.Go.AddComponent<ZombieRigRef>(); rr.armBaseOut = type == "brute" ? 26f : type == "sprinter" ? 10f : 17f; }
            z.Ref = rr; z.Limbs = rr.driveLimbs;
            if (!rr.procedural)
            {
                // authored model: use its bones and renderers as they are
                z.Body = rr.body; z.Neck = rr.neck; z.Head = rr.head; z.ArmL = rr.armL; z.ArmR = rr.armR; z.LegL = rr.legL; z.LegR = rr.legR;
                z.Limbs = rr.driveLimbs && z.Body && z.Neck && z.ArmL && z.ArmR && z.LegL && z.LegR; z.ArmBaseOut = rr.armBaseOut;
                foreach (var r in z.Go.GetComponentsInChildren<Renderer>(true)) { z.Renderers.Add(r); z.BaseMats.Add(r.sharedMaterial); }
                return z;
            }
            Color skin = skins[rnd.Next(skins.Length)], cl = type == "sprinter" ? sprCloth[rnd.Next(sprCloth.Length)] : type == "brute" ? bruteCloth[rnd.Next(bruteCloth.Length)] : cloth[rnd.Next(cloth.Length)];
            if (type == "climber") skin = rnd.NextDouble() < 0.5 ? look.ClimberHead : skin;
            Color pa = pants[rnd.Next(pants.Length)];
            float s = 1 + ((float)rnd.NextDouble() * 2 - 1) * sv;
            float torsoLen = H - 2 * hr - 0.75f; // legs take the lower 0.75 m of the hitbox height
            z.ShoulderY = -(2 * hr + 0.1f); z.HipY = -(2 * hr + torsoLen);
            z.Body = rr.body = Pivot(rr.body, z.Root, new Vector3(0, z.ShoulderY, 0), "Body");
            // torso: a tapered capsule, wider at the shoulders; brutes get a slab of a chest
            Part(z, z.Body, "capsule", new Vector3(0, -torsoLen / 2 + 0.05f, 0), new Vector3(W * 0.82f * s, torsoLen + 0.1f, th * s), Mat(cl), "Torso");
            if (type == "brute")
            {
                Part(z, z.Body, "box", new Vector3(0, -0.12f, -th * 0.18f), new Vector3(W * 1.05f, 0.16f, th * 0.75f), Mat(look.BruteBand), "Band");
                Part(z, z.Body, "sphere", new Vector3(-W * 0.42f, -0.05f, 0), new Vector3(0.32f, 0.3f, 0.36f), Mat(cl), "ShoulderL");
                Part(z, z.Body, "sphere", new Vector3(W * 0.42f, -0.05f, 0), new Vector3(0.32f, 0.3f, 0.36f), Mat(cl), "ShoulderR");
            }
            z.Neck = rr.neck = Pivot(rr.neck, z.Body, new Vector3(0, 0.05f, 0), "Neck");
            z.Head = rr.head = Pivot(rr.head, z.Neck, new Vector3(0, hr + 0.02f, 0), "Head");
            Part(z, z.Head, "sphere", Vector3.zero, new Vector3(2 * hr * 0.92f, 2 * hr * 1.06f, 2 * hr), Mat(skin), "Skull");
            Part(z, z.Head, "sphere", new Vector3(0, -hr * 0.45f, hr * 0.35f), new Vector3(hr * 1.2f, hr * 0.7f, hr * 1.1f), Mat(skin), "Jaw");
            if (type == "sprinter")
            {
                Part(z, z.Head, "eye", new Vector3(-hr * 0.34f, hr * 0.12f, hr * 0.86f), Vector3.one * hr * 0.32f, sprinterEyeMat, "EyeL");
                Part(z, z.Head, "eye", new Vector3(hr * 0.34f, hr * 0.12f, hr * 0.86f), Vector3.one * hr * 0.32f, sprinterEyeMat, "EyeR");
            }
            else
            {
                Part(z, z.Head, "eye", new Vector3(-hr * 0.36f, hr * 0.12f, hr * 0.8f), new Vector3(hr * 0.42f, hr * 0.36f, hr * 0.3f), eyeMat, "SocketL");
                Part(z, z.Head, "eye", new Vector3(hr * 0.36f, hr * 0.12f, hr * 0.8f), new Vector3(hr * 0.42f, hr * 0.36f, hr * 0.3f), eyeMat, "SocketR");
            }
            if (type != "sprinter" && rnd.NextDouble() < hairChance)
                Part(z, z.Head, "sphere", new Vector3(0, hr * 0.32f, -hr * 0.22f), new Vector3(hr * 1.95f, hr * 1.4f, hr * 1.9f), Mat(hair[rnd.Next(hair.Length)]), "Hair");
            // arms: pivot at the shoulder, reaching up past the head in a V (the from-above silhouette)
            float armOff = W / 2 - 0.07f, armLen = up + 0.5f + 2 * hr; float armT = type == "brute" ? 0.17f : type == "sprinter" ? 0.09f : 0.115f;
            z.ArmL = rr.armL = Pivot(rr.armL, z.Body, new Vector3(-armOff, -0.02f, 0), "ArmL"); z.ArmR = rr.armR = Pivot(rr.armR, z.Body, new Vector3(armOff, -0.02f, 0), "ArmR");
            foreach (var arm in new[] { z.ArmL, z.ArmR })
            {
                Part(z, arm, "limb", new Vector3(0, armLen * 0.25f, 0), new Vector3(armT * 1.15f, armLen * 0.52f, armT * 1.15f), Mat(cl), "Sleeve");
                Part(z, arm, "limb", new Vector3(0, armLen * 0.7f, 0), new Vector3(armT, armLen * 0.5f, armT), Mat(skin), "Forearm");
                Part(z, arm, "sphere", new Vector3(0, armLen * 0.98f, 0.02f), new Vector3(armT * 1.5f, armT * 1.9f, armT * 0.9f), Mat(skin), "Hand");
            }
            z.ArmBaseOut = rr.armBaseOut;
            float legLen = 0.8f, legT = type == "brute" ? 0.2f : 0.14f;
            z.LegL = rr.legL = Pivot(rr.legL, z.Body, new Vector3(-W * 0.2f, z.HipY - z.ShoulderY, 0), "LegL"); z.LegR = rr.legR = Pivot(rr.legR, z.Body, new Vector3(W * 0.2f, z.HipY - z.ShoulderY, 0), "LegR");
            foreach (var leg in new[] { z.LegL, z.LegR })
            {
                Part(z, leg, "limb", new Vector3(0, -legLen / 2, 0), new Vector3(legT, legLen, legT), Mat(pa), "Leg");
                Part(z, leg, "box", new Vector3(0, -legLen + 0.02f, 0.06f), new Vector3(legT * 1.1f, 0.08f, legT * 1.8f), Mat(look.EyeSocket), "Foot");
            }
            return z;
        }

        ZombieRig Get(string type)
        {
            if (pool.TryGetValue(type, out var st) && st.Count > 0) { var r = st.Pop(); r.Go.SetActive(true); return r; }
            return Build(type);
        }

        void Release(ZombieRig z)
        {
            SetFlash(z, false); z.Go.SetActive(false); z.Id = -1; z.WasFalling = false;
            if (!pool.TryGetValue(z.Type, out var st)) pool[z.Type] = st = new Stack<ZombieRig>();
            st.Push(z);
        }

        public void Prewarm(int climbers, int sprinters, int brutes)
        {
            var tmp = new List<ZombieRig>();
            for (int i = 0; i < climbers; i++) tmp.Add(Get("climber"));
            for (int i = 0; i < sprinters; i++) tmp.Add(Get("sprinter"));
            for (int i = 0; i < brutes; i++) tmp.Add(Get("brute"));
            foreach (var z in tmp) Release(z);
        }

        static void SetFlash(ZombieRig z, bool on)
        {
            if (z.Flashing == on) return; z.Flashing = on;
            for (int i = 0; i < z.Renderers.Count; i++) if (!on) z.Renderers[i].sharedMaterial = z.BaseMats[i];
        }

        public void Flash(int id, float until)
        {
            if (!live.TryGetValue(id, out var z)) return;
            z.FlashUntil = until;
            z.Flashing = true; foreach (var r in z.Renderers) r.sharedMaterial = flashMat;
        }

        public void Flinch(int id, float now) { if (live.TryGetValue(id, out var z)) { z.FlinchAt = now; if (z.Ref != null && z.Ref.animator != null) z.Ref.animator.SetTrigger(HitId); } }

        readonly int StateId = Animator.StringToHash("State"), HitId = Animator.StringToHash("Hit");
        void Anim(ZombieRig z, int state)
        {
            if (z.AnimState == state || z.Ref == null || z.Ref.animator == null) return;
            z.AnimState = state; z.Ref.animator.SetInteger(StateId, state);
        }

        public Transform RigRoot(int id) => live.TryGetValue(id, out var z) ? z.Root : null;

        /// <summary>Sync to the sim. vt = visual clock (frozen during hit-stop), rt = real clock (flash timing).</summary>
        public void Sync(Simulation sim, float vt, float rt, float dt, int markedId, bool showMark)
        {
            var seen = seenSet; seen.Clear();
            foreach (var s in sim.Zombies)
            {
                seen.Add(s.Id);
                if (!live.TryGetValue(s.Id, out var z)) { z = Get(s.Type); z.Id = s.Id; live[s.Id] = z; z.FallAge = 0; z.FlinchAt = -10; }
                Pose(z, s, vt, rt, dt);
            }
            gone.Clear();
            foreach (var kv in live) if (!seen.Contains(kv.Key)) gone.Add(kv.Key);
            foreach (var id in gone) { Release(live[id]); live.Remove(id); }

            var marked = showMark ? sim.Find(markedId) : null;
            ring.gameObject.SetActive(marked != null && marked.State == ZState.Climb);
            if (marked != null)
            {
                float p = 0.5f + 0.5f * Mathf.Sin(rt * Mathf.PI * 2 * 0.9f);
                ring.localPosition = new Vector3((float)marked.X, -(float)marked.Depth + 0.08f, (float)marked.Y);
                ring.localScale = Vector3.one * (0.9f + 0.18f * p);
                ringMat.SetColor("_BaseColor", look.WindowLit * (1.4f + 1.4f * p));
            }
        }

        void Pose(ZombieRig z, Zombie s, float vt, float rt, float dt)
        {
            if (z.Flashing && rt >= z.FlashUntil) SetFlash(z, false);
            var n = new Vector3((float)s.Nx, 0, (float)s.Ny); z.WallN = n;
            var basePos = new Vector3((float)s.X, -(float)s.Depth, (float)s.Y);
            // face the wall (local +z into the wall), body vertical
            var face = Quaternion.LookRotation(-n, Vector3.up);
            float ph = z.Seed; var tp = cfg.T(s.Type);
            float speedN = (float)(s.Speed / cfg.T("climber").Speed);
            float cyc = (float)(s.Depth / stride) * Mathf.PI * 2 + ph;
            float heavy = s.Type == "brute" ? 0.55f : 1f;
            float sway = Mathf.Sin(vt * 0.9f * heavy + ph) * (s.Type == "brute" ? 6f : 4f);
            float twitch = s.Type == "sprinter" ? Mathf.Sin(vt * 23f + ph) * look.VF("zombies", "sprinterTwitch") * 2.5f : 0f;
            float flinch = 0; float fa = (rt - z.FlinchAt) * 1000f / flinchMs; if (fa >= 0 && fa < 1) flinch = flinchDeg * (1 - fa) * (1 - fa) * Mathf.Sin(fa * Mathf.PI + 0.6f);

            if (s.State == ZState.Falling)
            {
                if (!z.WasFalling) { z.WasFalling = true; z.FallAge = 0; }
                z.FallAge += dt;
                float drift = Mathf.Min(1f, z.FallAge * 1.4f) * ((float)s.Drift + 0.25f);
                z.Root.localPosition = basePos + n * drift;
                // slapstick tumble: spin about the lateral axis away from the wall, plus a lazy yaw; arms flung up and out
                float spin = (float)s.Spin * (float)s.FallT * Mathf.Rad2Deg;
                z.Root.localRotation = face * Quaternion.Euler(-spin * 0.8f, spin * 0.35f, spin * 0.2f);
                Anim(z, 2); if (!z.Limbs) return;
                float fling = Mathf.Min(1f, z.FallAge * 6f);
                float flap = Mathf.Sin(vt * 14f + ph) * 12f;
                z.ArmL.localRotation = Quaternion.Euler(-30f * fling + flap, 0, z.ArmBaseOut + 55f * fling);
                z.ArmR.localRotation = Quaternion.Euler(-30f * fling - flap, 0, -(z.ArmBaseOut + 55f * fling));
                z.LegL.localRotation = Quaternion.Euler(-35f * fling + flap, 0, -18f * fling);
                z.LegR.localRotation = Quaternion.Euler(25f * fling - flap, 0, 18f * fling);
                z.Neck.localRotation = Quaternion.Euler(-40f * fling, 0, 0);
                z.Body.localRotation = Quaternion.identity;
                return;
            }
            z.WasFalling = false;
            if (s.State == ZState.Grab)
            {
                // hands over the rim: pulled up against the coping, arms reaching onto the roof, straining
                float strain = Mathf.Sin(rt * 11f + ph) * 3f, pull = (float)(s.GrabT / cfg.GrabDuration);
                z.Root.localPosition = basePos + Vector3.up * (0.12f * pull) + n * 0.05f;
                z.Root.localRotation = face * Quaternion.Euler(-6f, 0, strain * 0.5f);
                Anim(z, 1); if (!z.Limbs) return;
                z.ArmL.localRotation = Quaternion.Euler(34f + strain, 0, z.ArmBaseOut + 6f);
                z.ArmR.localRotation = Quaternion.Euler(34f - strain, 0, -z.ArmBaseOut - 6f);
                z.Neck.localRotation = Quaternion.Euler(-55f, 0, strain);
                z.Body.localRotation = Quaternion.Euler(flinch, 0, 0);
                z.LegL.localRotation = Quaternion.Euler(-12f + strain * 2, 0, 0); z.LegR.localRotation = Quaternion.Euler(10f - strain * 2, 0, 0);
                return;
            }
            // climbing: alternating reach driven by distance climbed, pendulum sway out of phase per climber
            float reach = Mathf.Sin(cyc) * 24f * Mathf.Clamp(speedN, 0.6f, 1.4f);
            z.Root.localPosition = basePos + Vector3.Cross(Vector3.up, n) * (Mathf.Sin(vt * 0.7f * heavy + ph * 1.7f) * 0.04f);
            z.Root.localRotation = face * Quaternion.Euler(-4f, 0, sway + twitch);
            Anim(z, 0); if (!z.Limbs) return;
            z.Body.localRotation = Quaternion.Euler(flinch, 0, -sway * 0.4f);
            z.ArmL.localRotation = Quaternion.Euler(8f + reach, 0, z.ArmBaseOut + Mathf.Max(0, reach) * 0.25f);
            z.ArmR.localRotation = Quaternion.Euler(8f - reach, 0, -z.ArmBaseOut - Mathf.Max(0, -reach) * 0.25f);
            z.LegL.localRotation = Quaternion.Euler(-reach * 0.9f + 6f, 0, -4f);
            z.LegR.localRotation = Quaternion.Euler(reach * 0.9f + 6f, 0, 4f);
            // faces turned up toward the player; the nearest look up hardest
            float lookUp = Mathf.Lerp(-58f, -28f, Mathf.Clamp01((float)s.Depth / 25f));
            z.Neck.localRotation = Quaternion.Euler(lookUp + flinch * 0.6f, Mathf.Sin(vt * 0.5f + ph) * 10f, twitch * 2f);
        }
    }
}
