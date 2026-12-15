// The art bible as data. Every colour in the build traces to the "look" and "visual" blocks of the tunables JSON
// (knowledge/zombie-shooter/vision/art-direction.md). Style: "Warm rot from below, cold small light from above."
using Lightwell.Sim;
using UnityEngine;

namespace Lightwell.Game
{
    public sealed class Look
    {
        public readonly JsonNode L, V;
        public Look(JsonNode root) { L = root["look"]; V = root["visual"]; }

        public static Color Hex(string hex) { ColorUtility.TryParseHtmlString(hex, out var c); return c; }
        public Color C(string key) => Hex(L[key].S);
        public Color VC(string block, string key) => Hex(V[block][key].S);
        public float VF(string block, string key) => V[block][key].F;
        public Color[] VList(string block, string key)
        {
            var a = V[block][key].Strings(); var o = new Color[a.Length];
            for (int i = 0; i < a.Length; i++) o[i] = Hex(a[i]);
            return o;
        }

        // Named roles (palette table in art-direction.md)
        public Color Wall => C("wall");
        public Color WindowLit => C("windowLit");
        public Color WindowDark => C("windowDark");
        public Color WindowTv => C("windowTv");
        public Color Fog => C("fog");
        public Color Glow => C("glow");
        public Color GlowCore => VC("abyss", "core");
        public Color ClimberBody => C("climberBody");
        public Color ClimberHead => C("climberHead");
        public Color EyeSocket => C("eyeSocket");
        public Color SprinterBody => C("sprinterBody");
        public Color SprinterEyes => C("sprinterEyes");
        public Color BruteBody => C("bruteBody");
        public Color BruteBand => C("bruteBand");
        public Color Headlamp => C("headlamp");
        public Color HemiSky => C("hemiSky");
        public Color HemiGround => C("hemiGround");
        public Color Muzzle => C("muzzle");
        public Color Tracer => C("tracer");
        public Color Dust => C("dust");
        public Color Danger => C("danger");
        public Color UiText => Hex("#FFFFFF");
        public Color UiOutline => WindowDark;          // "#FFFFFF with a #1A1820 2 px outline"
        public Color CardPanel => WindowDark;          // summary card panel #1A1820 at 85%
        public Color CardText => Hex("#F4EEE2");
        public Color Reward => WindowLit;              // gold/amber is reward
    }
}
