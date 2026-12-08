/*
 * Regie – die Live-Steuerung.
 *
 * Drei Dinge: den Bildschirm auf der Startseite an- und ausschalten, die
 * drei Overlays bearbeiten und die Schlagzahl setzen. Die Vorschau links
 * zeigt dabei sofort, was dabei herauskommt – gespeichert wird erst auf
 * Knopfdruck.
 */

(function () {
  'use strict';

  var CFG = window.RC_REGIE;
  if (!CFG) return;

  var state = CFG.state;
  var aktiv = state.active;
  var gesehen = 0;

  function url(path) {
    return CFG.base + path;
  }

  function post(path, body) {
    return fetch(url(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-RC-Token': CFG.token },
      body: JSON.stringify(Object.assign({ csrf: CFG.token }, body || {})),
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Fehler ' + r.status);
        return data;
      });
    });
  }

  var el = {
    go: document.getElementById('rc-go'),
    lamp: document.getElementById('rc-lamp'),
    zustand: document.getElementById('rc-zustand'),
    meldung: document.getElementById('rc-meldung'),
    time: document.getElementById('rc-time'),
    frame: document.getElementById('rc-frame'),
    vorschau: document.getElementById('rc-vorschau'),
    source: document.getElementById('r-source'),
    kanalFeld: document.getElementById('r-kanal-feld'),
    videoFeld: document.getElementById('r-video-feld'),
    channel: document.getElementById('r-channel'),
    video: document.getElementById('r-video'),
    title: document.getElementById('r-title'),
    bpm: document.getElementById('r-bpm'),
    tap: document.getElementById('r-tap'),
    puls: document.getElementById('r-puls'),
    tabs: document.getElementById('r-tabs'),
    save: document.getElementById('r-save'),
    reset: document.getElementById('r-reset'),
    copy: document.getElementById('r-copy'),
    obs: document.getElementById('r-obs'),
  };

  var ov = {
    box: document.getElementById('rc-overlay'),
    name: document.getElementById('rc-ov-name'),
    now: document.getElementById('rc-ov-now'),
    ticker: document.getElementById('rc-ticker'),
  };

  var felder = {
    label: document.getElementById('o-label'),
    form: document.getElementById('o-form'),
    name: document.getElementById('o-name'),
    now: document.getElementById('o-now'),
    ticker: document.getElementById('o-ticker'),
    pos: document.getElementById('o-pos'),
    size: document.getElementById('o-size'),
    logo: document.getElementById('o-logo'),
  };

  function sagen(text, schlecht) {
    el.meldung.textContent = text;
    el.meldung.hidden = !text;
    el.meldung.className = 'rc-regie__hinweis' + (schlecht ? ' is-schlecht' : ' is-gut');

    if (text) {
      window.clearTimeout(sagen.timer);
      sagen.timer = window.setTimeout(function () {
        el.meldung.hidden = true;
      }, 4000);
    }
  }

  /* ----------------------------------------------------------------------
   * Overlay: Felder, Vorschau
   * -------------------------------------------------------------------- */

  function ausFeldern() {
    return {
      label: felder.label.value,
      form: felder.form.value,
      name: felder.name.value,
      now: felder.now.value,
      ticker: felder.ticker.value,
      pos: felder.pos.value,
      size: felder.size.value,
      logo: felder.logo.checked,
    };
  }

  function inFelder(data) {
    felder.label.value = data.label || '';
    felder.form.value = data.form || 'leiste';
    felder.name.value = data.name || '';
    felder.now.value = data.now || '';
    felder.ticker.value = data.ticker || '';
    felder.pos.value = data.pos || 'unten-links';
    felder.size.value = data.size || 'mittel';
    felder.logo.checked = !!data.logo;
  }

  function vorschau() {
    var data = ausFeldern();

    ov.box.setAttribute('data-form', data.form);
    ov.box.setAttribute('data-pos', data.pos);
    ov.box.setAttribute('data-size', data.size);

    if (data.logo) {
      ov.box.removeAttribute('data-nologo');
    } else {
      ov.box.setAttribute('data-nologo', '1');
    }

    ov.name.textContent = data.name;
    ov.now.textContent = data.now;
    ov.box.hidden = !(data.name || data.now);

    ov.ticker.hidden = !data.ticker;
    ov.ticker.firstElementChild.textContent = data.ticker;

    // Was in den Feldern steht, gilt auch als aktueller Stand der Vorlage –
    // sonst wären die Änderungen beim Umschalten weg.
    state.overlays[aktiv] = data;
  }

  Object.keys(felder).forEach(function (key) {
    felder[key].addEventListener('input', vorschau);
    felder[key].addEventListener('change', vorschau);
  });

  el.tabs.addEventListener('click', function (event) {
    var btn = event.target.closest('button[data-id]');
    if (!btn) return;

    aktiv = btn.getAttribute('data-id');

    Array.prototype.forEach.call(el.tabs.children, function (b) {
      b.classList.toggle('is-active', b === btn);
    });

    inFelder(state.overlays[aktiv]);
    vorschau();
  });

  /* ----------------------------------------------------------------------
   * Quelle
   * -------------------------------------------------------------------- */

  function quelleZeigen() {
    var kanal = el.source.value === 'kanal';
    el.kanalFeld.hidden = !kanal;
    el.videoFeld.hidden = kanal;
  }

  el.source.addEventListener('change', quelleZeigen);
  quelleZeigen();

  /* ----------------------------------------------------------------------
   * Takt klopfen
   * -------------------------------------------------------------------- */

  var taps = [];

  el.tap.addEventListener('click', function () {
    var jetzt = Date.now();

    // Nach zwei Sekunden Pause fängt die Zählung von vorn an.
    if (taps.length && jetzt - taps[taps.length - 1] > 2000) taps = [];

    taps.push(jetzt);
    if (taps.length > 8) taps.shift();

    if (taps.length < 2) {
      el.tap.textContent = 'weiter …';
      return;
    }

    var summe = 0;

    for (var i = 1; i < taps.length; i += 1) {
      summe += taps[i] - taps[i - 1];
    }

    var bpm = Math.round(60000 / (summe / (taps.length - 1)));
    bpm = Math.max(60, Math.min(200, bpm));

    el.bpm.value = String(bpm);
    el.tap.textContent = bpm + ' BPM';
  });

  // Der Punkt neben dem Feld schlägt mit – so hört man nicht nur, man sieht.
  var letzter = 0;

  function pulsen(now) {
    window.requestAnimationFrame(pulsen);

    var bpm = Number(el.bpm.value) || 120;
    var laenge = 60000 / bpm;

    if (now - letzter >= laenge) {
      letzter = now - ((now - letzter) % laenge);
      el.puls.classList.remove('is-an');
      void el.puls.offsetWidth;
      el.puls.classList.add('is-an');
    }
  }

  window.requestAnimationFrame(pulsen);

  /* ----------------------------------------------------------------------
   * Speichern, Senden
   * -------------------------------------------------------------------- */

  function sammeln() {
    state.overlays[aktiv] = ausFeldern();

    return {
      title: el.title.value,
      source: el.source.value,
      channel: el.channel.value,
      video: el.video.value,
      bpm: Number(el.bpm.value) || 128,
      active: aktiv,
      overlays: state.overlays,
    };
  }

  el.save.addEventListener('click', function () {
    el.save.disabled = true;

    post('api/live/speichern', sammeln())
      .then(function (res) {
        sagen('Gespeichert.');
        anzeigen(res.state);
      })
      .catch(function (error) {
        sagen(error.message, true);
      })
      .then(function () {
        el.save.disabled = false;
      });
  });

  el.reset.addEventListener('click', function () {
    if (!window.confirm('Alle drei Vorlagen auf den Auslieferungsstand zurücksetzen?')) return;

    post('api/live/zuruecksetzen', {})
      .then(function (res) {
        state.overlays = res.overlays;
        inFelder(state.overlays[aktiv]);
        vorschau();
        sagen('Vorlagen zurückgesetzt.');
      })
      .catch(function (error) {
        sagen(error.message, true);
      });
  });

  el.go.addEventListener('click', function () {
    var an = !state.live;
    el.go.disabled = true;

    // Vor dem Einschalten speichern: sonst sendet die Website mit einer
    // Kennung oder einem Titel von gestern.
    var vorab = an ? post('api/live/speichern', sammeln()) : Promise.resolve();

    vorab
      .then(function () {
        return post(an ? 'api/live/start' : 'api/live/stop', { title: el.title.value });
      })
      .then(function (res) {
        anzeigen(res.state);
        sagen(an ? 'Der Bildschirm ist auf der Startseite.' : 'Bildschirm ausgeblendet.');
      })
      .catch(function (error) {
        sagen(error.message, true);
      })
      .then(function () {
        el.go.disabled = false;
      });
  });

  el.copy.addEventListener('click', function () {
    var text = el.obs.textContent.trim();

    if (window.navigator.clipboard) {
      window.navigator.clipboard.writeText(text).then(function () {
        sagen('Adresse kopiert.');
      });
      return;
    }

    window.prompt('Adresse kopieren:', text);
  });

  /* ----------------------------------------------------------------------
   * Zustand anzeigen
   * -------------------------------------------------------------------- */

  function laufzeit(since) {
    if (!since) {
      el.time.textContent = '';
      return;
    }

    var s = Math.max(0, Math.floor(Date.now() / 1000) - since);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);

    el.time.textContent =
      (h ? h + ':' : '') + (h ? ('0' + m).slice(-2) : m) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function anzeigen(oeffentlich) {
    state.live = oeffentlich.live;
    state.since = oeffentlich.since;

    el.lamp.setAttribute('data-on', oeffentlich.live ? '1' : '0');
    el.zustand.textContent = oeffentlich.live ? 'Auf Sendung' : 'Aus';
    el.go.textContent = oeffentlich.live ? 'Senden beenden' : 'Senden starten';
    el.vorschau.classList.toggle('is-live', oeffentlich.live);

    laufzeit(oeffentlich.since);

    if (oeffentlich.live && oeffentlich.embed) {
      if (el.frame.getAttribute('data-src') !== oeffentlich.embed) {
        el.frame.setAttribute('data-src', oeffentlich.embed);
        el.frame.innerHTML = '';

        var iframe = document.createElement('iframe');
        // Stumm: sonst hört man sich in der Regie selbst, mit Verzögerung.
        iframe.src = oeffentlich.embed;
        iframe.title = 'Vorschau';
        iframe.allow = 'autoplay; encrypted-media';
        el.frame.appendChild(iframe);
      }
    } else {
      el.frame.removeAttribute('data-src');
      el.frame.innerHTML = '';
    }
  }

  /* ----------------------------------------------------------------------
   * Mitlesen: Reaktionen und Laufzeit
   * -------------------------------------------------------------------- */

  var summen = [];

  window.setInterval(function () {
    if (document.hidden) return;

    fetch(url('api/live/state?seit=' + encodeURIComponent(gesehen)), {
      headers: { Accept: 'application/json' },
    })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        gesehen = data.now || gesehen;

        (data.reactions || []).forEach(function (eintrag) {
          summen[eintrag.e] = (summen[eintrag.e] || 0) + 1;
          var out = document.getElementById('rc-z-' + eintrag.e);
          if (out) out.textContent = String(summen[eintrag.e]);
        });

        if (data.live !== state.live) anzeigen(data);
      })
      .catch(function () {});
  }, 2000);

  window.setInterval(function () {
    if (state.live) laufzeit(state.since);
  }, 1000);

  /* ----------------------------------------------------------------------
   * Start
   * -------------------------------------------------------------------- */

  inFelder(state.overlays[aktiv]);
  vorschau();

  fetch(url('api/live/state'), { headers: { Accept: 'application/json' } })
    .then(function (r) {
      return r.json();
    })
    .then(function (data) {
      gesehen = data.now || 0;
      anzeigen(data);
    })
    .catch(function () {
      anzeigen({ live: state.live, since: state.since, embed: '' });
    });
})();
