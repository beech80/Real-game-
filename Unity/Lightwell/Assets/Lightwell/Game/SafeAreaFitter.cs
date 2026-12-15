// Keeps the HUD and menus inside Screen.safeArea (notches, rounded corners). Scrims stay full-bleed outside it.
using UnityEngine;

namespace Lightwell.Game
{
    [RequireComponent(typeof(RectTransform))]
    public class SafeAreaFitter : MonoBehaviour
    {
        Rect applied; Vector2Int size;

        void OnEnable() { Apply(Screen.safeArea); }

        void Update()
        {
            if (Screen.safeArea != applied || size.x != Screen.width || size.y != Screen.height) Apply(Screen.safeArea);
        }

        /// <summary>Fits this rect to the given screen-pixel rect (public so a check can feed it an inset).</summary>
        public void Apply(Rect r)
        {
            applied = r; size = new Vector2Int(Screen.width, Screen.height);
            if (Screen.width <= 0 || Screen.height <= 0) return;
            var rt = (RectTransform)transform;
            rt.anchorMin = new Vector2(r.xMin / Screen.width, r.yMin / Screen.height);
            rt.anchorMax = new Vector2(r.xMax / Screen.width, r.yMax / Screen.height);
            rt.offsetMin = rt.offsetMax = Vector2.zero;
        }
    }
}
