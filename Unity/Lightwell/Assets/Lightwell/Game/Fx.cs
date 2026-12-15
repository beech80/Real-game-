// VFX, all built in code with the built-in ParticleSystem and LineRenderer, pooled (one system per effect, Emit()).
// Ash dust and sparks on hits (never red, never blood), embers rising out of the glow, motes in the headlamp,
// muzzle flash and tracers. Colours come from the palette.
using System.Collections.Generic;
using UnityEngine;

namespace Lightwell.Game
{
    public sealed class Fx
    {
        readonly Look look; readonly GameAssets assets; readonly Transform root;
        public ParticleSystem Dust, Sparks, Embers, Motes;
        readonly List<(LineRenderer lr, float t0, float life)> tracers = new List<(LineRenderer, float, float)>();
        int tracerNext; Transform muzzle; Material muzzleMat; Light muzzleLight; float muzzleUntil, muzzleI;
        readonly float sparkI, tracerI, tracerW; readonly Color tracerCol, muzzleCol;
        public Vector3 GunPoint;

        public Fx(Look look, GameAssets assets, Transform parent)
        {
            this.look = look; this.assets = assets;
            root = new GameObject("Fx").transform; root.SetParent(parent, false);
            sparkI = look.VF("fx", "sparkIntensity"); tracerI = look.VF("fx", "tracerIntensity"); tracerW = look.VF("fx", "tracerWidth");
            tracerCol = look.Tracer; muzzleCol = look.Muzzle; muzzleI = look.VF("fx", "muzzleIntensity");

            Dust = System("AshDust", assets.alphaBlend, 900, false);
            Sparks = System("Sparks", assets.additive, 300, true, look.VF("fx", "sparkIntensity"));
            Embers = System("Embers", assets.additive, (int)look.VF("fx", "embers"), true, look.VF("fx", "emberIntensity") * 1.5f);
            Motes = System("Motes", assets.alphaBlend, (int)look.VF("fx", "motes"), false);
            var sol = Dust.sizeOverLifetime; sol.enabled = true; sol.size = new ParticleSystem.MinMaxCurve(1f, new AnimationCurve(new Keyframe(0, 0.6f), new Keyframe(0.25f, 1f), new Keyframe(1, 0.15f)));
            var col = Dust.colorOverLifetime; col.enabled = true; col.color = Fade(0.0f, 0.12f, 0.55f);
            var sSol = Sparks.sizeOverLifetime; sSol.enabled = true; sSol.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0, 1, 1, 0));
            var sr = Sparks.GetComponent<ParticleSystemRenderer>(); sr.renderMode = ParticleSystemRenderMode.Stretch; sr.velocityScale = 0.04f; sr.lengthScale = 1.2f;

            // embers: a slow column rising out of the glow; tells the player where the heat is
            {
                var m = Embers.main; m.loop = true; m.startLifetime = new ParticleSystem.MinMaxCurve(5f, 9f); m.startSpeed = new ParticleSystem.MinMaxCurve(1.5f, 3.5f);
                m.startSize = new ParticleSystem.MinMaxCurve(0.05f, 0.14f); m.startColor = new ParticleSystem.MinMaxGradient(look.GlowCore, look.Glow);
                var em = Embers.emission; em.enabled = true; em.rateOverTime = 34f;
                var sh = Embers.shape; sh.enabled = true; sh.shapeType = ParticleSystemShapeType.Box; sh.scale = new Vector3(5.6f, 2f, 13f);
                sh.rotation = Vector3.zero; Embers.transform.localPosition = new Vector3(0, -50f, 0); Embers.transform.localRotation = Quaternion.Euler(-90, 0, 0);
                var no = Embers.noise; no.enabled = true; no.strength = 0.6f; no.frequency = 0.25f; no.scrollSpeed = 0.2f;
                var c = Embers.colorOverLifetime; c.enabled = true; c.color = Fade(0.1f, 0.2f, 1f);
                Embers.Play();
            }
            // motes: barely-visible ash drifting through the headlamp near the top
            {
                var m = Motes.main; m.loop = true; m.startLifetime = new ParticleSystem.MinMaxCurve(6f, 11f); m.startSpeed = new ParticleSystem.MinMaxCurve(0.05f, 0.25f);
                m.startSize = new ParticleSystem.MinMaxCurve(0.025f, 0.06f); var mc = look.Dust; mc.a = 0.55f; m.startColor = mc;
                var em = Motes.emission; em.enabled = true; em.rateOverTime = 22f;
                var sh = Motes.shape; sh.enabled = true; sh.shapeType = ParticleSystemShapeType.Box; sh.scale = new Vector3(6f, 13f, 16f);
                Motes.transform.localPosition = new Vector3(0, -8f, 0);
                var no = Motes.noise; no.enabled = true; no.strength = 0.15f; no.frequency = 0.3f;
                var c = Motes.colorOverLifetime; c.enabled = true; c.color = Fade(0.2f, 0.3f, 1f);
                Motes.Simulate(8f, true, true); Motes.Play();
            }

            // tracers
            var tm = new Material(assets.additive); tm.SetTexture("_BaseMap", assets.softDot); tm.SetColor("_BaseColor", new Color(tracerI, tracerI, tracerI, 1f));
            for (int i = 0; i < 8; i++)
            {
                var go = new GameObject("Tracer" + i); go.transform.SetParent(root, false);
                var lr = go.AddComponent<LineRenderer>(); lr.sharedMaterial = tm; lr.positionCount = 2; lr.useWorldSpace = true; lr.enabled = false;
                lr.numCapVertices = 2; lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; lr.textureMode = LineTextureMode.Stretch;
                tracers.Add((lr, -10f, 0.045f));
            }
            // muzzle
            muzzleMat = new Material(assets.additive); muzzleMat.SetTexture("_BaseMap", assets.star); muzzleMat.SetColor("_BaseColor", muzzleCol * muzzleI);
            var q = new MeshGen.Builder(); q.Quad(new Vector3(-0.5f, -0.5f, 0), new Vector3(0.5f, -0.5f, 0), new Vector3(0.5f, 0.5f, 0), new Vector3(-0.5f, 0.5f, 0), Vector3.back, Vector2.zero, Vector2.one);
            var mg = new GameObject("Muzzle"); mg.transform.SetParent(root, false); mg.AddComponent<MeshFilter>().sharedMesh = q.ToMesh("muzzle");
            var mr = mg.AddComponent<MeshRenderer>(); mr.sharedMaterial = muzzleMat; mr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; muzzle = mg.transform; mg.SetActive(false);
            muzzleLight = new GameObject("MuzzleLight").AddComponent<Light>(); muzzleLight.transform.SetParent(root, false);
            muzzleLight.type = LightType.Point; muzzleLight.color = muzzleCol; muzzleLight.range = 14f; muzzleLight.intensity = 0; muzzleLight.shadows = LightShadows.None;
        }

        static Gradient Fade(float a0, float inT, float outT)
        {
            var g = new Gradient();
            g.SetKeys(new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) },
                new[] { new GradientAlphaKey(a0, 0), new GradientAlphaKey(1, inT), new GradientAlphaKey(1, Mathf.Max(inT, outT * 0.6f)), new GradientAlphaKey(0, 1) });
            return g;
        }

        ParticleSystem System(string name, Material template, int max, bool additive, float intensity = 1f)
        {
            var go = new GameObject(name); go.transform.SetParent(root, false);
            var ps = go.AddComponent<ParticleSystem>(); ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var m = ps.main; m.playOnAwake = false; m.loop = false; m.maxParticles = max; m.simulationSpace = ParticleSystemSimulationSpace.World; m.startSpeed = 0; m.duration = 1f;
            var em = ps.emission; em.enabled = false; var sh = ps.shape; sh.enabled = false;
            var r = go.GetComponent<ParticleSystemRenderer>(); var mat = new Material(template); mat.SetTexture("_BaseMap", assets.softDot); mat.SetColor("_BaseColor", new Color(intensity, intensity, intensity, 1f));
            r.sharedMaterial = mat; r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; r.receiveShadows = false; r.sortingFudge = additive ? -10 : 0;
            return ps;
        }

        /// <summary>Ash burst on a hit or kill: puffs out from the wall, then drifts down the well.</summary>
        public void Burst(Vector3 p, int count, Vector3 wallN, bool kill)
        {
            var ep = new ParticleSystem.EmitParams(); var dust = look.Dust;
            for (int i = 0; i < count; i++)
            {
                var r = Random.insideUnitSphere; var v = (wallN * 1.6f + r * 1.6f + Vector3.up * 0.6f) * (kill ? 1.25f : 0.9f);
                ep.position = p + r * 0.08f; ep.velocity = v; ep.startLifetime = (float)(0.45f + Random.value * 0.35f) * (kill ? 1.2f : 1f);
                ep.startSize = (kill ? 0.16f : 0.11f) + Random.value * 0.12f; var c = dust * (0.75f + 0.25f * Random.value); c.a = 0.85f; ep.startColor = c;
                Dust.Emit(ep, 1);
            }
            int ns = kill ? (int)look.VF("fx", "sparksKill") : (int)look.VF("fx", "sparksHit");
            for (int i = 0; i < ns; i++)
            {
                var r = Random.onUnitSphere; var v = (wallN * 2.5f + r * 4.5f + Vector3.up * 1.5f);
                ep.position = p; ep.velocity = v; ep.startLifetime = look.VF("fx", "sparkLife") * (0.6f + 0.6f * Random.value);
                ep.startSize = 0.035f + Random.value * 0.03f; ep.startColor = look.Tracer; Sparks.Emit(ep, 1);
            }
        }

        public void Tracer(Vector3 from, Vector3 to, float now, float lifeSec)
        {
            var t = tracers[tracerNext]; tracerNext = (tracerNext + 1) % tracers.Count;
            t.lr.SetPosition(0, from); t.lr.SetPosition(1, to); t.lr.enabled = true;
            tracers[(tracerNext + tracers.Count - 1) % tracers.Count] = (t.lr, now, Mathf.Max(lifeSec, 0.06f));
        }

        public void MuzzleFlash(Vector3 at, Quaternion facing, float now)
        {
            muzzle.gameObject.SetActive(true); muzzle.position = at; muzzle.rotation = facing * Quaternion.Euler(0, 0, Random.value * 360f);
            muzzle.localScale = Vector3.one * look.VF("fx", "muzzleScale") * (0.85f + 0.3f * Random.value);
            muzzleUntil = now + 0.07f; muzzleLight.transform.position = at + Vector3.down * 1.5f; muzzleLight.intensity = look.VF("fx", "muzzleLight") * 6f;
        }

        public void Update(float now)
        {
            for (int i = 0; i < tracers.Count; i++)
            {
                var t = tracers[i]; if (!t.lr.enabled) continue;
                float k = (now - t.t0) / t.life;
                if (k >= 1) { t.lr.enabled = false; continue; }
                var c = tracerCol; c.a = 1 - k; t.lr.startColor = c * 0.35f; t.lr.endColor = c;
                t.lr.startWidth = tracerW * 0.6f; t.lr.endWidth = tracerW * (1.4f - k);
            }
            if (muzzle.gameObject.activeSelf && now >= muzzleUntil) { muzzle.gameObject.SetActive(false); }
            muzzleLight.intensity = Mathf.MoveTowards(muzzleLight.intensity, 0, Time.unscaledDeltaTime * 200f);
        }
    }
}
