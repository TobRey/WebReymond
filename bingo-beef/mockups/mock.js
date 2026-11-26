/* BINGO BEEF – Mockup-Renderer. Gleicher Spielmoment für alle vier Designs. */
(function () {
  const q = new URLSearchParams(location.search);
  const shopOpen = q.get('shop') === '1';
  if (q.get('frame') === 'phone') document.documentElement.classList.add('sim-phone');
  if (q.get('frame') === 'pad') document.documentElement.classList.add('sim-pad');
  if (shopOpen) document.documentElement.classList.add('shop-open');

  const ICON = {
    coin: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/><path d="M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" stroke="rgba(0,0,0,.45)" stroke-width="1.6" fill="none"/></svg>',
    shield: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="currentColor"/></svg>',
    freeze: '<svg viewBox="0 0 24 24" class="ic"><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/></g></svg>',
    joker: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 2l2.6 6.6L21 9l-5 4.5L17.5 21 12 17.3 6.5 21 8 13.5 3 9l6.4-.4z" fill="currentColor"/></svg>',
    pig: '<svg viewBox="0 0 24 24" class="ic"><path d="M5 11a7 6 0 0 1 12-3h2l-1 3a6 6 0 0 1 1 3h1v3h-2l-1 3h-3v-2h-4v2H7l-1-3c-1-1-1-2-1-3H3v-3z" fill="currentColor"/><circle cx="15" cy="11" r="1" fill="rgba(0,0,0,.5)"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    target: '<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg>',
  };

  const MY = [
    [7, 22, 38, 51, 66],
    [12, 18, 42, 47, 73],
    [3, 27, 0, 59, 62],
    [14, 16, 33, 55, 70],
    [9, 29, 44, 48, 68],
  ];
  const OPP = [
    [4, 19, 35, 49, 64],
    [11, 25, 40, 57, 71],
    [1, 30, 0, 52, 75],
    [15, 21, 31, 60, 61],
    [8, 17, 43, 46, 69],
  ];
  const DRAWN = [7, 22, 38, 51, 66, 12, 18, 47, 27, 2, 55, 11, 25, 57, 34, 71, 64, 30, 73];
  const L = 'BINGO';
  const letter = (n) => L[Math.floor((n - 1) / 15)];

  function card(rows, opts) {
    let h = '<div class="card ' + opts.cls + '">';
    if (opts.letters) h += '<div class="letters">' + [...L].map((c) => '<span>' + c + '</span>').join('') + '</div>';
    h += '<div class="grid">';
    rows.forEach((row, r) => {
      row.forEach((n, c) => {
        const cls = ['cell'];
        const marked = n === 0 || DRAWN.includes(n);
        if (n === 0) cls.push('free');
        if (marked) cls.push('marked');
        if (opts.done && opts.done(r, c)) cls.push('done');
        if (opts.near && opts.near(r, c)) cls.push('near');
        if (opts.bounty && opts.bounty(r, c)) cls.push('bounty');
        if (n === 73 && opts.mine) cls.push('hit-new');
        if (opts.frozen === n) cls.push('frozen');
        if (opts.mine && shopOpen && !marked) cls.push('target');
        if (opts.mine && shopOpen && n === 42) cls.push('target-pick');
        h += '<div class="' + cls.join(' ') + '" style="--r:' + r + ';--c:' + c + '">';
        h += n === 0 ? '<b>' + (opts.mine ? 'FREE' : '★') + '</b>' : '<b>' + n + '</b>';
        if (opts.frozen === n) h += '<i class="ice"></i><em class="ice-n">2</em>';
        h += '</div>';
      });
    });
    if (opts.lineGlow) h += '<div class="line-glow"></div>';
    h += '</div></div>';
    return h;
  }

  const recent = DRAWN.slice(-6, -1).reverse();
  const deco = window.MOCK_DECO || {};

  const offers = [
    { k: 'joker', n: 'Joker', p: 5, d: 'Markiere ein beliebiges Feld', sel: true },
    { k: 'freeze', n: 'Freeze', p: 3, d: 'Gegnerfeld 3 Ziehungen auf Eis' },
    { k: 'pig', n: 'Sparschwein', p: 2, d: '3 Treffer: je +1 Coin' },
  ];

  const shop =
    '<aside class="shop" aria-label="Upgrade-Shop">' +
    '<div class="shop-grip"></div>' +
    '<div class="shop-hdr"><span class="shop-title">UPGRADE-SHOP</span>' +
    '<span class="shop-timer"><span class="t-num">8</span><span class="t-unit">s</span></span>' +
    '<span class="shop-coins">' + ICON.coin + '6</span></div>' +
    '<div class="shop-bar"><span style="width:66%"></span></div>' +
    '<div class="offers">' +
    offers.map((o) =>
      '<button class="offer' + (o.sel ? ' sel' : '') + '"><span class="o-ic">' + ICON[o.k] + '</span>' +
      '<span class="o-name">' + o.n + '</span><span class="o-desc">' + o.d + '</span>' +
      '<span class="o-price">' + ICON.coin + o.p + '</span></button>').join('') +
    '</div>' +
    '<div class="shop-foot"><span class="target-hint">' + ICON.target + ' Ziel: <strong>42</strong> (Reihe 2)</span>' +
    '<button class="buy">Joker kaufen · 5</button></div>' +
    '<p class="shop-note">Käufe bleiben verdeckt bis zum Ende der Shopphase.</p>' +
    '</aside>';

  const html =
    '<div class="app">' +
    (deco.bg || '') +
    '<header class="hdr">' +
    '<h1 class="brand"><span>BINGO</span><span>BEEF</span></h1>' +
    '<div class="draw">' +
    '<div class="ball" data-l="' + letter(73) + '"><span class="ball-l">' + letter(73) + '</span><span class="ball-n">73</span></div>' +
    '<div class="draw-meta"><div class="countdown"><svg viewBox="0 0 36 36"><circle class="cd-bg" cx="18" cy="18" r="15.5"/><circle class="cd-fg" cx="18" cy="18" r="15.5" pathLength="100" stroke-dasharray="70 100"/></svg><span>4</span></div>' +
    '<div class="draw-count">Ziehung <b>19</b>/75</div></div>' +
    '<div class="history">' + recent.map((n) => '<span class="hb" data-l="' + letter(n) + '">' + n + '</span>').join('') + '</div>' +
    '</div>' +
    '<button class="mute" aria-label="Ton aus">' + ICON.sound + '</button>' +
    '</header>' +
    '<div class="score">' +
    '<div class="pl me"><span class="pl-name">DU</span><span class="pl-coins">' + ICON.coin + '6</span><span class="pl-lines"><i class="on"></i><i></i></span><span class="pl-badge shield">' + ICON.shield + '<span class="bt">Schild</span></span></div>' +
    '<div class="vs">VS</div>' +
    '<div class="pl opp"><span class="pl-name">JONAS</span><span class="pl-coins">' + ICON.coin + '4</span><span class="pl-lines"><i></i><i></i></span><span class="pl-badge danger">1 fehlt!</span></div>' +
    '</div>' +
    '<main class="board">' +
    '<section class="mine">' +
    '<div class="sec-hdr"><span class="sec-title">DEINE KARTE</span><span class="bounty-tag">' + ICON.coin + '+3 Kopfgeld · Reihe 2 · noch 1 Ziehung</span></div>' +
    card(MY, {
      cls: 'big', mine: true, letters: true, lineGlow: true,
      done: (r) => r === 0, near: (r) => r === 1, bounty: (r) => r === 1,
    }) +
    '</section>' +
    '<section class="theirs">' +
    '<div class="sec-hdr"><span class="sec-title">JONAS</span><span class="opp-info"><span class="danger-txt">Reihe 2 · 1 fehlt</span><span class="freeze-txt">' + ICON.freeze + '64 · 2</span></span></div>' +
    card(OPP, { cls: 'mini', frozen: 64, near: (r) => r === 1 }) +
    '</section>' +
    shop +
    '</main>' +
    '<nav class="dock">' +
    '<button class="dock-shop">' + ICON.coin + '<span>Shop</span><small>' + (shopOpen ? 'offen · 8s' : 'nach Ziehung 20') + '</small></button>' +
    '<div class="dock-bounty"><b>Kopfgeld</b><span class="pips"><i class="u"></i><i class="u"></i><i class="u"></i><i class="u"></i><i></i></span></div>' +
    '<button class="dock-mute" aria-label="Ton aus">' + ICON.sound + '</button>' +
    '</nav>' +
    (deco.fg || '') +
    '</div>';

  document.getElementById('app').innerHTML = html;
})();
