// #test flag only: mirrors run state to window.__lightwell (WebGL) so the browser smoke test can read it.
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Lightwell.Game
{
    public static class TestHooks
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void LW_Report(string json);
#else
        static void LW_Report(string json) { }
#endif

        public static void Report(LightwellGame g, List<float> frameTimes)
        {
            if (g.FrameIndex % 5 != 0) return;
            var ft = new List<float>(frameTimes); ft.Sort();
            float P(float q) => ft.Count == 0 ? 0 : ft[Mathf.Clamp((int)(q * (ft.Count - 1)), 0, ft.Count - 1)];
            var m = g.MarkedHeadCss(); var s = g.Sim;
            string F(double v) => v.ToString("0.###", CultureInfo.InvariantCulture);
            LW_Report("{\"state\":\"" + g.State + "\",\"frame\":" + g.FrameIndex + ",\"shots\":" + g.ShotsFired + ",\"lastShotFrame\":" + g.LastShotFrame +
                      ",\"lastMuzzleFrame\":" + g.LastMuzzleFrame + ",\"score\":" + s.Score + ",\"lives\":" + s.Lives + ",\"alive\":" + s.Alive() +
                      ",\"bestChain\":" + s.BestChain + ",\"simTime\":" + F(s.Time) + ",\"markedX\":" + F(m.x) + ",\"markedY\":" + F(m.y) +
                      ",\"cssW\":" + F(g.Cam.W) + ",\"cssH\":" + F(g.Cam.H) + ",\"screenW\":" + Screen.width + ",\"screenH\":" + Screen.height +
                      ",\"audioClips\":" + g.Audio.ClipCount + ",\"audioStarted\":" + (g.Audio.Started ? "true" : "false") +
                      ",\"p50\":" + F(P(0.5f)) + ",\"p95\":" + F(P(0.95f)) + ",\"p99\":" + F(P(0.99f)) + ",\"samples\":" + ft.Count + "}");
        }
    }
}
