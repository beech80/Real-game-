// The feel floor's easing helpers (OutCubic, OutBack, OutElastic). Pure functions, no state.
using UnityEngine;

namespace Lightwell.Game
{
    public static class Ease
    {
        public static float OutCubic(float t) { t = Mathf.Clamp01(t); float u = 1 - t; return 1 - u * u * u; }
        public static float OutBack(float t) { t = Mathf.Clamp01(t); const float c1 = 1.70158f, c3 = c1 + 1; float u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; }
        public static float OutElastic(float t)
        {
            t = Mathf.Clamp01(t); if (t == 0 || t == 1) return t;
            return Mathf.Pow(2, -10 * t) * Mathf.Sin((t * 10 - 0.75f) * (2 * Mathf.PI / 3)) + 1;
        }
    }
}
