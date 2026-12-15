// uGUI HUD and shell, built in code: title, HUD (score, best, lives, ammo, pause), chain counters, grab edges,
// pause panel, summary card, fade and flash scrims. Portrait layout, Scale With Screen Size, safe-area root.
// Text: white with a #1A1820 outline (art direction), amber for reward numbers.
using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace Lightwell.Game
{
    public sealed class Hud
    {
        public Canvas Canvas; public RectTransform Root, Safe; public Button PauseButton;
        readonly Look look; readonly Font font; Sprite white, round, disc, ringS, edgeS;
        Text score, best, title, prompt, tagline; RectTransform titleGroup, livesRow, ammoRow, reticle;
        readonly List<Image> lifePips = new List<Image>(), ammoPips = new List<Image>();
        readonly Dictionary<string, Image> edges = new Dictionary<string, Image>();
        Image fade, flash; GameObject card, pausePanel; Text cTime, cDrop, cChain, cScore, cBest, cNew, cPrompt, soundLabel;
        readonly List<(RectTransform rt, Text t, int chain, float t0, float until, Vector2 at, float popT)> counters = new List<(RectTransform, Text, int, float, float, Vector2, float)>();
        float shownScore, targetScore, scorePopT = -10, livesPopT = -10; int lastLives = -1;
        public Action OnPause, OnResume, OnRestart, OnToggleSound;

        public Hud(Look look, GameAssets assets, Transform parent)
        {
            this.look = look;
            font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            white = Sprite.Create(Texture2D.whiteTexture, new Rect(0, 0, 4, 4), new Vector2(0.5f, 0.5f));
            round = Sprite.Create(RoundRect(64, 18), new Rect(0, 0, 64, 64), new Vector2(0.5f, 0.5f), 100, 0, SpriteMeshType.FullRect, new Vector4(20, 20, 20, 20));
            disc = Sprite.Create(RoundRect(64, 32), new Rect(0, 0, 64, 64), new Vector2(0.5f, 0.5f));
            ringS = Sprite.Create(assets.ring, new Rect(0, 0, assets.ring.width, assets.ring.height), new Vector2(0.5f, 0.5f));
            edgeS = Sprite.Create(assets.edge, new Rect(0, 0, assets.edge.width, assets.edge.height), new Vector2(0.5f, 0.5f));

            var cg = new GameObject("HUD", typeof(RectTransform)); cg.transform.SetParent(parent, false);
            Canvas = cg.AddComponent<Canvas>(); Canvas.renderMode = RenderMode.ScreenSpaceOverlay; Canvas.sortingOrder = 10; Canvas.pixelPerfect = false;
            var sc = cg.AddComponent<CanvasScaler>(); sc.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize; sc.referenceResolution = new Vector2(390, 844);
            sc.screenMatchMode = CanvasScaler.ScreenMatchMode.MatchWidthOrHeight; sc.matchWidthOrHeight = 0.5f;
            cg.AddComponent<GraphicRaycaster>();
            Root = (RectTransform)cg.transform;

            // full-bleed layers (outside the safe area): danger edges
            foreach (var e in new[] { "top", "bottom", "left", "right" })
            {
                var im = Img(Root, "Edge_" + e, edgeS, look.Danger); im.raycastTarget = false; var rt = im.rectTransform;
                const float th = 120;
                switch (e)
                {
                    case "top": Anchor(rt, new Vector2(0, 1), new Vector2(1, 1), new Vector2(0.5f, 1)); rt.sizeDelta = new Vector2(0, th); rt.localRotation = Quaternion.Euler(0, 0, 180); rt.pivot = new Vector2(0.5f, 0); break;
                    case "bottom": Anchor(rt, new Vector2(0, 0), new Vector2(1, 0), new Vector2(0.5f, 0)); rt.sizeDelta = new Vector2(0, th); break;
                    case "left": Anchor(rt, new Vector2(0, 0.5f), new Vector2(0, 0.5f), new Vector2(0.5f, 0)); rt.sizeDelta = new Vector2(3000, th); rt.localRotation = Quaternion.Euler(0, 0, -90); break;
                    default: Anchor(rt, new Vector2(1, 0.5f), new Vector2(1, 0.5f), new Vector2(0.5f, 0)); rt.sizeDelta = new Vector2(3000, th); rt.localRotation = Quaternion.Euler(0, 0, 90); break;
                }
                im.color = Clear(look.Danger); edges[e] = im;
            }

            var sg = new GameObject("SafeArea", typeof(RectTransform)); sg.transform.SetParent(Root, false); Safe = (RectTransform)sg.transform;
            Anchor(Safe, Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f)); Safe.offsetMin = Safe.offsetMax = Vector2.zero; sg.AddComponent<SafeAreaFitter>();

            // HUD: score + best (top-left), lives (top-centre), pause (top-right), ammo (bottom-centre)
            score = Label(Safe, "Score", "0", 34, TextAnchor.UpperLeft, look.UiText); Place(score.rectTransform, new Vector2(0, 1), new Vector2(18, -14), new Vector2(220, 46), new Vector2(0, 1));
            best = Label(Safe, "Best", "BEST 0", 14, TextAnchor.UpperLeft, look.Reward); Place(best.rectTransform, new Vector2(0, 1), new Vector2(20, -58), new Vector2(200, 22), new Vector2(0, 1));
            livesRow = Row(Safe, "Lives", new Vector2(0.5f, 1), new Vector2(0, -26), 3, 22, 10, lifePips, true);
            ammoRow = Row(Safe, "Ammo", new Vector2(0.5f, 0), new Vector2(0, 26), 12, 7, 5, ammoPips, false);
            {
                var bgo = new GameObject("PauseButton", typeof(RectTransform)); bgo.transform.SetParent(Safe, false);
                var bim = bgo.AddComponent<Image>(); bim.sprite = round; bim.type = Image.Type.Sliced; var bc = look.CardPanel; bc.a = 0.55f; bim.color = bc;
                PauseButton = bgo.AddComponent<Button>(); PauseButton.targetGraphic = bim; Tint(PauseButton);
                Place((RectTransform)bgo.transform, new Vector2(1, 1), new Vector2(-12, -12), new Vector2(56, 56), new Vector2(1, 1));
                for (int i = 0; i < 2; i++) { var bar = Img(bgo.transform, "Bar", white, look.CardText); bar.raycastTarget = false; Place(bar.rectTransform, new Vector2(0.5f, 0.5f), new Vector2(i == 0 ? -7 : 7, 0), new Vector2(6, 22), new Vector2(0.5f, 0.5f)); }
                PauseButton.onClick.AddListener(() => OnPause?.Invoke());
            }
            reticle = Img(Safe, "Reticle", ringS, look.Tracer).rectTransform; reticle.sizeDelta = new Vector2(44, 44); reticle.GetComponent<Image>().raycastTarget = false; reticle.gameObject.SetActive(false);

            // chain counters (pool)
            for (int i = 0; i < 6; i++)
            {
                var t = Label(Root, "Chain" + i, "x2", 44, TextAnchor.MiddleCenter, look.UiText); t.fontStyle = FontStyle.Bold; t.rectTransform.sizeDelta = new Vector2(220, 80);
                t.gameObject.SetActive(false); counters.Add((t.rectTransform, t, -1, 0, 0, Vector2.zero, 0));
            }

            // title: the live well is the backdrop; name at ~60% height, prompt at ~25%
            {
                var tg = new GameObject("Title", typeof(RectTransform)); tg.transform.SetParent(Safe, false); titleGroup = (RectTransform)tg.transform;
                Anchor(titleGroup, Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f)); titleGroup.offsetMin = titleGroup.offsetMax = Vector2.zero;
                title = Label(titleGroup, "Name", "LIGHTWELL", 50, TextAnchor.MiddleCenter, look.Reward); title.fontStyle = FontStyle.Bold;
                Place(title.rectTransform, new Vector2(0.5f, 0.62f), Vector2.zero, new Vector2(380, 70), new Vector2(0.5f, 0.5f));
                title.gameObject.AddComponent<Shadow>().effectColor = new Color(look.WindowDark.r, look.WindowDark.g, look.WindowDark.b, 0.9f);
                tagline = Label(titleGroup, "Tagline", "HOLD THE RIM", 13, TextAnchor.MiddleCenter, look.CardText); Place(tagline.rectTransform, new Vector2(0.5f, 0.62f), new Vector2(0, -44), new Vector2(380, 24), new Vector2(0.5f, 0.5f));
                prompt = Label(titleGroup, "Prompt", "T A P", 22, TextAnchor.MiddleCenter, look.CardText); Place(prompt.rectTransform, new Vector2(0.5f, 0.25f), Vector2.zero, new Vector2(300, 40), new Vector2(0.5f, 0.5f));
            }

            // pause panel
            {
                pausePanel = new GameObject("PausePanel", typeof(RectTransform)); pausePanel.transform.SetParent(Root, false);
                var dim = pausePanel.AddComponent<Image>(); dim.sprite = white; var dc = look.CardPanel; dc.a = 0.72f; dim.color = dc;
                Anchor((RectTransform)pausePanel.transform, Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f)); ((RectTransform)pausePanel.transform).offsetMin = ((RectTransform)pausePanel.transform).offsetMax = Vector2.zero;
                var h = Label(pausePanel.transform, "Paused", "PAUSED", 34, TextAnchor.MiddleCenter, look.CardText); h.fontStyle = FontStyle.Bold; Place(h.rectTransform, new Vector2(0.5f, 0.66f), Vector2.zero, new Vector2(300, 50), new Vector2(0.5f, 0.5f));
                MakeButton(pausePanel.transform, "Resume", "RESUME", new Vector2(0.5f, 0.52f), () => OnResume?.Invoke(), true);
                MakeButton(pausePanel.transform, "Restart", "RESTART", new Vector2(0.5f, 0.42f), () => OnRestart?.Invoke(), false);
                soundLabel = MakeButton(pausePanel.transform, "Sound", "SOUND: ON", new Vector2(0.5f, 0.32f), () => OnToggleSound?.Invoke(), false);
                pausePanel.SetActive(false);
            }

            // summary card
            {
                card = new GameObject("Card", typeof(RectTransform)); card.transform.SetParent(Safe, false);
                var bg = card.AddComponent<Image>(); bg.raycastTarget = false; bg.sprite = round; bg.type = Image.Type.Sliced; var pc = look.CardPanel; pc.a = 0.85f; bg.color = pc;
                Place((RectTransform)card.transform, new Vector2(0.5f, 0.5f), new Vector2(0, 20), new Vector2(300, 330), new Vector2(0.5f, 0.5f));
                var head = Label(card.transform, "Head", "THE WELL TOOK YOU", 17, TextAnchor.MiddleCenter, look.CardText); head.fontStyle = FontStyle.Bold; Place(head.rectTransform, new Vector2(0.5f, 1), new Vector2(0, -34), new Vector2(280, 30), new Vector2(0.5f, 0.5f));
                Text Stat(string name, string label, float y, Color c, int size)
                {
                    var l = Label(card.transform, name + "L", label, 14, TextAnchor.MiddleLeft, look.CardText); Place(l.rectTransform, new Vector2(0, 1), new Vector2(28, y), new Vector2(160, 28), new Vector2(0, 0.5f));
                    var v = Label(card.transform, name, "0", size, TextAnchor.MiddleRight, c); v.fontStyle = FontStyle.Bold; Place(v.rectTransform, new Vector2(1, 1), new Vector2(-28, y), new Vector2(150, 34), new Vector2(1, 0.5f)); return v;
                }
                cTime = Stat("Time", "HELD", -78, look.CardText, 20); cDrop = Stat("Dropped", "DROPPED", -112, look.CardText, 20);
                cChain = Stat("Chain", "BEST CHAIN", -146, look.Reward, 24); cScore = Stat("Score", "SCORE", -186, look.UiText, 30); cBest = Stat("BestV", "BEST", -222, look.Reward, 20);
                cNew = Label(card.transform, "NewBest", "NEW BEST", 15, TextAnchor.MiddleCenter, look.Reward); cNew.fontStyle = FontStyle.Bold; Place(cNew.rectTransform, new Vector2(0.5f, 0), new Vector2(0, 76), new Vector2(200, 24), new Vector2(0.5f, 0.5f));
                cPrompt = Label(card.transform, "Again", "TAP TO GO AGAIN", 14, TextAnchor.MiddleCenter, look.CardText); Place(cPrompt.rectTransform, new Vector2(0.5f, 0), new Vector2(0, 36), new Vector2(260, 24), new Vector2(0.5f, 0.5f));
                card.SetActive(false);
            }

            // scrims: warm flash and the fade overlay, full-bleed, topmost, never block input
            flash = Img(Root, "Flash", white, Clear(look.Muzzle)); Stretch(flash.rectTransform); flash.raycastTarget = false;
            fade = Img(Root, "Fade", white, look.WindowDark); Stretch(fade.rectTransform); fade.raycastTarget = false;
        }

        // ---------------------------------------------------------------- builders
        static Color Clear(Color c) { c.a = 0; return c; }
        static void Anchor(RectTransform rt, Vector2 min, Vector2 max, Vector2 pivot) { rt.anchorMin = min; rt.anchorMax = max; rt.pivot = pivot; }
        static void Stretch(RectTransform rt) { Anchor(rt, Vector2.zero, Vector2.one, new Vector2(0.5f, 0.5f)); rt.offsetMin = rt.offsetMax = Vector2.zero; }
        static void Place(RectTransform rt, Vector2 anchor, Vector2 pos, Vector2 size, Vector2 pivot) { rt.anchorMin = rt.anchorMax = anchor; rt.pivot = pivot; rt.anchoredPosition = pos; rt.sizeDelta = size; }

        Image Img(Transform parent, string name, Sprite s, Color c)
        {
            var go = new GameObject(name, typeof(RectTransform)); go.transform.SetParent(parent, false);
            var im = go.AddComponent<Image>(); im.sprite = s; im.color = c; return im;
        }

        Text Label(Transform parent, string name, string text, int size, TextAnchor anchor, Color c)
        {
            var go = new GameObject(name, typeof(RectTransform)); go.transform.SetParent(parent, false);
            var t = go.AddComponent<Text>(); t.font = font; t.text = text; t.fontSize = size; t.alignment = anchor; t.color = c; t.raycastTarget = false;
            t.horizontalOverflow = HorizontalWrapMode.Overflow; t.verticalOverflow = VerticalWrapMode.Overflow;
            var o = go.AddComponent<Outline>(); o.effectColor = look.UiOutline; o.effectDistance = new Vector2(2, -2);
            return t;
        }

        void Tint(Button b)
        {
            var cb = b.colors; cb.normalColor = Color.white; cb.highlightedColor = new Color(1, 0.95f, 0.85f); cb.pressedColor = look.Reward; cb.fadeDuration = 0.06f; b.colors = cb;
        }

        Text MakeButton(Transform parent, string name, string label, Vector2 anchor, Action onClick, bool primary)
        {
            var go = new GameObject(name, typeof(RectTransform)); go.transform.SetParent(parent, false);
            var im = go.AddComponent<Image>(); im.sprite = round; im.type = Image.Type.Sliced; im.color = primary ? look.Reward : new Color(look.Wall.r, look.Wall.g, look.Wall.b, 0.95f);
            var b = go.AddComponent<Button>(); b.targetGraphic = im; Tint(b); b.onClick.AddListener(() => onClick());
            Place((RectTransform)go.transform, anchor, Vector2.zero, new Vector2(220, 58), new Vector2(0.5f, 0.5f));
            var t = Label(go.transform, "Label", label, 19, TextAnchor.MiddleCenter, primary ? look.WindowDark : look.CardText); t.fontStyle = FontStyle.Bold; Stretch(t.rectTransform);
            if (primary) UnityEngine.Object.Destroy(t.GetComponent<Outline>());
            return t;
        }

        RectTransform Row(Transform parent, string name, Vector2 anchor, Vector2 pos, int n, float size, float gap, List<Image> into, bool pips)
        {
            var go = new GameObject(name, typeof(RectTransform)); go.transform.SetParent(parent, false); var rt = (RectTransform)go.transform;
            float w = n * size + (n - 1) * gap; Place(rt, anchor, pos, new Vector2(w, pips ? size : size * 2.6f), new Vector2(0.5f, 0.5f));
            for (int i = 0; i < n; i++)
            {
                var im = Img(rt, "Pip" + i, pips ? disc : round, pips ? look.Reward : look.Tracer); im.raycastTarget = false;
                if (!pips) im.type = Image.Type.Sliced;
                Place(im.rectTransform, new Vector2(0, 0.5f), new Vector2(i * (size + gap) + size / 2, 0), pips ? new Vector2(size, size) : new Vector2(size, size * 2.6f), new Vector2(0.5f, 0.5f));
                into.Add(im);
            }
            return rt;
        }

        static Texture2D RoundRect(int s, int r)
        {
            var t = new Texture2D(s, s, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Bilinear };
            var px = new Color32[s * s];
            for (int y = 0; y < s; y++) for (int x = 0; x < s; x++)
            {
                float dx = Mathf.Max(0, Mathf.Max(r - x - 0.5f, x + 0.5f - (s - r))), dy = Mathf.Max(0, Mathf.Max(r - y - 0.5f, y + 0.5f - (s - r)));
                float a = Mathf.Clamp01(r - Mathf.Sqrt(dx * dx + dy * dy) + 0.5f);
                px[y * s + x] = new Color32(255, 255, 255, (byte)(a * 255));
            }
            t.SetPixels32(px); t.Apply(); return t;
        }

        // ---------------------------------------------------------------- state
        public void SetTitle(bool on, float alpha) { titleGroup.gameObject.SetActive(on && alpha > 0.01f); SetAlpha(titleGroup, alpha); }
        public void PulsePrompt(float rt) { var c = prompt.color; c.a = 0.5f + 0.5f * (0.5f + 0.5f * Mathf.Sin(rt * Mathf.PI * 2 / 1.6f)); prompt.color = c; }
        public void SetHudVisible(bool on) { score.gameObject.SetActive(on); best.gameObject.SetActive(on); livesRow.gameObject.SetActive(on); ammoRow.gameObject.SetActive(on); }
        public void SetPause(bool on, bool soundOn) { pausePanel.SetActive(on); soundLabel.text = soundOn ? "SOUND: ON" : "SOUND: OFF"; }
        public void SetFade(float a) { var c = fade.color; c.a = a; fade.color = c; fade.gameObject.SetActive(a > 0.001f); }
        public void SetFlash(float a) { var c = look.Muzzle; c.a = a; flash.color = c; flash.gameObject.SetActive(a > 0.001f); }
        public float FadeAlpha => fade.color.a;

        static void SetAlpha(RectTransform rt, float a)
        {
            foreach (var g in rt.GetComponentsInChildren<Graphic>(true)) { var c = g.color; c.a = g is Text && g.name == "Prompt" ? c.a : a; g.color = c; }
        }

        public void Score(int value, bool instant)
        {
            if (value > targetScore && !instant) scorePopT = Time.unscaledTime;
            targetScore = value; if (instant) shownScore = value;
        }
        public void Best(int b) { best.text = "BEST " + b; }

        public void Lives(int lives)
        {
            if (lastLives >= 0 && lives < lastLives) livesPopT = Time.unscaledTime;
            lastLives = lives;
            for (int i = 0; i < lifePips.Count; i++) { var c = look.Reward; c.a = i < lives ? 1 : 0.22f; lifePips[i].color = c; }
        }

        public void Ammo(int ammo, bool reloading, float reloadK)
        {
            for (int i = 0; i < ammoPips.Count; i++)
            {
                var c = look.Tracer; bool on = reloading ? i < Mathf.FloorToInt(reloadK * ammoPips.Count) : i < ammo;
                c.a = on ? (reloading ? 0.45f : 0.95f) : 0.16f; ammoPips[i].color = c;
            }
        }

        public void Reticle(bool on, Vector2 screen)
        {
            reticle.gameObject.SetActive(on); if (!on) return;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(Safe, screen, null, out var lp); reticle.anchoredPosition = lp;
            reticle.anchorMin = reticle.anchorMax = new Vector2(0.5f, 0.5f);
        }

        public void Edge(string edge, float a) { if (edges.TryGetValue(edge, out var im)) { var c = look.Danger; c.a = a; im.color = c; } }

        public void Chain(int chainId, Vector2 screen, int links, float now, float seconds)
        {
            int slot = -1;
            for (int i = 0; i < counters.Count; i++) if (counters[i].chain == chainId) { slot = i; break; }
            if (slot < 0) for (int i = 0; i < counters.Count; i++) if (now > counters[i].until) { slot = i; break; }
            if (slot < 0) return;
            var c = counters[slot];
            Vector2 at = c.chain == chainId ? c.at : ToRoot(screen);
            c.t.text = "x" + links; c.t.color = links >= 5 ? look.Reward : look.UiText; c.t.fontSize = links >= 8 ? 64 : links >= 5 ? 54 : 44;
            c.t.gameObject.SetActive(true);
            counters[slot] = (c.rt, c.t, chainId, c.chain == chainId ? c.t0 : now, now + seconds, at, now);
        }

        Vector2 ToRoot(Vector2 screen) { RectTransformUtility.ScreenPointToLocalPointInRectangle(Root, screen, null, out var lp); return lp; }

        public void Clear()
        {
            for (int i = 0; i < counters.Count; i++) { var c = counters[i]; c.t.gameObject.SetActive(false); counters[i] = (c.rt, c.t, -1, 0, 0, Vector2.zero, 0); }
            foreach (var e in edges.Keys) Edge(e, 0);
        }

        public void ShowCard(bool on, float held = 0, int dropped = 0, int chain = 0, int sc = 0, int bestScore = 0, bool newBest = false)
        {
            card.SetActive(on); if (!on) return;
            cTime.text = held.ToString("0.0") + " s"; cDrop.text = dropped.ToString(); cChain.text = "x" + chain; cScore.text = sc.ToString(); cBest.text = bestScore.ToString();
            cNew.gameObject.SetActive(newBest);
        }

        public void CardAnim(float k, float rt)
        {
            if (!card.activeSelf) return;
            float s = Mathf.LerpUnclamped(0.6f, 1f, Ease.OutBack(k)); card.transform.localScale = new Vector3(s, s, 1);
            SetAlpha((RectTransform)card.transform, Mathf.Clamp01(k * 1.5f));
            var c = cPrompt.color; c.a = k >= 1 ? 0.5f + 0.5f * (0.5f + 0.5f * Mathf.Sin(rt * Mathf.PI * 2 / 1.6f)) : 0; cPrompt.color = c;
        }

        public void Update(float now, float dt)
        {
            // numbers count up, never snap; the score pops on gain, the lives row shakes on a loss
            shownScore = Mathf.MoveTowards(shownScore, targetScore, Mathf.Max(60f, Mathf.Abs(targetScore - shownScore) * 9f) * dt);
            score.text = Mathf.RoundToInt(shownScore).ToString();
            float sp = now - scorePopT; float ss = sp < 0.25f ? 1 + 0.22f * (1 - Ease.OutCubic(sp / 0.25f)) : 1; score.rectTransform.localScale = new Vector3(ss, ss, 1);
            float lp = now - livesPopT; livesRow.anchoredPosition = new Vector2(lp < 0.4f ? Mathf.Sin(lp * 60f) * 8f * (1 - lp / 0.4f) : 0, -26);
            for (int i = 0; i < counters.Count; i++)
            {
                var c = counters[i]; if (c.chain < 0) continue;
                if (now > c.until) { c.t.gameObject.SetActive(false); counters[i] = (c.rt, c.t, -1, 0, 0, Vector2.zero, 0); continue; }
                float age = now - c.t0, pop = now - c.popT;
                float s = pop < 0.3f ? Mathf.LerpUnclamped(0.5f, 1f, Ease.OutBack(pop / 0.3f)) * 1.1f : 1.1f - Mathf.Min(0.1f, (pop - 0.3f) * 0.4f);
                c.rt.localScale = new Vector3(s, s, 1);
                c.rt.anchoredPosition = c.at + new Vector2(0, 46 + age * 30f);
                var col = c.t.color; col.a = Mathf.Clamp01((c.until - now) / 0.3f); c.t.color = col;
            }
        }

        readonly List<RaycastResult> hits = new List<RaycastResult>();
        /// <summary>A press on UI is not a press on the game: raycast the UI at the press position.</summary>
        public bool PointerOverUi(Vector2 screen)
        {
            var es = EventSystem.current; if (es == null) return false;
            var ped = new PointerEventData(es) { position = screen }; hits.Clear(); es.RaycastAll(ped, hits);
            return hits.Count > 0;
        }
    }
}
