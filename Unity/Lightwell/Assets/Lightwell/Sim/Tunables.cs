// Typed view of data/lightwell.tunables.json. Every gameplay number comes from here; nothing is hard-coded.
using System.Collections.Generic;

namespace Lightwell.Sim
{
    public sealed class ZombieType
    {
        public double Speed, Height, Width, HeadR, Thickness; public int Hp;
    }

    public sealed class WaveDef
    {
        public int N; public double Start; public int Climbers, Sprinters, Brutes; public int[] Stack; public double SpeedMult = 1;
    }

    public sealed class Tunables
    {
        public JsonNode Root;
        // sim
        public double Step; public int MaxCatchupSteps; public int Lives;
        // well
        public double SizeX, SizeY, Depth, WindowEvery, WindowW, WindowH, Hang, ThumbWallWeight, OtherWallWeight;
        public double[] EndColumns, SideColumns;
        // camera
        public double CamZ, CamMargin, TipDeg, TipSeconds;
        // zombies
        public Dictionary<string, ZombieType> Types = new Dictionary<string, ZombieType>();
        public int BodyDamage, HeadDamage, MaxAlive;
        public double SpawnDepthMin, SpawnDepthMax, StackSpacing, ClearGap, HandsUp, SprinterScreechDepth;
        // grab
        public double RimDepth, GrabDuration;
        // opening
        public string OpenLeftWall, OpenRightWall; public double OpenLeftLat, OpenRightLat; public double[] OpenLeftDepths, OpenRightDepths;
        // fall
        public double G, SpinMin, SpinMax, DriftMax, KnockLateral, RemoveDepth, SpeedOfSound, CounterSeconds;
        public int BruteStopMass, BruteAddMass;
        // gun
        public GunCfg Gun = new GunCfg();
        // feel
        public FeelCfg Feel = new FeelCfg();
        // waves
        public List<WaveDef> Waves = new List<WaveDef>();
        public double EndlessFirstStart, EndlessEvery, EndlessGrowth, EndlessSpeedPerWave, EndlessSpeedCap; public int EndlessBruteEveryWaves; public int[] EndlessStack;
        public double SpawnStagger;
        public int ScorePerLink, ScoreHead;
        public int AudioMaxVoices, ThudsPerSecond;

        public ZombieType T(string type) => Types[type];

        public static Tunables FromJson(string text) => From(Json.Parse(text));

        public static Tunables From(JsonNode r)
        {
            var t = new Tunables { Root = r };
            t.Step = r["sim"]["step"].D; t.MaxCatchupSteps = r["sim"]["maxCatchupSteps"].I; t.Lives = r["lives"].I;
            var w = r["well"];
            t.SizeX = w["sizeX"].D; t.SizeY = w["sizeY"].D; t.Depth = w["depth"].D; t.WindowEvery = w["windowEvery"].D;
            t.WindowW = w["windowW"].D; t.WindowH = w["windowH"].D; t.Hang = w["hang"].D;
            t.EndColumns = w["endColumns"].Doubles(); t.SideColumns = w["sideColumns"].Doubles();
            t.ThumbWallWeight = w["thumbWallWeight"].D; t.OtherWallWeight = w["otherWallWeight"].D;
            var c = r["camera"]; t.CamZ = c["z"].D; t.CamMargin = c["margin"].D; t.TipDeg = c["tipDeg"].D; t.TipSeconds = c["tipSeconds"].D;
            var z = r["zombies"];
            foreach (var name in new[] { "climber", "sprinter", "brute" })
            {
                var n = z[name];
                t.Types[name] = new ZombieType { Speed = n["speed"].D, Hp = n["hp"].I, Height = n["height"].D, Width = n["width"].D, HeadR = n["headR"].D, Thickness = n["thickness"].D };
            }
            t.BodyDamage = z["bodyDamage"].I; t.HeadDamage = z["headDamage"].I; t.SpawnDepthMin = z["spawnDepthMin"].D; t.SpawnDepthMax = z["spawnDepthMax"].D;
            t.StackSpacing = z["stackSpacing"].D; t.MaxAlive = z["maxAlive"].I; t.ClearGap = z["clearGap"].D; t.HandsUp = z["handsUp"].D;
            t.SprinterScreechDepth = z["sprinterScreechDepth"].D;
            t.RimDepth = r["grab"]["rimDepth"].D; t.GrabDuration = r["grab"]["duration"].D;
            var o = r["opening"];
            t.OpenLeftWall = o["left"]["wall"].S; t.OpenLeftLat = o["left"]["lat"].D; t.OpenLeftDepths = o["left"]["depths"].Doubles();
            t.OpenRightWall = o["right"]["wall"].S; t.OpenRightLat = o["right"]["lat"].D; t.OpenRightDepths = o["right"]["depths"].Doubles();
            var f = r["fall"];
            t.G = f["g"].D; t.SpinMin = f["spinMin"].D; t.SpinMax = f["spinMax"].D; t.DriftMax = f["driftMax"].D; t.KnockLateral = f["knockLateral"].D;
            t.RemoveDepth = f["removeDepth"].D; t.BruteStopMass = f["bruteStopMass"].I; t.BruteAddMass = f["bruteAddMass"].I;
            t.SpeedOfSound = f["speedOfSound"].D; t.CounterSeconds = f["counterSeconds"].D;
            t.Gun = GunCfg.From(r["gun"]); t.Feel = FeelCfg.From(r["feel"]);
            foreach (var wn in r["waves"].Arr)
            {
                var st = wn["stack"].Doubles();
                t.Waves.Add(new WaveDef { Start = wn["start"].D, Climbers = wn["climbers"].I, Sprinters = wn["sprinters"].I, Brutes = wn["brutes"].I, Stack = new[] { (int)st[0], (int)st[1] } });
            }
            var e = r["endless"];
            t.EndlessFirstStart = e["firstStart"].D; t.EndlessEvery = e["every"].D; t.EndlessGrowth = e["growth"].D; t.EndlessBruteEveryWaves = e["bruteEveryWaves"].I;
            t.EndlessSpeedPerWave = e["speedPerWave"].D; t.EndlessSpeedCap = e["speedCap"].D;
            var es = e["stack"].Doubles(); t.EndlessStack = new[] { (int)es[0], (int)es[1] };
            t.SpawnStagger = r["spawnStagger"].D; t.ScorePerLink = r["score"]["perLink"].I; t.ScoreHead = r["score"]["head"].I;
            t.AudioMaxVoices = r["audio"]["maxVoices"].I; t.ThudsPerSecond = r["audio"]["thudsPerSecond"].I;
            return t;
        }
    }

    public sealed class GunCfg
    {
        public double MinGapMs, TapBufferMs, HoldRate, HoldThresholdMs, SpreadBase, SpreadPerShot, SpreadMax, SpreadRecover, ReloadSeconds, KickDeg, KickRecoverMs, ReticleOffsetPx, AssistPx, AssistHeadPx;
        public int Magazine;
        public static GunCfg From(JsonNode g) => new GunCfg
        {
            MinGapMs = g["minGapMs"].D, TapBufferMs = g["tapBufferMs"].D, HoldRate = g["holdRate"].D, HoldThresholdMs = g["holdThresholdMs"].D,
            SpreadBase = g["spreadBase"].D, SpreadPerShot = g["spreadPerShot"].D, SpreadMax = g["spreadMax"].D, SpreadRecover = g["spreadRecover"].D,
            Magazine = g["magazine"].I, ReloadSeconds = g["reloadSeconds"].D, KickDeg = g["kickDeg"].D, KickRecoverMs = g["kickRecoverMs"].D,
            ReticleOffsetPx = g["reticleOffsetPx"].D, AssistPx = g["assistPx"].D, AssistHeadPx = g["assistHeadPx"].D,
        };
    }

    public sealed class FeelCfg
    {
        public double FlashMs, HitstopBodyMs, HitstopHeadMs, HitstopChain3Ms, HitstopBruteMs, HitstopCapMs, ShakePx, ShakeDeg, TraumaDecay;
        public double TraumaShot, TraumaKill, TraumaHead, TraumaBrute, TraumaLife, TracerMs, DustLife, RestartLockMs;
        public int DustKill, DustHead;
        public static FeelCfg From(JsonNode f) => new FeelCfg
        {
            FlashMs = f["flashMs"].D, HitstopBodyMs = f["hitstopBodyMs"].D, HitstopHeadMs = f["hitstopHeadMs"].D, HitstopChain3Ms = f["hitstopChain3Ms"].D,
            HitstopBruteMs = f["hitstopBruteMs"].D, HitstopCapMs = f["hitstopCapMs"].D, ShakePx = f["shakePx"].D, ShakeDeg = f["shakeDeg"].D, TraumaDecay = f["traumaDecay"].D,
            TraumaShot = f["traumaShot"].D, TraumaKill = f["traumaKill"].D, TraumaHead = f["traumaHead"].D, TraumaBrute = f["traumaBrute"].D, TraumaLife = f["traumaLife"].D,
            TracerMs = f["tracerMs"].D, DustKill = f["dustKill"].I, DustHead = f["dustHead"].I, DustLife = f["dustLife"].D, RestartLockMs = f["restartLockMs"].D,
        };
    }
}
