// Pure feel/gun logic: fire-rate cap + tap buffer + magazine, hit-stop limiter, trauma, thud limiter. Port of feel.js.
using System;
using System.Collections.Generic;

namespace Lightwell.Sim
{
    public struct GunOut
    {
        public bool Fired, Queued, Dropped, Dry, Reload, Reloaded; public string Kind; public double X, Y, Spread;
    }

    public sealed class Gun
    {
        readonly GunCfg c;
        public int Ammo; public double Last, ReloadEnd, Spread, T; public bool Reloading; public readonly List<double> ShotLog = new List<double>();
        bool hasQueued; double qx, qy;
        public bool HasQueued => hasQueued;
        public Gun(GunCfg cfg) { c = cfg; Reset(); }
        public void Reset() { Ammo = c.Magazine; Last = -1e9; Reloading = false; ReloadEnd = 0; hasQueued = false; Spread = c.SpreadBase; T = 0; ShotLog.Clear(); }

        GunOut Fire(double now, string kind, double x, double y)
        {
            Last = now;
            double spread = kind == "tap" ? 0 : Spread;
            if (kind != "tap") Spread = Math.Min(c.SpreadMax, Spread + c.SpreadPerShot);
            Ammo--; ShotLog.Add(now);
            bool reload = false;
            if (Ammo <= 0) { Reloading = true; ReloadEnd = now + c.ReloadSeconds * 1000; hasQueued = false; reload = true; }
            return new GunOut { Fired = true, Kind = kind, X = x, Y = y, Spread = spread, Reload = reload };
        }

        public GunOut Tap(double now, double x, double y)
        {
            if (Reloading) return new GunOut { Dry = true };
            double gap = now - Last;
            if (gap >= c.MinGapMs) return Fire(now, "tap", x, y);
            if (gap >= c.MinGapMs - c.TapBufferMs && !hasQueued) { hasQueued = true; qx = x; qy = y; return new GunOut { Queued = true }; }
            return new GunOut { Dropped = true };
        }

        public GunOut? Hold(double now, double x, double y)
        {
            if (Reloading) return null;
            double interval = Math.Max(1000 / c.HoldRate, c.MinGapMs);
            return now - Last >= interval ? Fire(now, "hold", x, y) : (GunOut?)null;
        }

        /// <summary>Returns the shots that become due (a queued tap) and reload completion.</summary>
        public List<GunOut> Update(double now)
        {
            var outs = new List<GunOut>();
            Spread = Math.Max(c.SpreadBase, Spread - c.SpreadRecover * Math.Max(0, now - T) / 1000); T = now;
            if (Reloading && now >= ReloadEnd) { Reloading = false; Ammo = c.Magazine; outs.Add(new GunOut { Reloaded = true }); }
            if (hasQueued && !Reloading && now - Last >= c.MinGapMs) { hasQueued = false; outs.Add(Fire(now, "tap", qx, qy)); }
            return outs;
        }
    }

    public sealed class HitStop
    {
        public struct Entry { public double T, Ask, Granted; public string Why; }
        readonly FeelCfg f; readonly List<KeyValuePair<double, double>> grants = new List<KeyValuePair<double, double>>();
        public double Remaining, Total; public readonly List<Entry> Log = new List<Entry>();
        public HitStop(FeelCfg cfg) { f = cfg; }
        public double Request(double ms, double now, string why = "")
        {
            grants.RemoveAll(g => !(now - g.Key < 1000));
            double used = 0; foreach (var g in grants) used += g.Value;
            double gr = Math.Max(0, Math.Min(ms, f.HitstopCapMs - used));
            if (gr > 0) { grants.Add(new KeyValuePair<double, double>(now, gr)); Remaining += gr; Total += gr; }
            Log.Add(new Entry { T = now, Ask = ms, Granted = gr, Why = why });
            return gr;
        }
        /// <summary>Consumes frozen time; returns the seconds of this frame that were frozen.</summary>
        public double Consume(double dtSec) { double used = Math.Min(Remaining / 1000, dtSec); Remaining = Math.Max(0, Remaining - used * 1000); return used; }
    }

    public sealed class Trauma
    {
        readonly FeelCfg f; readonly bool calm; readonly double kickDeg;
        public double V, T, Kick;
        public Trauma(FeelCfg cfg, bool calmMode, double kickDegHint) { f = cfg; calm = calmMode; kickDeg = kickDegHint; }
        public void Add(double a) { if (!calm) V = Math.Min(1, V + a); }
        public void AddKick(double deg) { if (!calm) Kick = deg; }
        public void Update(double dt) { V = Math.Max(0, V - f.TraumaDecay * dt); T += dt; Kick = Math.Max(0, Kick - dt * 1000 / 90 * kickDeg); }
        public void Offset(out double x, out double y, out double rot)
        {
            if (calm) { x = y = rot = 0; return; }
            double q = V * V;
            x = q * f.ShakePx * Math.Sin(T * 53) * Math.Cos(T * 17); y = q * f.ShakePx * Math.Sin(T * 61 + 1.3) * Math.Cos(T * 23); rot = q * f.ShakeDeg * Math.Sin(T * 47 + 2.1);
        }
    }

    public sealed class ThudLimiter
    {
        readonly int max; readonly List<double> arr = new List<double>();
        public ThudLimiter(int perSec) { max = perSec; }
        public bool Accept(double arrival)
        {
            int n = 0; foreach (var a in arr) if (Math.Abs(a - arrival) < 1) n++;
            if (n >= max) return false;
            arr.Add(arrival); if (arr.Count > 200) arr.RemoveAt(0); return true;
        }
    }
}
