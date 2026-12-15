// Straight-down pinhole camera shared by input, aim assist, UI and the tests. Z-up metres in, screen pixels out
// (origin top-left, y down, like CSS). Port of proto/lightwell-p1/src/camera.js. The Unity camera is set to match it exactly.
using System;

namespace Lightwell.Sim
{
    public struct ScreenPoint { public double X, Y, S; }
    public struct Ray3 { public double[] O, D; }

    public sealed class WellCamera
    {
        public readonly double W, H, CamZ, TanH, F, FovDeg;
        public readonly bool Landscape;
        public readonly double[] Right, Up;
        public readonly string ThumbWall;

        public WellCamera(double w, double h, Tunables cfg)
        {
            W = w; H = h; Landscape = w > h; CamZ = cfg.CamZ;
            double hx = cfg.SizeX / 2, hy = cfg.SizeY / 2, occ = 1 - 2 * cfg.CamMargin;
            Right = Landscape ? new double[] { 0, 1, 0 } : new double[] { 1, 0, 0 };
            Up = Landscape ? new double[] { -1, 0, 0 } : new double[] { 0, 1, 0 };
            double eU = Landscape ? hx : hy, eR = Landscape ? hy : hx, aspect = w / h;
            double halfV = Math.Max(eU / occ, eR / (occ * aspect));
            TanH = halfV / CamZ; F = (h / 2) / TanH;
            FovDeg = 2 * Math.Atan(TanH) * 180 / Math.PI;
            ThumbWall = Landscape ? "R" : "S";
        }

        public ScreenPoint Project(double x, double y, double z)
        {
            double vd = CamZ - z;
            return new ScreenPoint { X = W / 2 + F * (Right[0] * x + Right[1] * y) / vd, Y = H / 2 - F * (Up[0] * x + Up[1] * y) / vd, S = F / vd };
        }

        public Ray3 Ray(double sx, double sy)
        {
            double a = (sx - W / 2) / F, b = -(sy - H / 2) / F;
            double dx = Right[0] * a + Up[0] * b, dy = Right[1] * a + Up[1] * b, dz = -1;
            double n = Math.Sqrt(dx * dx + dy * dy + dz * dz);
            return new Ray3 { O = new double[] { 0, 0, CamZ }, D = new[] { dx / n, dy / n, dz / n } };
        }

        public double[] AtDepth(double sx, double sy, double vd)
        {
            double a = (sx - W / 2) / F * vd, b = -(sy - H / 2) / F * vd;
            return new[] { Right[0] * a + Up[0] * b, Right[1] * a + Up[1] * b, CamZ - vd };
        }

        /// <summary>Which screen edge a wall sits on: top, bottom, left or right.</summary>
        public string EdgeOf(string wall)
        {
            double vx = 0, vy = 0;
            switch (wall) { case "N": vy = 1; break; case "S": vy = -1; break; case "L": vx = -1; break; default: vx = 1; break; }
            double sx = Right[0] * vx + Right[1] * vy, sy = Up[0] * vx + Up[1] * vy;
            return Math.Abs(sx) > Math.Abs(sy) ? (sx > 0 ? "right" : "left") : (sy > 0 ? "top" : "bottom");
        }
    }

    public static class Aim
    {
        /// <summary>Aim assist: picks a target only; distances in screen pixels. Port of aim.js.</summary>
        public static Assist PickAssist(System.Collections.Generic.List<Zombie> zombies, WellCamera cam, double px, double py, GunCfg gun, Tunables cfg)
        {
            Assist bestHead = null, best = null; double bestHeadD = 0, bestD = 0, bestHeadDepth = 0, bestDepth = 0;
            foreach (var z in zombies)
            {
                if (!z.Alive) continue;
                var t = cfg.T(z.Type); double hr = t.HeadR;
                var hc = new[] { z.X, z.Y, -(z.Depth + hr) }; var hp = cam.Project(hc[0], hc[1], hc[2]);
                double dh = Math.Max(0, Hyp(px - hp.X, py - hp.Y) - hr * hp.S);
                if (dh <= gun.AssistHeadPx && (bestHead == null || dh < bestHeadD || (dh == bestHeadD && z.Depth < bestHeadDepth)))
                { bestHead = new Assist { Zombie = z, Part = "head", Point = hc }; bestHeadD = dh; bestHeadDepth = z.Depth; }
                if (dh <= gun.AssistPx && (best == null || dh < bestD || (dh == bestD && z.Depth < bestDepth)))
                { best = new Assist { Zombie = z, Part = "head", Point = hc }; bestD = dh; bestDepth = z.Depth; }
                var top = new[] { z.X, z.Y, -(z.Depth - cfg.HandsUp) }; var bot = new[] { z.X, z.Y, -(z.Depth + t.Height) };
                var a = cam.Project(top[0], top[1], top[2]); var b = cam.Project(bot[0], bot[1], bot[2]);
                double vx = b.X - a.X, vy = b.Y - a.Y, L2 = vx * vx + vy * vy;
                double u = L2 > 1e-9 ? ((px - a.X) * vx + (py - a.Y) * vy) / L2 : 0; u = Math.Min(1, Math.Max(0, u));
                double db = Math.Max(0, Hyp(px - (a.X + vx * u), py - (a.Y + vy * u)) - t.Width / 2 * ((a.S + b.S) / 2));
                if (db <= gun.AssistPx)
                {
                    var pt = new[] { top[0], top[1], top[2] + (bot[2] - top[2]) * u };
                    if (best == null || db < bestD || (db == bestD && z.Depth < bestDepth)) { best = new Assist { Zombie = z, Part = "body", Point = pt }; bestD = db; bestDepth = z.Depth; }
                }
            }
            return bestHead ?? best;
        }

        static double Hyp(double a, double b) => Math.Sqrt(a * a + b * b);
    }
}
