// LIGHTWELL simulation: pure logic, no UnityEngine. Z-up, metres, seconds. Fixed 60 Hz step, seeded.
// Port of proto/lightwell-p1/src/sim.js; behaviour and event logs match the tested prototype rule for rule.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Lightwell.Sim
{
    /// <summary>mulberry32, bit-exact with the JS prototype.</summary>
    public sealed class Rng
    {
        uint a;
        public Rng(double seed) { a = unchecked((uint)(long)seed); }
        public double Next()
        {
            unchecked
            {
                a = a + 0x6D2B79F5u;
                uint t = (a ^ (a >> 15)) * (1u | a);
                t = (t + ((t ^ (t >> 7)) * (61u | t))) ^ t;
                return (t ^ (t >> 14)) / 4294967296.0;
            }
        }
    }

    public sealed class Column { public int Id; public string Wall; public double Lat, X, Y, Nx, Ny; }

    public enum ZState { Climb, Grab, Falling }

    public sealed class Chain { public int Id, Links, Mass, Col; public double X, Y, Depth; }

    public sealed class Zombie
    {
        public int Id, Col, Hp, Link; public string Type, Wall; public double Lat, X, Y, Nx, Ny, Depth, PrevDepth, Speed, GrabT, FallStart, FallT, Spin, Drift, Born;
        public ZState State; public Chain Chain; public bool Knock, Screeched;
        public bool Alive => State == ZState.Climb || State == ZState.Grab;
    }

    public sealed class SimEvent
    {
        public double T; public string E;
        public int Id = -1, Col = -1, N = -1, Entries = -1, Lives = -1, Dropped = -1, BestChain = -1, Score = -1, Link = -1, Brute = -1, Mass = -1, Links = -1, By = -1, Chain = -1, Dmg = -1, Hp = -1, Gain = -1;
        public string Type, Part; public double Depth = double.NaN, Start = double.NaN, Held = double.NaN, Delay = double.NaN, At = double.NaN, X = double.NaN, Y = double.NaN;
        public bool Shove, Killed, Grab; public double[] P;
        public override string ToString()
        {
            var sb = new StringBuilder();
            sb.Append(E).Append('@').Append(T.ToString("R", CultureInfo.InvariantCulture));
            void I(string k, int v) { if (v != -1) sb.Append(' ').Append(k).Append('=').Append(v); }
            void D(string k, double v) { if (!double.IsNaN(v)) sb.Append(' ').Append(k).Append('=').Append(v.ToString("R", CultureInfo.InvariantCulture)); }
            I("id", Id); I("col", Col); I("n", N); I("entries", Entries); I("lives", Lives); I("dropped", Dropped); I("best", BestChain); I("score", Score);
            I("link", Link); I("brute", Brute); I("mass", Mass); I("links", Links); I("by", By); I("chain", Chain); I("dmg", Dmg); I("hp", Hp); I("gain", Gain);
            if (Type != null) sb.Append(" type=").Append(Type); if (Part != null) sb.Append(" part=").Append(Part);
            D("depth", Depth); D("start", Start); D("held", Held); D("delay", Delay); D("at", At); D("x", X); D("y", Y);
            if (Shove) sb.Append(" shove"); if (Killed) sb.Append(" killed"); if (Grab) sb.Append(" grab");
            if (P != null) sb.Append(" p=").Append(string.Join(",", Array.ConvertAll(P, v => v.ToString("R", CultureInfo.InvariantCulture))));
            return sb.ToString();
        }
    }

    public sealed class Hit { public double T; public Zombie Zombie; public string Part; public double[] Point; }

    public sealed class ShotResult
    {
        public bool HitAny, Assisted, Killed; public string Part; public double[] Point; public Zombie Zombie; public Chain Chain;
    }

    public sealed class Assist { public Zombie Zombie; public string Part; public double[] Point; }

    public sealed class Geom
    {
        public double[] HeadC; public double HeadR;
        public double[] BodyC, BodyH; public double[][] ArmC, ArmH;
    }

    public enum Phase { Ready, Running, Over }

    public sealed class Simulation
    {
        public readonly Tunables Cfg;
        public readonly List<Column> Columns;
        public readonly List<SimEvent> Log = new List<SimEvent>();
        public List<Zombie> Zombies = new List<Zombie>();
        public event Action<SimEvent> OnEvent;
        public string ThumbWall = "S";
        public readonly bool Stress;
        public double Seed; public int Tick; public double Time; public Phase Phase; public int Lives, Score, Dropped, BestChain, Shots;
        public int MarkedId; public double OverAt = double.NaN; public bool WavesEnabled = true;
        public Dictionary<int, Chain> Chains = new Dictionary<int, Chain>();
        Rng rng, fx; int nextId, nextChain, nextWave;
        readonly List<QueueEntry> queue = new List<QueueEntry>();

        sealed class QueueEntry { public List<string> Types; public double At, Depth, SpeedMult; public int Col, K; }

        public Simulation(Tunables cfg, double seed = 1, bool stress = false)
        {
            Cfg = cfg; Columns = BuildColumns(cfg); Stress = stress; Reset(seed);
        }

        public static double R4(double v) => Math.Floor(v * 10000 + 0.5) / 10000;

        public static List<Column> BuildColumns(Tunables c)
        {
            var cols = new List<Column>(); double hx = c.SizeX / 2, hy = c.SizeY / 2, hang = c.Hang;
            void Add(string wall, double lat)
            {
                double x, y, nx, ny;
                if (wall == "N") { x = lat; y = hy - hang; nx = 0; ny = -1; }
                else if (wall == "S") { x = lat; y = -hy + hang; nx = 0; ny = 1; }
                else if (wall == "L") { x = -hx + hang; y = lat; nx = 1; ny = 0; }
                else { x = hx - hang; y = lat; nx = -1; ny = 0; }
                cols.Add(new Column { Id = cols.Count, Wall = wall, Lat = lat, X = x, Y = y, Nx = nx, Ny = ny });
            }
            foreach (var l in c.EndColumns) Add("N", l);
            foreach (var l in c.EndColumns) Add("S", l);
            foreach (var l in c.SideColumns) Add("L", l);
            foreach (var l in c.SideColumns) Add("R", l);
            return cols;
        }

        public static double FallDelay(Tunables c, double startDepth) => Math.Sqrt(2 * (c.Depth - startDepth) / c.G) + c.Depth / c.SpeedOfSound;

        SimEvent Emit(SimEvent ev)
        {
            ev.T = R4(Time); Log.Add(ev); OnEvent?.Invoke(ev); return ev;
        }

        public void Reset(double seed)
        {
            Seed = seed; rng = new Rng(seed); fx = new Rng(seed * 7919 + 13);
            Tick = 0; Time = 0; Phase = Phase.Ready; Lives = Cfg.Lives; Score = 0; Dropped = 0; BestChain = 0; Zombies = new List<Zombie>();
            nextId = 1; nextChain = 1; Log.Clear(); queue.Clear(); nextWave = 1; WavesEnabled = true; Shots = 0; Chains = new Dictionary<int, Chain>(); OverAt = double.NaN;
            MarkedId = -1;
            foreach (var d in Cfg.OpenLeftDepths) { var z = Spawn("climber", ColAt(Cfg.OpenLeftWall, Cfg.OpenLeftLat), d); if (MarkedId < 0) MarkedId = z.Id; }
            foreach (var d in Cfg.OpenRightDepths) Spawn("climber", ColAt(Cfg.OpenRightWall, Cfg.OpenRightLat), d);
            if (Stress) Phase = Phase.Running;
        }

        public int ColAt(string wall, double lat) => Columns.Find(c => c.Wall == wall && c.Lat == lat).Id;
        public void Start() { if (Phase == Phase.Ready) { Phase = Phase.Running; Emit(new SimEvent { E = "start" }); } }
        public Zombie Find(int id) => Zombies.Find(z => z.Id == id);

        public Zombie Spawn(string type, int colId, double depth, double speedMult = 1)
        {
            var t = Cfg.T(type); var c = Columns[colId];
            var z = new Zombie
            {
                Id = nextId++, Type = type, Col = colId, Wall = c.Wall, Lat = c.Lat, X = c.X, Y = c.Y, Nx = c.Nx, Ny = c.Ny,
                Depth = depth, PrevDepth = depth, State = ZState.Climb, Hp = t.Hp, Speed = t.Speed * speedMult, Born = Time,
            };
            Zombies.Add(z);
            Emit(new SimEvent { E = "spawn", Id = z.Id, Type = type, Col = colId, Depth = R4(depth) });
            return z;
        }

        public int Alive() { int n = 0; foreach (var z in Zombies) if (z.Alive) n++; return n; }

        // ---------- waves ----------
        public WaveDef GetWaveDef(int n)
        {
            var w = Cfg.Waves;
            if (n <= w.Count) { var b = w[n - 1]; return new WaveDef { N = n, Start = b.Start, Climbers = b.Climbers, Sprinters = b.Sprinters, Brutes = b.Brutes, Stack = b.Stack, SpeedMult = 1 }; }
            int k = n - w.Count; var last = w[w.Count - 1];
            return new WaveDef
            {
                N = n, Start = Cfg.EndlessFirstStart + Cfg.EndlessEvery * (k - 1),
                Climbers = (int)Math.Floor(last.Climbers * Math.Pow(Cfg.EndlessGrowth, k) + 0.5), Sprinters = (int)Math.Floor(last.Sprinters * Math.Pow(Cfg.EndlessGrowth, k) + 0.5),
                Brutes = last.Brutes + k / Cfg.EndlessBruteEveryWaves, Stack = Cfg.EndlessStack,
                SpeedMult = 1 + Math.Min(Cfg.EndlessSpeedCap, Cfg.EndlessSpeedPerWave * k),
            };
        }

        string PickWall()
        {
            string[] walls = { "N", "S", "L", "R" };
            var wt = new double[4]; double sum = 0;
            for (int i = 0; i < 4; i++) { wt[i] = walls[i] == ThumbWall ? Cfg.ThumbWallWeight : Cfg.OtherWallWeight; sum += wt[i]; }
            double r = rng.Next() * sum;
            for (int i = 0; i < 4; i++) { r -= wt[i]; if (r <= 0) return walls[i]; }
            return "L";
        }

        int PickColumn()
        {
            var wall = PickWall(); var cs = Columns.FindAll(c => c.Wall == wall);
            return cs[(int)Math.Floor(rng.Next() * cs.Count)].Id;
        }

        void GenWave(WaveDef def)
        {
            int lo = def.Stack[0], hi = def.Stack[1];
            var stacks = new List<List<string>>();
            int rem = def.Climbers;
            while (rem > 0)
            {
                int s = Math.Min(rem, lo + (int)Math.Floor(rng.Next() * (hi - lo + 1)));
                var l = new List<string>(); for (int i = 0; i < s; i++) l.Add("climber");
                stacks.Add(l); rem -= s;
            }
            var order = new List<int>(); for (int i = 0; i < stacks.Count; i++) order.Add(i);
            for (int b = 0; b < def.Brutes; b++)
            {
                if (stacks.Count == 0) { stacks.Add(new List<string>()); order.Add(0); }
                int pick = (int)Math.Floor(rng.Next() * order.Count);
                int idx = order.Count > 0 ? order[pick] : 0; if (order.Count > 0) order.RemoveAt(pick);
                stacks[idx].Insert(stacks[idx].Count / 2, "brute");
                if (order.Count == 0) for (int i = 0; i < stacks.Count; i++) order.Add(i);
            }
            var entries = new List<QueueEntry>();
            foreach (var st in stacks) entries.Add(new QueueEntry { Types = st });
            for (int s = 0; s < def.Sprinters; s++) entries.Add(new QueueEntry { Types = new List<string> { "sprinter" } });
            for (int i = entries.Count - 1; i > 0; i--) { int j = (int)Math.Floor(rng.Next() * (i + 1)); var tmp = entries[i]; entries[i] = entries[j]; entries[j] = tmp; }
            for (int i = 0; i < entries.Count; i++)
            {
                var en = entries[i];
                en.At = def.Start + i * Cfg.SpawnStagger; en.Col = PickColumn();
                en.Depth = Cfg.SpawnDepthMin + rng.Next() * (Cfg.SpawnDepthMax - Cfg.SpawnDepthMin); en.SpeedMult = def.SpeedMult; en.K = 0;
                queue.Add(en);
            }
            Emit(new SimEvent { E = "wave", N = def.N, Start = def.Start, Entries = entries.Count });
        }

        void UpdateWaves()
        {
            if (!WavesEnabled) return;
            for (;;) { var d = GetWaveDef(nextWave); if (Time + 1e-9 >= d.Start) { GenWave(d); nextWave++; } else break; }
        }

        void ProcessQueue()
        {
            int cap = Cfg.MaxAlive; double sp = Cfg.StackSpacing;
            while (queue.Count > 0 && queue[0].At <= Time + 1e-9 && Alive() < cap)
            {
                var en = queue[0];
                while (en.K < en.Types.Count && Alive() < cap)
                {
                    var type = en.Types[en.K]; double depth = en.Depth + en.K * sp;
                    foreach (var o in Zombies) if (o.State == ZState.Climb && o.Col == en.Col) depth = Math.Max(depth, o.Depth + Cfg.T(o.Type).Height + Cfg.ClearGap);
                    Spawn(type, en.Col, depth, en.SpeedMult); en.K++;
                }
                if (en.K >= en.Types.Count) queue.RemoveAt(0); else break;
            }
        }

        void StressTopUp()
        {
            while (Alive() < Cfg.MaxAlive)
            {
                double r = rng.Next(); string type = r < 0.1 ? "brute" : r < 0.3 ? "sprinter" : "climber"; int col = PickColumn();
                double depth = Cfg.SpawnDepthMin + rng.Next() * 14;
                foreach (var o in Zombies) if (o.State == ZState.Climb && o.Col == col) depth = Math.Max(depth, o.Depth + Cfg.T(o.Type).Height + Cfg.ClearGap);
                Spawn(type, col, depth);
            }
        }

        // ---------- tick ----------
        public void Step()
        {
            if (Phase == Phase.Ready) return;
            double dt = Cfg.Step;
            Tick++; Time = Tick * dt;
            bool over = Phase == Phase.Over;
            if (!over) { if (Stress) StressTopUp(); else { UpdateWaves(); ProcessQueue(); } }
            foreach (var z in Zombies) z.PrevDepth = z.Depth;
            if (!over) { MoveClimbers(dt); UpdateGrabs(dt); }
            UpdateFalls(dt);
            double rd = Cfg.RemoveDepth;
            Zombies.RemoveAll(z => z.State == ZState.Falling && z.Depth > rd);
        }

        void MoveClimbers(double dt)
        {
            var byCol = new SortedDictionary<int, List<Zombie>>();
            var order = new List<int>();
            foreach (var z in Zombies)
                if (z.State == ZState.Climb)
                {
                    if (!byCol.TryGetValue(z.Col, out var a)) { a = new List<Zombie>(); byCol[z.Col] = a; order.Add(z.Col); }
                    a.Add(z);
                }
            foreach (var col in order) // insertion order, as the JS Map iterates
            {
                var arr = byCol[col];
                arr.Sort((a, b) => a.Depth != b.Depth ? a.Depth.CompareTo(b.Depth) : a.Id.CompareTo(b.Id));
                Zombie prev = null;
                foreach (var z in arr)
                {
                    double nd = z.Depth - z.Speed * dt;
                    // no-contact rule: stop with clearGap metres of clear space behind the climber above; never pushed backward
                    if (prev != null) nd = Math.Max(nd, Math.Min(z.Depth, prev.Depth + Cfg.T(prev.Type).Height + Cfg.ClearGap));
                    z.Depth = nd;
                    if (z.Type == "sprinter" && !z.Screeched && nd <= Cfg.SprinterScreechDepth) { z.Screeched = true; Emit(new SimEvent { E = "screech", Id = z.Id }); }
                    if (nd <= Cfg.RimDepth)
                    {
                        z.Depth = Cfg.RimDepth; z.State = ZState.Grab; z.GrabT = 0;
                        Emit(new SimEvent { E = "grab", Id = z.Id, Col = z.Col });
                    }
                    else prev = z;
                }
            }
        }

        void UpdateGrabs(double dt)
        {
            for (int i = 0; i < Zombies.Count; i++)
            {
                var z = Zombies[i];
                if (z.State != ZState.Grab) continue;
                z.GrabT += dt;
                if (z.GrabT + 1e-9 >= Cfg.GrabDuration)
                {
                    StartFall(z, null, true);
                    if (Stress) { Emit(new SimEvent { E = "lifeLost", Id = z.Id, Lives = Lives }); continue; }
                    Lives--;
                    Emit(new SimEvent { E = "lifeLost", Id = z.Id, Lives = Lives });
                    if (Lives <= 0 && Phase == Phase.Running)
                    {
                        Phase = Phase.Over; OverAt = Time;
                        Emit(new SimEvent { E = "over", Held = R4(Time), Dropped = Dropped, BestChain = BestChain, Score = Score });
                    }
                }
            }
        }

        void StartFall(Zombie z, Chain chain, bool shove = false)
        {
            z.State = ZState.Falling; z.FallStart = z.Depth; z.FallT = 0; z.Chain = chain; z.Link = chain != null ? chain.Links : 0; z.Knock = !shove;
            z.Spin = (Cfg.SpinMin + fx.Next() * (Cfg.SpinMax - Cfg.SpinMin)) * (fx.Next() < 0.5 ? -1 : 1);
            z.Drift = fx.Next() * Cfg.DriftMax;
            double delay = FallDelay(Cfg, z.Depth);
            if (!shove) Dropped++;
            Emit(new SimEvent { E = "fall", Id = z.Id, Type = z.Type, Depth = R4(z.Depth), Link = z.Link, Shove = shove });
            Emit(new SimEvent { E = "thud", Id = z.Id, Depth = R4(z.Depth), Delay = delay, At = R4(Time + delay) });
        }

        void UpdateFalls(double dt)
        {
            double g = Cfg.G;
            var cand = new List<Zombie>();
            for (int i = 0; i < Zombies.Count; i++)
            {
                var z = Zombies[i];
                if (z.State != ZState.Falling) continue;
                double prev = z.Depth; z.FallT += dt; z.Depth = z.FallStart + 0.5 * g * z.FallT * z.FallT;
                if (!z.Knock || z.Chain == null) continue;
                cand.Clear();
                foreach (var o in Zombies)
                {
                    if (o.State != ZState.Climb || o.Wall != z.Wall || Math.Abs(o.Lat - z.Lat) > Cfg.KnockLateral) continue;
                    if (o.Depth >= prev - 0.03 && o.Depth <= z.Depth) cand.Add(o);
                }
                cand.Sort((a, b) => a.Depth != b.Depth ? a.Depth.CompareTo(b.Depth) : a.Id.CompareTo(b.Id));
                foreach (var o in cand)
                {
                    var ch = z.Chain;
                    if (o.Type == "brute" && ch.Mass < Cfg.BruteStopMass)
                    {
                        z.Knock = false; Emit(new SimEvent { E = "bounce", Id = z.Id, Brute = o.Id, Mass = ch.Mass, Links = ch.Links }); break;
                    }
                    ch.Mass += o.Type == "brute" ? Cfg.BruteAddMass : 1; ch.Links++;
                    Score += Cfg.ScorePerLink * ch.Links;
                    Emit(new SimEvent { E = "knock", Id = o.Id, By = z.Id, Chain = ch.Id, Link = ch.Links, Mass = ch.Mass, Depth = R4(o.Depth) });
                    StartFall(o, ch);
                    NoteChain(ch);
                }
            }
        }

        void NoteChain(Chain ch)
        {
            if (ch.Links > BestChain) BestChain = ch.Links;
            if (ch.Links >= 2) Emit(new SimEvent { E = "chain", Chain = ch.Id, Links = ch.Links, X = ch.X, Y = ch.Y, Depth = ch.Depth, Col = ch.Col });
        }

        // ---------- shooting ----------
        public Geom GetGeom(Zombie z)
        {
            var t = Cfg.T(z.Type); double hr = t.HeadR, up = Cfg.HandsUp; bool alongX = z.Wall == "L" || z.Wall == "R";
            double torsoLen = t.Height - 2 * hr, armLen = up + 0.5, armOff = t.Width / 2 - 0.07;
            void Box(double lat, double thick, double wid, double zTop, double len, out double[] c, out double[] h)
            {
                c = new[] { z.X + (alongX ? 0 : lat), z.Y + (alongX ? lat : 0), -(zTop + len / 2) };
                h = alongX ? new[] { thick / 2, wid / 2, len / 2 } : new[] { wid / 2, thick / 2, len / 2 };
            }
            var g = new Geom { HeadC = new[] { z.X, z.Y, -(z.Depth + hr) }, HeadR = hr, ArmC = new double[2][], ArmH = new double[2][] };
            Box(0, t.Thickness, t.Width, z.Depth + 2 * hr, torsoLen, out g.BodyC, out g.BodyH);
            Box(-armOff, t.Thickness * 0.5, 0.14, z.Depth - up, armLen, out g.ArmC[0], out g.ArmH[0]);
            Box(armOff, t.Thickness * 0.5, 0.14, z.Depth - up, armLen, out g.ArmC[1], out g.ArmH[1]);
            return g;
        }

        public Hit Raycast(double[] o, double[] d)
        {
            Hit best = null;
            foreach (var z in Zombies)
            {
                if (!z.Alive) continue;
                var g = GetGeom(z);
                double th = RaySphere(o, d, g.HeadC, g.HeadR);
                if (!double.IsNaN(th) && (best == null || th < best.T)) best = new Hit { T = th, Zombie = z, Part = "head" };
                double tb = RayBox(o, d, g.BodyC, g.BodyH);
                if (!double.IsNaN(tb) && (best == null || tb < best.T)) best = new Hit { T = tb, Zombie = z, Part = "body" };
                for (int a = 0; a < 2; a++)
                {
                    double ta = RayBox(o, d, g.ArmC[a], g.ArmH[a]);
                    if (!double.IsNaN(ta) && (best == null || ta < best.T)) best = new Hit { T = ta, Zombie = z, Part = "body" };
                }
            }
            if (best != null) best.Point = new[] { o[0] + d[0] * best.T, o[1] + d[1] * best.T, o[2] + d[2] * best.T };
            return best;
        }

        /// <summary>assist is chosen by Aim.PickAssist and is only used when the raw ray misses.</summary>
        public ShotResult Shoot(double[] o, double[] d, Assist assist)
        {
            Shots++;
            var hit = Raycast(o, d); bool assisted = false;
            if (hit == null && assist != null) { hit = new Hit { Zombie = assist.Zombie, Part = assist.Part, Point = assist.Point }; assisted = true; }
            if (hit == null) return new ShotResult { HitAny = false, Point = new[] { o[0] + d[0] * 70, o[1] + d[1] * 70, o[2] + d[2] * 70 } };
            var res = HitZombie(hit.Zombie, hit.Part, hit.Point);
            res.HitAny = true; res.Assisted = assisted; res.Part = hit.Part; res.Point = hit.Point; res.Zombie = hit.Zombie;
            return res;
        }

        public ShotResult HitZombie(Zombie z, string part, double[] point)
        {
            bool wasGrab = z.State == ZState.Grab;
            int dmg = wasGrab ? 99 : part == "head" ? Cfg.HeadDamage : Cfg.BodyDamage;
            z.Hp -= dmg;
            bool killed = z.Hp <= 0;
            Emit(new SimEvent { E = "hit", Id = z.Id, Type = z.Type, Part = part, Dmg = dmg, Hp = Math.Max(0, z.Hp), Killed = killed, Grab = wasGrab, P = point != null ? Array.ConvertAll(point, R4) : null });
            if (!killed) return new ShotResult { Killed = false };
            var chain = new Chain { Id = nextChain++, Links = 1, Mass = 0, X = z.X, Y = z.Y, Depth = z.Depth, Col = z.Col };
            Chains[chain.Id] = chain;
            int gain = Cfg.ScorePerLink + (part == "head" ? Cfg.ScoreHead : 0);
            Score += gain;
            if (BestChain < 1) BestChain = 1;
            Emit(new SimEvent { E = "kill", Id = z.Id, Type = z.Type, Part = part, Chain = chain.Id, Link = 1, Gain = gain, Depth = R4(z.Depth), X = z.X, Y = z.Y });
            StartFall(z, chain);
            return new ShotResult { Killed = true, Chain = chain };
        }

        public struct Placement { public string Type; public int Col; public double Depth; public Placement(string type, int col, double depth) { Type = type; Col = col; Depth = depth; } }

        /// <summary>Test/hook helper: replace the world with a scripted column; waves off.</summary>
        public List<int> Scenario(IList<Placement> list, bool waves = false)
        {
            Zombies = new List<Zombie>(); queue.Clear(); Log.Clear(); WavesEnabled = waves; nextId = 1; nextChain = 1;
            Tick = 0; Time = 0; Phase = Phase.Running; Lives = Cfg.Lives; Score = 0; Dropped = 0; BestChain = 0;
            Chains = new Dictionary<int, Chain>(); rng = new Rng(Seed); fx = new Rng(Seed * 7919 + 13);
            var outIds = new List<int>();
            foreach (var s in list) outIds.Add(Spawn(s.Type, s.Col, s.Depth).Id);
            return outIds;
        }

        public string LogText()
        {
            var sb = new StringBuilder(); foreach (var e in Log) sb.Append(e).Append('\n'); return sb.ToString();
        }

        public static double RaySphere(double[] o, double[] d, double[] c, double r)
        {
            double ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
            double b = ox * d[0] + oy * d[1] + oz * d[2], cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
            if (disc < 0) return double.NaN;
            double s = Math.Sqrt(disc); double t = -b - s; if (t < 0) t = -b + s;
            return t >= 0 ? t : double.NaN;
        }

        public static double RayBox(double[] o, double[] d, double[] c, double[] h)
        {
            double t0 = 0, t1 = double.PositiveInfinity;
            for (int i = 0; i < 3; i++)
            {
                double lo = c[i] - h[i], hi = c[i] + h[i];
                if (Math.Abs(d[i]) < 1e-12) { if (o[i] < lo || o[i] > hi) return double.NaN; continue; }
                double a = (lo - o[i]) / d[i], b = (hi - o[i]) / d[i]; if (a > b) { var tmp = a; a = b; b = tmp; }
                t0 = Math.Max(t0, a); t1 = Math.Min(t1, b); if (t0 > t1) return double.NaN;
            }
            return t0;
        }
    }
}
