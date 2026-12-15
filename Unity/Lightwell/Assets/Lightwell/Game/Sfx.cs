// Every sound is synthesised in code with AudioClip.Create (recipes from prototype-request.md, "Audio").
// No samples. A static gain layer (music, sfx) stands in for an AudioMixer, which needs editor UI to author.
using System.Collections.Generic;
using UnityEngine;

namespace Lightwell.Game
{
    public sealed class Sfx
    {
        const int SR = 44100;
        readonly List<AudioSource> voices = new List<AudioSource>(); int next;
        readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        readonly List<(double at, float pan, float vol)> thuds = new List<(double, float, float)>();
        AudioSource bed, heart, rise; readonly System.Random rnd = new System.Random(9);
        public float SfxVol = 1f, MusicVol = 1f; public bool Muted; public bool Started;
        public int ClipCount => clips.Count;

        public Sfx(Transform parent, int maxVoices)
        {
            var go = new GameObject("Audio"); go.transform.SetParent(parent, false);
            for (int i = 0; i < maxVoices; i++) { var a = go.AddComponent<AudioSource>(); a.playOnAwake = false; a.spatialBlend = 0; voices.Add(a); }
            bed = go.AddComponent<AudioSource>(); bed.loop = true; bed.playOnAwake = false;
            heart = go.AddComponent<AudioSource>(); heart.loop = true; heart.playOnAwake = false;
            rise = go.AddComponent<AudioSource>(); rise.loop = false; rise.playOnAwake = false;
            Synth();
            bed.clip = clips["bed"]; heart.clip = clips["heart"]; rise.clip = clips["rise"];
        }

        public AudioClip Clip(string name) => clips[name];

        // ------------------------------------------------------------------ playback
        public void Play(string name, float vol = 1f, float pitch = 1f, float pan = 0f)
        {
            if (!Started || Muted || !clips.TryGetValue(name, out var c)) return;
            var v = voices[next]; next = (next + 1) % voices.Count; // oldest voice is stolen
            v.Stop(); v.clip = c; v.volume = Mathf.Clamp01(vol * SfxVol); v.pitch = pitch; v.panStereo = Mathf.Clamp(pan, -1, 1); v.Play();
        }

        /// <summary>Unlocks audio on the first tap (the browser only allows audio after a user gesture).</summary>
        public void Begin()
        {
            if (Started) return; Started = true; ApplyBed();
        }

        public void ApplyBed()
        {
            if (!Started) return;
            bed.volume = Muted ? 0 : 0.55f * MusicVol;
            if (!bed.isPlaying) bed.Play();
        }

        public void SetPaused(bool p) { AudioListener.pause = p; }

        public void Thud(double delay, float pan, float vol) { thuds.Add((Time.realtimeSinceStartupAsDouble + delay, pan, vol)); }
        public void ClearThuds() { thuds.Clear(); }

        public void Grab(bool any, float progress)
        {
            if (!Started || Muted) { if (heart.isPlaying) heart.Stop(); return; }
            if (any && !heart.isPlaying) { heart.volume = 0.9f * SfxVol; heart.Play(); }
            if (!any && heart.isPlaying) heart.Stop();
        }

        public void GrabStart() { if (!Started || Muted) return; rise.volume = 0.5f * SfxVol; rise.Stop(); rise.Play(); }

        public void Update()
        {
            double now = Time.realtimeSinceStartupAsDouble;
            for (int i = thuds.Count - 1; i >= 0; i--)
                if (now >= thuds[i].at) { var t = thuds[i]; thuds.RemoveAt(i); Play("thud", t.vol, 0.92f + 0.16f * (float)rnd.NextDouble(), t.pan); }
        }

        // ------------------------------------------------------------------ synthesis
        static float[] Buf(float seconds) => new float[Mathf.CeilToInt(seconds * SR)];
        float Noise() => (float)(rnd.NextDouble() * 2 - 1);

        sealed class Biquad
        {
            float b0, b1, b2, a1, a2, x1, x2, y1, y2;
            public static Biquad Make(string type, float f, float q)
            {
                var b = new Biquad(); b.Set(type, f, q); return b;
            }
            public void Set(string type, float f, float q)
            {
                float w = 2 * Mathf.PI * Mathf.Clamp(f, 10, SR * 0.45f) / SR, cs = Mathf.Cos(w), sn = Mathf.Sin(w), al = sn / (2 * q), a0;
                switch (type)
                {
                    case "lp": b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
                    case "hp": b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
                    default: b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break; // band-pass (0 dB peak)
                }
                b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
            }
            public float Run(float x) { float y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
        }

        static void Edges(float[] b, float fadeMs = 5f)
        {
            int n = Mathf.Min(b.Length / 2, (int)(fadeMs / 1000f * SR));
            for (int i = 0; i < n; i++) { float k = (float)i / n; b[i] *= k; b[b.Length - 1 - i] *= k; }
        }

        static void Normalize(float[] b, float peak)
        {
            float m = 1e-6f; foreach (var v in b) m = Mathf.Max(m, Mathf.Abs(v));
            float k = peak / m; for (int i = 0; i < b.Length; i++) b[i] *= k;
        }

        void Add(string name, float[] b, bool edges = true)
        {
            if (edges) Edges(b);
            var c = AudioClip.Create(name, b.Length, 1, SR, false); c.SetData(b, 0); clips[name] = c;
        }

        void Synth()
        {
            // gunshot: band-passed noise crack + falling sine thump + low-passed well tail
            {
                var b = Buf(0.32f); var bp = Biquad.Make("bp", 1800, 0.8f); var lp = Biquad.Make("lp", 600, 0.7f); float ph = 0;
                for (int i = 0; i < b.Length; i++)
                {
                    float t = (float)i / SR; float att = Mathf.Min(1, t / 0.001f);
                    float crack = bp.Run(Noise()) * 2.4f * att * Mathf.Exp(-t / 0.03f);
                    float f = Mathf.Lerp(110, 45, Mathf.Clamp01(t / 0.08f)); ph += 2 * Mathf.PI * f / SR;
                    float thump = Mathf.Sin(ph) * 0.9f * Mathf.Exp(-t / 0.05f) * att;
                    float tail = lp.Run(Noise()) * 0.28f * Mathf.Exp(-t / 0.12f);
                    b[i] = crack + thump + tail;
                }
                Normalize(b, 0.95f); Add("gun", b);
            }
            { var b = Buf(0.03f); for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float p = (t * 1600) % 1f; b[i] = (4 * Mathf.Abs(p - 0.5f) - 1) * 0.6f * (1 - t / 0.03f); } Add("tick", b); }
            {
                var b = Buf(0.06f);
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float sq = Mathf.Sign(Mathf.Sin(2 * Mathf.PI * 2600 * t)) * (t < 0.035f ? 0.35f * (1 - t / 0.035f) : 0); b[i] = sq + Mathf.Sin(2 * Mathf.PI * 3900 * t) * 0.5f * Mathf.Exp(-t / 0.025f); }
                Add("head", b);
            }
            { var b = Buf(0.09f); float ph = 0; for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; ph += 2 * Mathf.PI * Mathf.Lerp(180, 90, Mathf.Clamp01(t / 0.07f)) / SR; b[i] = Mathf.Sin(ph) * 0.9f * Mathf.Exp(-t / 0.04f); } Add("kill", b); }
            // chain links: rising pentatonic, so a long chain is literally a little melody
            float[] notes = { 523.25f, 587.33f, 659.25f, 783.99f, 880f, 1046.5f };
            for (int n = 0; n < 12; n++)
            {
                float f = notes[n % 6] * (n >= 6 ? 2 : 1); var b = Buf(0.22f);
                for (int i = 0; i < b.Length; i++)
                {
                    float t = (float)i / SR, env = Mathf.Min(1, t / 0.004f) * Mathf.Exp(-t / 0.09f);
                    float p = (t * f) % 1f; b[i] = (Mathf.Sin(2 * Mathf.PI * f * t) * 0.6f + (4 * Mathf.Abs(p - 0.5f) - 1) * 0.25f + Mathf.Sin(4 * Mathf.PI * f * t) * 0.08f) * env;
                }
                Add("link" + n, b);
            }
            {
                var b = Buf(1.2f); var bp = Biquad.Make("bp", 1200, 1.4f);
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; if (i % 64 == 0) bp.Set("bp", Mathf.Lerp(1200, 300, t / 1.2f), 1.4f); b[i] = bp.Run(Noise()) * 1.6f * Mathf.Sin(Mathf.PI * Mathf.Min(1, t / 1.2f)) * (1 - t / 1.2f); }
                Normalize(b, 0.5f); Add("whoosh", b);
            }
            {
                var b = Buf(0.5f); var lp = Biquad.Make("lp", 180, 0.7f); float ph = 0;
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; ph += 2 * Mathf.PI * Mathf.Lerp(70, 40, Mathf.Clamp01(t / 0.2f)) / SR; b[i] = Mathf.Sin(ph) * Mathf.Exp(-t / 0.12f) + lp.Run(Noise()) * 0.8f * Mathf.Exp(-t / 0.08f); }
                Normalize(b, 0.8f); Add("thud", b);
            }
            for (int g = 0; g < 3; g++)
            {
                float f0 = 95 + g * 20, len = 1.1f + g * 0.25f; var b = Buf(len); var f1 = Biquad.Make("bp", 500, 3f); var f2 = Biquad.Make("bp", 1100, 4f); float ph = 0;
                for (int i = 0; i < b.Length; i++)
                {
                    float t = (float)i / SR; float f = f0 * (1 + 0.04f * Mathf.Sin(2 * Mathf.PI * 5.5f * t)) * (1 - 0.12f * t / len); ph += f / SR;
                    float saw = 2 * (ph % 1f) - 1; float env = Mathf.Sin(Mathf.PI * Mathf.Clamp01(t / len)); env *= env;
                    b[i] = (f1.Run(saw) * 1.2f + f2.Run(saw) * 0.7f) * env;
                }
                Normalize(b, 0.6f); Add("groan" + g, b);
            }
            { var b = Buf(0.4f); for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float m = Mathf.Sin(2 * Mathf.PI * 37 * t) * 6f; b[i] = Mathf.Sin(2 * Mathf.PI * 900 * t + m) * 0.45f * Mathf.Sin(Mathf.PI * t / 0.4f); } Add("screech", b); }
            {
                var b = Buf(0.8f); // two 55 Hz thumps per 0.8 s, loopable
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float a = t < 0.16f ? Mathf.Exp(-t / 0.05f) : t >= 0.22f && t < 0.4f ? 0.75f * Mathf.Exp(-(t - 0.22f) / 0.05f) : 0; b[i] = Mathf.Sin(2 * Mathf.PI * 55 * t) * a * 0.95f; }
                Add("heart", b, false);
            }
            { var b = Buf(1.0f); float ph = 0; for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; ph += 2 * Mathf.PI * Mathf.Lerp(300, 600, t) / SR; b[i] = Mathf.Sin(ph) * 0.35f * Mathf.Min(1, t / 0.05f); } Add("rise", b); }
            {
                var b = Buf(0.8f); var hp = Biquad.Make("hp", 3000, 0.7f);
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float a = (t < 0.008f || (t >= 0.75f && t < 0.758f)) ? 1 : 0; b[i] = hp.Run(Noise()) * a * 0.8f; }
                Add("reload", b);
            }
            { var b = Buf(0.03f); var hp = Biquad.Make("hp", 2500, 0.7f); for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; b[i] = hp.Run(Noise()) * Mathf.Exp(-t / 0.004f) * 0.7f; } Add("dry", b); }
            { var b = Buf(0.03f); var bp = Biquad.Make("bp", 2200, 1.2f); for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; b[i] = bp.Run(Noise()) * Mathf.Exp(-t / 0.006f) * 1.5f; } Add("click", b); }
            {
                var b = Buf(1.6f); var lp = Biquad.Make("lp", 220, 0.7f); float ph = 0; // a low boom, then the sound bends down
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; ph += 2 * Mathf.PI * Mathf.Lerp(62, 24, Mathf.Clamp01(t / 1.4f)) / SR; b[i] = Mathf.Sin(ph) * Mathf.Exp(-t / 0.6f) + lp.Run(Noise()) * Mathf.Exp(-t / 0.25f) * 1.4f; }
                Normalize(b, 0.9f); Add("lifeLost", b);
            }
            {
                var b = Buf(0.6f); float[] tri = { 523.25f, 659.25f, 783.99f }; // milestone sting: a major triad, ascending
                for (int i = 0; i < b.Length; i++) { float t = (float)i / SR; float s = 0; for (int k = 0; k < 3; k++) { float tt = t - k * 0.1f; if (tt > 0) s += Mathf.Sin(2 * Mathf.PI * tri[k] * tt) * Mathf.Exp(-tt / 0.18f); } b[i] = s * 0.35f; }
                Add("sting", b);
            }
            {
                // ambient bed: wind down a concrete shaft (low-passed noise, slow swell) + a 55 Hz city drone; 8 s seamless loop
                float len = 8f; var b = Buf(len); var lp = Biquad.Make("lp", 300, 0.6f); var lp2 = Biquad.Make("lp", 120, 0.7f);
                int n = b.Length; var w = new float[n + SR];
                for (int i = 0; i < w.Length; i++) w[i] = lp2.Run(lp.Run(Noise()));
                for (int i = 0; i < n; i++)
                {
                    float t = (float)i / SR; float x = w[i + SR / 2];
                    if (i < SR / 2) { float k = (float)i / (SR / 2); x = x * k + w[i + SR / 2 + n] * (1 - k); }
                    float swell = 0.6f + 0.4f * Mathf.Sin(2 * Mathf.PI * t / len * 2) * Mathf.Sin(2 * Mathf.PI * t / len + 1);
                    b[i] = x * 3.2f * swell + Mathf.Sin(2 * Mathf.PI * 55 * t) * 0.05f + Mathf.Sin(2 * Mathf.PI * 82.5f * t) * 0.015f;
                }
                Normalize(b, 0.32f); Add("bed", b, false);
            }
        }
    }
}
