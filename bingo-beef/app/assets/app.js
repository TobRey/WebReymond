/* BINGO BEEF – Client (Vanilla JS). Der Server (api.php) ist verbindlich; hier nur Anzeige, Zeitabgleich und Animationen. */
(() => {
  'use strict';

  // ---------- Hilfen ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const WIDE = window.matchMedia ? matchMedia('(min-width:900px) and (orientation:landscape)') : { matches: false };
  const PHONE_LAND = window.matchMedia ? matchMedia('(orientation:landscape) and (max-height:560px)') : { matches: false };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const L = 'BINGO';
  const letterOf = (n) => L[Math.floor((n - 1) / 15)];
  const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

  const mem = {};
  const ls = {
    get(k) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch { /* privat / blockiert */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* */ } },
  };

  const ICON = {
    coin: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="2"/><path d="M12 8v8" stroke="rgba(0,0,0,.4)" stroke-width="2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor"/></svg>',
    freeze: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/></g></svg>',
    joker: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2l2.6 6.6L21 9l-5 4.5L17.5 21 12 17.3 6.5 21 8 13.5 3 9l6.4-.4z" fill="currentColor"/></svg>',
    piggy: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M5 11a7 6 0 0 1 12-3h2l-1 3a6 6 0 0 1 1 3h1v3h-2l-1 3h-3v-2h-4v2H7l-1-3c-1-1-1-2-1-3H3v-3z" fill="currentColor"/><circle cx="15" cy="11" r="1" fill="rgba(0,0,0,.5)"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    comeback: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4l3 2" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><g class="wave"><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></g><g class="x"><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></g></svg>',
    target: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4" fill="none"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  };
  const ITEM_TXT = {
    shuffle: { n: 'Shuffle', d: 'Tausche zwei benachbarte unmarkierte Zahlen', t: 'Tippe zwei benachbarte, unmarkierte Felder auf deiner Karte.' },
    piggy: { n: 'Sparschwein', d: 'Nächste 3 Treffer: je +1 Coin', t: '' },
    shield: { n: 'Schild', d: 'Blockt den nächsten Angriff', t: '' },
    freeze: { n: 'Freeze', d: 'Gegnerfeld 3 Ziehungen auf Eis', t: 'Tippe ein markiertes Feld auf der Gegnerkarte.' },
    comeback: { n: 'Comeback', d: 'Liegst du hinten: markiert ein fehlendes Feld', t: '' },
    joker: { n: 'Joker', d: 'Markiere ein beliebiges Feld (1× pro Match)', t: 'Tippe ein unmarkiertes Feld auf deiner Karte.' },
  };
  const ITEM_ORDER = ['shuffle', 'piggy', 'shield', 'freeze', 'comeback', 'joker'];
  const LINES = (() => {
    const a = [];
    for (let r = 0; r < 5; r++) a.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
    for (let c = 0; c < 5; c++) a.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
    a.push([0, 6, 12, 18, 24]); a.push([4, 8, 12, 16, 20]);
    return a;
  })();
  const lineName = (li) => li < 5 ? `Reihe ${li + 1}` : li < 10 ? `Spalte ${L[li - 5]}` : li === 10 ? 'Diagonale ↘' : 'Diagonale ↙';
  const lineShort = (li) => li < 5 ? `Reihe ${li + 1}` : li < 10 ? `Spalte ${L[li - 5]}` : li === 10 ? 'Diag. ↘' : 'Diag. ↙';
  const LINE_XY = (li) => {
    if (li < 5) return [0.35, li + 0.5, 4.65, li + 0.5];
    if (li < 10) return [li - 5 + 0.5, 0.35, li - 5 + 0.5, 4.65];
    if (li === 10) return [0.4, 0.4, 4.6, 4.6];
    return [4.6, 0.4, 0.4, 4.6];
  };

  // ---------- Zustand ----------
  const S = {
    code: null, token: null, view: null, lastEv: 0, firstGameRender: true, matchNo: -1,
    offset: 0, rtt: 1e9, clockSet: false, polling: false, pollTimer: null, netFails: 0,
    sel: { item: null, target: null, pick: [] }, bountySel: null, infoOpen: false,
    screen: null, overShown: -1, overMini: false, prevLines: { me: [], opp: [] }, prevFrozen: { me: {}, opp: {} },
    lastDrawCount: -1, muted: ls.get('bb:mute') === '1', revealTimer: null, lobbySig: '',
  };
  const app = document.getElementById('app');
  if (!app) return;
  if (RM.matches) app.classList.add('rm');
  const srvNow = () => Date.now() / 1000 + S.offset;
  window.__bbView = () => S.view; // nur lesend (für Tests/Debug)

  // ---------- Sound (erst nach Nutzerinteraktion) ----------
  const Snd = {
    ctx: null,
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } catch { this.ctx = null; }
    },
    tone(f, d = 0.12, type = 'square', vol = 0.08, delay = 0, f2 = null) {
      if (S.muted || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02);
    },
    noise(d = 0.3, vol = 0.06, delay = 0, hp = 2000) {
      if (S.muted || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + delay; const n = Math.floor(this.ctx.sampleRate * d);
      const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate); const ch = b.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = this.ctx.createBufferSource(); s.buffer = b; const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      const g = this.ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.ctx.destination); s.start(t);
    },
    play(k) {
      switch (k) {
        case 'draw': this.noise(0.25, 0.04, 0, 800); this.tone(180, 0.06, 'square', 0.05, 0.25); this.tone(140, 0.06, 'square', 0.05, 0.33); break;
        case 'hit': this.tone(660, 0.08, 'square', 0.07, 0.45); this.tone(990, 0.12, 'square', 0.06, 0.52); break;
        case 'opphit': this.tone(300, 0.08, 'triangle', 0.05, 0.45); break;
        case 'line': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, 'square', 0.07, i * 0.08)); break;
        case 'shop': this.tone(1318, 0.25, 'triangle', 0.08); this.tone(1760, 0.3, 'triangle', 0.06, 0.1); break;
        case 'select': this.tone(880, 0.05, 'square', 0.04); break;
        case 'buy': this.tone(988, 0.08, 'square', 0.06); this.tone(1318, 0.18, 'square', 0.06, 0.07); break;
        case 'freeze': this.noise(0.6, 0.05, 0, 4000); this.tone(2000, 0.5, 'sine', 0.04, 0, 600); break;
        case 'shield': this.tone(110, 0.25, 'sawtooth', 0.08, 0, 60); this.tone(1400, 0.3, 'triangle', 0.05, 0.04, 2200); break;
        case 'coin': [1318, 1760, 1318, 2093].forEach((f, i) => this.tone(f, 0.09, 'square', 0.05, i * 0.09)); break;
        case 'reveal': this.tone(392, 0.1, 'square', 0.05); this.tone(523, 0.16, 'square', 0.05, 0.12); break;
        case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.18, 'square', 0.07, i * 0.12)); break;
        case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.07, i * 0.18)); break;
        case 'tick': this.tone(1200, 0.03, 'square', 0.03); break;
      }
    },
  };
  const unlockOnce = () => Snd.unlock();
  ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.addEventListener(e, unlockOnce, { passive: true }));

  function muteBtn(cls = '') {
    return `<button class="iconbtn ${cls} ${S.muted ? 'muted' : ''}" data-act="mute" aria-label="${S.muted ? 'Ton an' : 'Ton aus'}" aria-pressed="${S.muted}">${ICON.sound}</button>`;
  }
  function toggleMute() {
    S.muted = !S.muted; ls.set('bb:mute', S.muted ? '1' : '0');
    $$('[data-act=mute]').forEach((b) => { b.classList.toggle('muted', S.muted); b.setAttribute('aria-pressed', S.muted); b.setAttribute('aria-label', S.muted ? 'Ton an' : 'Ton aus'); });
    if (!S.muted) { Snd.unlock(); Snd.play('select'); }
  }

  // ---------- Netzwerk ----------
  async function api(action, body = {}) {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 9000);
    const d0 = Date.now();
    let r, j;
    try {
      r = await fetch('api.php?a=' + encodeURIComponent(action), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        cache: 'no-store', credentials: 'same-origin', signal: ctl.signal,
      });
      j = await r.json();
    } catch (e) {
      const err = new Error('Keine Verbindung zum Server.'); err.kind = 'net'; throw err;
    } finally { clearTimeout(to); }
    const d1 = Date.now();
    if (j && typeof j.now === 'number') syncClock(j.now, d0, d1);
    if (!j || !j.ok) { const err = new Error((j && j.error) || 'Fehler'); err.kind = (j && j.kind) || 'error'; err.status = r.status; throw err; }
    return j;
  }
  function syncClock(server, d0, d1) {
    const rtt = d1 - d0;
    const off = server - (d0 + d1) / 2000;
    if (!S.clockSet) { S.offset = off; S.rtt = rtt; S.clockSet = true; return; }
    S.rtt = Math.min(S.rtt * 1.05 + 5, Math.max(rtt, 1));
    if (rtt <= S.rtt * 1.6) S.offset = S.offset * 0.75 + off * 0.25;
  }

  function schedulePoll(ms) {
    clearTimeout(S.pollTimer);
    if (!S.token) return;
    const v = S.view;
    let base = 1000;
    if (!v || v.phase === 'lobby') base = 1500;
    else if (v.phase === 'over') base = 1800;
    if (S.netFails) base = Math.min(6000, 1000 * (1 + S.netFails));
    if (document.hidden) base = Math.max(base, 5000);
    if (ms === undefined) {
      ms = base;
      if (v && v.phaseEnds && !document.hidden && v.phase !== 'lobby' && v.phase !== 'over') {
        const until = (v.phaseEnds - srvNow()) * 1000 + 120;
        if (until > 0 && until < ms) ms = until;
      }
    }
    S.pollTimer = setTimeout(poll, Math.max(120, ms));
  }

  async function poll() {
    if (!S.token || S.polling) return;
    S.polling = true;
    try {
      const v = await api('state', { code: S.code, token: S.token, since: S.lastEv });
      if (S.netFails) { S.netFails = 0; netBanner(false); }
      applyView(v);
    } catch (e) {
      handleErr(e);
    } finally {
      S.polling = false;
      schedulePoll();
    }
  }

  function handleErr(e) {
    if (e.kind === 'auth' || e.kind === 'noroom') {
      ls.del('bb:t:' + S.code);
      const msg = e.kind === 'noroom' ? 'Dieser Raum ist abgelaufen oder existiert nicht.' : 'Kein Zugriff auf diesen Raum.';
      leaveRoom(); renderHome(msg); return;
    }
    if (e.kind === 'setup') { renderFatal(e.message); S.token = null; return; }
    if (e.kind === 'net' || (e.status && e.status >= 500)) {
      S.netFails++;
      if (S.netFails >= 2) netBanner(true);
      return;
    }
    toast(e.message, true);
  }

  async function act(action, body = {}) {
    try {
      const v = await api(action, { code: S.code, token: S.token, since: S.lastEv, ...body });
      applyView(v);
      if (v.actionError) { toast(v.actionError, true); return false; }
      return true;
    } catch (e) {
      if (e.kind === 'net') toast('Keine Verbindung – bitte nochmal tippen.', true); else handleErr(e);
      return false;
    }
  }

  function netBanner(on) {
    let el = $('.net');
    if (on && !el) { el = document.createElement('div'); el.className = 'net'; el.textContent = 'Verbindung wird wiederhergestellt …'; app.appendChild(el); }
    if (!on && el) el.remove();
  }

  // ---------- URLs ----------
  function appBase() { return location.origin + location.pathname.replace(/index\.php$/i, ''); }
  function inviteLink(code) { return appBase() + '?r=' + code; }
  function setUrl(code) {
    try { history.replaceState(null, '', code ? '?r=' + code : location.pathname); } catch { /* */ }
  }

  // ---------- Menü-Screens ----------
  function ballsDeco() {
    const c = ['#3d7bd9', '#e0442b', '#e3a21f', '#1f8a80', '#f07a2c'];
    return `<div class="balls-deco" aria-hidden="true">${c.map((x, i) => `<i style="--c:${x};--i:${i}"></i>`).join('')}</div>`;
  }
  function logo() { return '<h1 class="logo"><span>BINGO</span><span>BEEF</span></h1>'; }

  function renderHome(msg = '') {
    S.screen = 'home';
    setUrl(null);
    const name = ls.get('bb:name') || '';
    app.innerHTML = `<div class="screen home">${muteBtn('corner')}
      ${logo()}${ballsDeco()}
      <p class="tagline">1 gegen 1 · Echtzeit · Zwei Linien gewinnen</p>
      <section class="panel">
        <div class="field"><label for="nm">DEIN NAME</label><input id="nm" class="input" maxlength="16" autocomplete="nickname" placeholder="z. B. Tobi" value="${esc(name)}"></div>
        <button class="btn" data-act="create">Privaten Raum erstellen</button>
        <div class="or">ODER</div>
        <div class="field"><label for="cd">RAUMCODE</label><input id="cd" class="input code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC234"></div>
        <button class="btn teal" data-act="joincode">Beitreten</button>
        <p class="err" role="alert">${esc(msg)}</p>
      </section>
      <section class="panel"><h2>SO GEHT'S</h2><ul class="rules-mini">
        <li>Alle 5 Sekunden fällt eine Kugel – Treffer werden automatisch markiert und bringen 1 Coin.</li>
        <li>Wer zuerst <b>2 Linien</b> hat (Reihe, Spalte, Diagonale), gewinnt.</li>
        <li>Nach je 5 Ziehungen öffnet der Shop für 12 s – Käufe bleiben bis zum Schluss verdeckt.</li>
        <li>Danach kannst du ein Kopfgeld auf eine eigene Linie setzen: fertig in 5 Ziehungen = +3 Coins.</li>
      </ul></section>
    </div>`;
    const cd = $('#cd');
    cd.addEventListener('input', () => { cd.value = cd.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
    cd.addEventListener('keydown', (e) => { if (e.key === 'Enter') onAction('joincode'); });
  }

  function renderJoin(code, info) {
    S.screen = 'join';
    const name = ls.get('bb:name') || '';
    app.innerHTML = `<div class="screen">${muteBtn('corner')}${logo()}${ballsDeco()}
      <section class="panel">
        <h2>EINLADUNG</h2>
        <p><b>${esc(info.host || 'Jemand')}</b> fordert dich zum Bingo-Beef heraus. Raum <b>${esc(code)}</b>.</p>
        ${info.full ? '<p class="err">Dieser Raum ist schon voll.</p><button class="btn teal" data-act="home">Eigenen Raum erstellen</button>' : `
        <div class="field"><label for="nm">DEIN NAME</label><input id="nm" class="input" maxlength="16" autocomplete="nickname" value="${esc(name)}"></div>
        <button class="btn" data-act="join" data-code="${esc(code)}">Beitreten</button><p class="err" role="alert"></p>`}
      </section></div>`;
  }

  function renderFatal(msg) {
    S.screen = 'fatal';
    app.innerHTML = `<div class="screen">${logo()}<section class="panel"><h2>SETUP-FEHLER</h2><p style="white-space:pre-line">${esc(msg)}</p><p class="small">Details zeigt die Startseite (index.php) nach einem Neuladen. Siehe README.</p></section></div>`;
  }

  function renderLobby(v) {
    const me = v.players[0], op = v.players[1];
    const sig = JSON.stringify([v.players, S.code]);
    if (S.screen === 'lobby' && sig === S.lobbySig) return;
    S.lobbySig = sig;
    const first = S.screen !== 'lobby';
    S.screen = 'lobby';
    const slot = (p, isMe, color) => p
      ? `<div class="slot filled"><span class="avatar" style="--c:${color}">${esc((p.name || '?').slice(0, 1).toUpperCase())}</span><span class="nm">${esc(p.name)}${isMe ? ' (du)' : ''}</span>
         <span class="st ${p.ready ? 'ok' : ''}">${p.ready ? 'BEREIT!' : (isMe ? 'NOCH NICHT BEREIT' : (p.online ? 'ÜBERLEGT' : 'OFFLINE')) }</span></div>`
      : '<div class="slot"><span class="st dots">WARTE AUF GEGNER</span><span class="small">Teile den Link oder Code</span></div>';
    const html = `${muteBtn('corner')}${logo()}
      <section class="panel">
        <h2>DEIN PRIVATER RAUM</h2>
        <div class="roomcode" aria-label="Raumcode">${esc(S.code)}</div>
        <div class="invite"><input class="input" readonly value="${esc(inviteLink(S.code))}" aria-label="Einladungslink"><button class="btn small mustard" data-act="share">${navigator.share ? 'Teilen' : 'Kopieren'}</button></div>
        <div class="slots">${slot(me, true, 'var(--red)')}${slot(op, false, 'var(--teal)')}</div>
        <button class="btn ${me.ready ? 'light' : 'teal'}" data-act="ready" ${op ? '' : 'disabled'}>${!op ? 'Warte auf Mitspieler …' : me.ready ? 'Doch nicht bereit' : 'Bereit!'}</button>
        <p class="small" style="text-align:center">${op && me.ready && !op.ready ? 'Warte, bis ' + esc(op.name) + ' bereit ist …' : 'Das Match startet, sobald beide bereit sind.'}</p>
      </section>
      <button class="btn light small" data-act="leave">Raum verlassen</button>`;
    if (first) app.innerHTML = `<div class="screen lobby">${html}</div>`;
    else $('.screen.lobby').innerHTML = html;
    if (!first && op && !JSON.parse(S.lobbySigPrev || 'null')) Snd.play('select');
    S.lobbySigPrev = JSON.stringify(op ? 1 : 0);
  }

  // ---------- Spiel-DOM ----------
  function cellsHtml() {
    let h = '';
    for (let i = 0; i < 25; i++) h += `<button class="cell" data-i="${i}" tabindex="-1"><b></b></button>`;
    return h + '<svg class="lines-svg" viewBox="0 0 5 5" preserveAspectRatio="none" aria-hidden="true"></svg>';
  }
  function buildGame(v) {
    S.screen = 'game';
    S.matchNo = v.matchNo;
    S.sel = { item: null, target: null, pick: [] };
    S.bountySel = null; S.infoOpen = false; S.overShown = -1; S.overMini = false;
    S.prevLines = { me: null, opp: null }; S.prevFrozen = { me: {}, opp: {} }; S.lastDrawCount = -1;
    app.innerHTML = `<div class="game" id="g">
      <header class="hdr">
        <div class="brand" aria-label="Bingo Beef"><span>BINGO</span><span>BEEF</span></div>
        <div class="draw">
          <div class="ball empty" id="ball" aria-live="polite"><span class="ball-l"></span><span class="ball-n">–</span></div>
          <div class="draw-meta"><div class="countdown" id="cd"><svg viewBox="0 0 36 36"><circle class="cd-bg" cx="18" cy="18" r="15.5"/><circle class="cd-fg" id="cdfg" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="100 100"/></svg><span id="cdn"></span></div><div class="draw-count" id="dc"></div></div>
          <div class="history" id="hist"></div>
        </div>
        ${muteBtn('mute')}
      </header>
      <div class="score">
        <div class="pl me"><span class="pl-name" id="nm-me"></span><span class="pl-coins" id="co-me">${ICON.coin}<span>0</span></span><span class="pl-lines" id="li-me"><i></i><i></i></span><span class="badges" id="bd-me"></span></div>
        <div class="vs">VS</div>
        <div class="pl opp"><span class="pl-name" id="nm-opp"></span><span class="pl-coins" id="co-opp">${ICON.coin}<span>0</span></span><span class="pl-lines" id="li-opp"><i></i><i></i></span><span class="badges" id="bd-opp"></span></div>
      </div>
      <main class="board">
        <section class="mine" aria-label="Deine Karte">
          <div class="sec-hdr"><span class="sec-title">DEINE KARTE</span><span class="bounty-tag hidden" id="btag"></span></div>
          <div class="fit"><div class="card big" id="card-me"><div class="letters">${[...L].map((c) => `<span>${c}</span>`).join('')}</div><div class="grid">${cellsHtml()}</div></div></div>
        </section>
        <section class="theirs" aria-label="Gegnerkarte">
          <div class="sec-hdr"><span class="sec-title" id="oppname"></span><span class="opp-info" id="oppinfo"></span></div>
          <div class="card mini" id="card-opp"><div class="grid">${cellsHtml()}</div></div>
        </section>
        <div class="side"><aside class="sheet" id="shop" aria-label="Upgrade-Shop"></aside><aside class="sheet" id="bsheet" aria-label="Kopfgeld"></aside></div>
      </main>
      <nav class="dock">
        <button class="dock-shop" id="dshop" data-act="shopinfo">${ICON.coin}<span>Shop</span><small></small></button>
        <div class="dock-bounty" id="dbounty"><b>KOPFGELD</b><span class="t"></span><span class="pips"><i></i><i></i><i></i><i></i><i></i></span></div>
        ${muteBtn('dock-mute')}
      </nav>
      <div class="toasts" id="toasts" aria-live="polite"></div>
    </div>`;
    const g = $('#g');
    g.addEventListener('click', onGameClick);
    const grid = $('#card-me .grid');
    if (window.ResizeObserver) {
      new ResizeObserver(() => { const c = grid.querySelector('.cell'); if (c) $('#card-me').style.setProperty('--cw', c.getBoundingClientRect().width + 'px'); }).observe(grid);
      const ro = new ResizeObserver(() => updateSheetSpace()); ro.observe($('#shop')); ro.observe($('#bsheet'));
    }
  }

  function updateSheetSpace() {
    const g = $('#g'); if (!g) return;
    const shop = $('#shop'), bs = $('#bsheet');
    const anyOpen = shop.classList.contains('open') || bs.classList.contains('open');
    g.classList.toggle('sheet-open', anyOpen);
    g.classList.toggle('sheet-bounty', bs.classList.contains('open'));
    let hgt = 0;
    if (anyOpen && !WIDE.matches && !PHONE_LAND.matches) {
      for (const s of [shop, bs]) if (s.classList.contains('open')) hgt = Math.max(hgt, s.offsetHeight + 10);
    }
    g.style.setProperty('--sheet-h', hgt + 'px');
  }

  // ---------- Ableitungen ----------
  function counts(side, i) { return side.marked[i] && !(String(i) in side.frozen); }
  function lineMissing(side, li) { return LINES[li].filter((i) => !counts(side, i)); }
  function dangerLines(side) {
    const out = [];
    LINES.forEach((cells, li) => { if (!side.lines.includes(li) && lineMissing(side, li).length === 1) out.push(li); });
    return out;
  }

  // ---------- Rendering ----------
  function applyView(v) {
    if (S.view && v.version < S.view.version && v.matchNo === S.view.matchNo) return;
    const prev = S.view;
    S.view = v;
    if (v.phase === 'lobby') { renderLobby(v); processEvents(v, true); return; }
    let fresh = false;
    if (S.screen !== 'game' || S.matchNo !== v.matchNo) { buildGame(v); fresh = true; }
    const quiet = S.firstGameRender;
    renderGame(v, prev, quiet);
    processEvents(v, quiet && !fresh ? true : quiet);
    S.firstGameRender = false;
  }

  function processEvents(v, quiet) {
    for (const e of v.events || []) {
      if (e.id <= S.lastEv) continue;
      S.lastEv = e.id;
      if (!quiet) { try { animateEvent(e, v); } catch (err) { console.error(err); } }
    }
    if (v.evSeq > S.lastEv && !(v.events || []).length) S.lastEv = v.evSeq;
  }

  function renderGame(v, prev, quiet) {
    const g = $('#g'); if (!g) return;
    const me = v.me, op = v.opp;
    const [pm, po] = v.players;
    $('#nm-me').textContent = pm ? pm.name : 'Du';
    $('#nm-opp').textContent = po ? po.name : 'Gegner';
    $('#oppname').textContent = (po ? po.name : 'Gegner').toUpperCase();
    setCoins('me', me.coins); setCoins('opp', op.coins);
    setLines('me', me.lines.length); setLines('opp', op.lines.length);
    $('#bd-me').innerHTML = badges(me, true);
    $('#bd-opp').innerHTML = badges(op, false) + (po && !po.online ? '<span class="offline">OFFLINE</span>' : '');

    // Kugel + Verlauf
    const dn = v.drawn;
    if (dn.length !== S.lastDrawCount) {
      const ball = $('#ball');
      if (dn.length) {
        const n = dn[dn.length - 1];
        ball.classList.remove('empty'); ball.dataset.l = letterOf(n);
        $('.ball-l', ball).textContent = letterOf(n); $('.ball-n', ball).textContent = n;
        ball.setAttribute('aria-label', `Gezogen: ${letterOf(n)} ${n}`);
      } else { ball.classList.add('empty'); $('.ball-n', ball).textContent = '–'; $('.ball-l', ball).textContent = ''; }
      $('#hist').innerHTML = dn.slice(-6, -1).reverse().map((n, i) => `<span class="hb ${i === 0 && !quiet ? 'in' : ''}" data-l="${letterOf(n)}">${n}</span>`).join('');
      S.lastDrawCount = dn.length;
    }

    // Auswahl zurücksetzen, wenn der Shop zu ist
    if (v.phase !== 'shop' || (v.shop && v.shop.bought)) S.sel = { item: null, target: null, pick: [] };
    if (v.phase !== 'bounty') S.bountySel = null;

    renderCard('me', me, $('#card-me'), v, quiet);
    renderCard('opp', op, $('#card-opp'), v, quiet);
    g.classList.toggle('aim-opp', S.sel.item === 'freeze');

    // Gegner-Infos
    const dl = dangerLines(op);
    const infos = [];
    dl.slice(0, 2).forEach((li) => infos.push(`<span class="danger-txt">⚠ ${lineName(li)} · 1 fehlt</span>`));
    Object.entries(op.frozen).forEach(([c, left]) => infos.push(`<span class="freeze-txt">${ICON.freeze} ${op.card[c]} · noch ${left}</span>`));
    if (op.bounty && op.bounty.state === 'active') infos.push(`<span>${ICON.coin} Kopfgeld: ${lineName(op.bounty.line)}</span>`);
    if (!infos.length) infos.push('<span class="calm-txt">keine akute Gefahr</span>');
    $('#oppinfo').innerHTML = infos.join('');

    // Kopfgeld-Tag + Dock
    const bt = $('#btag'), b = me.bounty;
    const db = $('#dbounty');
    if (b && (b.state === 'active' || b.state === 'won')) {
      const left = b.until - dn.length;
      bt.className = 'bounty-tag ' + (b.state === 'won' ? 'won' : '');
      bt.innerHTML = b.state === 'won' ? `${ICON.coin} +3 kassiert · ${lineShort(b.line)}` : `${ICON.coin} +3 · ${lineShort(b.line)} · ${left > 0 ? 'noch ' + left : 'letzte Chance'}`;
      $('.t', db).textContent = b.state === 'won' ? 'Kassiert! +3 Coins' : `${lineName(b.line)} · noch ${Math.max(0, left)} Ziehung${left === 1 ? '' : 'en'}`;
      $$('.pips i', db).forEach((p, i) => p.classList.toggle('u', i < Math.min(5, dn.length - b.from)));
    } else {
      bt.className = 'bounty-tag hidden';
      $('.t', db).textContent = v.phase === 'bounty' && !me.bountyDecided ? 'Jetzt wählen!' : 'Kein Kopfgeld aktiv';
      $$('.pips i', db).forEach((p) => p.classList.remove('u'));
    }

    renderShop(v);
    renderBountySheet(v);
    renderDock(v);
    updateSheetSpace();
    renderOver(v, quiet);
    renderCountOverlay(v);
    tick();
  }

  function badges(side, mine) {
    let h = '';
    if (side.shields) h += `<span class="badge" data-b="shield">${ICON.shield}${side.shields > 1 ? '×' + side.shields : ''}</span>`;
    if (side.piggy) h += `<span class="badge pig">${ICON.piggy}${side.piggy}</span>`;
    if (mine && side.jokerUsed) h += `<span class="badge off" title="Joker verbraucht">${ICON.joker}</span>`;
    return h;
  }
  function setCoins(who, n) {
    const el = $('#co-' + who + ' span');
    if (el.textContent !== String(n)) el.textContent = n;
  }
  function bump(who) { const el = $('#co-' + who); if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function setLines(who, n) { $$('#li-' + who + ' i').forEach((x, i) => x.classList.toggle('on', i < n)); }

  function targetsFor(who, side, v) {
    const s = S.sel;
    const set = new Set();
    if (!s.item || v.phase !== 'shop') return set;
    if (s.item === 'joker' && who === 'me') side.marked.forEach((m, i) => { if (!m) set.add(i); });
    if (s.item === 'freeze' && who === 'opp') side.marked.forEach((m, i) => { if (m && i !== 12) set.add(i); });
    if (s.item === 'shuffle' && who === 'me') {
      const ok = (i) => i !== 12 && !side.marked[i];
      if (s.pick.length === 1) {
        const a = s.pick[0];
        [a - 5, a + 5, (a % 5) ? a - 1 : -1, (a % 5 < 4) ? a + 1 : -1].forEach((i) => { if (i >= 0 && i < 25 && ok(i)) set.add(i); });
        set.add(a);
      } else if (s.pick.length === 0) {
        for (let i = 0; i < 25; i++) if (ok(i)) set.add(i);
      }
    }
    return set;
  }

  function renderCard(who, side, card, v, quiet) {
    const cells = $$('.cell', card);
    const done = new Set(); side.lines.forEach((li) => LINES[li].forEach((i) => done.add(i)));
    const near = new Set(); dangerLines(side).forEach((li) => LINES[li].forEach((i) => near.add(i)));
    const bset = new Set(); if (side.bounty && side.bounty.state === 'active') LINES[side.bounty.line].forEach((i) => bset.add(i));
    const prev = new Set(); if (who === 'me' && S.bountySel !== null) LINES[S.bountySel].forEach((i) => prev.add(i));
    const tg = targetsFor(who, side, v);
    const picked = new Set();
    if (S.sel.item && ((who === 'me' && S.sel.item !== 'freeze') || (who === 'opp' && S.sel.item === 'freeze'))) {
      if (S.sel.item === 'shuffle') S.sel.pick.forEach((i) => picked.add(i)); else if (S.sel.target !== null) picked.add(S.sel.target);
    }
    const prevFrozen = S.prevFrozen[who];
    cells.forEach((c, i) => {
      const n = side.card[i];
      const b = c.firstChild;
      const txt = n === 0 ? (who === 'me' ? 'FREE' : '★') : String(n);
      if (b.textContent !== txt) {
        if (b.textContent && n !== 0 && !quiet) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
        b.textContent = txt;
      }
      c.classList.toggle('free', n === 0);
      c.classList.toggle('marked', !!side.marked[i]);
      c.classList.toggle('done', done.has(i));
      c.classList.toggle('near', near.has(i));
      c.classList.toggle('bounty', bset.has(i));
      c.classList.toggle('preview', prev.has(i));
      c.classList.toggle('target', tg.has(i) && !picked.has(i));
      c.classList.toggle('picked', picked.has(i));
      c.tabIndex = tg.has(i) ? 0 : -1;
      const fz = side.frozen[String(i)];
      c.classList.toggle('frozen', fz !== undefined);
      let ice = c.querySelector('.ice');
      if (fz !== undefined) {
        if (!ice) {
          ice = document.createElement('i'); ice.className = 'ice' + (quiet ? '' : ' in');
          const cnt = document.createElement('em'); cnt.className = 'ice-n';
          c.append(ice, cnt);
        }
        c.querySelector('.ice-n').textContent = fz;
      } else if (ice) {
        ice.remove(); c.querySelector('.ice-n')?.remove();
      }
      c.setAttribute('aria-label', `${n === 0 ? 'Freies Feld' : n}${side.marked[i] ? ', markiert' : ''}${fz !== undefined ? ', eingefroren' : ''}`);
    });
    S.prevFrozen[who] = { ...side.frozen };
    // Linien-Overlay
    const svg = $('.lines-svg', card);
    const have = new Set($$('line', svg).map((l) => +l.dataset.l));
    const prevLines = S.prevLines[who];
    side.lines.forEach((li) => {
      if (have.has(li)) return;
      const [x1, y1, x2, y2] = LINE_XY(li);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('x1', x1); ln.setAttribute('y1', y1); ln.setAttribute('x2', x2); ln.setAttribute('y2', y2);
      ln.dataset.l = li;
      if (!quiet && prevLines !== null) {
        ln.classList.add('new');
        setTimeout(() => ln.classList.remove('new'), 900);
        LINES[li].forEach((ci, k) => { const c = cells[ci]; c.style.setProperty('--k', k); c.classList.remove('sweep'); void c.offsetWidth; c.classList.add('sweep'); setTimeout(() => c.classList.remove('sweep'), 1200); });
      }
      svg.appendChild(ln);
    });
    $$('line', svg).forEach((l) => { if (!side.lines.includes(+l.dataset.l)) l.remove(); });
    S.prevLines[who] = side.lines.slice();
  }

  function offerBtn(it, v, mode) {
    const t = ITEM_TXT[it], price = v.items[it].price;
    const coins = v.me.coins;
    const sel = S.sel.item === it;
    let desc = t.d;
    if (it === 'comeback' && v.me.lines.length >= v.opp.lines.length) desc += ' (gerade ohne Wirkung – Coins zurück)';
    const dis = mode === 'buy' && price > coins;
    return `<button class="offer ${sel ? 'sel' : ''} ${mode === 'info' ? 'info' : ''}" ${mode === 'buy' ? `data-act="offer" data-item="${it}"` : 'tabindex="-1"'} ${dis ? 'disabled' : ''} aria-pressed="${sel}">
      <span class="o-ic">${ICON[it]}</span><span class="o-name">${t.n}</span>${mode === 'buy' ? `<span class="o-desc">${esc(desc)}</span>` : ''}<span class="o-price">${ICON.coin}${price}</span></button>`;
  }

  function targetLabel(it, tg, v) {
    if (tg === null || tg === undefined) return '';
    if (it === 'shuffle') return `${v.me.card[tg[0]]} ⇄ ${v.me.card[tg[1]]}`;
    if (it === 'freeze') return `${v.opp.card[tg]} bei ${esc(v.players[1]?.name || 'Gegner')}`;
    return String(v.me.card[tg]);
  }

  function renderShop(v) {
    const el = $('#shop');
    const isShop = v.phase === 'shop';
    const nextShop = Math.ceil((v.drawn.length + 1) / 5) * 5;
    let sig, html;
    if (isShop) {
      const sh = v.shop;
      if (sh.bought) {
        const it = sh.bought.item;
        sig = 'bought' + JSON.stringify(sh.bought) + v.me.coins;
        html = `<div class="sheet-hdr"><span class="sheet-title">UPGRADE-SHOP</span><span class="sheet-timer" data-timer></span><span class="sheet-coins">${ICON.coin}${v.me.coins}</span></div>
          <div class="bar"><span data-bar></span></div>
          <div class="bought"><span class="o-ic">${ICON[it]}</span><div>Gekauft: <b>${ITEM_TXT[it].n}</b>${sh.bought.target !== null ? ' → ' + targetLabel(it, sh.bought.target, v) : ''}<br><span class="small">Bleibt verdeckt, bis der Shop schliesst.</span></div></div>`;
      } else {
        const s = S.sel;
        const need = s.item ? v.items[s.item].target : null;
        const complete = s.item && (!need || (need === 'own2' ? s.pick.length === 2 : s.target !== null));
        let hint = 'Wähle höchstens ein Upgrade.';
        if (s.item && need && !complete) hint = ITEM_TXT[s.item].t;
        else if (s.item && complete && need) hint = `Ziel: <b>${need === 'own2' ? targetLabel('shuffle', s.pick, v) : targetLabel(s.item, s.target, v)}</b>`;
        else if (s.item) hint = ITEM_TXT[s.item].d;
        sig = 'shop' + JSON.stringify([sh.offers, s, v.me.coins, v.me.lines.length, v.opp.lines.length]);
        html = `<div class="sheet-hdr"><span class="sheet-title">UPGRADE-SHOP</span><span class="sheet-timer" data-timer></span><span class="sheet-coins">${ICON.coin}${v.me.coins}</span></div>
          <div class="bar"><span data-bar></span></div>
          <div class="offers">${sh.offers.map((it) => offerBtn(it, v, 'buy')).join('')}</div>
          <div class="sheet-foot"><span class="hint">${s.item && need && !complete ? ICON.target : ''}<span>${hint}</span></span>
          <button class="btn small" data-act="buy" ${complete ? '' : 'disabled'}>${s.item ? ITEM_TXT[s.item].n + ' kaufen' : 'Kaufen'}</button></div>
          <p class="sheet-note">Käufe bleiben verdeckt bis zum Ende der Shopphase.</p>`;
      }
    } else {
      sig = 'info' + nextShop + v.me.coins + S.infoOpen;
      html = `<div class="sheet-hdr"><span class="sheet-title">SHOP ÖFFNET NACH ZIEHUNG ${nextShop}</span><span class="sheet-coins">${ICON.coin}${v.me.coins}</span>${!WIDE.matches ? `<button class="iconbtn" data-act="shopinfo" aria-label="Schliessen" style="width:44px;height:44px;font-size:16px">${ICON.close}</button>` : ''}</div>
        <div class="bar"><span style="transform:scaleX(${(v.drawn.length % 5) / 5})"></span></div>
        <div class="offers">${ITEM_ORDER.map((it) => offerBtn(it, v, 'info')).join('')}</div>
        <p class="sheet-note">Pro Shopphase siehst du 3 zufällige Upgrades und darfst eins kaufen.</p>`;
    }
    if (el.dataset.sig !== sig) { el.innerHTML = html; el.dataset.sig = sig; }
    const bountyActive = v.phase === 'bounty' && !v.me.bountyDecided;
    el.classList.toggle('open', isShop || (S.infoOpen && v.phase !== 'over'));
    el.classList.toggle('idle', !isShop && !bountyActive && v.phase !== 'over');
    if (isShop && !el.dataset.wasOpen) { el.dataset.wasOpen = '1'; el.scrollTop = 0; }
    if (!isShop) delete el.dataset.wasOpen;
  }

  function renderBountySheet(v) {
    const el = $('#bsheet');
    const open = v.phase === 'bounty' && !v.me.bountyDecided;
    if (open) {
      const until = v.drawn.length + 5;
      const sig = 'b' + S.bountySel + JSON.stringify(v.me.marked) + JSON.stringify(v.me.frozen) + v.drawn.length;
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig;
        el.innerHTML = `<div class="sheet-hdr"><span class="sheet-title">KOPFGELD SETZEN?</span><span class="sheet-timer" data-timer></span></div>
          <div class="bar"><span data-bar></span></div>
          <p class="hint" style="margin-bottom:10px">Wird die Linie bis Ziehung ${until} fertig: einmalig +3 Coins. Für alle sichtbar.</p>
          <div class="lines-pick">${LINES.map((cells, li) => {
            const miss = lineMissing(v.me, li).length;
            const isDone = v.me.lines.includes(li);
            return `<button class="lp ${S.bountySel === li ? 'sel' : ''} ${miss === 1 ? 'hot' : ''}" data-act="bline" data-l="${li}" ${isDone ? 'disabled' : ''}>${lineShort(li)}<small>${isDone ? 'fertig' : miss + ' fehl' + (miss === 1 ? 't' : 'en')}</small></button>`;
          }).join('')}</div>
          <div class="sheet-foot"><button class="btn small light" data-act="bskip">Auslassen</button><button class="btn small" data-act="bset" ${S.bountySel === null ? 'disabled' : ''} style="flex:1">${S.bountySel === null ? 'Linie wählen' : lineName(S.bountySel) + ' setzen'}</button></div>`;
      }
    }
    el.classList.toggle('open', open);
  }

  function renderDock(v) {
    const b = $('#dshop');
    const small = $('small', b);
    const nextShop = Math.ceil((v.drawn.length + 1) / 5) * 5;
    b.classList.toggle('live', v.phase === 'shop');
    if (v.phase === 'shop') small.textContent = v.shop && v.shop.bought ? 'gekauft' : 'offen';
    else small.textContent = v.phase === 'over' ? '' : `nach Ziehung ${nextShop}`;
  }

  function renderCountOverlay(v) {
    const g = $('#g');
    let el = $('.bigcount', g);
    const show = v.phase === 'draw' && v.drawn.length === 0;
    if (show && !el) { el = document.createElement('div'); el.className = 'bigcount'; el.innerHTML = '<small>LOS GEHT\'S IN</small><b></b>'; g.appendChild(el); }
    if (!show && el) el.remove();
  }

  function renderOver(v, quiet) {
    const g = $('#g');
    let el = $('.over', g);
    if (v.phase !== 'over' || !v.result) { if (el) el.remove(); return; }
    const r = v.result;
    const opName = esc(v.players[1]?.name || 'Gegner');
    const kind = r.winner === 'me' ? 'win' : r.winner === 'opp' ? 'lose' : 'draw';
    if (!el) {
      el = document.createElement('div');
      el.className = 'over ' + (kind === 'lose' ? 'lose' : '');
      const word = kind === 'win' ? 'BINGO!' : kind === 'lose' ? 'AUTSCH' : 'PATT!';
      el.innerHTML = `<div class="word" aria-hidden="true">${[...word].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
        <section class="panel" role="dialog" aria-label="Match vorbei">
          <p class="res">${kind === 'win' ? 'Du gewinnst!' : kind === 'lose' ? opName + ' gewinnt.' : 'Unentschieden – alle Zahlen gezogen.'}</p>
          <p class="sub">Linien ${r.lines[0]} : ${r.lines[1]} · ${r.draws} Ziehungen</p>
          <div class="btns"><button class="btn" data-act="rematch"></button><button class="btn light small" data-act="peek">Karten ansehen</button><button class="btn light small" data-act="leave">Neuer Raum</button></div>
          <p class="small" data-rm></p>
        </section>`;
      g.appendChild(el);
      if (!quiet && kind === 'win' && !RM.matches) {
        const fl = document.createElement('div'); fl.className = 'flash'; g.appendChild(fl); setTimeout(() => fl.remove(), 700);
        const rain = document.createElement('div'); rain.className = 'rain';
        const cols = ['#3d7bd9', '#e0442b', '#e3a21f', '#1f8a80', '#f07a2c'];
        for (let i = 0; i < 46; i++) {
          const c = document.createElement('i');
          if (i % 3 === 0) { c.className = 'sq'; c.style.setProperty('--c', cols[i % 5]); }
          c.style.left = Math.random() * 100 + '%';
          c.style.animationDuration = 1.8 + Math.random() * 2 + 's';
          c.style.animationDelay = Math.random() * 0.9 + 's';
          rain.appendChild(c);
        }
        el.prepend(rain);
      }
    }
    el.classList.toggle('mini', S.overMini);
    const btn = $('[data-act=rematch]', el), note = $('[data-rm]', el);
    const [mine, theirs] = v.rematch;
    const online = v.players[1]?.online;
    btn.disabled = mine;
    btn.textContent = mine ? 'Warte auf ' + (v.players[1]?.name || 'Gegner') + ' …' : theirs ? 'Revanche annehmen!' : 'Revanche!';
    note.textContent = theirs && !mine ? `${v.players[1]?.name || 'Gegner'} will eine Revanche.` : (!online ? `${v.players[1]?.name || 'Gegner'} ist gerade offline.` : 'Revanche startet, wenn beide zustimmen.');
    $('[data-act=peek]', el).textContent = S.overMini ? 'Ergebnis zeigen' : 'Karten ansehen';
  }

  // ---------- Timer (lokal flüssig) ----------
  let lastTickSec = -1;
  function tick() {
    const v = S.view;
    if (!v || S.screen !== 'game') return;
    const now = srvNow();
    const total = Math.max(0.001, v.phaseEnds - v.phaseStart);
    const rem = Math.max(0, v.phaseEnds - now);
    const frac = v.phase === 'over' ? 0 : Math.min(1, rem / total);
    const fg = $('#cdfg');
    if (fg) fg.setAttribute('stroke-dasharray', `${(frac * 100).toFixed(1)} 100`);
    const cd = $('#cd'); if (cd) cd.classList.toggle('shop', v.phase === 'shop');
    const secs = Math.ceil(rem - 0.05);
    const cdn = $('#cdn'); if (cdn) cdn.textContent = v.phase === 'over' ? '–' : Math.max(0, secs);
    const dc = $('#dc');
    if (dc) dc.innerHTML = v.phase === 'shop' ? 'SHOP' : v.phase === 'bounty' ? 'KOPFGELD' : v.phase === 'reveal' ? 'AUFDECKEN' : v.phase === 'over' ? 'ENDE' : `ZIEHUNG ${v.drawn.length}/75`;
    $$('[data-timer]').forEach((t) => { t.textContent = Math.max(0, secs) + 's'; });
    $$('[data-bar]').forEach((b) => { b.style.transform = `scaleX(${frac})`; });
    const bc = $('.bigcount b'); if (bc) bc.textContent = Math.max(1, secs);
    if (v.phase === 'shop' && secs <= 3 && secs > 0 && secs !== lastTickSec) Snd.play('tick');
    lastTickSec = secs;
    const ds = $('#dshop small'); if (ds && v.phase === 'shop') ds.textContent = (v.shop && v.shop.bought ? 'gekauft · ' : 'offen · ') + Math.max(0, secs) + 's';
    // Frist abgelaufen → sofort nachfragen
    if (v.phaseEnds && rem <= 0 && v.phase !== 'over' && !S.polling && now - v.phaseEnds > 0.25 && now - v.phaseEnds < 30) {
      if (!S._kick || Date.now() - S._kick > 700) { S._kick = Date.now(); poll(); }
    }
  }
  (function loop() { tick(); requestAnimationFrame(loop); })();

  // ---------- Animationen ----------
  function toast(msg, err = false) {
    const box = $('#toasts') || app;
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.innerHTML = msg;
    box.appendChild(t); setTimeout(() => t.remove(), 3700);
  }
  function banner(html, cls = '', ms = 1600) {
    const g = $('#g'); if (!g) return;
    $$('.banner', g).forEach((b) => b.remove());
    const b = document.createElement('div'); b.className = 'banner ' + cls; b.innerHTML = html; g.appendChild(b);
    setTimeout(() => b.remove(), ms);
  }
  function cellEl(who, i) { return $$(`#card-${who} .cell`)[i]; }
  function popCell(who, i, delay = 0) {
    const c = cellEl(who, i); if (!c) return;
    setTimeout(() => { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 700); }, delay);
  }
  function plusAt(who, txt) {
    const co = $('#co-' + who); const g = $('#g'); if (!co || !g) return;
    const r = co.getBoundingClientRect(), gr = g.getBoundingClientRect();
    const p = document.createElement('span'); p.className = 'plus'; p.textContent = txt;
    p.style.left = r.left - gr.left + r.width / 2 - 10 + 'px'; p.style.top = r.top - gr.top - 6 + 'px';
    g.appendChild(p); setTimeout(() => p.remove(), 1100);
  }
  function coinFly(who, fromEls, n) {
    const co = $('#co-' + who); if (!co) return;
    const to = co.getBoundingClientRect();
    if (RM.matches || !Element.prototype.animate) { bump(who); return; }
    for (let k = 0; k < n; k++) {
      const src = fromEls[k % fromEls.length]; if (!src) continue;
      const fr = src.getBoundingClientRect();
      const c = document.createElement('div'); c.className = 'coinfly'; c.innerHTML = ICON.coin;
      const x0 = fr.left + fr.width / 2, y0 = fr.top + fr.height / 2, x1 = to.left + 10, y1 = to.top + to.height / 2;
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
      document.body.appendChild(c);
      const dx = x1 - x0, dy = y1 - y0;
      const a = c.animate([
        { transform: 'translate(0,0) scale(.4)', opacity: 0 },
        { transform: `translate(${dx * 0.3}px,${dy * 0.3 - 70}px) scale(1.3)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px,${dy}px) scale(.8)`, opacity: 1 },
      ], { duration: 900, delay: k * 160, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' });
      a.onfinish = () => { c.remove(); bump(who); };
    }
  }
  function shieldFx(who) {
    const card = $('#card-' + who); if (!card) return;
    const fx = document.createElement('div'); fx.className = 'shield-fx'; fx.innerHTML = '<b>GEBLOCKT!</b>';
    card.appendChild(fx); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    setTimeout(() => { fx.remove(); card.classList.remove('shake'); }, 1300);
    if (!RM.matches) {
      const r = card.getBoundingClientRect();
      for (let i = 0; i < 10; i++) {
        const s = document.createElement('i'); s.className = 'spark'; card.appendChild(s);
        const ang = (i / 10) * Math.PI * 2, d = r.width * 0.55;
        s.style.left = r.width / 2 + 'px'; s.style.top = r.height / 2 + 'px';
        if (s.animate) s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d}px) scale(.3)`, opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove();
        else setTimeout(() => s.remove(), 700);
      }
    }
    $$(`#bd-${who} [data-b=shield]`).forEach((b) => b.classList.add('hit'));
  }

  function animateEvent(e, v) {
    const opName = esc(v.players[1]?.name || 'Gegner');
    switch (e.type) {
      case 'start': banner('LOS GEHT\'S!', 'teal'); break;
      case 'draw': {
        const ball = $('#ball');
        if (ball && e.k === v.drawn.length) { ball.classList.remove('roll'); void ball.offsetWidth; ball.classList.add('roll'); }
        Snd.play('draw');
        (e.hits || []).forEach((h) => {
          popCell(h.who, h.cell, 420);
          if (h.who === 'me') { Snd.play('hit'); setTimeout(() => { plusAt('me', '+' + h.coins); bump('me'); }, 450); }
          else { Snd.play('opphit'); setTimeout(() => bump('opp'), 450); }
        });
        break;
      }
      case 'line':
        if (e.who === 'me') { Snd.play('line'); banner(`LINIE!<small>${lineName(e.line)}</small>`, 'teal', 1500); }
        else toast(`${opName} hat eine Linie: ${lineName(e.line)}`);
        break;
      case 'thaw': {
        const c = cellEl(e.who, e.cell);
        if (c) { c.classList.add('thaw'); setTimeout(() => c.classList.remove('thaw'), 800); }
        if (e.who === 'me') toast('Dein Feld ist wieder aufgetaut.');
        break;
      }
      case 'shop_open': Snd.play('shop'); banner('SHOP OFFEN', 'mustard', 1200); break;
      case 'reveal': showReveal(e, v); break;
      case 'bounty_open': if (!v.me.bountyDecided) Snd.play('select'); break;
      case 'bounty_set':
        if (e.who === 'opp') toast(`${opName} setzt Kopfgeld auf ${lineName(e.line)}.`);
        else Snd.play('buy');
        break;
      case 'bounty_win': {
        const cells = LINES[e.line].map((i) => cellEl(e.who, i));
        Snd.play('coin');
        coinFly(e.who, cells, e.coins);
        if (e.who === 'me') banner(`KOPFGELD!<small>+${e.coins} Coins</small>`, 'mustard', 1700);
        else toast(`${opName} kassiert das Kopfgeld (+${e.coins}).`);
        break;
      }
      case 'bounty_expired': if (e.who === 'me') toast(`Kopfgeld auf ${lineName(e.line)} verfallen.`); break;
      case 'over':
        if (e.winner === 'me') Snd.play('win'); else Snd.play('lose');
        break;
    }
  }

  function showReveal(e, v) {
    const g = $('#g'); if (!g) return;
    $$('.reveal', g).forEach((x) => x.remove());
    const opName = esc(v.players[1]?.name || 'Gegner');
    const row = (r, who, k) => {
      if (!r) return `<div class="rv none" style="--k:${k}"><span class="o-ic">–</span><div><b>${who === 'me' ? 'Du' : opName}</b><span>hat nichts gekauft</span></div></div>`;
      const t = ITEM_TXT[r.item];
      let det = '';
      if (r.note === 'blocked') det = 'vom Schild geblockt!';
      else if (r.note === 'refund') det = 'ohne Wirkung – Coins zurück';
      else if (r.note) det = 'ungültig';
      else if (r.item === 'freeze') det = `friert ${who === 'me' ? v.opp.card[r.target] : v.me.card[r.target]} ein`;
      else if (r.item === 'joker' || r.item === 'comeback') det = `markiert ${who === 'me' ? v.me.card[r.target] : v.opp.card[r.target]}`;
      else if (r.item === 'shuffle') det = 'tauscht zwei Zahlen';
      else if (r.item === 'shield') det = 'Schild aktiv';
      else if (r.item === 'piggy') det = 'nächste 3 Treffer +1';
      return `<div class="rv ${r.note === 'blocked' ? 'blocked' : ''}" style="--k:${k}"><span class="o-ic">${ICON[r.item]}</span><div><b>${who === 'me' ? 'Du' : opName}: ${t.n}</b><span>${det}</span></div></div>`;
    };
    const el = document.createElement('div'); el.className = 'reveal';
    el.innerHTML = `<h3>AUFGEDECKT!</h3>${row(e.res.me, 'me', 0)}${row(e.res.opp, 'opp', 1)}`;
    g.appendChild(el);
    Snd.play('reveal');
    clearTimeout(S.revealTimer);
    S.revealTimer = setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3200 * Math.max(0.4, Math.min(1, v.timeScale || 1)));
    const fx = (r, who) => {
      if (!r) return;
      const other = who === 'me' ? 'opp' : 'me';
      if (r.item === 'freeze') {
        if (r.note === 'blocked') setTimeout(() => { shieldFx(other); Snd.play('shield'); }, 700);
        else if (!r.note) setTimeout(() => { Snd.play('freeze'); popCell(other, r.target); }, 700);
      }
      if ((r.item === 'joker' || r.item === 'comeback') && !r.note) setTimeout(() => popCell(who, r.target), 600);
      if (r.item === 'shuffle' && !r.note) setTimeout(() => r.target.forEach((i) => popCell(who, i)), 600);
    };
    fx(e.res.me, 'me'); fx(e.res.opp, 'opp');
  }

  // ---------- Interaktion ----------
  function onGameClick(ev) {
    const cell = ev.target.closest('.cell');
    if (cell) { onCell(cell); return; }
  }
  function onCell(cell) {
    const v = S.view; if (!v || v.phase !== 'shop' || !S.sel.item || (v.shop && v.shop.bought)) return;
    const who = cell.closest('#card-me') ? 'me' : 'opp';
    const i = +cell.dataset.i;
    const side = who === 'me' ? v.me : v.opp;
    const tg = targetsFor(who, side, v);
    const s = S.sel;
    if (s.item === 'shuffle') {
      if (who !== 'me') return;
      if (s.pick.includes(i)) s.pick = s.pick.filter((x) => x !== i);
      else if (s.pick.length >= 2) s.pick = tg.has(i) || (!side.marked[i] && i !== 12) ? [i] : s.pick;
      else if (tg.has(i)) s.pick.push(i);
      else return;
    } else {
      if (!tg.has(i) && s.target !== i) return;
      s.target = s.target === i ? null : i;
    }
    Snd.play('select');
    renderGame(v, v, true);
  }

  async function onAction(a, el) {
    const v = S.view;
    switch (a) {
      case 'mute': toggleMute(); break;
      case 'create': {
        const name = ($('#nm')?.value || '').trim(); ls.set('bb:name', name);
        el.disabled = true;
        try {
          const r = await api('create', { name });
          enterRoom(r.code, r.token);
        } catch (e) { el.disabled = false; const er = $('.err'); if (er) er.textContent = e.message; if (e.kind === 'setup') renderFatal(e.message); }
        break;
      }
      case 'joincode': {
        const code = ($('#cd')?.value || '').trim().toUpperCase();
        if (!CODE_RE.test(code)) { $('.err').textContent = 'Der Code hat 6 Zeichen (ohne 0, O, 1, I).'; return; }
        ls.set('bb:name', ($('#nm')?.value || '').trim());
        await openRoom(code, true);
        break;
      }
      case 'join': {
        const code = el.dataset.code; const name = ($('#nm')?.value || '').trim(); ls.set('bb:name', name);
        el.disabled = true;
        try { const r = await api('join', { code, name, token: ls.get('bb:t:' + code) || '' }); enterRoom(code, r.token); }
        catch (e) { el.disabled = false; const er = $('.err'); if (er) er.textContent = e.message; }
        break;
      }
      case 'home': renderHome(); break;
      case 'share': {
        const link = inviteLink(S.code);
        if (navigator.share) { try { await navigator.share({ title: 'BINGO BEEF', text: 'Bingo-Beef gegen mich? Raum ' + S.code, url: link }); } catch { /* abgebrochen */ } }
        else {
          try { await navigator.clipboard.writeText(link); el.textContent = 'Kopiert!'; }
          catch { const inp = $('.invite input'); inp.select(); try { document.execCommand('copy'); el.textContent = 'Kopiert!'; } catch { el.textContent = 'Markiert'; } }
          setTimeout(() => { if (el.isConnected) el.textContent = 'Kopieren'; }, 1800);
        }
        break;
      }
      case 'ready': el.disabled = true; await act('ready', { ready: !v.players[0].ready }); S.lobbySig = ''; if (S.view && S.view.phase === 'lobby') renderLobby(S.view); break;
      case 'leave': leaveRoom(); renderHome(); break;
      case 'shopinfo':
        if (v && v.phase === 'shop') { S.infoOpen = false; $('#shop').scrollIntoView?.({ block: 'nearest' }); break; }
        S.infoOpen = !S.infoOpen; renderGame(v, v, true); break;
      case 'offer': {
        const it = el.dataset.item;
        S.sel = S.sel.item === it ? { item: null, target: null, pick: [] } : { item: it, target: null, pick: [] };
        Snd.play('select'); renderGame(v, v, true); break;
      }
      case 'buy': {
        const s = S.sel; if (!s.item) return;
        const need = v.items[s.item].target;
        const target = need === 'own2' ? s.pick : need ? s.target : null;
        el.disabled = true;
        const ok = await act('buy', { item: s.item, target });
        if (ok) { Snd.play('buy'); S.sel = { item: null, target: null, pick: [] }; if (S.view) renderGame(S.view, S.view, true); }
        else el.disabled = false;
        break;
      }
      case 'bline': S.bountySel = +el.dataset.l === S.bountySel ? null : +el.dataset.l; Snd.play('select'); renderGame(v, v, true); break;
      case 'bset': if (S.bountySel !== null) { el.disabled = true; await act('bounty', { line: S.bountySel }); } break;
      case 'bskip': el.disabled = true; await act('bounty', { line: -1 }); break;
      case 'rematch': el.disabled = true; await act('rematch'); break;
      case 'peek': S.overMini = !S.overMini; renderGame(v, v, true); break;
    }
  }
  app.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    ev.preventDefault();
    onAction(el.dataset.act, el);
  });
  app.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && ev.target.id === 'nm' && S.screen === 'home') onAction('create', $('[data-act=create]'));
    if (ev.key === 'Enter' && ev.target.id === 'nm' && S.screen === 'join') { const b = $('[data-act=join]'); if (b) onAction('join', b); }
  });

  // ---------- Raum betreten ----------
  function enterRoom(code, token) {
    S.code = code; S.token = token; ls.set('bb:t:' + code, token); ls.set('bb:last', code);
    S.view = null; S.lastEv = 0; S.firstGameRender = true; S.screen = null; S.matchNo = -1; S.lobbySig = '';
    setUrl(code);
    app.innerHTML = `<div class="screen">${logo()}<p class="tagline dots">VERBINDE</p></div>`;
    poll();
  }
  function leaveRoom() {
    clearTimeout(S.pollTimer);
    S.token = null; S.code = null; S.view = null; S.screen = null; S.lastEv = 0;
    setUrl(null);
  }
  async function openRoom(code, fromHome = false) {
    const tok = ls.get('bb:t:' + code);
    if (tok) { enterRoom(code, tok); return; }
    try {
      const info = await api('peek', { code });
      renderJoin(code, info);
      setUrl(code);
    } catch (e) {
      if (fromHome) { const er = $('.err'); if (er) er.textContent = e.message; }
      else renderHome(e.message);
    }
  }

  // ---------- Lebenszyklus ----------
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) { S.netFails = 0; poll(); } });
  window.addEventListener('online', () => { if (S.token) poll(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted && S.token) poll(); });
  const relayout = () => { if (S.view && S.screen === 'game') { $('#shop').dataset.sig = ''; renderGame(S.view, S.view, true); } };
  WIDE.addEventListener?.('change', relayout); PHONE_LAND.addEventListener?.('change', relayout);

  // Start
  const qs = new URLSearchParams(location.search);
  const rc = (qs.get('r') || '').toUpperCase();
  if (CODE_RE.test(rc)) openRoom(rc); else renderHome();
})();
