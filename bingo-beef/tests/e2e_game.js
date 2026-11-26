// Fortsetzung E2E: volles Match mit zwei Sessions, Käufe, Freeze/Schild, Kopfgeld, Reload, Offline, Sieg, Revanche.
const { chromium, devices, BASE, OUT, log, check, results, tweak, sleep } = require('./e2e.js');
const fs = require('fs');
const V = (p) => p.evaluate(() => window.__bbView && window.__bbView());
const until = async (p, fn, arg, t = 60000) => p.waitForFunction(fn, arg, { timeout: t, polling: 100 });
const wPhase = (p, ph, t) => until(p, (ph) => { const v = window.__bbView(); return v && v.phase === ph; }, ph, t);
const wDrawn = (p, n, t) => until(p, (n) => { const v = window.__bbView(); return v && v.drawn && v.drawn.length >= n; }, n, t);

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  const mk = async (dev, name) => {
    const ctx = await browser.newContext({ ...dev });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    return { ctx, page };
  };
  const A = await mk(devices['iPhone 13'], 'A');
  const B = await mk(devices['iPad Pro 11 landscape'], 'B');
  const pa = A.page, pb = B.page;
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });

  await pa.goto(BASE); await pa.fill('#nm', 'Tobi'); await pa.click('[data-act=create]');
  await pa.waitForSelector('.roomcode'); const code = (await pa.textContent('.roomcode')).trim();
  await pb.goto(await pa.inputValue('.invite input')); await pb.fill('#nm', 'Jonas'); await pb.click('[data-act=join]');
  await pb.waitForSelector('.roomcode');
  await pa.waitForFunction(() => document.querySelectorAll('.slot.filled').length === 2);
  await Promise.all([pa.click('[data-act=ready]'), pb.click('[data-act=ready]')]);
  await pa.waitForSelector('#g'); await pb.waitForSelector('#g');
  fs.writeFileSync(OUT + '/room.txt', code);
  const tokA = await pa.evaluate((c) => localStorage.getItem('bb:t:' + c), code);
  log('Raum', code);

  // Startzustand für Tests: Coins + ein markiertes Feld bei B (Ziel für Freeze)
  tweak(code, '$s["m"]["coins"]=[20,20]; $s["m"]["marked"][1][0]=true;');

  // Gemeinsame Ziehungen
  await wDrawn(pa, 2); await wDrawn(pb, 2);
  await sleep(300);
  const [va, vb] = [await V(pa), await V(pb)];
  const n = Math.min(va.drawn.length, vb.drawn.length);
  check('Beide sehen dieselben Ziehungen', JSON.stringify(va.drawn.slice(0, n)) === JSON.stringify(vb.drawn.slice(0, n)), va.drawn.join(','));
  check('Beide haben verschiedene Karten', JSON.stringify(va.me.card) !== JSON.stringify(vb.me.card) && JSON.stringify(va.me.card) === JSON.stringify(vb.opp.card));
  check('Gleiche Serverfrist auf beiden Geräten', Math.abs(va.phaseEnds - vb.phaseEnds) < 0.001 || va.drawn.length !== vb.drawn.length);
  // Ziehabstand messen (Serverzeiten)
  await shot(pa, '10-game-phone'); await shot(pb, '11-game-ipad');

  // ---- Shop 1: gleichzeitige Käufe, Freeze gegen Schild ----
  await wPhase(pa, 'shop', 60000);
  tweak(code, '$s["m"]["offers"]=[["freeze","joker","piggy"],["shield","shuffle","comeback"]]; $s["phaseEnds"]+=8;');
  await until(pa, () => window.__bbView().shop?.offers?.includes('freeze'));
  await until(pb, () => window.__bbView().shop?.offers?.includes('shield'));
  await sleep(400);
  await shot(pa, '12-shop-phone');
  await pa.click('[data-act=offer][data-item=freeze]');
  await sleep(250);
  check('Freeze-Zielwahl vergrössert Gegnerkarte (Handy)', await pa.evaluate(() => document.getElementById('g').classList.contains('aim-opp')));
  await shot(pa, '13-freeze-aim-phone');
  await pa.click('#card-opp .cell[data-i="0"]', { force: true });
  await pb.click('[data-act=offer][data-item=shield]');
  await Promise.all([pa.click('[data-act=buy]'), pb.click('[data-act=buy]')]);
  await sleep(300);
  const va1 = await V(pa), vb1 = await V(pb);
  check('Kauf A gespeichert (verdeckt)', va1.shop && va1.shop.bought && va1.shop.bought.item === 'freeze');
  check('A sieht Kauf von B nicht (Coins B unverändert, kein Kaufhinweis)', va1.opp.coins === vb1.me.coins + 2 && !JSON.stringify(va1.shop).includes('shield'), `opp=${va1.opp.coins} B-eigen=${vb1.me.coins}`);
  // Doppelkauf über API
  const dbl = await pa.evaluate(async ([c, t]) => (await (await fetch('api.php?a=buy', { method: 'POST', body: JSON.stringify({ code: c, token: t, item: 'joker', target: 1 }) })).json()).actionError, [code, tokA]);
  check('Zweiter Kauf in derselben Shopphase abgelehnt', !!dbl, dbl);
  const dbl2 = await pa.evaluate(async ([c, t]) => (await (await fetch('api.php?a=buy', { method: 'POST', body: JSON.stringify({ code: c, token: t, item: 'freeze', target: 0 }) })).json()), [code, tokA]);
  check('Wiederholte Kaufanfrage (Retry) ist idempotent', !dbl2.actionError && dbl2.me.coins === va1.me.coins);
  await shot(pb, '14-shop-bought-ipad');

  await wPhase(pa, 'reveal', 30000);
  await sleep(900);
  await shot(pa, '15-reveal-shieldblock-phone'); await shot(pb, '16-reveal-shieldblock-ipad');
  const va2 = await V(pa), vb2 = await V(pb);
  check('Schild blockt Freeze (kein Eis bei B)', Object.keys(vb2.me.frozen).length === 0 && vb2.me.shields === 0);
  check('Freeze trotzdem bezahlt, Schild bezahlt', va2.me.coins <= 17 + va2.drawn.length && vb2.me.coins <= 18 + vb2.drawn.length);

  // ---- Kopfgeld: A setzt, B lässt aus → Fenster endet früher ----
  await wPhase(pa, 'bounty', 20000);
  const vb3 = await V(pa);
  // Linie mit den wenigsten fehlenden Feldern
  const LINES = []; for (let r = 0; r < 5; r++) LINES.push([0, 1, 2, 3, 4].map((c) => r * 5 + c)); for (let c = 0; c < 5; c++) LINES.push([0, 1, 2, 3, 4].map((r) => r * 5 + c)); LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  let best = 0, bm = 9; LINES.forEach((l, i) => { const m = l.filter((x) => !vb3.me.marked[x]).length; if (m > 0 && m < bm) { bm = m; best = i; } });
  await sleep(300);
  await shot(pa, '17-bounty-phone');
  await pa.click(`[data-act=bline][data-l="${best}"]`);
  await sleep(200);
  await shot(pa, '18-bounty-preview-phone');
  await pa.click('[data-act=bset]');
  const tSkip = Date.now();
  await pb.click('[data-act=bskip]');
  await wPhase(pb, 'draw', 5000);
  check('Kopfgeld-Fenster endet früh, wenn beide gewählt haben', Date.now() - tSkip < 2500, (Date.now() - tSkip) + 'ms');
  const vb4 = await V(pb);
  check('Kopfgeld öffentlich sichtbar bei B', vb4.opp.bounty && vb4.opp.bounty.line === best && vb4.opp.bounty.state === 'active');
  // Linie fast fertig machen und letztes Feld als nächste Ziehung einplanen
  const miss = LINES[best].filter((x) => !vb3.me.marked[x]);
  tweak(code, `foreach ([${miss.slice(1).join(',')}] as $c) $s["m"]["marked"][0][$c]=true; nextDraw($s,0,${miss[0]});`);
  const coinsBefore = (await V(pa)).me.coins;
  await until(pa, () => window.__bbView().me.bounty?.state === 'won', null, 20000);
  await sleep(500);
  await shot(pa, '19-bounty-won-phone');
  const vaw = await V(pa);
  check('Kopfgeld erfüllt: +3 Bonus-Coins (plus Treffer-Coin)', vaw.me.coins - coinsBefore >= 4, `${coinsBefore} → ${vaw.me.coins}`);
  check('Linie zählt (1 fertige Linie)', vaw.me.lines.length === 1);

  // ---- Shop 2: B friert Feld in A's fertiger Linie ein, A kauft Joker ----
  await wPhase(pa, 'shop', 60000);
  tweak(code, '$s["m"]["offers"]=[["joker","shield","piggy"],["freeze","piggy","shuffle"]]; $s["phaseEnds"]+=8;');
  await until(pa, () => window.__bbView().shop?.offers?.includes('joker'));
  await until(pb, () => window.__bbView().shop?.offers?.includes('freeze'));
  const v5 = await V(pa);
  const lineCells = LINES[best];
  const fzCell = lineCells.find((c) => c !== 12);
  // Joker-Feld, das keine zweite Linie fertig macht
  const jok = [...Array(25).keys()].find((c) => !v5.me.marked[c] && LINES.every((l) => !l.includes(c) || l.filter((x) => !v5.me.marked[x]).length >= 2));
  await pa.click('[data-act=offer][data-item=joker]');
  await pa.click(`#card-me .cell[data-i="${jok}"]`, { force: true });
  await sleep(200);
  await shot(pa, '20-joker-target-phone');
  await pb.click('[data-act=offer][data-item=freeze]');
  await pb.click(`#card-opp .cell[data-i="${fzCell}"]`, { force: true });
  await sleep(200);
  await shot(pb, '21-freeze-target-ipad');
  await Promise.all([pa.click('[data-act=buy]'), pb.click('[data-act=buy]')]);
  await wPhase(pa, 'reveal', 30000);
  await sleep(1200);
  await shot(pa, '22-frozen-phone'); await shot(pb, '23-frozen-ipad');
  const v6 = await V(pa);
  check('Freeze trifft A (Eis, 3 Ziehungen)', v6.me.frozen[fzCell] === 3, JSON.stringify(v6.me.frozen));
  check('Eingefrorenes Feld zählt für keine Linie', v6.me.lines.length === 0);
  check('Joker markiert gewähltes Feld', v6.me.marked[jok] === true && v6.me.jokerUsed);
  const d6 = v6.drawn.length;
  await wDrawn(pa, d6 + 3, 40000);
  await sleep(300);
  const v7 = await V(pa);
  check('Freeze läuft nach 3 Ziehungen aus, Linie zählt wieder', !(String(fzCell) in v7.me.frozen) && v7.me.lines.includes(best), JSON.stringify(v7.me.frozen));

  // ---- Reload mitten im Match ----
  const before = await V(pa);
  await pa.reload(); await pa.waitForSelector('#g');
  await wDrawn(pa, before.drawn.length);
  const after = await V(pa);
  check('Reload: gleiches Match, Karten/Coins erhalten', after.matchNo === before.matchNo && JSON.stringify(after.me.card) === JSON.stringify(before.me.card) && after.drawn.slice(0, before.drawn.length).join() === before.drawn.join());
  await shot(pa, '24-after-reload-phone');

  // ---- Kurzer Verbindungsabbruch bei B ----
  const vOff = await V(pb);
  await B.ctx.setOffline(true);
  await sleep(4500);
  await shot(pb, '25-offline-ipad');
  const netShown = await pb.evaluate(() => !!document.querySelector('.net'));
  await B.ctx.setOffline(false);
  await until(pb, () => !document.querySelector('.net'), null, 15000);
  await sleep(1500);
  const vOn = await V(pb), vAa = await V(pa);
  check('Offline-Hinweis erscheint und verschwindet wieder', netShown);
  check('Nach Verbindungsabbruch: kein Neustart, gleiche Ziehungen', vOn.matchNo === vOff.matchNo && vOn.drawn.length >= vOff.drawn.length && vOn.drawn.slice(0, Math.min(vOn.drawn.length, vAa.drawn.length)).join() === vAa.drawn.slice(0, Math.min(vOn.drawn.length, vAa.drawn.length)).join());

  // ---- Sieg herbeiführen: zwei Reihen für A ----
  tweak(code, 'for ($i=15;$i<25;$i++) $s["m"]["marked"][0][$i]=true; $s["m"]["frozen"][0]=[];');
  await wPhase(pa, 'over', 30000);
  await sleep(1400);
  await shot(pa, '26-win-phone'); await shot(pb, '27-lose-ipad');
  const vw = await V(pa), vl = await V(pb);
  check('Sieg erkannt: A gewinnt, B verliert', vw.result.winner === 'me' && vl.result.winner === 'opp', JSON.stringify(vw.result));
  check('Keine doppelte Zahl im ganzen Match', new Set(vw.drawn).size === vw.drawn.length, vw.drawn.length + ' Ziehungen');

  // ---- Revanche ----
  await pa.click('[data-act=rematch]');
  await sleep(1500);
  check('Revanche startet nicht einseitig', (await V(pa)).phase === 'over');
  await until(pb, () => (document.querySelector('.over [data-rm]')?.textContent || '').includes('will'), null, 8000).catch(() => {});
  const note = await pb.textContent('.over [data-rm]');
  check('B sieht Revanche-Wunsch', note.includes('will eine Revanche'), note);
  await shot(pb, '28-rematch-request-ipad');
  await pb.click('[data-act=rematch]');
  await until(pa, () => window.__bbView().matchNo === 2, null, 10000);
  await sleep(500);
  const vr = await V(pa);
  check('Revanche setzt Karten, Coins, Ziehungen und Effekte zurück', vr.phase === 'draw' && vr.drawn.length <= 2 && vr.me.coins <= vr.drawn.length && vr.opp.coins <= vr.drawn.length && Object.keys(vr.me.frozen).length === 0 && !vr.me.bounty && vr.me.shields === 0 && !vr.me.jokerUsed && JSON.stringify(vr.me.card) !== JSON.stringify(vw.me.card), JSON.stringify({ph: vr.phase, d: vr.drawn.length, c: [vr.me.coins, vr.opp.coins], f: vr.me.frozen, b: vr.me.bounty, s: vr.me.shields, j: vr.me.jokerUsed}));
  await shot(pa, '29-rematch-start-phone');

  fs.writeFileSync(OUT + '/tokA.json', JSON.stringify({ code, tokA }));
  const realErrs = errs.filter((e) => !e.includes('ERR_INTERNET_DISCONNECTED'));
  check('Keine JS-Fehler in beiden Sessions (ausser absichtlichem Offline-Test)', realErrs.length === 0, realErrs.join(' | '));
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
  const bad = results.filter((r) => !r.ok);
  log(`${results.length - bad.length}/${results.length} bestanden`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
