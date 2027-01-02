{ // The shop window and the page of each game. window.STORE = { catalog, page: '' | game id, mode: 'site' | 'preview', base }
  const { catalog: C, mode, base = '' } = window.STORE, $ = (s) => document.querySelector(s), site = mode === 'site', art = (g, n) => `${base}art/${g.id}-${n}.jpg`, icon = (g) => `${base}art/${g.id}-icon-192.png`, page = (g) => (site ? `${base}g/${g.id}/` : `#${g.id}`), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), home = site ? `${base}store/` : '#top', style = (g) => `--c:${/^#[0-9a-f]{6}$/i.test(g.color) ? g.color : '#222'}`;
  const foot = `<footer><div class="w"><p>Made by REAL Studio. These are early versions and new ones arrive often. No ads, no purchases, no accounts and no tracking. Your progress stays on your phone.</p></div></footer>`;
  function shop() {
    document.title = C.name; const top = C.games.slice(0, 5);
    $('#app').innerHTML = `<header class="w"><a class="logo" href="${home}">${esc(C.name)}</a><input id="q" type="search" placeholder="Find a game" aria-label="Find a game" autocomplete="off"></header>
      <div id="show"><div class="top" id="top">${top.map((g, i) => `<a class="hero" style="${style(g)}" href="${page(g)}"><img src="${art(g, 'cover')}" alt="" ${i ? 'loading="lazy"' : ''}><div class="w"><h1>${esc(g.title)}</h1><p>${esc(g.line)}</p><span class="go">Get the game</span></div></a>`).join('')}</div>
      <div class="dots">${top.map((g, i) => `<button aria-label="Show ${esc(g.title)}" aria-current="${!i}"></button>`).join('')}</div></div>
      <main class="w"><section><h2>All games</h2><div class="list" id="list"></div><p class="dim" id="none" hidden>No game matches that. Try another word.</p></section>
      ${C.soon.length ? `<section id="soon"><h2>Being made now</h2><div class="soon">${C.soon.map((s) => `<div><h3>${esc(s.title)}</h3><p>${esc(s.line)}</p></div>`).join('')}</div></section>` : ''}</main>${foot}`;
    const fill = () => { const w = $('#q').value.trim().toLowerCase(), hit = C.games.filter((g) => [g.title, g.kind, g.line, g.story].join(' ').toLowerCase().includes(w)); $('#show').hidden = !!w; if ($('#soon')) $('#soon').hidden = !!w; $('#none').hidden = !!hit.length; $('#list').innerHTML = hit.map((g) => `<a class="row" style="${style(g)}" href="${page(g)}"><img class="ic" src="${icon(g)}" alt="" width="76" height="76"><div><h3>${esc(g.title)}</h3><p>${esc(g.kind)}. ${esc(g.line)}</p></div><span class="pill">Get</span></a>`).join(''); };
    fill(); $('#q').addEventListener('input', fill); const T = $('#top'), D = [...document.querySelectorAll('.dots button')]; D.forEach((b, i) => b.addEventListener('click', () => T.scrollTo({ left: i * T.clientWidth, behavior: 'smooth' }))); T.addEventListener('scroll', () => { const n = Math.round(T.scrollLeft / T.clientWidth); D.forEach((b, i) => b.setAttribute('aria-current', i === n)); }, { passive: true });
  }
  let ask = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; });
  function game(g) {
    document.title = g.title; $('#app').innerHTML = `<header class="w"><a class="logo" href="${home}">&#8249; ${esc(C.name)}</a></header><div class="cover" style="${style(g)}"><img src="${art(g, 'cover')}" alt="A picture from ${esc(g.title)}"></div>
      <main class="w" style="${style(g)}"><div class="head"><img class="ic" src="${icon(g)}" alt=""><div><h1>${esc(g.title)}</h1><p class="dim">${esc(g.kind)}</p></div></div>
      <div class="acts">${site ? `<button class="go" id="get">Get</button><a class="go b" id="play" href="play/">Play now</a>` : `<a class="go" id="play" href="#play-${g.id}">Play now</a>`}</div><div id="say" role="status">${site ? '' : `Plays right here. The first start downloads about ${esc(g.size)}.`}</div>
      <div class="shots" tabindex="0" aria-label="Pictures">${(g.shots || []).map((n) => `<img src="${art(g, n)}" alt="${esc(g.title)} being played" loading="lazy">`).join('')}</div>
      <div class="two"><section><h2>The story</h2><p>${esc(g.story)}</p></section><section><h2>How to play</h2><p>${esc(g.how)}</p><dl><dt>Length</dt><dd>${esc(g.length || 'Not said')}</dd><dt>Content</dt><dd>${esc(g.content || 'Not rated')}</dd><dt>Download</dt><dd>${esc(g.size)}${site ? ', plays without internet' : ''}</dd>${g.madeBy ? `<dt>Made by</dt><dd>${esc(g.madeBy)}</dd>` : ''}<dt>Added</dt><dd>${new Date(g.added + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></dl></section></div></main>${foot}`;
    if (site) install(g);
  }
  // inside the shared page: the game fills the screen, with a slim bar to come back
  function play(g) { document.title = g.title; $('#app').innerHTML = `<div id="stage"><a href="#${g.id}" aria-label="Back to ${esc(C.name)}"><span>&#8249;</span><b>${esc(C.name)}</b></a><iframe title="${esc(g.title)}" src="g/${g.id}/index.html" allow="fullscreen; autoplay"></iframe></div>`; const f = $('iframe'); f.addEventListener('load', () => f.contentWindow?.focus()); }
  function install(g) {
    const say = $('#say'), get = $('#get'), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); let phase = '';
    const steps = () => ios ? `<b>Put it on your Home Screen:</b><ol><li>Tap the Share button in your browser.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open ${esc(g.title)} from its new icon once while you are online.</li></ol>` : `<b>Put it on your home screen:</b><ol><li>Open your browser's menu.</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>`;
    const done = () => { phase = 'done'; get.disabled = false; get.textContent = 'Downloaded'; };
    addEventListener('appinstalled', () => { say.innerHTML = `${esc(g.title)} is on your home screen.`; });
    if (!('serviceWorker' in navigator)) { get.addEventListener('click', () => { say.innerHTML = steps(); }); return; }
    navigator.serviceWorker.addEventListener('message', ({ data: d }) => { if (!d || d.game !== g.id || phase === 'done') return; const b = $('#bar i'); if (b) b.style.width = `${Math.round(100 * d.got / d.of)}%`; const n = $('#mb'); if (n) n.textContent = `Downloading ${(d.got / 1e6).toFixed(1)} of ${(d.of / 1e6).toFixed(1)} MB`; });
    navigator.serviceWorker.getRegistration(location.pathname).then((r) => { if (r && r.active) done(); });
    get.addEventListener('click', async () => {
      const p = ask; ask = null; let ok = false; if (p) { p.prompt(); p.userChoice.then((c) => { if (c.outcome !== 'accepted') say.insertAdjacentHTML('beforeend', steps()); }); }
      if (phase === 'done') { if (!p) say.innerHTML = steps(); return; } if (phase === 'run') return; phase = 'run'; get.disabled = true; get.textContent = 'Getting it'; say.innerHTML = `<span id="mb">Starting the download</span><div id="bar"><i></i></div>`; if (!p) say.insertAdjacentHTML('beforeend', `<div style="margin-top:14px">${steps()}</div>`);
      try { const r = await navigator.serviceWorker.register('sw.js', { scope: './' }), w = r.installing || r.waiting || r.active; ok = await new Promise((f) => { const c = () => { if (w.state === 'activated') f(true); if (w.state === 'redundant') f(false); }; w.addEventListener('statechange', c); c(); }); } catch { ok = false; }
      if (ok) { done(); $('#mb').textContent = 'Downloaded. It now plays without internet.'; $('#bar').hidden = true; } else { phase = ''; get.disabled = false; get.textContent = 'Try again'; $('#mb').textContent = 'The download stopped. Check your connection and try again.'; }
    });
  }
  if (site) { const g = C.games.find((x) => x.id === window.STORE.page); g ? game(g) : shop(); } else { const go = () => { const h = location.hash.slice(1), on = h.startsWith('play-'), g = C.games.find((x) => x.id === (on ? h.slice(5) : h)); g ? (on ? play : game)(g) : shop(); scrollTo(0, 0); }; addEventListener('hashchange', go); go(); }
}
