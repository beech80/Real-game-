// Pure-logic tests for LIGHTWELL, ported one-for-one from proto/lightwell-p1/tests/sim.test.mjs.
// Tunables load from the same JSON TextAssets the game uses (Assets/Lightwell/Data/).
using System;
using System.Collections.Generic;
using System.Linq;
using Lightwell.Sim;
using NUnit.Framework;

namespace Lightwell.Tests
{
    public class SimTests
    {
        const string DataDir = "Assets/Lightwell/Data/";
        static string Text(string n) => UnityEditor.AssetDatabase.LoadAssetAtPath<UnityEngine.TextAsset>(DataDir + n).text;
        static Tunables Load(string n = "lightwell.tunables.json") => Tunables.FromJson(Text(n));
        Tunables cfg;

        [OneTimeSetUp] public void Setup() { cfg = Load(); }

        static void Run(Simulation s, double sec) { int n = (int)Math.Floor(sec * 60 + 0.5); for (int i = 0; i < n; i++) s.Step(); }

        static ShotResult AimAt(Simulation s, Zombie z, string part)
        {
            var g = s.GetGeom(z);
            double[] p = part == "head" ? g.HeadC : new[] { g.ArmC[1][0], g.ArmC[1][1], g.ArmC[1][2] + g.ArmH[1][2] * 0.8 };
            var o = new double[] { 0, 0, 7 }; var d = new[] { p[0] - o[0], p[1] - o[1], p[2] - o[2] };
            double n = Math.Sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
            return s.Shoot(o, new[] { d[0] / n, d[1] / n, d[2] / n }, null);
        }

        [Test]
        public void Test7_DamageTableViaRaysAtKnownHitboxes()
        {
            var s = new Simulation(cfg); s.Phase = Phase.Running;
            Zombie Mk(string type, double depth = 10, int col = 8) { s.Scenario(new[] { new Simulation.Placement(type, col, depth) }); return s.Zombies[0]; }
            var z = Mk("climber"); AimAt(s, z, "head"); Assert.AreEqual(ZState.Falling, z.State, "climber dies to 1 head hit");
            z = Mk("climber"); AimAt(s, z, "body"); Assert.AreEqual(ZState.Climb, z.State); Assert.AreEqual(1, z.Hp); AimAt(s, z, "body"); Assert.AreEqual(ZState.Falling, z.State, "2 body hits");
            z = Mk("sprinter"); AimAt(s, z, "body"); Assert.AreEqual(ZState.Falling, z.State, "sprinter 1 hit");
            z = Mk("brute"); for (int i = 0; i < 9; i++) { AimAt(s, z, "body"); Assert.AreEqual(ZState.Climb, z.State); }
            AimAt(s, z, "body"); Assert.AreEqual(ZState.Falling, z.State, "brute 10 body hits");
            z = Mk("brute"); var r = AimAt(s, z, "head"); Assert.AreEqual(8, z.Hp); Assert.AreEqual("head", r.Part);
            z = Mk("brute", 0.3); z.State = ZState.Grab; AimAt(s, z, "body"); Assert.AreEqual(ZState.Falling, z.State, "grabbing zombie dies to any hit");
        }

        (Simulation s, List<int> ids) Column(IEnumerable<(string, double)> list)
        {
            var s = new Simulation(cfg, 1);
            var ids = s.Scenario(list.Select(x => new Simulation.Placement(x.Item1, 8, x.Item2)).ToList());
            return (s, ids);
        }
        static void KillTop(Simulation s, int id) { var z = s.Find(id); var r = AimAt(s, z, "head"); Assert.IsTrue(r.Killed); }
        readonly (string, double)[] ScenA = { ("climber", 2), ("climber", 4), ("climber", 6), ("climber", 8), ("brute", 10), ("climber", 12) };
        readonly (string, double)[] ScenB = { ("climber", 2), ("climber", 4), ("climber", 6), ("climber", 8), ("climber", 9), ("brute", 10), ("climber", 12) };
        (Simulation s, List<int> ids, string log) Result((string, double)[] list) { var (s, ids) = Column(list); KillTop(s, ids[0]); Run(s, 4); return (s, ids, s.LogText()); }

        [Test]
        public void Test8A_FourLinks_BruteStopsTheChain_ClimberAt12mSurvives()
        {
            var a = Result(ScenA); var b = Result(ScenA);
            Assert.AreEqual(a.log, b.log, "identical event logs on the same seed");
            Assert.AreEqual(4, a.s.BestChain);
            var brute = a.s.Find(a.ids[4]); var last = a.s.Find(a.ids[5]);
            Assert.AreEqual(ZState.Climb, brute.State); Assert.AreEqual(ZState.Climb, last.State);
            Assert.IsTrue(a.s.Log.Any(e => e.E == "bounce"));
        }

        [Test]
        public void Test8B_WithAFifthClimber_BruteAnd12mClimberAreKnockedOff()
        {
            var a = Result(ScenB); var b = Result(ScenB);
            Assert.AreEqual(a.log, b.log);
            bool Falling(int id) { var z = a.s.Find(id); return z == null || z.State == ZState.Falling; }
            Assert.IsTrue(Falling(a.ids[5]), "brute knocked"); Assert.IsTrue(Falling(a.ids[6]), "12 m climber knocked");
            Assert.AreEqual(7, a.s.BestChain);
        }

        [Test]
        public void OpeningChain_TapOnTheMarkedClimber_Gives3LinksWithin3s()
        {
            var s = new Simulation(cfg, 1); s.Start(); var z = s.Find(s.MarkedId);
            Assert.AreEqual(3.0, z.Depth); AimAt(s, z, "body"); AimAt(s, z, "body"); // 2 body hits: climber hp 2
            Run(s, 3.0); Assert.AreEqual(3, s.BestChain);
        }

        [Test]
        public void Test9_ThudDelayEqualsTheFallTimeFormula()
        {
            var (s, ids) = Column(ScenA); KillTop(s, ids[0]); Run(s, 2);
            var th = s.Log.Where(e => e.E == "thud").ToList(); Assert.GreaterOrEqual(th.Count, 4);
            foreach (var t in th) Assert.Less(Math.Abs(t.Delay - (Math.Sqrt(2 * (110 - t.Depth) / 9.81) + 110.0 / 343)), 0.001);
            Assert.Less(Math.Abs(Simulation.FallDelay(cfg, 3) - (Math.Sqrt(2 * 107 / 9.81) + 110.0 / 343)), 1e-9);
        }

        [Test]
        public void Test10_UntouchedOpeningEndsTheRunBetween5And8s_LivesLostAt28_45_61()
        {
            var s = new Simulation(cfg); s.Start(); Run(s, 9);
            var lost = s.Log.Where(e => e.E == "lifeLost").Select(e => e.T).ToList();
            Assert.AreEqual(Phase.Over, s.Phase); Assert.IsTrue(s.OverAt >= 5 && s.OverAt <= 8, s.OverAt.ToString());
            Assert.IsTrue(Math.Abs(lost[0] - 2.8) < 0.05 && Math.Abs(lost[1] - 4.47) < 0.05 && Math.Abs(lost[2] - 6.13) < 0.05, string.Join(",", lost));
        }

        [Test]
        public void NoContactRule_FasterClimberKeepsAClearGapBehindTheOneAbove()
        {
            var (s, ids) = Column(new[] { ("brute", 20.0), ("sprinter", 24.0) }); Run(s, 6);
            var b = s.Find(ids[0]); var sp = s.Find(ids[1]);
            Assert.Less(Math.Abs(sp.Depth - (b.Depth + 2.0 + 0.1)), 1e-6, sp.Depth + " vs " + b.Depth);
        }

        [Test]
        public void SameSeed_IdenticalFullRunLogs_DifferentSeedDiffers()
        {
            string Go(double seed) { var s = new Simulation(cfg, seed); s.Start(); Run(s, 40); return s.LogText(); }
            Assert.AreEqual(Go(1), Go(1)); Assert.AreNotEqual(Go(1), Go(2));
        }

        [Test]
        public void WavesFollowTheTable_AndRespectThe60Cap()
        {
            var s = new Simulation(cfg, 3); s.Start(); s.Lives = 999; Run(s, 61);
            var w = s.Log.Where(e => e.E == "wave").ToList(); Assert.AreEqual(6, w.Count);
            var counts = new Dictionary<string, int>();
            foreach (var e in s.Log) if (e.E == "spawn" && e.T >= 2) counts[e.Type] = (counts.TryGetValue(e.Type, out var c) ? c : 0) + 1;
            Assert.IsTrue(counts.GetValueOrDefault("climber") > 0 && counts.GetValueOrDefault("sprinter") > 0 && counts.GetValueOrDefault("brute") >= 1);
            Assert.LessOrEqual(s.Alive(), 60);
        }

        [Test]
        public void SpeedFromTunables_AltFileDoublesClimbSpeed()
        {
            var alt = Load("lightwell.tunables.alt.json"); var s = new Simulation(alt); s.Start(); var z = s.Find(s.MarkedId); double d0 = z.Depth; Run(s, 0.5);
            Assert.Less(Math.Abs((d0 - z.Depth) / 0.5 - 3.0) / 3.0, 0.02);
        }

        [Test]
        public void Camera_RimCornersInsideViewportWith5PercentMargin_BothOrientations_RayRoundTrip()
        {
            foreach (var (w, h) in new[] { (390.0, 844.0), (844.0, 390.0), (360.0, 800.0), (412.0, 915.0) })
            {
                var c = new WellCamera(w, h, cfg);
                foreach (var sx in new[] { -1, 1 }) foreach (var sy in new[] { -1, 1 })
                {
                    var p = c.Project(sx * 3.2, sy * 7, 0);
                    Assert.IsTrue(p.X >= 0.05 * w && p.X <= 0.95 * w && p.Y >= 0.05 * h && p.Y <= 0.95 * h, $"{w}x{h} {p.X},{p.Y}");
                }
                var r = c.Ray(100, 200); double t = (r.O[2] + 20) / -r.D[2];
                var q = c.Project(r.O[0] + r.D[0] * t, r.O[1] + r.D[1] * t, r.O[2] + r.D[2] * t);
                Assert.Less(Math.Sqrt((q.X - 100) * (q.X - 100) + (q.Y - 200) * (q.Y - 200)), 1e-6);
            }
            var fov = new WellCamera(390, 844, cfg).FovDeg; Assert.IsTrue(fov > 90 && fov < 105, fov.ToString());
        }

        [Test]
        public void AimAssist_SnapsWithin36px_HeadWinsWithin18px_NeverWhenTheRayHit()
        {
            var s = new Simulation(cfg); var cam = new WellCamera(390, 844, cfg); var z = s.Find(s.MarkedId);
            var g = s.GetGeom(z); var hp = cam.Project(g.HeadC[0], g.HeadC[1], g.HeadC[2]);
            Assert.AreEqual("head", Aim.PickAssist(s.Zombies, cam, hp.X + 10, hp.Y, cfg.Gun, cfg).Part);
            Assert.AreEqual(z.Id, Aim.PickAssist(s.Zombies, cam, hp.X - hp.S * 0.26 - 30, hp.Y, cfg.Gun, cfg)?.Zombie.Id);
            Assert.IsNull(Aim.PickAssist(s.Zombies, cam, 195, 760, cfg.Gun, cfg));
            var r = cam.Ray(hp.X, hp.Y); var outR = s.Shoot(r.O, r.D, null); Assert.IsTrue(outR.HitAny && outR.Part == "head" && !outR.Assisted);
            var r2 = cam.Ray(hp.X + 22, hp.Y + 3); var asst = Aim.PickAssist(s.Zombies, cam, hp.X + 22, hp.Y + 3, cfg.Gun, cfg);
            var o2 = s.Shoot(r2.O, r2.D, asst); Assert.IsTrue(o2.HitAny);
        }

        [Test]
        public void Test5_30TapsOver1s_AtMost9Shots_124msApart_TapBufferQueuesOne()
        {
            var g = new Gun(cfg.Gun); var sh = new List<double>();
            for (int i = 0; i < 30; i++)
            {
                double t = i * (1000.0 / 30); var r = g.Tap(t, 0, 0); if (r.Fired) sh.Add(t);
                foreach (var q in g.Update(t)) if (q.Fired) sh.Add(t);
            }
            for (double ms = 1000; ms < 1300; ms += 4) foreach (var q in g.Update(ms)) if (q.Fired) sh.Add(ms);
            Assert.LessOrEqual(sh.Count(x => x < 1000), 9);
            for (int i = 1; i < sh.Count; i++) Assert.GreaterOrEqual(sh[i] - sh[i - 1], 124);
            var g2 = new Gun(cfg.Gun); Assert.IsTrue(g2.Tap(0, 0, 0).Fired); Assert.IsTrue(g2.Tap(70, 1, 1).Queued); Assert.IsTrue(g2.Tap(80, 1, 1).Dropped);
        }

        [Test]
        public void Magazine_12ShotsThenAutoReload09sWithDryClick()
        {
            var g = new Gun(cfg.Gun); double t = 0; for (int i = 0; i < 12; i++) { Assert.IsTrue(g.Tap(t, 0, 0).Fired); t += 130; }
            Assert.IsTrue(g.Tap(t, 0, 0).Dry); g.Update(t + 920); Assert.IsTrue(g.Tap(t + 930, 0, 0).Fired);
        }

        [Test]
        public void Test6_HitStopGrants60msForAHeadKill_NeverMoreThan160msPerSecond()
        {
            var h = new HitStop(cfg.Feel); Assert.AreEqual(60, h.Request(60, 0));
            double total = 60; for (int i = 1; i < 20; i++) total += h.Request(110, i * 50); Assert.AreEqual(160, total);
            var granted = h.Request(40, 1001); Assert.AreEqual(h.Log[h.Log.Count - 1].Granted, granted);
        }

        [Test]
        public void ThudLimiter_AtMost4PerSecond()
        {
            var l = new ThudLimiter(4); int n = 0; for (int i = 0; i < 20; i++) if (l.Accept(5 + i * 0.01)) n++; Assert.AreEqual(4, n);
        }

        [Test]
        public void StressMode_Holds60AliveAndNeverEndsTheRun()
        {
            var s = new Simulation(cfg, 1, true); Run(s, 30); Assert.AreEqual(60, s.Alive()); Assert.AreNotEqual(Phase.Over, s.Phase);
        }

        // Unity-port additions (not in the JS suite): they guard the port itself.
        [Test]
        public void Port_Mulberry32MatchesTheJsReferenceSequence()
        {
            // Reference values: node -e "import('./src/sim.js').then(m=>{const r=m.mulberry32(1);console.log([r(),r(),r()])})"
            var r = new Rng(1);
            Assert.AreEqual(0.6270739405881613, r.Next(), 1e-15);
            Assert.AreEqual(0.002735721180215478, r.Next(), 1e-15);
            Assert.AreEqual(0.5274470399599522, r.Next(), 1e-15);
        }

        [TestCase(1, 398, 122, 62, 68.3333, 122, "climber", 7, 47.2763, 20.6167, 6, 15)]
        [TestCase(7, 393, 121, 61, 69.7833, 121, "climber", 15, 37.8121, 21.2333, 14, 11)]
        public void Port_70sSeededRunMatchesTheJsPrototypeGoldenValues(int seed, int events, int spawns, int livesLost, double lastT, int lastId, string lastType, int lastCol, double lastDepth, double grab6T, int grab6Id, int grab6Col)
        {
            // Golden values printed by the JS prototype (proto/lightwell-p1/src/sim.js) for the same seed, lives=999, 70 s.
            var s = new Simulation(cfg, seed); s.Start(); s.Lives = 999; for (int i = 0; i < 60 * 70; i++) s.Step();
            var sp = s.Log.Where(e => e.E == "spawn").ToList(); var last = sp[sp.Count - 1];
            Assert.AreEqual(events, s.Log.Count); Assert.AreEqual(spawns, sp.Count); Assert.AreEqual(60, s.Alive());
            Assert.AreEqual(livesLost, s.Log.Count(e => e.E == "lifeLost"));
            Assert.AreEqual(lastT, last.T, 1e-9); Assert.AreEqual(lastId, last.Id); Assert.AreEqual(lastType, last.Type); Assert.AreEqual(lastCol, last.Col); Assert.AreEqual(lastDepth, last.Depth, 1e-9);
            var g6 = s.Log.Where(e => e.E == "grab").ElementAt(5); Assert.AreEqual(grab6T, g6.T, 1e-9); Assert.AreEqual(grab6Id, g6.Id); Assert.AreEqual(grab6Col, g6.Col);
        }

        [Test]
        public void Port_LiveTunablesDeepEqualTheJsonFile()
        {
            var text = Text("lightwell.tunables.json");
            Assert.AreEqual(Json.Parse(text).Canonical(), cfg.Root.Canonical());
            Assert.AreEqual(1.5, cfg.T("climber").Speed); Assert.AreEqual(3, cfg.Lives); Assert.AreEqual(60, cfg.MaxAlive);
        }
    }
}
