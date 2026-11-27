/* BINGO BEEF 2 – „Kugel-Draft“. Client in Vanilla JS. Der Server (api.php) ist verbindlich; hier nur Anzeige, Eingaben und Animationen. */
(() => {
  'use strict';

  // ---------- Hilfen ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mq = (q) => (window.matchMedia ? matchMedia(q) : { matches: false, addEventListener() {} });
  const RM = mq('(prefers-reduced-motion: reduce)');
  const WIDE = mq('(min-width:900px) and (orientation:landscape)');
  const PHONE_LAND = mq('(orientation:landscape) and (max-height:560px)');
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
    bunker: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor"/></svg>',
    eis: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/></g></svg>',
    nachlegen: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="9" cy="13" r="6" fill="currentColor"/><path d="M17 3v8M13 7h8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    joker: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 2l2.6 6.6L21 9l-5 4.5L17.5 21 12 17.3 6.5 21 8 13.5 3 9l6.4-.4z" fill="currentColor"/></svg>',
    tausch: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bombe: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="10" cy="14" r="7" fill="currentColor"/><path d="M14 8l3-3M17 5l2-1M18 7l2 0M16 3l0 -1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    pass: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><g class="wave"><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></g></svg>',
    sack: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M8 3h8l-2 4h-4zM7 8h10c3 3 4 6 4 9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4c0-3 1-6 4-9z" fill="currentColor"/></svg>',
    target: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4" fill="none"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    ticket: '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M3 7a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-3a2 2 0 0 0 0-4z" fill="currentColor"/><path d="M9 6v12" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 2"/></svg>',
  };
  const ACT = {
    bunker: { n: 'Bunker', d: 'Deine Karte ist bis Ende der nächsten Runde vor Eis und Bombe geschützt. Wird vor Angriffen abgewickelt.', cost: ['B'] },
    eis: { n: 'Eis', d: 'Ein markiertes Gegnerfeld zählt 2 Runden lang für keine Linie.', cost: ['I'], t: 'Tippe ein markiertes Feld auf der Gegnerkarte.' },
    nachlegen: { n: 'Nachlegen', d: 'Nächste Runde liegt eine 5. Kugel aus – und du wählst zuerst.', cost: ['N'] },
    joker: { n: 'Joker', d: 'Markiere ein beliebiges eigenes Feld – auch eine Zahl, die schon weg ist.', cost: ['G', '*'], t: 'Tippe ein unmarkiertes Feld auf deiner Karte.' },
    tausch: { n: 'Tausch', d: 'Tausche zwei benachbarte unmarkierte Zahlen auf deiner Karte – z. B. um eine tote Linie wiederzubeleben.', cost: ['O'], t: 'Tippe zwei benachbarte, unmarkierte Felder.' },
    bombe: { n: 'Bombe', d: 'Löscht eine Markierung beim Gegner (nicht in fertigen Linien). Die Kugel kommt zurück in den Sack.', cost: ['X', 'X', 'X'], t: 'Tippe ein markiertes Gegnerfeld ausserhalb fertiger Linien.' },
  };
  const ACT_ORDER = ['bunker', 'eis', 'nachlegen', 'joker', 'tausch', 'bombe'];
  const REACT = { e0: '😂', e1: '🔥', e2: '😱', e3: '😎', e4: '🥩', t0: 'Alter, bist du langsam …', t1: 'Scheisse!!', t2: '%@#€&$!!', t3: 'Haha, geschnappt! 😏', t4: 'Das war nur Glück!' };
  const HAND = `<svg viewBox="0 0 64 70" class="hand" aria-hidden="true">
    <g class="h-open"><rect x="14" y="6" width="8" height="26" rx="4"/><rect x="23" y="2" width="8" height="30" rx="4"/><rect x="32" y="3" width="8" height="29" rx="4"/><rect x="41" y="8" width="8" height="24" rx="4"/><rect x="3" y="26" width="16" height="9" rx="4.5" transform="rotate(35 11 30)"/><rect x="12" y="24" width="38" height="30" rx="12"/></g>
    <g class="h-fist"><rect x="12" y="22" width="40" height="32" rx="13"/><path d="M18 26h28M18 34h28" stroke-width="2.5"/><rect x="6" y="32" width="14" height="9" rx="4.5"/></g>
    <rect class="cuff" x="16" y="52" width="32" height="12" rx="4"/></svg>`;
  const LINES = (() => {
    const a = [];
    for (let r = 0; r < 5; r++) a.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
    for (let c = 0; c < 5; c++) a.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
    a.push([0, 6, 12, 18, 24]); a.push([4, 8, 12, 16, 20]);
    return a;
  })();
  const lineName = (li) => li < 5 ? `Reihe ${li + 1}` : li < 10 ? `Spalte ${L[li - 5]}` : li === 10 ? 'Diagonale ↘' : 'Diagonale ↙';
  const LINE_XY = (li) => {
    if (li < 5) return [0.35, li + 0.5, 4.65, li + 0.5];
    if (li < 10) return [li - 5 + 0.5, 0.35, li - 5 + 0.5, 4.65];
    if (li === 10) return [0.4, 0.4, 4.6, 4.6];
    return [4.6, 0.4, 0.4, 4.6];
  };

  // ---------- Zustand ----------
  const S = {
    code: null, token: null, view: null, lastEv: 0, firstGameRender: true, matchNo: -1,
    polling: false, pollTimer: null, netFails: 0, screen: null, lobbySig: '',
    selBall: null, act: { type: null, target: null, pick: [] }, sheet: null,
    overMini: false, prevLines: { me: null, opp: null }, prevChips: { me: 0, opp: 0 },
    muted: ls.get('bb:mute') === '1', autoSet: ls.get('bb:autoset') === '1', tips: ls.get('bb:tips') !== '0',
    revealTimer: null, sending: false,
  };
  const app = document.getElementById('app');
  if (!app) return;
  if (RM.matches) app.classList.add('rm');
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
        case 'roll': this.noise(0.35, 0.04, 0, 700); [0, 0.12, 0.24, 0.36].forEach((d) => this.tone(160 + d * 200, 0.05, 'square', 0.04, d + 0.1)); break;
        case 'set': this.tone(660, 0.08, 'square', 0.07); this.tone(990, 0.12, 'square', 0.06, 0.07); break;
        case 'chip': this.tone(1318, 0.06, 'square', 0.05); this.tone(1760, 0.1, 'square', 0.05, 0.06); break;
        case 'opp': this.tone(330, 0.08, 'triangle', 0.06); break;
        case 'snatch': this.tone(220, 0.15, 'sawtooth', 0.07, 0, 110); this.noise(0.2, 0.04, 0.05, 1500); break;
        case 'line': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, 'square', 0.07, i * 0.08)); break;
        case 'turn': this.tone(880, 0.1, 'triangle', 0.07); this.tone(1175, 0.14, 'triangle', 0.06, 0.1); break;
        case 'select': this.tone(880, 0.05, 'square', 0.04); break;
        case 'reveal': this.tone(392, 0.1, 'square', 0.05); this.tone(523, 0.16, 'square', 0.05, 0.12); break;
        case 'freeze': this.noise(0.6, 0.05, 0, 4000); this.tone(2000, 0.5, 'sine', 0.04, 0, 600); break;
        case 'shield': this.tone(110, 0.25, 'sawtooth', 0.08, 0, 60); this.tone(1400, 0.3, 'triangle', 0.05, 0.04, 2200); break;
        case 'bomb': this.noise(0.7, 0.12, 0, 120); this.tone(90, 0.5, 'sawtooth', 0.09, 0, 40); break;
        case 'coin': [1318, 1760, 1318, 2093].forEach((f, i) => this.tone(f, 0.09, 'square', 0.05, i * 0.09)); break;
        case 'scratch': this.noise(0.06, 0.025, 0, 3000); break;
        case 'nudge': this.tone(500, 0.08, 'square', 0.07); this.tone(500, 0.08, 'square', 0.07, 0.15); break;
        case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.18, 'square', 0.07, i * 0.12)); break;
        case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.07, i * 0.18)); break;
      }
    },
  };
  ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.addEventListener(e, () => Snd.unlock(), { passive: true }));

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
    let r, j;
    try {
      r = await fetch('api.php?a=' + encodeURIComponent(action), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        cache: 'no-store', credentials: 'same-origin', signal: ctl.signal,
      });
      j = await r.json();
    } catch {
      const err = new Error('Keine Verbindung zum Server.'); err.kind = 'net'; throw err;
    } finally { clearTimeout(to); }
    if (!j || !j.ok) { const err = new Error((j && j.error) || 'Fehler'); err.kind = (j && j.kind) || 'error'; err.status = r.status; throw err; }
    return j;
  }

  function schedulePoll() {
    clearTimeout(S.pollTimer);
    if (!S.token) return;
    const v = S.view;
    let ms = 1000;
    if (!v || v.phase === 'lobby') ms = 1500;
    else if (v.phase === 'over') ms = 2000;
    if (S.netFails) ms = Math.min(6000, 1000 * (1 + S.netFails));
    if (document.hidden) ms = Math.max(ms, 5000);
    S.pollTimer = setTimeout(poll, ms);
  }
  async function poll() {
    if (!S.token || S.polling) return;
    S.polling = true;
    try {
      const v = await api('state', { code: S.code, token: S.token, since: S.lastEv });
      if (S.netFails) { S.netFails = 0; netBanner(false); }
      applyView(v);
    } catch (e) { handleErr(e); } finally { S.polling = false; schedulePoll(); }
  }
  function handleErr(e) {
    if (e.kind === 'auth' || e.kind === 'noroom') {
      ls.del('bb:t:' + S.code);
      const msg = e.kind === 'noroom' ? 'Dieser Raum ist abgelaufen oder existiert nicht.' : 'Kein Zugriff auf diesen Raum.';
      leaveRoom(); renderHome(msg); return;
    }
    if (e.kind === 'setup') { renderFatal(e.message); S.token = null; return; }
    if (e.kind === 'net' || (e.status && e.status >= 500)) { S.netFails++; if (S.netFails >= 2) netBanner(true); return; }
    toast(esc(e.message), true);
  }
  async function act(action, body = {}) {
    if (S.sending) return false;
    S.sending = true;
    try {
      const v = await api(action, { code: S.code, token: S.token, since: S.lastEv, ...body });
      applyView(v);
      if (v.actionError) { toast(esc(v.actionError), true); return false; }
      return true;
    } catch (e) {
      if (e.kind === 'net') toast('Keine Verbindung – bitte nochmal tippen.', true); else handleErr(e);
      return false;
    } finally { S.sending = false; }
  }
  function netBanner(on) {
    let el = $('.net');
    if (on && !el) { el = document.createElement('div'); el.className = 'net'; el.textContent = 'Verbindung wird wiederhergestellt …'; app.appendChild(el); }
    if (!on && el) el.remove();
  }

  // ---------- URLs ----------
  const appBase = () => location.origin + location.pathname.replace(/index\.php$/i, '');
  const inviteLink = (code) => appBase() + '?r=' + code;
  function setUrl(code) { try { history.replaceState(null, '', code ? '?r=' + code : location.pathname); } catch { /* */ } }

  // ---------- Menü-Screens ----------
  const logo = () => '<h1 class="logo"><span>BINGO</span><span>BEEF</span></h1>';
  function ballsDeco() {
    const c = ['#3d7bd9', '#e0442b', '#e3a21f', '#1f8a80', '#f07a2c'];
    return `<div class="balls-deco" aria-hidden="true">${c.map((x, i) => `<i style="--c:${x};--i:${i}"></i>`).join('')}</div>`;
  }
  const RULES_HTML = `<ul class="rules">
    <li>Jede Runde liegen <b>4 Kugeln</b> offen aus. Ihr nehmt abwechselnd je 2 (Reihenfolge A–B–B–A). Wer weniger Linien hat, beginnt.</li>
    <li>Eine Kugel kannst du auf deine Karte <b>setzen</b> (wenn die Zahl drauf ist) oder als <b>Chip</b> behalten. Genommene Kugeln sind für den Gegner weg – du kannst ihm also Zahlen <b>wegschnappen</b>.</li>
    <li>Danach wählen beide <b>verdeckt</b> eine Aktion (oder passen). Bezahlt wird mit Chips; die Buchstaben B-I-N-G-O stehen für die Aktionen.</li>
    <li><b>Sieg:</b> 2 fertige Linien (Reihe, Spalte, Diagonale) <b>oder Chip-BINGO</b>: 5 Chips in der Reihenfolge <b>B-I-N-G-O</b>. Eingefrorene Felder zählen nicht.</li>
    <li><b>Viereck:</b> 4 gestempelte Felder im Quadrat (2×2) = ein <b>Rubbellos</b> mit 3 zufälligen Chips. 3 gleiche Buchstaben = <b>Jackpot</b>: eine Gratis-Bombe gegen den Gegner.</li>
    <li>Wer zuerst so weit ist, hat sofort BINGO – der Gegner bekommt aber noch <b>einen letzten Zug</b>, um gleichzuziehen. Kann jemand gar nicht mehr gewinnen, ist das Match sofort vorbei.</li>
    <li>Kein Zeitlimit: Die Partie wartet. Du kannst den Gegner anstupsen – oder über den Tag verteilt spielen.</li></ul>`;

  function renderHome(msg = '') {
    S.screen = 'home';
    setUrl(null);
    const name = ls.get('bb:name') || '';
    app.innerHTML = `<div class="screen home">${muteBtn('corner')}
      ${logo()}${ballsDeco()}
      <p class="tagline">Das Taktik-Duell · 1 gegen 1 · ohne Zeitdruck</p>
      <section class="panel">
        <div class="field"><label for="nm">DEIN NAME</label><input id="nm" class="input" maxlength="16" autocomplete="nickname" placeholder="z. B. Tobi" value="${esc(name)}"></div>
        <button class="btn tut" data-act="tutorial">${KALLE()}Tutorial mit Kalle</button>
        <button class="btn" data-act="create">Privaten Raum erstellen</button>
        <div class="or">ODER</div>
        <div class="field"><label for="cd">RAUMCODE</label><input id="cd" class="input code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC234"></div>
        <button class="btn teal" data-act="joincode">Beitreten</button>
        <p class="err" role="alert">${esc(msg)}</p>
      </section>
      <section class="panel"><h2>SO GEHT'S</h2>${RULES_HTML}</section>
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
    const hadOp = S.screen === 'lobby' && S.lobbyHadOp;
    S.lobbySig = sig;
    const first = S.screen !== 'lobby';
    S.screen = 'lobby';
    const slot = (p, isMe, color) => p
      ? `<div class="slot filled"><span class="avatar" style="--c:${color}">${esc((p.name || '?').slice(0, 1).toUpperCase())}</span><span class="nm">${esc(p.name)}${isMe ? ' (du)' : ''}</span>
         <span class="st ${p.ready ? 'ok' : ''}">${p.ready ? 'BEREIT!' : (isMe ? 'NOCH NICHT BEREIT' : (p.online ? 'ÜBERLEGT' : 'OFFLINE'))}</span></div>`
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
      <section class="panel"><h2>REGELN IN KÜRZE</h2>${RULES_HTML}</section>
      <button class="btn light small" data-act="leave">Raum verlassen</button>`;
    if (first) app.innerHTML = `<div class="screen lobby">${html}</div>`;
    else $('.screen.lobby').innerHTML = html;
    if (op && !hadOp && !first) Snd.play('turn');
    S.lobbyHadOp = !!op;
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
    S.selBall = null; S.act = { type: null, target: null, pick: [] }; S.sheet = null; S.overMini = false;
    S.prevLines = { me: null, opp: null }; S.prevChips = { me: v.me.chips.length, opp: v.opp.chips.length };
    app.innerHTML = `<div class="game" id="g">
      <header class="hdr">
        <div class="brand" aria-label="Bingo Beef"><span>BINGO</span><span>BEEF</span></div>
        <div class="roundinfo"><b id="rnd">RUNDE 1</b><span id="bag"></span></div>
        <div class="hdr-btns">
          <button class="iconbtn ticketbtn hidden" data-act="scratch" aria-label="Rubbellos aufrubbeln">${ICON.ticket}<b>0</b></button>
          <button class="iconbtn reactbtn" data-act="reactmenu" aria-label="Reaktion senden">😀</button>
          <button class="iconbtn" data-act="sack" aria-label="Kugelsack-Übersicht">${ICON.sack}</button>
          <button class="iconbtn txt" data-act="rules" aria-label="Regeln">?</button>
          ${muteBtn()}
        </div>
      </header>
      <div class="status" id="status" aria-live="polite"><span class="st-txt"></span></div>
      <section class="market" id="market" aria-label="Auslage"><div class="mk-balls"></div><div class="mk-order"></div></section>
      <section class="theirs" aria-label="Gegnerkarte">
        <div class="card mini" id="card-opp"><div class="grid">${cellsHtml()}</div></div>
        <div class="side-info"><div class="pinfo"><span class="nm" id="nm-opp"></span><span class="pl-lines" id="li-opp"><i></i><i></i></span><span id="bd-opp" class="pinfo"></span></div>
          <div class="chips chiprow" id="ch-opp"></div><div class="opp-info" id="oppinfo"></div></div>
      </section>
      <section class="mine" aria-label="Deine Karte">
        <div class="sec-hdr"><span class="pinfo"><span class="sec-title"><span class="long">DEINE KARTE</span><span class="short">DU</span></span><span class="pl-lines" id="li-me"><i></i><i></i></span><span id="bd-me" class="pinfo"></span></span><span class="chiprow" id="cr-me" aria-label="Deine Chips"></span></div>
        <div class="fit"><div class="card big" id="card-me"><div class="letters">${[...L].map((c) => `<span>${c}</span>`).join('')}</div><div class="grid">${cellsHtml()}</div></div></div>
      </section>
      <div class="board-pad"></div>
      <nav class="dock" id="dock"></nav>
      <div class="side"><aside class="sheet" id="actsheet" aria-label="Aktion wählen"></aside></div>
      <aside class="sheet modal" id="sacksheet" aria-label="Kugelsack"></aside>
      <aside class="sheet modal" id="rulesheet" aria-label="Regeln"></aside>
      <div class="toasts" id="toasts" aria-live="polite"></div>
    </div>`;
    $('#g').addEventListener('click', (ev) => { const c = ev.target.closest('.cell'); if (c) onCell(c); });
    const grid = $('#card-me .grid');
    if (window.ResizeObserver) {
      new ResizeObserver(() => { const c = grid.querySelector('.cell'); if (c) $('#card-me').style.setProperty('--cw', c.getBoundingClientRect().width + 'px'); }).observe(grid);
      new ResizeObserver(() => updateSheetSpace()).observe($('#actsheet'));
    }
  }
  function updateSheetSpace() {
    const g = $('#g'); if (!g) return;
    const s = $('#actsheet');
    const open = s.classList.contains('open');
    g.classList.toggle('sheet-open', open);
    g.style.setProperty('--sheet-h', open && !WIDE.matches && !PHONE_LAND.matches ? (s.offsetHeight + 4) + 'px' : '0px');
  }

  // ---------- Ableitungen ----------
  const finalMine = (v) => v.phase === 'final' && v.final && v.final.turn === 'me';
  const canPickNow = (v) => (v.phase === 'draft' && v.turn === 'me') || (finalMine(v) && v.final.stage === 'pick' && v.market.length > 0);
  const canActNow = (v) => (v.phase === 'action' && !v.myAction) || (finalMine(v) && v.final.stage === 'act');
  const actTypesNow = (v) => (v.phase === 'final' ? ['joker', 'tausch'] : ACT_ORDER);
  const counts = (side, i) => side.marked[i] && !(String(i) in side.frozen);
  function deadSet(side, v) {
    const alive = new Set(v.alive);
    const d = new Set();
    side.card.forEach((n, i) => { if (n && !side.marked[i] && !alive.has(n)) d.add(i); });
    return d;
  }
  function lineState(side, v) {
    const dead = deadSet(side, v);
    return LINES.map((cells, li) => {
      const miss = cells.filter((i) => !counts(side, i));
      return { li, cells, miss, done: side.lines.includes(li), dead: cells.some((i) => dead.has(i)) };
    });
  }
  function canSetFor(side, n) { const i = side.card.indexOf(n); return i >= 0 && !side.marked[i] ? i : -1; }

  /** Einfacher Tipp: Wert eines Picks aus eigenem Fortschritt + Wegschnappen + Chipwert. */
  function suggestPick(v) {
    const myL = lineState(v.me, v), opL = lineState(v.opp, v);
    const cnt = {}; v.me.chips.forEach((c) => (cnt[c] = (cnt[c] || 0) + 1));
    let best = null;
    for (const n of v.market) {
      const mi = canSetFor(v.me, n), oi = canSetFor(v.opp, n);
      let setV = -1, deny = 0;
      if (mi >= 0) {
        setV = 1;
        myL.forEach((l) => { if (!l.done && !l.dead && l.cells.includes(mi)) setV += l.miss.length === 1 ? 12 : 6 / l.miss.length; });
      }
      if (oi >= 0) opL.forEach((l) => { if (!l.done && !l.dead && l.cells.includes(oi)) deny += l.miss.length === 1 ? 11 : 4 / l.miss.length; });
      const lt = letterOf(n);
      let chipV = v.me.chips.length >= 5 ? 0 : 1.2 + (cnt[lt] ? 0 : 0.8) + (lt === 'G' ? 0.4 : 0);
      const pre = v.me.bingoLen;
      if (chipV && pre === v.me.chips.length && L[pre] === lt) chipV += 1 + 2.5 * pre; // passt in deine B-I-N-G-O-Reihe
      const op = v.opp.bingoLen;
      if (op >= 3 && op === v.opp.chips.length && L[op] === lt) deny += 3 * op; // Gegner kurz vor Chip-BINGO
      const opts = [{ n, use: 'chip', val: chipV + deny }];
      if (setV >= 0) opts.push({ n, use: 'set', val: setV + deny });
      for (const o of opts) if (!best || o.val > best.val) best = o;
    }
    return best;
  }

  // ---------- Rendering ----------
  function applyView(v) {
    if (S.view && v.version < S.view.version && v.matchNo === S.view.matchNo) return;
    const prev = S.view;
    S.view = v;
    if (v.phase === 'lobby') { renderLobby(v); processEvents(v, true); return; }
    if (S.screen !== 'game' || S.matchNo !== v.matchNo) buildGame(v);
    const quiet = S.firstGameRender;
    S.mkRects = {};
    $$('#market .mball').forEach((b) => { const r = b.querySelector('.ball')?.getBoundingClientRect(); if (r && r.width) S.mkRects[b.dataset.n] = { x: r.left, y: r.top, w: r.width, h: r.height }; });
    renderGame(v, quiet);
    processEvents(v, quiet);
    S.firstGameRender = false;
    if (!quiet && prev && prev.matchNo === v.matchNo) {
      const myTurnNow = canPickNow(v) || canActNow(v);
      const myTurnBefore = canPickNow(prev) || canActNow(prev);
      if (myTurnNow && !myTurnBefore) { Snd.play('turn'); if (document.hidden) flashTitle(); }
    }
  }
  let titleTimer = null;
  function flashTitle() {
    clearInterval(titleTimer); let on = false;
    titleTimer = setInterval(() => { document.title = (on = !on) ? '● Du bist dran!' : 'BINGO BEEF'; if (!document.hidden) { clearInterval(titleTimer); document.title = 'BINGO BEEF'; } }, 900);
  }
  function processEvents(v, quiet) {
    S.flyDelay = 0;
    for (const e of v.events || []) {
      if (e.id <= S.lastEv) continue;
      S.lastEv = e.id;
      if (!quiet) { try { animateEvent(e, v); } catch (err) { console.error(err); } }
    }
  }

  function renderGame(v, quiet) {
    const g = $('#g'); if (!g) return;
    const po = v.players[1];
    const opName = po ? po.name : 'Gegner';
    $('#rnd').textContent = v.phase === 'over' ? 'ENDE' : `RUNDE ${v.round}`;
    $('#bag').textContent = `Sack: ${v.bagCount} · im Spiel: ${v.alive.length}`;
    $('#nm-opp').textContent = opName.toUpperCase();
    if (v.series[0] || v.series[1]) $('#bag').textContent += ` · Serie ${v.series[0]}:${v.series[1]}`;
    setLines('me', v.me.lines.length); setLines('opp', v.opp.lines.length);
    $('#bd-me').innerHTML = badges(v.me);
    $('#bd-opp').innerHTML = badges(v.opp) + (po && !po.online ? '<span class="badge off">OFFLINE</span>' : '');
    if (!canPickNow(v) || (S.selBall !== null && !v.market.includes(S.selBall))) S.selBall = null;
    if (!canActNow(v) || (S.act.type && !actTypesNow(v).includes(S.act.type))) S.act = { type: null, target: null, pick: [] };

    renderStatus(v, opName);
    renderMarket(v, quiet);
    renderChipRow($('#cr-me'), v.me);
    const tb = $('.ticketbtn');
    if (tb) { tb.classList.toggle('hidden', !v.me.tickets || v.phase === 'over' || v.phase === 'lobby'); tb.querySelector('b').textContent = v.me.tickets; }
    renderChipRow($('#ch-opp'), v.opp);
    renderOppInfo(v);
    renderCard('me', v.me, $('#card-me'), v, quiet);
    renderCard('opp', v.opp, $('#card-opp'), v, quiet);
    g.classList.toggle('aim-opp', ['eis', 'bombe'].includes(S.act.type));
    g.classList.toggle('aim-own', ['joker', 'tausch'].includes(S.act.type));
    renderDock(v);
    renderActSheet(v, opName);
    if (S.sheet === 'sack') renderSack(v);
    updateSheetSpace();
    renderOver(v, quiet);
    if (v.tutorial) { renderCoach(); driveBot(); }
  }

  function setLines(who, n) { $$('#li-' + who + ' i').forEach((x, i) => x.classList.toggle('on', i < n)); }
  function badges(side) {
    let h = '';
    if (side.bunker) h += `<span class="badge">${ICON.bunker}BUNKER</span>`;
    if (side.extra) h += '<span class="badge n">+1 KUGEL</span>';
    if (side.tickets) h += `<span class="badge tk">${ICON.ticket}${side.tickets}</span>`;
    if (side.bombs) h += `<span class="badge bm">${ICON.bombe}${side.bombs}</span>`;
    return h;
  }
  function chipHtml(l, cls = '') { return `<span class="chip ${cls}" data-l="${l}">${l}</span>`; }
  function renderChips(who, chips, slots, el) {
    el = el || $('#ch-' + who); if (!el) return;
    const prevN = S.prevChips[who] || 0;
    let h = '';
    for (let i = 0; i < slots; i++) h += i < chips.length ? chipHtml(chips[i], i >= prevN && chips.length > prevN ? 'new' : '') : '<span class="chip empty"></span>';
    const sig = chips.join('') + '|' + slots;
    if (el.dataset.sig !== sig) { el.innerHTML = h; el.dataset.sig = sig; }
  }

  /** 5 Plätze mit B-I-N-G-O als Platzhalter; Chips, die in Reihenfolge passen, leuchten. */
  function renderChipRow(el, side) {
    if (!el) return;
    const sig = side.chips.join('') + '|' + side.bingoLen;
    if (el.dataset.sig === sig) return;
    const prev = (el.dataset.sig || '').split('|')[0].length;
    el.dataset.sig = sig;
    let h = '';
    for (let i = 0; i < 5; i++) {
      const c = side.chips[i];
      if (c) h += `<span class="chip ${i < side.bingoLen ? 'seq' : ''} ${i >= prev ? 'new' : ''}" data-l="${c}" title="${i < side.bingoLen ? 'passt in die B-I-N-G-O-Reihe' : 'Chip ' + c}">${c}</span>`;
      else h += `<span class="chip empty" data-ph="${L[i]}">${L[i]}</span>`;
    }
    el.innerHTML = h + `<span class="bl ${side.bingoLen >= 3 ? 'hot' : ''}">${side.bingoLen}/5</span>`;
  }

  function renderStatus(v, opName) {
    const st = $('#status');
    const t = $('.st-txt', st);
    let txt = '', mine = false, nudge = false;
    const myPicks = v.order ? v.order.filter((x) => x === 'me').length : 0;
    const myDone = v.order ? v.order.slice(0, v.pickIdx).filter((x) => x === 'me').length : 0;
    if (v.phase === 'draft') {
      if (v.turn === 'me') { mine = true; txt = `Du bist dran: Nimm eine Kugel (${myDone + 1}/${myPicks})`; }
      else { txt = `<span class="dots">${esc(opName)} ${v.tutorial ? 'überlegt' : 'wählt eine Kugel'}</span>`; nudge = !v.tutorial; }
    } else if (v.phase === 'action') {
      if (!v.myAction) { mine = true; txt = 'Wähle verdeckt eine Aktion – oder passe.'; }
      else { txt = `<span class="dots">Warte auf ${esc(opName)}s Aktion</span>`; nudge = !v.tutorial; }
    } else if (v.phase === 'final') {
      const why = v.final.reason === 'bingo' ? 'Chip-BINGO' : '2 Linien';
      if (v.final.turn === 'me') { mine = true; txt = v.final.stage === 'pick' && v.market.length ? `Letzter Zug! ${esc(opName)} hat ${why}. Nimm eine Kugel – oder überspringe.` : 'Letzter Zug: Joker oder Tausch spielen – oder beenden.'; }
      else { txt = `<span class="dots">${why}! ${esc(opName)} hat noch einen letzten Zug</span>`; nudge = !v.tutorial; }
    } else if (v.phase === 'over') txt = 'Match vorbei.';
    st.classList.toggle('myturn', mine);
    const sig = txt + nudge;
    if (st.dataset.sig !== sig) {
      st.dataset.sig = sig;
      t.innerHTML = txt;
      $('.nudge', st)?.remove();
      if (nudge) st.insertAdjacentHTML('beforeend', '<button class="nudge" data-act="nudge">Anstupsen</button>');
    }
  }

  function renderMarket(v, quiet) {
    const mk = $('#market');
    mk.classList.toggle('empty', !((v.phase === 'draft' || (v.phase === 'final' && v.final.stage === 'pick')) && v.market.length));
    mk.classList.toggle('final', v.phase === 'final');
    const myTurn = canPickNow(v);
    const tip = myTurn && S.tips ? suggestPick(v) : null;
    const sig = JSON.stringify([v.round, v.market, myTurn, S.selBall, tip && tip.n, v.me.marked, v.opp.marked, v.me.chips.length]);
    if (mk.dataset.sig !== sig) {
      const fresh = mk.dataset.round !== String(v.round);
      mk.dataset.sig = sig; mk.dataset.round = v.round;
      $('.mk-balls', mk).innerHTML = v.market.map((n, k) => {
        const ms = canSetFor(v.me, n) >= 0, os = canSetFor(v.opp, n) >= 0;
        const tags = (ms ? '<span class="tag set">DEINE</span>' : '') + (os ? '<span class="tag snatch">SEINE</span>' : '') + (!ms && !os ? `<span class="tag tchip">CHIP ${letterOf(n)}</span>` : '');
        return `<button class="mball ${S.selBall === n ? 'sel' : ''} ${fresh && !quiet ? 'in' : ''}" style="--k:${k}" data-act="ball" data-n="${n}" ${myTurn ? '' : 'disabled'} aria-label="Kugel ${letterOf(n)} ${n}">
          ${tip && tip.n === n ? '<span class="tip">TIPP</span>' : ''}<span class="ball" data-l="${letterOf(n)}"><span class="ball-l">${letterOf(n)}</span><span class="ball-n">${n}</span></span><span class="tags">${tags}</span></button>`;
      }).join('');
    }
    $('.mk-order', mk).innerHTML = (v.order || []).map((w, i) => `<i class="${w} ${i < v.pickIdx ? 'done' : ''} ${i === v.pickIdx && v.phase === 'draft' ? 'now' : ''}">${w === 'me' ? 'Du' : esc((v.players[1]?.name || 'Gegner').slice(0, 8))}</i>`).join('');
  }

  function renderOppInfo(v) {
    const ls2 = lineState(v.opp, v);
    const infos = [];
    ls2.filter((l) => !l.done && !l.dead && l.miss.length === 1).slice(0, 2).forEach((l) => infos.push(`<span class="danger-txt">⚠ ${lineName(l.li)}: fehlt ${v.opp.card[l.miss[0]]}</span>`));
    Object.entries(v.opp.frozen).forEach(([c, left]) => infos.push(`<span class="freeze-txt">❄ ${v.opp.card[c]} · noch ${left} Rd.</span>`));
    if (!infos.length) infos.push('<span class="calm-txt">keine akute Gefahr</span>');
    $('#oppinfo').innerHTML = infos.join('');
  }

  function targetsFor(who, side, v) {
    const set = new Set();
    const a = S.act;
    if (!a.type || !canActNow(v)) return set;
    if (a.type === 'joker' && who === 'me') side.marked.forEach((m, i) => { if (!m) set.add(i); });
    if ((a.type === 'eis' || a.type === 'bombe') && who === 'opp') {
      const safe = new Set(); if (a.type === 'bombe') side.lines.forEach((li) => LINES[li].forEach((i) => safe.add(i)));
      side.marked.forEach((m, i) => { if (m && i !== 12 && !safe.has(i)) set.add(i); });
    }
    if (a.type === 'tausch' && who === 'me') {
      const ok = (i) => i !== 12 && !side.marked[i];
      if (a.pick.length === 1) {
        const x = a.pick[0];
        [x - 5, x + 5, (x % 5) ? x - 1 : -1, (x % 5 < 4) ? x + 1 : -1].forEach((i) => { if (i >= 0 && i < 25 && ok(i)) set.add(i); });
      } else if (a.pick.length === 0) for (let i = 0; i < 25; i++) if (ok(i)) set.add(i);
    }
    return set;
  }

  function renderCard(who, side, card, v, quiet) {
    const cells = $$('.cell', card);
    const ls2 = lineState(side, v);
    const done = new Set(); side.lines.forEach((li) => LINES[li].forEach((i) => done.add(i)));
    const near = new Set(); ls2.forEach((l) => { if (!l.done && !l.dead && l.miss.length === 1) l.cells.forEach((i) => near.add(i)); });
    const dead = deadSet(side, v);
    const tg = targetsFor(who, side, v);
    const picked = new Set();
    if (S.act.type) { if (S.act.type === 'tausch' && who === 'me') S.act.pick.forEach((i) => picked.add(i)); else if (S.act.target !== null && ((who === 'opp') === ['eis', 'bombe'].includes(S.act.type))) picked.add(S.act.target); }
    let preview = -1, snatchPrev = -1;
    if (S.selBall !== null) { if (who === 'me') preview = canSetFor(side, S.selBall); else snatchPrev = canSetFor(side, S.selBall); }
    cells.forEach((c, i) => {
      const n = side.card[i];
      const b = c.firstChild;
      const txt = n === 0 ? (who === 'me' ? 'FREE' : '★') : String(n);
      if (b.textContent !== txt) {
        if (b.textContent && n !== 0 && !quiet) { c.classList.remove('swap'); void c.offsetWidth; c.classList.add('swap'); }
        b.textContent = txt;
      }
      const wasMarked = c.classList.contains('marked');
      c.classList.toggle('free', n === 0);
      c.classList.toggle('marked', !!side.marked[i]);
      if (!wasMarked && side.marked[i] && !quiet && n !== 0) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 700); }
      c.classList.toggle('done', done.has(i));
      c.classList.toggle('near', near.has(i));
      c.classList.toggle('dead', dead.has(i));
      c.classList.toggle('can-set', preview === i);
      c.classList.toggle('can-snatch', snatchPrev === i);
      c.classList.toggle('target', tg.has(i) && !picked.has(i));
      c.classList.toggle('picked', picked.has(i));
      c.tabIndex = tg.has(i) ? 0 : -1;
      const fz = side.frozen[String(i)];
      c.classList.toggle('frozen', fz !== undefined);
      let ice = c.querySelector('.ice');
      if (fz !== undefined) {
        if (!ice) { ice = document.createElement('i'); ice.className = 'ice' + (quiet ? '' : ' in'); const cnt = document.createElement('em'); cnt.className = 'ice-n'; c.append(ice, cnt); }
        c.querySelector('.ice-n').textContent = fz;
      } else if (ice) { ice.remove(); c.querySelector('.ice-n')?.remove(); }
      c.setAttribute('aria-label', `${n === 0 ? 'Freies Feld' : n}${side.marked[i] ? ', markiert' : ''}${dead.has(i) ? ', vergeben' : ''}${fz !== undefined ? ', eingefroren' : ''}`);
    });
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
        ln.classList.add('new'); setTimeout(() => ln.classList.remove('new'), 900);
        LINES[li].forEach((ci, k) => { const c = cells[ci]; c.style.setProperty('--k', k); c.classList.remove('sweep'); void c.offsetWidth; c.classList.add('sweep'); setTimeout(() => c.classList.remove('sweep'), 1200); });
      }
      svg.appendChild(ln);
    });
    $$('line', svg).forEach((l) => { if (!side.lines.includes(+l.dataset.l)) l.remove(); });
    S.prevLines[who] = side.lines.slice();
  }

  function renderDock(v) {
    const d = $('#dock');
    let sig, html;
    if (canPickNow(v) && S.selBall !== null) {
      const n = S.selBall, ms = canSetFor(v.me, n) >= 0, full = v.me.chips.length >= 5, lt = letterOf(n);
      const chipLabel = full ? 'Nur schnappen' : `Als Chip ${lt}`;
      sig = 'pick' + n + ms + full + S.autoSet;
      html = `<div class="pickbar">${S.autoSet
        ? `<button class="btn" data-act="take" data-use="${ms ? 'set' : 'chip'}">${ms ? `${n} nehmen & setzen` : `${n} nehmen (${full ? 'nur schnappen' : 'Chip ' + lt})`}</button>`
        : `${ms ? `<button class="btn teal" data-act="take" data-use="set">${n} setzen</button>` : ''}<button class="btn ${ms ? 'light' : ''}" data-act="take" data-use="chip">${chipLabel}</button>`}
        <button class="btn light x" data-act="unsel" aria-label="Abbrechen">${ICON.close}</button></div>`;
    } else if (finalMine(v) && v.final.stage === 'pick') {
      sig = 'finalskip';
      html = `<div class="pickbar"><span class="what">Letzter Zug: Tippe eine Kugel oben an.</span><button class="btn light" data-act="finalskip">Überspringen</button></div>`;
    } else {
      sig = 'chips' + S.autoSet + S.tips;
      html = `<div class="mychips"><b>CHIP-BINGO</b><span class="small">Chips in der Reihenfolge B-I-N-G-O = Sieg</span></div>
        <div class="toggles"><button class="tgl ${S.autoSet ? 'on' : ''}" data-act="autoset" aria-pressed="${S.autoSet}"><i></i>Auto-Setzen</button>
        <button class="tgl ${S.tips ? 'on' : ''}" data-act="tips" aria-pressed="${S.tips}"><i></i>Tipps</button></div>`;
    }
    if (d.dataset.sig !== sig) { d.innerHTML = html; d.dataset.sig = sig; }
    S.prevChips = { me: v.me.chips.length, opp: v.opp.chips.length };
  }

  function costHtml(type) {
    if (type === 'bombe' && S.view && S.view.me.bombs > 0) return '<span class="free">GRATIS</span>';
    return ACT[type].cost.map((c) => c === '*' || c === 'X' ? `<span class="chip any">${c === '*' ? '+1' : '≠'}</span>` : chipHtml(c)).join('');
  }
  function canAfford(chips, type) {
    if (type === 'bombe' && S.view && S.view.me.bombs > 0 && S.view.phase !== 'final') return true;
    const cnt = {}; chips.forEach((c) => (cnt[c] = (cnt[c] || 0) + 1));
    if (type === 'bombe') return Object.keys(cnt).length >= 3;
    if (type === 'joker') return (cnt.G || 0) >= 1 && chips.length >= 2;
    return (cnt[ACT[type].cost[0]] || 0) >= 1;
  }
  function actTargetLabel(v) {
    const a = S.act;
    if (a.type === 'tausch') return a.pick.length === 2 ? `${v.me.card[a.pick[0]]} ⇄ ${v.me.card[a.pick[1]]}` : '';
    if (a.target === null) return '';
    return ['eis', 'bombe'].includes(a.type) ? `${v.opp.card[a.target]} bei ${esc(v.players[1]?.name || 'Gegner')}` : String(v.me.card[a.target]);
  }
  function renderActSheet(v, opName) {
    const el = $('#actsheet');
    const open = v.phase === 'action' || (finalMine(v) && v.final.stage === 'act');
    const isFinal = v.phase === 'final';
    el.classList.toggle('open', open);
    if (!open) { el.dataset.sig = ''; return; }
    let sig, html;
    if (v.myAction) {
      const a = v.myAction;
      sig = 'wait' + JSON.stringify(a) + v.oppDecided;
      const tl = a.type === 'pass' || a.target === null ? '' : Array.isArray(a.target) ? ` → ${v.me.card[a.target[0]]} ⇄ ${v.me.card[a.target[1]]}` : ['eis', 'bombe'].includes(a.type) ? ` → ${v.opp.card[a.target]}` : ` → ${v.me.card[a.target]}`;
      html = `<div class="sheet-hdr"><span class="sheet-title">AKTION GEWÄHLT</span><span class="chiprow" data-chips></span></div>
        <div class="waitbox"><span class="o-ic">${ICON[a.type] || ICON.pass}</span><div>Du: <b>${a.type === 'pass' ? 'Passen' : ACT[a.type].n}${tl}</b><br><span class="small dots">${v.oppDecided ? 'Wird aufgedeckt' : `Verdeckt – warte auf ${esc(opName)}`}</span></div></div>`;
    } else {
      const a = S.act;
      const need = a.type ? (a.type === 'tausch' ? 'own2' : ['eis', 'bombe'].includes(a.type) ? 'opp' : a.type === 'joker' ? 'own' : null) : null;
      const complete = a.type && (!need || (need === 'own2' ? a.pick.length === 2 : a.target !== null));
      let desc = isFinal ? 'Mit Joker oder Tausch kannst du noch gleichziehen. Danach ist das Match entschieden.' : 'Bezahle mit Chips. Beide wählen verdeckt, dann wird gleichzeitig aufgedeckt (Bunker zuerst).';
      if (a.type) desc = `<b>${ACT[a.type].n}:</b> ${ACT[a.type].d}`;
      if (a.type && need && !complete) desc = `<span class="hint">${ICON.target}${ACT[a.type].t}</span>`;
      else if (a.type && complete && need) desc = `<b>${ACT[a.type].n}</b> → ${actTargetLabel(v)}`;
      sig = 'pick' + isFinal + JSON.stringify([a, v.me.chips, v.me.marked, v.opp.marked]);
      html = `<div class="sheet-hdr"><span class="sheet-title">${isFinal ? 'LETZTER ZUG' : 'VERDECKTE AKTION · RUNDE ' + v.round}</span><span class="chiprow" data-chips></span></div>
        <div class="acts">${actTypesNow(v).map((t) => `<button class="act ${a.type === t ? 'sel' : ''}" data-act="pickact" data-t="${t}" ${canAfford(v.me.chips, t) ? '' : 'disabled'} aria-pressed="${a.type === t}">
          <span class="o-ic">${ICON[t]}</span><span class="a-name">${ACT[t].n}</span><span class="a-cost">${costHtml(t)}</span></button>`).join('')}</div>
        <div class="act-desc">${desc}</div>
        <div class="sheet-foot"><button class="btn light small" data-act="pass">${isFinal ? 'Beenden' : 'Passen'}</button><button class="btn" data-act="confirmact" ${complete ? '' : 'disabled'}>${a.type ? ACT[a.type].n + ' spielen' : 'Aktion wählen'}</button></div>`;
    }
    if (el.dataset.sig !== sig) { el.innerHTML = html; el.dataset.sig = sig; }
    const cr = $('[data-chips]', el); if (cr) renderChipRow(cr, v.me);
  }

  function renderSack(v) {
    const el = $('#sacksheet');
    const myNeed = new Set(), opNeed = new Set();
    v.me.card.forEach((n, i) => { if (n && !v.me.marked[i]) myNeed.add(n); });
    v.opp.card.forEach((n, i) => { if (n && !v.opp.marked[i]) opNeed.add(n); });
    const mk = new Set(v.market);
    let cols = '';
    for (let c = 0; c < 5; c++) {
      let h = `<div class="col"><b data-l="${L[c]}">${L[c]}</b>`;
      for (let n = c * 15 + 1; n <= c * 15 + 15; n++) {
        const t = v.taken[n];
        let cls = t ? (t[1] === 'lost' ? 'lost' : t[0] + '-' + t[1]) : mk.has(n) ? 'mk' : '';
        if (!t) { if (myNeed.has(n)) cls += ' need'; if (opNeed.has(n)) cls += ' oneed'; }
        h += `<span class="sk ${cls}">${n}</span>`;
      }
      cols += h + '</div>';
    }
    el.innerHTML = `<div class="sheet-hdr"><span class="sheet-title">KUGELSACK · ${v.alive.length} IM SPIEL</span><button class="iconbtn close" data-act="closesheet" aria-label="Schliessen">${ICON.close}</button></div>
      <div class="sack">${cols}</div>
      <div class="legend"><span><i style="background:#fff"></i>im Sack</span><span><i style="background:var(--mustard)"></i>Auslage</span><span><i style="background:var(--red)"></i>von dir gesetzt</span><span><i style="background:#f5c7bd"></i>dein Chip</span>
      <span><i style="background:var(--teal)"></i>Gegner gesetzt</span><span><i style="background:#c7e6e2"></i>Gegner-Chip</span><span><b style="color:var(--red)">●</b> brauchst du</span><span><b style="color:var(--teal)">●</b> braucht Gegner</span></div>`;
  }

  function openSheet(name) {
    const v = S.view; if (!v) return;
    S.sheet = S.sheet === name ? null : name;
    $('#sacksheet').classList.toggle('open', S.sheet === 'sack');
    $('#rulesheet').classList.toggle('open', S.sheet === 'rules');
    if (S.sheet === 'sack') renderSack(v);
    if (S.sheet === 'rules') $('#rulesheet').innerHTML = `<div class="sheet-hdr"><span class="sheet-title">REGELN</span><button class="iconbtn close" data-act="closesheet" aria-label="Schliessen">${ICON.close}</button></div>${RULES_HTML}
      <div class="acts" style="margin-top:10px">${ACT_ORDER.map((t) => `<div class="act" style="min-height:0"><span class="o-ic">${ICON[t]}</span><span class="a-name">${ACT[t].n}</span><span class="a-cost">${costHtml(t)}</span><span class="small">${ACT[t].d}</span></div>`).join('')}</div>`;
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
      const loser = kind === 'win' ? opName : 'Du';
      const how = { lines: ' – 2 Linien!', bingo: ' – Chip-BINGO!', both: kind === 'draw' ? ' Beide haben BINGO, gleich viele Linien.' : ' Beide hatten BINGO – mehr Linien entscheiden.',
        blocked: ` ${loser === 'Du' ? 'Du kommst' : loser + ' kommt'} nicht mehr weiter (keine 2 Linien, kein Chip-BINGO möglich).`,
        stuck: ' Niemand kommt mehr weiter – entschieden nach Linien und Chip-Reihe.', sack: ' Sack leer – entschieden nach Linien und Chip-Reihe.', draw: '' }[r.how] || '';
      el.innerHTML = `<div class="word" aria-hidden="true">${[...word].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</div>
        <section class="panel" role="dialog" aria-label="Match vorbei">
          <p class="res">${kind === 'win' ? 'Du gewinnst!' : kind === 'lose' ? opName + ' gewinnt.' : 'Unentschieden.'}${how}</p>
          <p class="sub">Linien ${r.lines[0]} : ${r.lines[1]} · ${r.rounds} Runden · Serie ${v.series[0]}:${v.series[1]}</p>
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
          c.style.left = Math.random() * 100 + '%'; c.style.animationDuration = 1.8 + Math.random() * 2 + 's'; c.style.animationDelay = Math.random() * 0.9 + 's';
          rain.appendChild(c);
        }
        el.prepend(rain);
      }
    }
    el.classList.toggle('mini', S.overMini);
    const btn = $('[data-act=rematch]', el), note = $('[data-rm]', el);
    const [mine, theirs] = v.rematch;
    btn.disabled = mine;
    btn.textContent = v.tutorial ? 'Nochmal gegen ' + (v.players[1]?.name || 'Rudi') : mine ? 'Warte auf ' + (v.players[1]?.name || 'Gegner') + ' …' : theirs ? 'Revanche annehmen!' : 'Revanche!';
    if (v.tutorial) $('[data-act=leave]', el).textContent = 'Echtes Duell starten';
    note.textContent = v.tutorial ? 'Übungspartie gegen den Bot.' : theirs && !mine ? `${v.players[1]?.name || 'Gegner'} will eine Revanche.` : (!v.players[1]?.online ? `${v.players[1]?.name || 'Gegner'} ist gerade offline.` : 'Revanche startet, wenn beide zustimmen.');
    $('[data-act=peek]', el).textContent = S.overMini ? 'Ergebnis zeigen' : 'Karten ansehen';
  }

  // ---------- Animationen ----------
  function toast(msg, err = false) {
    // Im geführten Tutorial erklärt Kalle das Geschehen – keine zusätzlichen Meldungen
    if (!err && S.view && S.view.tutorial && typeof T !== 'undefined' && !T.off && S.view.tut && S.view.matchNo === 1 && T.step < STEPS.length) return;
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
  const cellEl = (who, i) => $$(`#card-${who} .cell`)[i];
  function fxCell(who, i, cls, ms = 800, delay = 0) {
    const c = cellEl(who, i); if (!c) return;
    setTimeout(() => { c.classList.remove(cls); void c.offsetWidth; c.classList.add(cls); setTimeout(() => c.classList.remove(cls), ms); }, delay);
  }
  function shieldFx(who) {
    const card = $('#card-' + who); if (!card) return;
    const fx = document.createElement('div'); fx.className = 'shield-fx'; fx.innerHTML = '<b>BUNKER!</b>';
    card.appendChild(fx); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    setTimeout(() => { fx.remove(); card.classList.remove('shake'); }, 1300);
  }

  function animateEvent(e, v) {
    const opName = esc(v.players[1]?.name || 'Gegner');
    switch (e.type) {
      case 'start': banner('LOS GEHT\'S!', 'teal'); break;
      case 'round':
        Snd.play('roll');
        if (e.round > 1) banner(`RUNDE ${e.round}<small>${e.first === 'me' ? 'Du wählst zuerst' : opName + ' wählt zuerst'}</small>`, 'mustard', 1300);
        break;
      case 'pick':
        flyPick(e, v);
        if (e.who === 'me') {
          Snd.play(e.use === 'set' ? 'set' : 'chip');
          if (e.snatched) { toast(`Geschnappt! ${opName} braucht die ${e.n} jetzt vergeblich.`); fxCell('opp', e.oppCell, 'crack'); }
        } else {
          Snd.play(e.snatched ? 'snatch' : 'opp');
          if (e.snatched) { banner(`GESCHNAPPT!<small>${opName} nimmt dir die ${e.n}</small>`, '', 1700); fxCell('me', e.oppCell, 'crack'); }
          else toast(`${opName} nimmt die ${e.n} ${e.use === 'set' ? 'und setzt sie' : e.use === 'chip' ? 'als Chip ' + letterOf(e.n) : '(Chips voll)'}.`);
        }
        break;
      case 'line':
        if (e.who === 'me') { Snd.play('line'); banner(`LINIE!<small>${lineName(e.line)}</small>`, 'teal', 1500); }
        else { Snd.play('opp'); banner(`${opName}: LINIE!<small>${lineName(e.line)}</small>`, 'opp', 1700); }
        break;
      case 'line_lost': toast(e.who === 'me' ? `Deine ${lineName(e.line)} zählt gerade nicht.` : `${opName}s ${lineName(e.line)} zählt gerade nicht.`); break;
      case 'thaw': fxCell(e.who, e.cell, 'thaw', 800); break;
      case 'reveal': showReveal(e, v); break;
      case 'square':
        e.cells.forEach((c, k) => fxCell(e.who, c, 'sqfx', 1300, k * 90));
        if (e.who === 'me') { Snd.play('coin'); banner('VIERECK!<small>Du bekommst ein Rubbellos</small>', 'mustard', 1700); }
        else banner(`${opName}: VIERECK!<small>bekommt ein Rubbellos</small>`, 'opp', 1600);
        break;
      case 'scratch':
        if (e.who === 'me') openScratch(e.letters, e.kept, e.jackpot);
        else oppScratch(opName, e);
        break;
      case 'final_turn': {
        const why = e.reason === 'bingo' ? 'CHIP-BINGO' : '2 LINIEN';
        Snd.play(e.who === 'me' ? 'line' : 'snatch');
        if (e.who === 'me') banner(`${why}!<small>${opName} hat noch einen letzten Zug</small>`, 'teal', 2200);
        else banner(`LETZTER ZUG!<small>${opName} hat ${why} – zieh gleich!</small>`, '', 2400);
        break;
      }
      case 'react': showReact(e.who, e.k, opName); break;
      case 'nudge':
        if (e.who === 'opp') { Snd.play('nudge'); const g = $('#g'); g.classList.remove('nudged'); void g.offsetWidth; g.classList.add('nudged'); toast(`${opName} stupst dich an!`); if (document.hidden) flashTitle(); }
        else toast('Angestupst.');
        break;
      case 'over': Snd.play(e.winner === 'me' ? 'win' : 'lose'); break;
    }
  }

  function showReveal(e, v) {
    const g = $('#g'); if (!g) return;
    $$('.reveal', g).forEach((x) => x.remove());
    const opName = esc(v.players[1]?.name || 'Gegner');
    const row = (r, who, k) => {
      const nm = who === 'me' ? 'Du' : opName;
      if (!r || r.type === 'pass') return `<div class="rv none" style="--k:${k}"><span class="o-ic">${ICON.pass}</span><div><b>${nm}: Passen</b><span>keine Aktion</span></div></div>`;
      const own = who === 'me' ? v.me : v.opp, other = who === 'me' ? v.opp : v.me;
      let det = '';
      if (r.note === 'blocked') det = 'vom Bunker geblockt!';
      else if (r.note) det = 'ohne Wirkung';
      else if (r.type === 'eis') det = `friert ${other.card[r.target]} ein`;
      else if (r.type === 'bombe') det = `sprengt die ${r.n} weg`;
      else if (r.type === 'joker') det = `markiert ${own.card[r.target]}`;
      else if (r.type === 'tausch') det = `tauscht ${own.card[r.target[0]]} ⇄ ${own.card[r.target[1]]}`;
      else if (r.type === 'bunker') det = 'Karte geschützt';
      else if (r.type === 'nachlegen') det = 'nächste Runde +1 Kugel, wählt zuerst';
      return `<div class="rv ${r.note === 'blocked' ? 'blocked' : ''}" style="--k:${k}"><span class="o-ic">${ICON[r.type]}</span><div><b>${nm}: ${ACT[r.type].n}</b><span>${det}</span></div></div>`;
    };
    const el = document.createElement('div'); el.className = 'reveal';
    el.innerHTML = `<h3>AUFGEDECKT!</h3>${row(e.res.me, 'me', 0)}${row(e.res.opp, 'opp', 1)}`;
    g.appendChild(el);
    Snd.play('reveal');
    clearTimeout(S.revealTimer);
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
    S.revealTimer = setTimeout(close, 3000);
    el.addEventListener('click', close);
    const fx = (r, who) => {
      if (!r || r.type === 'pass') return;
      const other = who === 'me' ? 'opp' : 'me';
      if (r.type === 'eis' || r.type === 'bombe') {
        if (r.note === 'blocked') setTimeout(() => { shieldFx(other); Snd.play('shield'); }, 700);
        else if (!r.note && r.type === 'eis') setTimeout(() => { Snd.play('freeze'); fxCell(other, r.target, 'pop'); }, 700);
        else if (!r.note) setTimeout(() => { Snd.play('bomb'); fxCell(other, r.target, 'boom', 800); const c = $('#card-' + other); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }, 700);
      }
      if (r.type === 'joker' && !r.note) setTimeout(() => fxCell(who, r.target, 'pop'), 600);
    };
    fx(e.res.me, 'me'); fx(e.res.opp, 'opp');
    const o = e.res.opp;
    if (v.tutorial && !T.off && o && !o.note && (o.type === 'eis' || o.type === 'bombe') && !T.shownHints.hit) {
      T.shownHints.hit = 1; tutSave();
      T.hint = { id: 'hit', mood: 'worried', text: o.type === 'eis' ? `Autsch – ${opName} hat dein Feld eingefroren! Es zählt 2 Runden nicht. Ein <b>Bunker</b> (${kw('B')}) hätte das geblockt.` : `Bumm! ${opName} hat eine deiner Markierungen weggesprengt. Gegen Eis und Bombe hilft der <b>Bunker</b> (${kw('B')}).` };
    }
  }


  // ---------- Tutorial: Kalle ----------
  const KALLE = (cls = '') => `<svg class="kalle ${cls}" viewBox="0 0 80 90" aria-hidden="true">
    <defs><radialGradient id="kg" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9a6b"/><stop offset=".55" stop-color="#e0442b"/><stop offset="1" stop-color="#8c1d0e"/></radialGradient></defs>
    <ellipse cx="28" cy="85" rx="9" ry="4" fill="#3b2418"/><ellipse cx="52" cy="85" rx="9" ry="4" fill="#3b2418"/>
    <path class="arm" d="M70 46 q9 -4 8 -14" stroke="#3b2418" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M10 50 q-8 4 -6 13" stroke="#3b2418" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="40" cy="45" r="35" fill="url(#kg)" stroke="#3b2418" stroke-width="3"/>
    <ellipse cx="27" cy="24" rx="8" ry="5" fill="#fff" opacity=".55" transform="rotate(-30 27 24)"/>
    <circle cx="40" cy="47" r="22" fill="#fff" stroke="#3b2418" stroke-width="2"/>
    <g class="eyes"><ellipse cx="32" cy="42" rx="3.3" ry="4.3" fill="#3b2418"/><ellipse cx="48" cy="42" rx="3.3" ry="4.3" fill="#3b2418"/><circle cx="33.2" cy="40.5" r="1.1" fill="#fff"/><circle cx="49.2" cy="40.5" r="1.1" fill="#fff"/></g>
    <circle cx="26" cy="51" r="3" fill="#ffb3a3"/><circle cx="54" cy="51" r="3" fill="#ffb3a3"/>
    <path class="m-smile" d="M33 52 Q40 59 47 52" stroke="#3b2418" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path class="m-sad" d="M33 57 Q40 51 47 57" stroke="#3b2418" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <ellipse class="m-open" cx="40" cy="55" rx="5" ry="4.2" fill="#3b2418"/>
    <path d="M30 12 q10 -10 20 0" stroke="#3b2418" stroke-width="3" fill="#f4b43a"/><text x="40" y="14" font-size="8" text-anchor="middle" font-family="PS2P,monospace" fill="#3b2418">K</text>
  </svg>`;

  const kw = (t, c = '') => `<span class="kw ${c}">${t}</span>`;
  const T = {
    st: null, step: 0, off: false, hint: null, shownHints: {}, botTimer: null, tick: null, lastText: '',
  };
  const tutKey = () => 'bb:tut:' + S.code;
  function tutLoad() {
    try { const o = JSON.parse(ls.get(tutKey()) || '{}'); T.step = o.step || 0; T.off = !!o.off; T.shownHints = o.h || {}; } catch { T.step = 0; T.off = false; T.shownHints = {}; }
  }
  function tutSave() { ls.set(tutKey(), JSON.stringify({ step: T.step, off: T.off, h: T.shownHints })); }

  const cellOf = (who, n) => { const v = S.view; const side = who === 'me' ? v.me : v.opp; return side.card.indexOf(n); };
  const cellSel = (who, n) => `#card-${who} .cell[data-i="${cellOf(who, n)}"]`;
  const opName = () => esc(S.view?.players[1]?.name || 'Robo-Rudi');

  /** Geführte Schritte für die erste Runde. wait: 'next' oder Bedingung; skip: Schritt überspringen, wenn er nicht mehr passt. */
  const STEPS = [
    { t: () => `Hi, ich bin <b>Kalle</b>! Ich zeige dir in ein paar Minuten, wie <b>BINGO BEEF</b> geht. Du spielst gegen ${opName()}, unseren Übungs-Bot. Keine Eile – hier läuft keine Uhr.`, wait: 'next', mood: 'wave' },
    { target: '#card-me', t: () => `Das ist <b>deine Karte</b>. Ziel: Als Erster <b>2 volle Linien</b> – eine Reihe, Spalte oder Diagonale. Die Mitte (FREE) ist schon gesetzt.`, wait: 'next' },
    { target: '.theirs', t: () => `Das ist die Karte von ${opName()}. Ihr seht immer beide Karten – Taktik ist hier alles.`, wait: 'next' },
    { target: '#market', t: () => `Jede Runde liegen <b>4 Kugeln</b> aus. Ihr nehmt abwechselnd je 2. Wer eine Kugel nimmt, nimmt sie dem anderen <b>für immer</b> weg!`, wait: 'next' },
    { target: '#market', t: () => `Die Schilder helfen dir: ${kw('DEINE', 'set')} steht auf deiner Karte, ${kw('SEINE', 'snatch')} braucht ${opName()}, ${kw('CHIP')} braucht keiner von euch.`, wait: 'next' },
    { target: () => `.mball[data-n="${S.view.tut.a}"]`, t: () => `Los geht's! Tippe die Kugel <b>${S.view.tut.a}</b> an – die steht auf deiner Karte.`, wait: (v) => S.selBall === v.tut.a || v.pickIdx > 0, skip: (v) => v.round > 1 || v.pickIdx > 0 },
    { target: '#dock', t: () => `Siehst du das hellblaue Feld auf deiner Karte? Dort landet sie. Tippe jetzt auf <b>„${S.view.tut.a} setzen“</b>.`, wait: (v) => v.pickIdx > 0, skip: (v) => v.round > 1 || v.pickIdx > 0, back: (v) => S.selBall === null && v.pickIdx === 0 ? 5 : null },
    { target: '.theirs', t: () => `Gestempelt! Jetzt ist ${opName()} zweimal dran. Schau zu …`, wait: (v) => v.pickIdx >= 3 || v.phase !== 'draft', allowBot: true, skip: (v) => v.round > 1 },
    { target: () => `.mball[data-n="${S.view.tut.x}"]`, t: () => `${opName()} hat die <b>${S.view.tut.x}</b> liegen lassen – die braucht er aber (${kw('SEINE', 'snatch')})! Die schnappen wir ihm weg. Tippe die <b>${S.view.tut.x}</b> an.`, wait: (v) => S.selBall === v.tut.x || v.phase !== 'draft', skip: (v) => v.round > 1 || v.phase !== 'draft' || !v.market.includes(v.tut.x) },
    { target: '#dock', t: () => `Die ${S.view.tut.x} steht nicht auf deiner Karte – also nimmst du sie <b>als Chip</b>. Chips sind deine Munition. Tippe <b>„Als Chip I“</b>.`, wait: (v) => v.phase !== 'draft', skip: (v) => v.round > 1 || v.phase !== 'draft', back: (v) => S.selBall === null && v.phase === 'draft' ? 8 : null },
    { target: () => S.view.tut && cellOf('opp', S.view.tut.x) >= 0 ? cellSel('opp', S.view.tut.x) : '.theirs', t: () => `Geschnappt! Bei ${opName()} ist das Feld jetzt <b>grau</b> – die Zahl ist weg, diese Linie kann er nur noch mit Tricks füllen. 😈`, wait: 'next', skip: (v) => v.round > 1 },
    { target: '#actsheet', t: () => `Nach dem Ziehen wählt jeder <b>verdeckt eine Aktion</b> – bezahlt mit Chips. Die Buchstaben auf den Chips zeigen, was du kaufen kannst.`, wait: 'next', skip: (v) => v.phase !== 'action' || !!v.myAction },
    { target: '#actsheet .act[data-t="eis"]', t: () => `Mit deinem Chip ${kw('I')} kannst du <b>Eis</b> spielen: Ein Feld des Gegners zählt 2 Runden lang nicht. Tippe auf <b>„Eis“</b>.`, wait: (v) => S.act.type === 'eis' || !!v.myAction, skip: (v) => v.phase !== 'action' || !!v.myAction || !canAfford(v.me.chips, 'eis') },
    { target: () => cellSel('opp', S.view.tut.d), t: () => `Friere die <b>${S.view.tut.d}</b> ein – die hat ${opName()} gerade gesetzt. Tippe sie an.`, wait: (v) => (S.act.type === 'eis' && S.act.target !== null) || !!v.myAction, skip: (v) => v.phase !== 'action' || !!v.myAction || !canAfford(v.me.chips, 'eis'), back: (v) => S.act.type !== 'eis' && !v.myAction ? 12 : null },
    { target: '#actsheet [data-act="confirmact"]', t: () => `Perfekt. Jetzt <b>„Eis spielen“</b>. Keine Sorge: ${opName()} sieht deine Wahl erst beim Aufdecken.`, wait: (v) => !!v.myAction || v.phase !== 'action', skip: (v) => v.phase !== 'action' || !!v.myAction, back: (v) => !(S.act.type === 'eis' && S.act.target !== null) && !v.myAction ? 12 : null },
    { target: '#actsheet', t: () => v0().phase === 'action' && !v0().myAction ? `Wähle eine Aktion – oder tippe <b>„Passen“</b>.` : `${opName()} wählt jetzt auch verdeckt. Dann wird <b>gleichzeitig aufgedeckt</b> …`, wait: (v) => v.round >= 2 || v.phase === 'over', allowBot: true },
    { target: '.theirs', t: () => `Aufgedeckt! Das Eis sitzt: die ${S.view.tut.d} zählt bei ${opName()} gerade für keine Linie. Wer sich schützen will, spielt <b>Bunker</b> (Chip ${kw('B')}).`, wait: 'next', skip: (v) => v.phase === 'over' || !Object.keys(v.opp.frozen).length },
    { target: '#market', t: () => `Neue Runde, neue Kugeln! Wer <b>weniger Linien</b> hat, darf zuerst – sonst wird abgewechselt. Diesmal beginnt ${opName()}.`, wait: (v) => v.turn === 'me' || v.phase !== 'draft', allowBot: true, skip: (v) => v.phase !== 'draft' || v.turn === 'me' },
    { target: '#market', t: () => `Siehst du das Schild ${kw('TIPP')}? Das ist mein Vorschlag für die beste Kugel. Unten kannst du <b>Tipps</b> und <b>Auto-Setzen</b> ein- und ausschalten.`, wait: 'next', skip: (v) => v.phase !== 'draft' || v.turn !== 'me' },
    { target: '#cr-me', t: () => `Zweiter Weg zum Sieg: <b>Chip-BINGO</b>! Sammle Chips in der Reihenfolge ${kw('B')} ${kw('I')} ${kw('N')} ${kw('G')} ${kw('O')}. Deine Chips siehst du immer hier – passende leuchten. Aber Vorsicht: ${opName()} kann dir die Buchstaben wegschnappen.`, wait: 'next' },
    { target: '.hdr-btns', t: () => `Oben findest du den <b>Kugelsack</b> (welche Zahl ist noch im Spiel?), die <b>Regeln</b> und den Ton. Jetzt spielst du frei weiter – ich melde mich, wenn's spannend wird. Viel Glück! 🍀`, wait: 'next', mood: 'wave' },
  ];
  const v0 = () => S.view;

  /** Hinweise im freien Spiel (je einmal). */
  function freeHint(v) {
    const h = (id, text, mood = '') => (T.shownHints[id] ? null : { id, text, mood });
    if (v.phase === 'over' && v.result) {
      const w = v.result.winner;
      const txt = w === 'me' ? `<b>Stark!</b> Du hast ${opName()} geschlagen. Jetzt bist du bereit für ein echtes Duell – erstelle einen Raum und schick den Link an einen Freund.`
        : w === 'opp' ? `${opName()} hat diesmal gewonnen – aber jetzt kennst du alle Tricks. Nochmal? Unten geht's zur Revanche.`
        : `<b>Unentschieden!</b> Der Sack ist leer und ihr liegt gleichauf. Nochmal gegen ${opName()} – oder gleich ein echtes Duell?`;
      return h('over' + v.matchNo, txt, w === 'opp' ? 'worried' : 'wave');
    }
    if (v.phase === 'final' && v.final.turn === 'me') return h('final' + v.matchNo, `<b>Letzter Zug!</b> ${opName()} hat ${v.final.reason === 'bingo' ? 'Chip-BINGO' : '2 Linien'}. Du darfst noch einmal: Nimm die Kugel, die dir fehlt – oder spiel danach Joker bzw. Tausch. Sonst ist das Match vorbei.`, 'worried');
    if (v.phase === 'final') return null;
    if (v.me.bombs > 0) return h('freebomb', `<b>Jackpot!</b> Du hast eine <b>Gratis-Bombe</b>. In der Aktionsphase kannst du die Bombe ohne Chips zünden.`, 'wave');
    if (v.me.tickets > 0) return h('ticket', `<b>Viereck!</b> Vier gestempelte Felder im Quadrat bringen ein <b>Rubbellos</b>. Tippe oben auf das Los und rubbel 3 zufällige Chips frei!`, 'wave');
    if (v.opp.bingoLen >= 3 && v.opp.bingoLen === v.opp.chips.length) return h('oppChips', `Achtung! ${opName()} hat schon ${kw(v.opp.chips.join('-'))} in der Chip-Reihe. Ihm fehlt nur noch ${v.opp.bingoLen === 3 ? 'G und O' : 'das O'} – schnapp ihm die Kugeln mit ${kw(L[v.opp.bingoLen])} weg!`, 'worried');
    if (v.me.bingoLen >= 2 && v.me.bingoLen === v.me.chips.length) return h('myChips', `Deine Chips ergeben schon ${kw(v.me.chips.join('-'))}! Nimm als Nächstes eine Kugel mit ${kw(L[v.me.bingoLen])} als Chip – dann kommst du dem Chip-BINGO näher.`, 'wave');
    const mine = lineState(v.me, v), his = lineState(v.opp, v);
    const hn = his.find((l) => !l.done && !l.dead && l.miss.length === 1 && v.opp.marked[l.miss[0]] === false);
    if (hn) return h('oppNear', `Achtung! ${opName()} fehlt in der ${lineName(hn.li)} nur noch die <b>${v.opp.card[hn.miss[0]]}</b>. Liegt sie aus: wegschnappen! Sonst kannst du ein Feld der Linie mit <b>Eis</b> einfrieren.`, 'worried');
    if (v.me.lines.length === 1) return h('myLine', `<b>Deine erste Linie!</b> Noch eine und du gewinnst. ${opName()} wird jetzt versuchen, dich einzufrieren – ein <b>Bunker</b> (${kw('B')}) schützt deine Karte.`, 'wave');
    const mn = mine.find((l) => !l.done && !l.dead && l.miss.length === 1 && !v.me.marked[l.miss[0]]);
    if (mn) return h('meNear', `Dir fehlt nur noch die <b>${v.me.card[mn.miss[0]]}</b> für die ${lineName(mn.li)}! Halte in der Auslage Ausschau – oder setze sie mit einem <b>Joker</b> (${kw('G')} + 1 Chip).`);
    if (mine.some((l) => l.dead && !l.done && l.miss.length <= 2)) return h('dead', `Mist, eine deiner Linien ist <b>tot</b> – eine Zahl ist weg (grau). Mit <b>Tausch</b> (${kw('O')}) kannst du zwei Zahlen vertauschen und sie wiederbeleben.`, 'worried');
    if (v.me.chips.length >= 5) return h('full', `Deine Chips sind voll (5). Gib welche aus – sonst kannst du Kugeln nur noch schnappen, ohne Chip zu bekommen.`);
    if (v.phase === 'action' && !v.myAction && canAfford(v.me.chips, 'bombe')) return h('bomb', `Du hast 3 verschiedene Chips – das reicht für die <b>Bombe</b>: Sie löscht eine Markierung bei ${opName()}, und die Kugel kommt zurück in den Sack.`);
    if (v.phase === 'draft' && v.turn === 'me' && v.round >= 3) return h('sack', `Tipp: Im <b>Kugelsack</b> (oben) siehst du, welche Zahlen noch im Spiel sind. Rote Punkte brauchst du, grüne braucht ${opName()}.`);
    return null;
  }

  function tutActive() { return S.view && S.view.tutorial && S.screen === 'game'; }
  function currentStep() {
    const v = S.view;
    if (T.off || !v.tut || v.matchNo !== 1) return null;
    for (let guard = 0; T.step < STEPS.length && guard < 80; guard++) {
      const st = STEPS[T.step];
      if (st.back) {
        const b = st.back(v);
        // Nur zurückspringen, wenn der Zielschritt nicht selbst übersprungen würde (sonst Endlosschleife)
        if (b !== null && b !== undefined && !(STEPS[b].skip && STEPS[b].skip(v))) { T.step = b; continue; }
      }
      if (st.skip && st.skip(v)) { T.step++; continue; }
      if (st.wait !== 'next' && st.wait(v)) { T.step++; continue; }
      return st;
    }
    return null;
  }

  function renderCoach() {
    const g = $('#g');
    if (!tutActive() || !g) { removeCoach(); return; }
    const v = S.view;
    let st = currentStep();
    tutSave();
    if (v.phase === 'over' && T.hint && !String(T.hint.id).startsWith('over')) T.hint = null; // Bei Spielende zählt nur noch das Ergebnis
    if (!st && !T.hint && !T.off) { const fh = freeHint(v); if (fh) { T.hint = fh; T.shownHints[fh.id] = 1; tutSave(); } }
    if (!st && T.hint) st = { t: () => T.hint.text, wait: 'ok', mood: T.hint.mood, allowBot: false, free: true };
    if (!st) { removeCoach(); return; }
    let spot = $('.spot', g), box = $('.coach-box', g);
    if (!spot) { spot = document.createElement('div'); spot.className = 'spot none'; g.appendChild(spot); }
    if (!box) { box = document.createElement('div'); box.className = 'coach-box bottom'; g.appendChild(box); }
    const text = st.t(v);
    const btns = st.wait === 'next' ? `<button class="btn small" data-act="coachnext">Weiter</button>`
      : st.wait === 'ok' ? `<button class="btn small" data-act="coachok">${v.phase === 'over' ? 'OK' : 'Alles klar'}</button>` : '';
    const waitTxt = typeof st.wait === 'function' ? `<span class="wait">Du bist dran</span>` : '';
    const nr = st.free ? '' : `<span class="step">${Math.min(T.step + 1, STEPS.length)}/${STEPS.length}</span>`;
    const html = `${KALLE((st.mood || '') + ' talk')}<div class="bubble" role="dialog" aria-live="polite"><span class="who">KALLE${nr}</span><span class="txt">${text}</span>${waitTxt}
      <div class="b-btns">${btns}${!T.off && !st.free ? '<button class="skip" data-act="coachskip">Tutorial beenden</button>' : ''}</div></div>`;
    if (box.dataset.text !== text + btns) {
      box.dataset.text = text + btns;
      box.innerHTML = html;
      box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
      setTimeout(() => $('.kalle', box)?.classList.remove('talk'), 1600);
      if (T.lastText !== text) { T.lastText = text; Snd.play('select'); }
    }
    box.dataset.target = typeof st.target === 'function' ? st.target() : (st.target || '');
    positionCoach();
    clearInterval(T.tick); T.tick = setInterval(positionCoach, 300);
  }
  function positionCoach() {
    const g = $('#g'); if (!g) return;
    const box = $('.coach-box', g), spot = $('.spot', g); if (!box || !spot) return;
    const sel = box.dataset.target;
    const el = sel ? document.querySelector(sel) : null;
    const r = el && el.getBoundingClientRect();
    if (!r || !r.width) { spot.classList.add('none'); box.classList.add('bottom'); box.classList.remove('top'); return; }
    spot.classList.remove('none');
    const pad = 6;
    Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const mid = r.top + r.height / 2;
    const top = mid > innerHeight * 0.52 || (r.bottom > innerHeight - 200 && r.top > 180);
    box.classList.toggle('top', top); box.classList.toggle('bottom', !top);
  }
  function removeCoach() {
    clearInterval(T.tick);
    $$('.spot, .coach-box').forEach((x) => x.remove());
  }
  function botMayMove() {
    const v = S.view;
    if (!v || !v.tutorial) return false;
    const st = currentStep();
    if (st) return !!st.allowBot;
    return !T.hint;
  }
  function driveBot() {
    const v = S.view;
    if (!v || !v.tutorial || T.botTimer) return;
    const botTurn = (v.phase === 'draft' && v.turn === 'opp') || (v.phase === 'action' && !v.oppDecided) || (v.phase === 'final' && v.final.turn === 'opp');
    if (!botTurn || !botMayMove()) return;
    T.botTimer = setTimeout(async () => {
      T.botTimer = null;
      if (!botMayMove()) return;
      if (S.sending) { driveBot(); return; }
      await act('bot');
    }, v.phase === 'action' ? 900 : 1300);
  }

  // ---------- Kugel-Flug & Hand ----------
  /** Zeigt, welche Kugel genommen wurde: beim Gegner greift eine Hand zu und trägt sie weg. */
  function flyPick(e, v) {
    const from = S.mkRects && S.mkRects[e.n];
    if (!from || RM.matches) return;
    const opp = e.who === 'opp';
    let to = null;
    if (e.use === 'set' && e.cell !== null) to = cellEl(e.who, e.cell)?.getBoundingClientRect();
    else if (e.use === 'chip') to = $(opp ? '#ch-opp' : '#cr-me')?.getBoundingClientRect();
    const tx = to ? to.left + to.width / 2 - (from.x + from.w / 2) : 0;
    const ty = to ? to.top + to.height / 2 - (from.y + from.h / 2) : -from.y - 120;
    const delay = S.flyDelay || 0;
    S.flyDelay = delay + (opp ? 1100 : 300);
    const box = document.createElement('div');
    box.className = 'grab' + (opp ? ' opp' : '');
    Object.assign(box.style, { left: from.x + 'px', top: from.y + 'px', width: from.w + 'px', height: from.h + 'px' });
    box.innerHTML = `<span class="ball" data-l="${letterOf(e.n)}" style="width:100%;height:100%"><span class="ball-l">${letterOf(e.n)}</span><span class="ball-n">${e.n}</span></span>${e.snatched ? `<span class="grab-tag">${opp ? 'GESCHNAPPT!' : 'WEG!'}</span>` : ''}${opp ? HAND : ''}`;
    document.body.appendChild(box);
    const done = () => box.parentNode && box.parentNode.removeChild(box);
    if (!box.animate) { setTimeout(done, delay + 1200); return; }
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay, fill: 'both' });
    const hand = box.querySelector('.hand');
    const travel = () => {
      const a = box.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${tx * 0.5}px,${ty * 0.5 - 30}px) scale(1.1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${tx}px,${ty}px) scale(.35)`, opacity: 0.2 },
      ], { duration: opp ? 800 : 520, easing: 'cubic-bezier(.4,0,.5,1)', fill: 'forwards' });
      a.onfinish = done;
    };
    if (hand) {
      const h = hand.animate([{ transform: 'translate(-50%,-150%) rotate(180deg)', opacity: 0 }, { transform: 'translate(-50%,-62%) rotate(180deg)', opacity: 1 }], { duration: 380, delay, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
      h.onfinish = () => { hand.classList.add('fist'); Snd.play(e.snatched ? 'snatch' : 'opp'); setTimeout(travel, 160); };
    } else setTimeout(travel, delay + 60);
  }

  /** Gegner rubbelt: kleines Los mit seinen 3 Buchstaben. */
  function oppScratch(opName, e) {
    const g = $('#g'); if (!g) return;
    const el = document.createElement('div');
    el.className = 'oppscratch' + (e.jackpot ? ' jackpot' : '');
    el.innerHTML = `<b>${opName} rubbelt</b><div>${e.letters.map((l, i) => `<span class="chip" data-l="${l}" style="--k:${i}">${l}</span>`).join('')}</div>${e.jackpot ? '<em>JACKPOT – Gratis-Bombe!</em>' : e.kept < 3 ? '<em>Chips voll – Rest verfällt</em>' : ''}`;
    g.appendChild(el);
    Snd.play(e.jackpot ? 'bomb' : 'coin');
    setTimeout(() => el.classList.add('out'), 2300);
    setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 2700);
  }

  // ---------- Reaktionen ----------
  function toggleReactMenu(force) {
    const g = $('#g'); if (!g) return;
    let pop = $('.reactpop', g);
    const open = force === undefined ? !pop : force;
    if (!open) { if (pop) pop.parentNode.removeChild(pop); return; }
    if (pop) return;
    pop = document.createElement('div');
    pop.className = 'reactpop';
    pop.innerHTML = `<div class="r-emo">${['e0', 'e1', 'e2', 'e3', 'e4'].map((k) => `<button data-act="react" data-k="${k}" aria-label="${REACT[k]}">${REACT[k]}</button>`).join('')}</div>
      <div class="r-txt">${['t0', 't1', 't2', 't3', 't4'].map((k) => `<button data-act="react" data-k="${k}">${esc(REACT[k])}</button>`).join('')}</div>`;
    g.appendChild(pop);
    const btn = $('.reactbtn').getBoundingClientRect();
    pop.style.top = btn.bottom + 8 + 'px';
    pop.style.right = Math.max(8, innerWidth - btn.right - 40) + 'px';
  }
  function showReact(who, k, opName) {
    const g = $('#g'); if (!g || !REACT[k]) return;
    const area = (who === 'opp' ? $('.theirs') : $('#card-me'))?.getBoundingClientRect();
    if (!area) return;
    Snd.play(who === 'opp' ? 'nudge' : 'select');
    if (k[0] === 'e') {
      for (let i = 0; i < (RM.matches ? 1 : 6); i++) {
        const e = document.createElement('div');
        e.className = 'emofly' + (i ? ' small' : '');
        e.textContent = REACT[k];
        const x = area.left + area.width * (i ? Math.random() : 0.5), y = area.top + area.height * 0.55;
        Object.assign(e.style, { left: x + 'px', top: y + 'px', animationDelay: i * 0.08 + 's', '--dx': (Math.random() * 80 - 40) + 'px' });
        document.body.appendChild(e);
        setTimeout(() => e.parentNode && e.parentNode.removeChild(e), 2400);
      }
    } else {
      $$('.saybubble.' + who).forEach((x) => x.parentNode.removeChild(x));
      const b = document.createElement('div');
      b.className = 'saybubble ' + who;
      b.innerHTML = `<small>${who === 'opp' ? opName : 'Du'}</small>${esc(REACT[k])}`;
      Object.assign(b.style, { left: Math.min(innerWidth - 230, Math.max(10, area.left + 20)) + 'px', top: Math.max(10, area.top + (who === 'opp' ? area.height - 12 : 4)) + 'px' });
      document.body.appendChild(b);
      setTimeout(() => b.classList.add('out'), 2600);
      setTimeout(() => b.parentNode && b.parentNode.removeChild(b), 3000);
    }
  }

  // ---------- Rubbellos ----------
  function closeScratch() { const el = $('.scratch'); if (el) el.parentNode.removeChild(el); S.scratchFinish = null; }
  function openScratch(letters, kept, jackpot) {
    const g = $('#g'); if (!g) return;
    closeScratch();
    const el = document.createElement('div');
    el.className = 'scratch';
    el.innerHTML = `<div class="ticket" role="dialog" aria-label="Rubbellos">
      <div class="t-hdr">${ICON.ticket} RUBBELLOS ${ICON.ticket}</div>
      <div class="t-sub">Rubbel die Felder mit dem Finger frei!</div>
      <div class="t-field"><div class="t-slots">${letters.map((l, i) => `<span class="chip big ${i >= kept ? 'lost' : ''}" data-l="${l}">${l}</span>`).join('')}</div><canvas aria-hidden="true"></canvas></div>
      <div class="t-res" aria-live="polite"></div>
      <div class="t-btns"><button class="btn light small" data-act="scratchall">Alles aufdecken</button></div></div>`;
    g.appendChild(el);
    const field = $('.t-field', el), cv = $('canvas', el);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = field.getBoundingClientRect();
    cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = cv.getContext('2d');
    const grd = ctx.createLinearGradient(0, 0, cv.width, cv.height);
    grd.addColorStop(0, '#d9d9d9'); grd.addColorStop(0.45, '#b8b8b8'); grd.addColorStop(0.55, '#eeeeee'); grd.addColorStop(1, '#a9a9a9');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(0,0,0,.08)';
    for (let i = 0; i < 400; i++) ctx.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 * dpr, 2 * dpr);
    ctx.fillStyle = 'rgba(80,80,80,.55)'; ctx.font = `${11 * dpr}px PS2P, monospace`; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) ctx.fillText('RUBBEL!', cv.width * (i * 2 + 1) / 6, cv.height / 2 + 5 * dpr);
    ctx.globalCompositeOperation = 'destination-out';
    let down = false, last = null, moves = 0, done = false;
    const finish = () => {
      if (done) return; done = true;
      cv.classList.add('gone');
      $$('.t-slots .chip', el).forEach((c, i) => setTimeout(() => c.classList.add('pop'), i * 140));
      Snd.play('coin');
      if (jackpot) { setTimeout(() => { Snd.play('win'); banner('JACKPOT!<small>3 gleiche – Gratis-Bombe!</small>', 'mustard', 2200); }, 500); el.querySelector('.ticket').classList.add('jackpot'); }
      $('.t-res', el).innerHTML = (jackpot ? `<b class="jp">JACKPOT! 3× ${letters[0]} = Gratis-Bombe gegen den Gegner!</b><br>` : '') + (kept === 3 ? `<b>+3 Chips!</b> ${letters.join(' · ')}` : kept ? `<b>+${kept} Chip${kept === 1 ? '' : 's'}</b> – ${3 - kept} verfallen (max. 5 Chips)` : 'Deine Chips sind voll (5) – diesmal verfällt alles.');
      $('.t-btns', el).innerHTML = '<button class="btn mustard" data-act="scratchclose">Einsacken</button>';
    };
    S.scratchFinish = finish;
    const pos = (ev) => { const b = cv.getBoundingClientRect(); return [(ev.clientX - b.left) * dpr, (ev.clientY - b.top) * dpr]; };
    const clearedRatio = () => {
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, n = 0;
      for (let i = 3; i < d.length; i += 4 * 24) { n++; if (d[i] < 40) clear++; }
      return n ? clear / n : 1;
    };
    const rub = (ev) => {
      if (!down || done) return;
      const [x, y] = pos(ev);
      ctx.lineWidth = 30 * dpr; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(...(last || [x, y])); ctx.lineTo(x + 0.1, y); ctx.stroke();
      last = [x, y];
      if (++moves % 6 === 0) { Snd.play('scratch'); if (clearedRatio() > 0.78) finish(); }
    };
    cv.addEventListener('pointerdown', (ev) => { down = true; last = null; if (cv.setPointerCapture) cv.setPointerCapture(ev.pointerId); rub(ev); });
    cv.addEventListener('pointermove', rub);
    ['pointerup', 'pointercancel'].forEach((t) => cv.addEventListener(t, () => { down = false; last = null; }));
    cv.addEventListener('pointerleave', () => { last = null; });
    if (RM.matches) finish();
  }

  // ---------- Interaktion ----------
  function onCell(cell) {
    const v = S.view; if (!v || !canActNow(v) || !S.act.type) return;
    const who = cell.closest('#card-me') ? 'me' : 'opp';
    const i = +cell.dataset.i;
    const side = who === 'me' ? v.me : v.opp;
    const tg = targetsFor(who, side, v);
    const a = S.act;
    if (a.type === 'tausch') {
      if (who !== 'me') return;
      if (a.pick.includes(i)) a.pick = a.pick.filter((x) => x !== i);
      else if (a.pick.length >= 2) a.pick = (!side.marked[i] && i !== 12) ? [i] : a.pick;
      else if (tg.has(i)) a.pick.push(i); else return;
    } else {
      if (!tg.has(i) && a.target !== i) return;
      a.target = a.target === i ? null : i;
    }
    Snd.play('select');
    renderGame(v, true);
  }

  async function onAction(a, el) {
    const v = S.view;
    switch (a) {
      case 'mute': toggleMute(); break;
      case 'create': {
        const name = ($('#nm')?.value || '').trim(); ls.set('bb:name', name);
        el.disabled = true;
        try { const r = await api('create', { name }); enterRoom(r.code, r.token); }
        catch (e) { el.disabled = false; const er = $('.err'); if (er) er.textContent = e.message; if (e.kind === 'setup') renderFatal(e.message); }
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
      case 'tutorial': {
        const name = ($('#nm')?.value || '').trim(); ls.set('bb:name', name);
        el.disabled = true;
        try { const r = await api('tutorial', { name }); ls.del('bb:tut:' + r.code); enterRoom(r.code, r.token); }
        catch (e) { el.disabled = false; const er = $('.err'); if (er) er.textContent = e.message; if (e.kind === 'setup') renderFatal(e.message); }
        break;
      }
      case 'coachnext': T.step++; tutSave(); renderGame(v, true); break;
      case 'coachok': T.hint = null; renderGame(v, true); break;
      case 'coachskip': T.off = true; T.hint = null; tutSave(); removeCoach(); renderGame(v, true); break;
      case 'share': {
        const link = inviteLink(S.code);
        if (navigator.share) { try { await navigator.share({ title: 'BINGO BEEF', text: 'Bingo-Beef-Duell gegen mich? Raum ' + S.code, url: link }); } catch { /* abgebrochen */ } }
        else {
          try { await navigator.clipboard.writeText(link); el.textContent = 'Kopiert!'; }
          catch { const inp = $('.invite input'); inp.select(); try { document.execCommand('copy'); el.textContent = 'Kopiert!'; } catch { el.textContent = 'Markiert'; } }
          setTimeout(() => { if (el.isConnected) el.textContent = 'Kopieren'; }, 1800);
        }
        break;
      }
      case 'ready': el.disabled = true; await act('ready', { ready: !v.players[0].ready }); S.lobbySig = ''; if (S.view && S.view.phase === 'lobby') renderLobby(S.view); break;
      case 'leave': leaveRoom(); renderHome(); break;
      case 'ball': {
        const n = +el.dataset.n;
        S.selBall = S.selBall === n ? null : n;
        Snd.play('select'); renderGame(v, true); break;
      }
      case 'unsel': S.selBall = null; renderGame(v, true); break;
      case 'take': {
        if (S.selBall === null) return;
        el.disabled = true;
        const ok = await act('pick', { n: S.selBall, use: el.dataset.use });
        if (ok) S.selBall = null;
        if (S.view) renderGame(S.view, true);
        break;
      }
      case 'autoset': S.autoSet = !S.autoSet; ls.set('bb:autoset', S.autoSet ? '1' : '0'); Snd.play('select'); renderGame(v, true); break;
      case 'tips': S.tips = !S.tips; ls.set('bb:tips', S.tips ? '1' : '0'); Snd.play('select'); renderGame(v, true); break;
      case 'pickact': {
        const t = el.dataset.t;
        S.act = S.act.type === t ? { type: null, target: null, pick: [] } : { type: t, target: null, pick: [] };
        Snd.play('select'); renderGame(v, true); break;
      }
      case 'pass': el.disabled = true; await act('act', { type: 'pass' }); break;
      case 'scratch': if ($('.scratch')) break; el.disabled = true; await act('scratch'); el.disabled = false; break;
      case 'reactmenu': toggleReactMenu(); break;
      case 'react': toggleReactMenu(false); await act('react', { k: el.dataset.k }); break;
      case 'scratchall': if (S.scratchFinish) S.scratchFinish(); break;
      case 'scratchclose': closeScratch(); break;
      case 'finalskip': el.disabled = true; await act('act', { type: 'pass' }); break;
      case 'confirmact': {
        const s = S.act; if (!s.type) return;
        const target = s.type === 'tausch' ? s.pick : ['eis', 'bombe', 'joker'].includes(s.type) ? s.target : null;
        el.disabled = true;
        const ok = await act('act', { type: s.type, target });
        if (ok) { Snd.play('chip'); S.act = { type: null, target: null, pick: [] }; if (S.view) renderGame(S.view, true); }
        else el.disabled = false;
        break;
      }
      case 'nudge': el.disabled = true; await act('nudge'); setTimeout(() => { if (el.isConnected) el.disabled = false; }, 8000); break;
      case 'sack': openSheet('sack'); break;
      case 'rules': openSheet('rules'); break;
      case 'closesheet': openSheet(S.sheet); break;
      case 'rematch': el.disabled = true; await act('rematch'); break;
      case 'peek': S.overMini = !S.overMini; renderGame(v, true); break;
    }
  }
  app.addEventListener('click', (ev) => {
    if ($('.reactpop') && !ev.target.closest('.reactpop') && !ev.target.closest('.reactbtn')) toggleReactMenu(false);
    const el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    ev.preventDefault();
    onAction(el.dataset.act, el);
  });
  app.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && ev.target.id === 'nm' && S.screen === 'home') onAction('create', $('[data-act=create]'));
    if (ev.key === 'Enter' && ev.target.id === 'nm' && S.screen === 'join') { const b = $('[data-act=join]'); if (b) onAction('join', b); }
    if (ev.key === 'Escape' && S.sheet) openSheet(S.sheet);
  });

  // ---------- Raum betreten ----------
  function enterRoom(code, token) {
    S.code = code; S.token = token; ls.set('bb:t:' + code, token); ls.set('bb:last', code);
    S.view = null; S.lastEv = 0; S.firstGameRender = true; S.screen = null; S.matchNo = -1; S.lobbySig = '';
    T.hint = null; clearTimeout(T.botTimer); T.botTimer = null; tutLoad();
    setUrl(code);
    app.innerHTML = `<div class="screen">${logo()}<p class="tagline dots">VERBINDE</p></div>`;
    poll();
  }
  function leaveRoom() {
    clearTimeout(S.pollTimer); clearTimeout(T.botTimer); T.botTimer = null; removeCoach();
    S.token = null; S.code = null; S.view = null; S.screen = null; S.lastEv = 0;
    setUrl(null);
  }
  async function openRoom(code, fromHome = false) {
    const tok = ls.get('bb:t:' + code);
    if (tok) { enterRoom(code, tok); return; }
    try { const info = await api('peek', { code }); renderJoin(code, info); setUrl(code); }
    catch (e) { if (fromHome) { const er = $('.err'); if (er) er.textContent = e.message; } else renderHome(e.message); }
  }

  // ---------- Lebenszyklus ----------
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.token) { S.netFails = 0; poll(); } });
  window.addEventListener('online', () => { if (S.token) poll(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted && S.token) poll(); });
  const relayout = () => { if (S.view && S.screen === 'game') { $('#actsheet').dataset.sig = ''; renderGame(S.view, true); } };
  WIDE.addEventListener?.('change', relayout); PHONE_LAND.addEventListener?.('change', relayout);

  const qs = new URLSearchParams(location.search);
  const rc = (qs.get('r') || '').toUpperCase();
  if (CODE_RE.test(rc)) openRoom(rc); else renderHome();
})();
