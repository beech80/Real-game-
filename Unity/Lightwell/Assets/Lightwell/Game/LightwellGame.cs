// LIGHTWELL: the one owner of run state (Title -> Playing <-> Paused -> Over -> Playing), the fixed 60 Hz sim loop,
// input through the project's Input System actions, and the event fan-out to feel, VFX, audio and the HUD.
using System.Collections.Generic;
using Lightwell.Sim;
using Unity.Cinemachine;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;

namespace Lightwell.Game
{
    public enum RunState { Title, Playing, Paused, Over }

    public class LightwellGame : MonoBehaviour
    {
        [Header("Scene")]
        public GameAssets assets;
        public Camera mainCamera;
        public CinemachineCamera wellCam;
        public CinemachineImpulseSource impulse;
        public Light headlamp;

        // ---- public state (run-state owner; read and driven by tests and checks) ----
        public RunState State { get; private set; } = RunState.Title;
        public event System.Action<RunState> StateChanged;
        public Simulation Sim { get; private set; }
        public Tunables Cfg { get; private set; }
        public WellCamera Cam { get; private set; }
        public int Best { get; private set; }
        public int ShotsFired { get; private set; }
        public int FrameIndex { get; private set; }
        public int LastShotFrame { get; private set; } = -1;
        public int LastMuzzleFrame { get; private set; } = -1;
        public bool Calm => calm;
        public Sfx Audio => sfx;
        public Fx Effects => fx;

        Look look; WellView well; ZombieViews zviews; Fx fx; Sfx sfx; Hud hud;
        Gun gun; HitStop hs; Trauma trauma; ThudLimiter thudLimit; Rng gunRng;
        bool calm, stress, testHooks; double seed = 1; int runIndex;
        float acc, vt, cssScale = 1, lastW, lastH, overAt = -1, titleFade = 1, fadeA = 1, flashA, fovPunch, tipK, restartLock, groanAt = 3, lastTouchAt = -10;
        float startedAt; readonly Dictionary<int, float> flashUntil = new Dictionary<int, float>();
        readonly List<float> frameTimes = new List<float>();
        InputActionMap map; InputAction aPress, aPoint, aPause;
        sealed class Ptr { public Vector2 pos; public bool down; public float downAt; public bool holding; }
        readonly Dictionary<int, Ptr> pointers = new Dictionary<int, Ptr>();
        readonly List<(int key, bool down, Vector2 pos)> presses = new List<(int, bool, Vector2)>();
        bool pauseRequested; Quaternion baseRot; float baseFov; Vector3 baseCamPos;

        // ------------------------------------------------------------------ boot
        void Awake()
        {
            ParseFlags();
            var text = assets.tunables.text;
            if (tuneAlt && assets.tunablesAlt) text = assets.tunablesAlt.text;
            Cfg = Tunables.FromJson(text);
            look = new Look(Tunables.FromJson(assets.tunables.text).Root); // the alt file only changes gameplay
            Sim = new Simulation(Cfg, seed, stress);
            Sim.OnEvent += OnSimEvent;
            gun = new Gun(Cfg.Gun); hs = new HitStop(Cfg.Feel); trauma = new Trauma(Cfg.Feel, calm, Cfg.Gun.KickDeg); thudLimit = new ThudLimiter(Cfg.ThudsPerSecond);
            gunRng = new Rng(seed * 31 + 5);
            try { Best = PlayerPrefs.GetInt("lightwell.best", 0); } catch { Best = 0; } // sandboxed iframe: keep in memory

            SetupScene();
            well = new WellView(Cfg, look, assets, transform);
            zviews = new ZombieViews(Cfg, look, assets, transform); zviews.Prewarm(40, 8, 3);
            fx = new Fx(look, assets, transform);
            sfx = new Sfx(transform, Cfg.AudioMaxVoices); sfx.Muted = muteFlag;
            hud = new Hud(look, assets, transform);
            hud.OnPause = Pause; hud.OnResume = Resume; hud.OnRestart = () => { Resume(); Restart(); }; hud.OnToggleSound = ToggleSound;
            hud.Best(Best); hud.Lives(Sim.Lives); hud.Score(0, true); hud.Ammo(gun.Ammo, false, 0);
            Layout(true);
            SetState(RunState.Title);
        }

        bool tuneAlt, muteFlag;
        void ParseFlags()
        {
            string url = Application.absoluteURL ?? ""; int h = url.IndexOf('#');
            if (h < 0) return;
            foreach (var tok in url.Substring(h + 1).Split('#', '&'))
            {
                if (tok.Length == 0) continue; var kv = tok.Split('='); var k = kv[0]; var v = kv.Length > 1 ? kv[1] : null;
                if (k == "calm") calm = true; else if (k == "mute") muteFlag = true; else if (k == "test") testHooks = true; else if (k == "stress") stress = true;
                else if (k == "tune" && v == "alt") tuneAlt = true; else if (k == "seed" && double.TryParse(v, out var s)) seed = s;
            }
        }

        void SetupScene()
        {
            // fog and ambient from the palette: cool sky above, the glow's orange from below (hemisphere uplight)
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Exponential; RenderSettings.fogColor = look.Fog; RenderSettings.fogDensity = (float)look.L["fogDensity"].D;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            float hi = (float)look.L["hemiIntensity"].D;
            // the prototype's wall shader adds a cool fill (visual.wall.fill x fillIntensity) on top of the hemisphere light;
            // in URP that fill is the horizon band of the trilight ambient, which is what the vertical walls see
            float fillI = look.VF("wall", "fillIntensity");
            RenderSettings.ambientSkyColor = look.HemiSky * hi * 2.3f; RenderSettings.ambientEquatorColor = look.VC("wall", "fill") * fillI * 0.44f; RenderSettings.ambientGroundColor = look.HemiGround * hi * 1.15f;
            RenderSettings.skybox = null;
            mainCamera.clearFlags = CameraClearFlags.SolidColor; mainCamera.backgroundColor = look.Fog;
            headlamp.color = look.Headlamp; headlamp.spotAngle = 2f * (float)look.L["headlampAngleDeg"].D; headlamp.innerSpotAngle = headlamp.spotAngle * (1 - (float)look.L["headlampPenumbra"].D); // three.js angle is the half-angle, Unity spotAngle the full cone
            headlamp.range = (float)look.L["headlampDistance"].D; headlamp.intensity = (float)look.L["headlampIntensity"].D; // candela with inverse-square falloff in both renderers headlamp.shadows = LightShadows.None;
            if (CinemachineImpulseManager.Instance != null) CinemachineImpulseManager.Instance.IgnoreTimeScale = true;
            var d = impulse.ImpulseDefinition; d.ImpulseType = CinemachineImpulseDefinition.ImpulseTypes.Uniform; d.ImpulseShape = CinemachineImpulseDefinition.ImpulseShapes.Bump; d.ImpulseDuration = 0.25f;
        }

        // ------------------------------------------------------------------ input (Input System actions only)
        void OnEnable()
        {
            map = assets.actions.FindActionMap("Lightwell", true);
            aPress = map.FindAction("Press", true); aPoint = map.FindAction("Point", true); aPause = map.FindAction("Pause", true);
            aPress.performed += OnPress; aPress.canceled += OnPress; aPoint.performed += OnPoint; aPause.performed += OnPauseAction;
            map.Enable();
        }

        void OnDisable()
        {
            if (map == null) return;
            aPress.performed -= OnPress; aPress.canceled -= OnPress; aPoint.performed -= OnPoint; aPause.performed -= OnPauseAction;
            map.Disable();
        }

        static int KeyOf(InputControl c, out TouchControl touch)
        {
            touch = c.parent as TouchControl;
            if (touch != null) return 1000 + touch.touchId.ReadValue();
            return -1 - c.device.deviceId; // mouse / pen
        }

        void OnPoint(InputAction.CallbackContext ctx)
        {
            int key = KeyOf(ctx.control, out var touch);
            if (touch != null) lastTouchAt = Time.unscaledTime;
            if (!pointers.TryGetValue(key, out var p)) pointers[key] = p = new Ptr();
            p.pos = ctx.ReadValue<Vector2>();
        }

        void OnPress(InputAction.CallbackContext ctx)
        {
            int key = KeyOf(ctx.control, out var touch);
            Vector2 pos;
            if (touch != null) { pos = touch.position.ReadValue(); lastTouchAt = Time.unscaledTime; }
            else
            {
                // a browser follows each tap with compatibility mouse events: a touch already fired this shot
                if (Time.unscaledTime - lastTouchAt < 0.8f) return;
                pos = pointers.TryGetValue(key, out var mp) ? mp.pos : (Vector2)(ctx.control.device is Pointer ptr ? ptr.position.ReadValue() : Vector2.zero);
            }
            bool down = ctx.ReadValue<float>() > 0.5f;
            presses.Add((key, down, pos)); // acted on in Update, after the over-UI test
        }

        void OnPauseAction(InputAction.CallbackContext ctx) { pauseRequested = true; }

        Vector2 ToCss(Vector2 screen) => new Vector2(screen.x / cssScale, (Screen.height - screen.y) / cssScale);
        Vector2 ToScreen(double cx, double cy) => new Vector2((float)cx * cssScale, Screen.height - (float)cy * cssScale);

        void HandleInput(float now)
        {
            if (pauseRequested) { pauseRequested = false; if (State == RunState.Playing) Pause(); else if (State == RunState.Paused) Resume(); }
            foreach (var (key, down, pos) in presses)
            {
                if (!pointers.TryGetValue(key, out var p)) pointers[key] = p = new Ptr();
                p.pos = pos;
                if (!down) { p.down = false; p.holding = false; continue; }
                if (hud.PointerOverUi(pos)) continue; // a press on UI is not a press on the game
                p.down = true; p.downAt = now; p.holding = false;
                OnGamePress(ToCss(pos), now);
            }
            presses.Clear();
            // hold: automatic fire at a reticle above the finger so the thumb does not cover the target
            bool anyHold = false; Vector2 holdPos = Vector2.zero;
            foreach (var p in pointers.Values)
            {
                if (!p.down || State != RunState.Playing) continue;
                if ((now - p.downAt) * 1000 >= Cfg.Gun.HoldThresholdMs)
                {
                    p.holding = true; var css = ToCss(p.pos); float ry = css.y - (float)Cfg.Gun.ReticleOffsetPx;
                    anyHold = true; holdPos = ToScreen(css.x, ry);
                    var r = gun.Hold(now * 1000, css.x, ry); if (r.HasValue) OnGun(r.Value, now);
                }
            }
            hud.Reticle(anyHold, holdPos);
        }

        void OnGamePress(Vector2 css, float now)
        {
            switch (State)
            {
                case RunState.Title: StartRun(); OnGun(gun.Tap(now * 1000, css.x, css.y), now); break;
                case RunState.Playing: OnGun(gun.Tap(now * 1000, css.x, css.y), now); break;
                case RunState.Over: if (overAt >= 0 && now - overAt > Cfg.TipSeconds + Cfg.Feel.RestartLockMs / 1000) Restart(); break;
            }
        }

        // ------------------------------------------------------------------ run-state transitions (public: driven by checks)
        void SetState(RunState s) { State = s; StateChanged?.Invoke(s); }

        public void StartRun()
        {
            if (State != RunState.Title) return;
            sfx.Begin(); hud.Clear(); Sim.Start(); startedAt = Time.unscaledTime; SetState(RunState.Playing);
        }

        public void Pause()
        {
            if (State != RunState.Playing) return;
            SetState(RunState.Paused); hud.SetPause(true, !sfx.Muted); sfx.SetPaused(true); sfx.Play("click");
        }

        public void Resume()
        {
            if (State != RunState.Paused) return;
            sfx.SetPaused(false); hud.SetPause(false, !sfx.Muted); sfx.Play("click"); SetState(RunState.Playing);
        }

        public void ToggleSound()
        {
            sfx.Muted = !sfx.Muted; sfx.ApplyBed(); hud.SetPause(State == RunState.Paused, !sfx.Muted); sfx.Play("click");
        }

        public void Restart()
        {
            runIndex++; Sim.Reset(seed + runIndex); gun.Reset(); hs.Remaining = 0; acc = 0; overAt = -1; tipK = 0; flashUntil.Clear();
            sfx.ClearThuds(); hud.Clear(); hud.ShowCard(false); hud.Score(0, true); hud.Lives(Sim.Lives); fadeA = 0.85f; titleFade = 0;
            sfx.Begin(); Sim.Start(); startedAt = Time.unscaledTime; sfx.Play("click"); SetState(RunState.Playing);
        }

        /// <summary>Fires one shot at a point given in CSS-style pixels (top-left origin), as a tap would.</summary>
        public void FireAt(Vector2 css) { OnGamePress(css, Time.unscaledTime); }

        /// <summary>The marked opening climber's head, in CSS-style pixels; used by checks to tap it.</summary>
        public Vector2 MarkedHeadCss()
        {
            var z = Sim.Find(Sim.MarkedId); if (z == null) return Vector2.zero; var g = Sim.GetGeom(z); var p = Cam.Project(g.HeadC[0], g.HeadC[1], g.HeadC[2]);
            return new Vector2((float)p.X, (float)p.Y);
        }

        // ------------------------------------------------------------------ shooting
        void OnGun(GunOut r, float now)
        {
            if (r.Dry) { sfx.Play("dry", 0.7f); return; }
            if (!r.Fired) return;
            Shoot(r.X, r.Y, r.Spread, now);
            if (r.Reload) sfx.Play("reload", 0.8f);
        }

        void Shoot(double cx, double cy, double spread, float now)
        {
            var ray = Cam.Ray(cx, cy); var d = ray.D;
            if (spread > 0)
            {
                double a = gunRng.Next() * System.Math.PI * 2, m = System.Math.Tan(spread * System.Math.PI / 180) * System.Math.Sqrt(gunRng.Next());
                var nd = new[] { d[0] + System.Math.Cos(a) * m, d[1] + System.Math.Sin(a) * m, d[2] }; double n = System.Math.Sqrt(nd[0] * nd[0] + nd[1] * nd[1] + nd[2] * nd[2]);
                d = new[] { nd[0] / n, nd[1] / n, nd[2] / n };
            }
            var assist = Aim.PickAssist(Sim.Zombies, Cam, cx, cy, Cfg.Gun, Cfg);
            var res = Sim.Shoot(ray.O, d, assist);
            ShotsFired++; LastShotFrame = FrameIndex;
            Vector3 hit = WellView.U(res.Point[0], res.Point[1], res.Point[2]);
            fx.Tracer(fx.GunPoint, hit, now, (float)Cfg.Feel.TracerMs / 1000f * 1.6f);
            fx.MuzzleFlash(fx.GunPoint, Quaternion.LookRotation(hit - fx.GunPoint), now); LastMuzzleFrame = FrameIndex;
            Shake(Cfg.Feel.TraumaShot, 0.12f); trauma.AddKick(Cfg.Gun.KickDeg);
            fovPunch = Mathf.Max(fovPunch, look.VF("post", "fovPunchShot")); flashA = Mathf.Max(flashA, calm ? 0 : look.VF("post", "flashShot"));
            sfx.Play("gun", 0.85f, 0.95f + 0.1f * (float)gunRng.Next(), (float)((cx / Cam.W) * 2 - 1) * 0.4f);
        }

        void Shake(double amount, float duration)
        {
            trauma.Add(amount);
            if (calm || impulse == null) return;
            impulse.ImpulseDefinition.ImpulseDuration = duration;
            impulse.GenerateImpulseWithVelocity(Random.insideUnitSphere.normalized * (float)amount * 0.9f);
        }

        // ------------------------------------------------------------------ sim events -> feel
        float lastWhoosh; int whooshes;
        void OnSimEvent(SimEvent ev)
        {
            float now = Time.unscaledTime;
            switch (ev.E)
            {
                case "hit":
                {
                    var z = Sim.Find(ev.Id); var n = z != null ? new Vector3((float)z.Nx, 0, (float)z.Ny) : Vector3.up;
                    if (ev.Part == "head") sfx.Play("head", 0.8f); else sfx.Play("tick", 0.8f);
                    if (!ev.Killed) { zviews.Flash(ev.Id, now + (float)Cfg.Feel.FlashMs / 1000f); zviews.Flinch(ev.Id, now); }
                    if (ev.P != null) fx.Burst(WellView.U(ev.P[0], ev.P[1], ev.P[2]), ev.Killed ? 0 : 6, n, false);
                    break;
                }
                case "kill":
                {
                    bool head = ev.Part == "head", brute = ev.Type == "brute";
                    sfx.Play("kill", 0.9f, brute ? 0.7f : 1f);
                    Shake(brute ? Cfg.Feel.TraumaBrute : head ? Cfg.Feel.TraumaHead : Cfg.Feel.TraumaKill, brute ? 0.45f : 0.22f);
                    hs.Request(brute ? Cfg.Feel.HitstopBruteMs : head ? Cfg.Feel.HitstopHeadMs : Cfg.Feel.HitstopBodyMs, now * 1000, "kill");
                    var z = Sim.Find(ev.Id); var n = z != null ? new Vector3((float)z.Nx, 0, (float)z.Ny) : Vector3.up;
                    var last = Sim.Log.Count > 1 ? Sim.Log[Sim.Log.Count - 2] : null;
                    Vector3 p = last != null && last.E == "hit" && last.P != null ? WellView.U(last.P[0], last.P[1], last.P[2]) : WellView.U(ev.X, ev.Y, -ev.Depth);
                    fx.Burst(p, head ? Cfg.Feel.DustHead : Cfg.Feel.DustKill, n, true);
                    zviews.Flash(ev.Id, now + (float)Cfg.Feel.FlashMs / 1000f);
                    fovPunch = Mathf.Max(fovPunch, look.VF("post", brute ? "fovPunchBrute" : "fovPunchKill"));
                    if (!calm) flashA = Mathf.Max(flashA, look.VF("post", "flashKill"));
                    hud.Score(Sim.Score, false);
                    break;
                }
                case "fall":
                    if (now - lastWhoosh > 0.15f) { whooshes = 0; lastWhoosh = now; }
                    if (whooshes++ < 2) { var z = Sim.Find(ev.Id); sfx.Play("whoosh", 0.5f, 1f, z != null ? PanOf(z) : 0); }
                    break;
                case "knock": hud.Score(Sim.Score, false); break;
                case "thud":
                    if (thudLimit.Accept(ev.At)) { var z = Sim.Find(ev.Id); sfx.Thud(ev.Delay, z != null ? PanOf(z) * 0.5f : 0, 0.55f); }
                    break;
                case "chain":
                {
                    var c = Sim.Cfg; var pos = Cam.Project(ev.X, ev.Y, -ev.Depth);
                    hud.Chain(ev.Chain, ToScreen(pos.X, pos.Y), ev.Links, now, (float)c.CounterSeconds);
                    sfx.Play("link" + Mathf.Min(11, ev.Links - 2), 0.75f, 1f, (float)((pos.X / Cam.W) * 2 - 1) * 0.6f);
                    if (ev.Links == 3) hs.Request(Cfg.Feel.HitstopChain3Ms, now * 1000, "chain3");
                    if (ev.Links >= 5) Shake(0.1, 0.2f);
                    break;
                }
                case "grab": sfx.GrabStart(); break;
                case "screech": sfx.Play("screech", 0.45f); break;
                case "lifeLost": sfx.Play("lifeLost", 0.9f); Shake(Cfg.Feel.TraumaLife, 0.6f); hud.Lives(Sim.Lives); break;
                case "over":
                {
                    overAt = now; bool newBest = ev.Score > Best && ev.Score > 0; if (newBest) Best = ev.Score;
                    try { PlayerPrefs.SetInt("lightwell.best", Best); PlayerPrefs.Save(); } catch { /* sandboxed: in-memory best */ }
                    hud.Best(Best); hud.ShowCard(true, (float)ev.Held, ev.Dropped, ev.BestChain, ev.Score, Best, newBest);
                    if (newBest) sfx.Play("sting", 0.7f);
                    SetState(RunState.Over);
                    break;
                }
            }
        }

        float PanOf(Zombie z) { var p = Cam.Project(z.X, z.Y, -z.Depth); return (float)((p.X / Cam.W) * 2 - 1); }

        // ------------------------------------------------------------------ frame
        void Layout(bool force)
        {
            if (!force && Screen.width == lastW && Screen.height == lastH) return;
            lastW = Screen.width; lastH = Screen.height;
            cssScale = Mathf.Clamp(Screen.dpi > 0 ? Screen.dpi / 96f : 1f, 1f, 4f);
#if UNITY_EDITOR
            cssScale = 1f;
#endif
            Cam = new WellCamera(Screen.width / cssScale, Screen.height / cssScale, Cfg);
            Sim.ThumbWall = Cam.ThumbWall;
            // the Unity camera is the sim's pinhole camera: straight down, screen-up along the shaft's long axis
            var up = WellView.U(Cam.Up[0], Cam.Up[1], Cam.Up[2]);
            baseRot = Quaternion.LookRotation(Vector3.down, up); baseFov = (float)Cam.FovDeg; baseCamPos = new Vector3(0, (float)Cfg.CamZ, 0);
            wellCam.transform.SetPositionAndRotation(baseCamPos, baseRot);
            var lens = wellCam.Lens; lens.FieldOfView = baseFov; lens.NearClipPlane = 0.05f; lens.FarClipPlane = 140f; wellCam.Lens = lens;
            headlamp.transform.SetPositionAndRotation(baseCamPos, baseRot);
            var gp = Cam.AtDepth(Cam.W / 2, Cam.H * 1.04, 1.4); fx.GunPoint = WellView.U(gp[0], gp[1], gp[2]);
        }

        void Update()
        {
            FrameIndex++;
            float now = Time.unscaledTime, dt = Mathf.Min(0.1f, Time.unscaledDeltaTime);
            if (frameTimes.Count >= 600) frameTimes.RemoveAt(0); frameTimes.Add(Time.unscaledDeltaTime * 1000f);
            Layout(false);
            HandleInput(now);
            foreach (var r in gun.Update(now * 1000)) { if (r.Fired) OnGun(r, now); if (r.Reloaded) sfx.Play("reload", 0.5f, 1.2f); }

            float simDt = 0;
            if (State == RunState.Playing || State == RunState.Over)
            {
                double frozen = hs.Consume(dt); simDt = dt - (float)frozen;
                acc += simDt; int steps = 0; float step = (float)Cfg.Step;
                while (acc >= step && steps < Cfg.MaxCatchupSteps) { Sim.Step(); acc -= step; steps++; }
                if (steps >= Cfg.MaxCatchupSteps) acc = 0;
            }
            else if (State == RunState.Title) simDt = dt;
            vt += simDt;

            zviews.Sync(Sim, vt, now, simDt, Sim.MarkedId, State == RunState.Title || (State == RunState.Playing && Sim.Time < 2.5));
            well.Update(now); fx.Update(now); sfx.Update();
            UpdateGrab(now);
            UpdateCamera(now, dt);
            UpdateShell(now, dt);
            if (State == RunState.Playing) UpdateGroans(now);
            hud.Update(now, dt);
            if (testHooks) TestHooks.Report(this, frameTimes);
        }

        readonly Dictionary<string, float> edgeLit = new Dictionary<string, float>(); readonly string[] edgeNames = { "top", "bottom", "left", "right" };
        void UpdateGrab(float now)
        {
            bool any = false; float prog = 0; edgeLit["top"] = 0; edgeLit["bottom"] = 0; edgeLit["left"] = 0; edgeLit["right"] = 0; var lit = edgeLit;
            foreach (var z in Sim.Zombies)
            {
                if (z.State != ZState.Grab) continue;
                any = true; prog = Mathf.Max(prog, (float)(z.GrabT / Cfg.GrabDuration));
                var e = Cam.EdgeOf(z.Wall); float pulse = 0.5f + 0.5f * Mathf.Sin(now * Mathf.PI * 2 * 2f); // 2 Hz, under the 3 Hz flash limit
                lit[e] = Mathf.Max(lit[e], calm ? 0 : 0.35f + 0.55f * pulse);
            }
            foreach (var e in edgeNames) hud.Edge(e, lit[e]);
            sfx.Grab(any && State == RunState.Playing, prog);
        }

        void UpdateCamera(float now, float dt)
        {
            trauma.Update(dt);
            if (State == RunState.Over && overAt >= 0) tipK = Mathf.Clamp01((now - overAt) / (float)Cfg.TipSeconds);
            else tipK = Mathf.MoveTowards(tipK, 0, dt * 4f);
            fovPunch = Mathf.MoveTowards(fovPunch, 0, dt * 1000f / look.VF("post", "fovPunchMs") * 0.05f);
            float tip = calm ? 0 : (float)Cfg.TipDeg * Ease.OutCubic(tipK);
            // kick and the last-life tip rotate the rig; shake itself comes from the Cinemachine impulse listener
            var right = baseRot * Vector3.right;
            wellCam.transform.rotation = Quaternion.AngleAxis(-(float)trauma.Kick - tip, right) * baseRot;
            var lens = wellCam.Lens; lens.FieldOfView = baseFov * (1 - fovPunch) * (1 + 0.04f * Ease.OutCubic(tipK)); wellCam.Lens = lens;
        }

        void UpdateShell(float now, float dt)
        {
            // title fades out on the first tap; the HUD shows during a run; the card animates in after the tip
            titleFade = Mathf.MoveTowards(titleFade, State == RunState.Title ? 1 : 0, dt / 0.3f);
            hud.SetTitle(titleFade > 0.001f, titleFade); if (State == RunState.Title) hud.PulsePrompt(now);
            hud.SetHudVisible(State != RunState.Title);
            hud.Ammo(gun.Ammo, gun.Reloading, gun.Reloading ? 1 - Mathf.Clamp01((float)((gun.ReloadEnd - now * 1000) / (Cfg.Gun.ReloadSeconds * 1000))) : 0);
            fadeA = Mathf.MoveTowards(fadeA, 0, dt / 0.3f); hud.SetFade(fadeA);
            flashA = Mathf.MoveTowards(flashA, 0, dt / Mathf.Max(0.02f, look.VF("post", "flashKillMs") / 1000f) * 0.2f); hud.SetFlash(flashA);
            if (State == RunState.Over && overAt >= 0) hud.CardAnim(Mathf.Clamp01((now - overAt - (float)Cfg.TipSeconds * 0.6f) / 0.4f), now);
        }

        void UpdateGroans(float now)
        {
            if (Sim.Time < groanAt) return;
            groanAt = (float)Sim.Time + 2f + Random.value * 3f;
            Zombie pick = null; int n = 0;
            foreach (var z in Sim.Zombies) if (z.State == ZState.Climb && Random.Range(0, ++n) == 0) pick = z;
            if (pick == null) return;
            float vol = Mathf.Clamp01(1.1f - (float)pick.Depth / 30f) * 0.55f;
            sfx.Play("groan" + Random.Range(0, 3), vol, pick.Type == "brute" ? 0.8f : pick.Type == "sprinter" ? 1.15f : 1f, PanOf(pick));
        }

        void OnApplicationFocus(bool focus) { if (!focus && State == RunState.Playing) Pause(); }
        void OnApplicationPause(bool paused) { if (paused && State == RunState.Playing) Pause(); }
    }
}
