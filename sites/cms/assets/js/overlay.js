/*
 * Das Overlay als Browser-Quelle in OBS.
 *
 * Eine Aufgabe: alle zwei Sekunden nachsehen, was in der Regie steht, und
 * die Anzeige nachziehen. Mehr passiert hier nicht – alles andere würde
 * im Stream nur Rechenzeit kosten.
 */

(function () {
  'use strict';

  var CFG = window.RC_OVERLAY;
  if (!CFG) return;

  var box = document.getElementById('rc-overlay');
  var name = document.getElementById('rc-ov-name');
  var now = document.getElementById('rc-ov-now');
  var ticker = document.getElementById('rc-ticker');

  function zeichne(data) {
    if (!data) return;

    box.setAttribute('data-form', data.form || 'leiste');
    box.setAttribute('data-pos', data.pos || 'unten-links');
    box.setAttribute('data-size', data.size || 'mittel');

    if (data.logo) {
      box.removeAttribute('data-nologo');
    } else {
      box.setAttribute('data-nologo', '1');
    }

    name.textContent = data.name || '';
    now.textContent = data.now || '';
    box.hidden = !(data.name || data.now);

    ticker.hidden = !data.ticker;
    ticker.firstElementChild.textContent = data.ticker || '';
  }

  window.setInterval(function () {
    fetch(CFG.base + 'api/live/state', { headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        zeichne(data.overlay);
      })
      .catch(function () {});
  }, 2000);
})();
