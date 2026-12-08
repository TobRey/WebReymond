/*
 * Live – was der Gast davon sieht.
 *
 * Der Bildschirm steht nur da, solange in der Regie gesendet wird; sonst
 * ist der ganze Abschnitt weg. Das Bild selbst kommt von YouTube, das
 * Overlay liegt darüber und gehört zur Website.
 *
 * Reaktionen: ein Tippen schickt eine Zahl zum Server, alle anderen holen
 * sie beim nächsten Abruf ab und lassen das Emoji über den Bildschirm
 * steigen. Kein Chat, keine Anmeldung, keine Namen.
 *
 * Takt: der Ton steckt in einem fremden Rahmen, da kommt kein Programm
 * heran. Darum bewegt sich die Seite nach der Schlagzahl, die in der Regie
 * steht – nicht gemessen, sondern gezählt.
 */

(function () {
  'use strict';

  var CFG = window.RC_LIVE;
  if (!CFG) return;

  var section = document.querySelector('.rc-section.live');
  var screenBox = document.getElementById('rc-screen');
  var frame = document.getElementById('rc-frame');
  var timeOut = document.getElementById('rc-time');
  var nowOut = document.getElementById('rc-now');
  var soundBtn = document.getElementById('rc-sound');
  var floats = document.getElementById('rc-floats');
  var reactBox = document.getElementById('rc-react');

  var ov = {
    box: document.getElementById('rc-overlay'),
    name: document.getElementById('rc-ov-name'),
    now: document.getElementById('rc-ov-now'),
    logo: document.getElementById('rc-ov-logo'),
    ticker: document.getElementById('rc-ticker'),
  };

  var state = CFG.state || {};
  var seit = state.now || 0;
  var ton = false;
  var quelle = '';
  var counts = [];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function url(path) {
    return CFG.base + path;
  }

  /* ----------------------------------------------------------------------
   * Bildschirm ein und aus
   * -------------------------------------------------------------------- */

  function setEmbed(src) {
    if (src === quelle) return;

    quelle = src;
    frame.innerHTML = '';

    if (!src) return;

    var iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.title = 'Livestream';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    frame.appendChild(iframe);
  }

  function show(on) {
    if (!section) return;

    if (on && section.hidden) {
      section.hidden = false;
      // Erst im nächsten Bild, sonst gibt es keinen Übergang zu sehen.
      window.requestAnimationFrame(function () {
        section.classList.add('is-on');
      });
    } else if (!on && !section.hidden) {
      section.classList.remove('is-on');
      section.hidden = true;
      setEmbed('');
      ton = false;
      if (soundBtn) soundBtn.hidden = false;
    } else if (on) {
      section.classList.add('is-on');
    }
  }

  function laufzeit(since) {
    if (!timeOut) return;

    if (!since) {
      timeOut.textContent = '';
      return;
    }

    var s = Math.max(0, Math.floor(Date.now() / 1000) - since);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;

    timeOut.textContent =
      (h ? h + ':' : '') + (h ? ('0' + m).slice(-2) : m) + ':' + ('0' + sec).slice(-2);
  }

  /* ----------------------------------------------------------------------
   * Overlay
   * -------------------------------------------------------------------- */

  function drawOverlay(data) {
    if (!data || !ov.box) return;

    ov.box.setAttribute('data-form', data.form || 'leiste');
    ov.box.setAttribute('data-pos', data.pos || 'unten-links');
    ov.box.setAttribute('data-size', data.size || 'mittel');

    if (data.logo) {
      ov.box.removeAttribute('data-nologo');
    } else {
      ov.box.setAttribute('data-nologo', '1');
    }

    ov.name.textContent = data.name || '';
    ov.now.textContent = data.now || '';
    ov.box.hidden = !(data.name || data.now);

    if (ov.ticker) {
      ov.ticker.hidden = !data.ticker;
      ov.ticker.firstElementChild.textContent = data.ticker || '';
    }
  }

  /* ----------------------------------------------------------------------
   * Reaktionen
   * -------------------------------------------------------------------- */

  function fliegen(emoji) {
    if (!floats || reduce) return;
    if (floats.childElementCount > 40) return;

    var el = document.createElement('span');
    el.className = 'live__float';
    el.textContent = emoji;
    el.style.left = (6 + Math.random() * 88).toFixed(1) + '%';
    el.style.setProperty('--drift', (Math.random() * 60 - 30).toFixed(0) + 'px');
    el.style.setProperty('--dauer', (2.4 + Math.random() * 1.4).toFixed(2) + 's');
    el.style.setProperty('--gross', (0.85 + Math.random() * 0.6).toFixed(2));

    floats.appendChild(el);

    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  }

  function zaehlen(index) {
    counts[index] = (counts[index] || 0) + 1;
    var out = document.getElementById('rc-react-count-' + index);
    if (out) out.textContent = String(counts[index]);
  }

  function zeigen(list) {
    var emojis = state.emojis || [];

    list.forEach(function (eintrag, i) {
      var emoji = emojis[eintrag.e];
      if (!emoji) return;

      zaehlen(eintrag.e);
      // Leicht versetzt, damit ein Schwung nicht als Block hochfährt.
      window.setTimeout(function () {
        fliegen(emoji);
      }, i * 90);
    });
  }

  if (reactBox) {
    reactBox.addEventListener('click', function (event) {
      var btn = event.target.closest('.live__react-btn');
      if (!btn) return;

      var index = Number(btn.getAttribute('data-e'));

      // Sofort zeigen, nicht erst nach dem nächsten Abruf: das eigene
      // Tippen soll sich anfühlen wie ein Knopf, nicht wie ein Formular.
      fliegen((state.emojis || [])[index] || '');
      btn.classList.remove('is-hit');
      void btn.offsetWidth;
      btn.classList.add('is-hit');

      fetch(url('api/live/reaktion'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ e: index }),
      }).catch(function () {});
    });
  }

  /* ----------------------------------------------------------------------
   * Ton
   * -------------------------------------------------------------------- */

  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      // Der Rahmen gehört YouTube, von aussen lässt er sich nicht leiser
      // oder lauter stellen. Also wird er mit Ton neu geladen – das darf
      // der Browser, weil gerade jemand geklickt hat.
      ton = true;
      if (state.embedTon) setEmbed(state.embedTon);
      soundBtn.hidden = true;
    });
  }

  /* ----------------------------------------------------------------------
   * Takt nach Schlagzahl
   * -------------------------------------------------------------------- */

  var beat = 0;
  var letzter = 0;
  var zaehler = 0;

  function takt(now) {
    window.requestAnimationFrame(takt);

    if (!state.live || !state.bpm) {
      window.RC_LIVE_PULSE = null;
      return;
    }

    var laenge = 60000 / state.bpm;

    if (now - letzter >= laenge) {
      letzter = now - ((now - letzter) % laenge);
      zaehler = (zaehler + 1) % 4;
      // Die Eins kräftiger als die übrigen drei – das ergibt einen Takt
      // statt eines gleichförmigen Pochens.
      beat = zaehler === 0 ? 1 : 0.62;
    }

    beat *= 0.9;

    window.RC_LIVE_PULSE = {
      playing: true,
      bass: beat * 0.9,
      energy: 0.3 + beat * 0.35,
    };
  }

  window.requestAnimationFrame(takt);

  /* ----------------------------------------------------------------------
   * Abfrage
   * -------------------------------------------------------------------- */

  function uebernehmen(data) {
    state = data;

    show(data.live);
    drawOverlay(data.overlay);
    laufzeit(data.since);

    if (nowOut) nowOut.textContent = data.title || '';

    if (data.live) setEmbed(ton && data.embedTon ? data.embedTon : data.embed);

    if (data.reactions && data.reactions.length) zeigen(data.reactions);

    seit = data.now || seit;
  }

  function frage() {
    fetch(url('api/live/state?seit=' + encodeURIComponent(seit)), {
      headers: { Accept: 'application/json' },
    })
      .then(function (r) {
        return r.json();
      })
      .then(uebernehmen)
      .catch(function () {});
  }

  uebernehmen(state);

  // Läuft etwas, wird öfter nachgesehen – wegen der Reaktionen.
  window.setInterval(function () {
    if (document.hidden) return;
    frage();
  }, 2000);

  window.setInterval(function () {
    if (state.live) laufzeit(state.since);
  }, 1000);
})();
