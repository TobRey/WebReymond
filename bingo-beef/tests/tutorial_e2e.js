// E2E Tutorial: iPhone-Session folgt Kalles Anweisungen, danach freies Spiel gegen den Bot bis zum Ende.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8080/projekte/spiele/bingo-beef/';
const OUT = process.env.OUT || __dirname + '/out';
const DEV = process.env.DEV || 'iPhone 13';
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const results = [];
const check = (n, ok, info = '') => { results.push({ n, ok: !!ok }); log(ok ? 'PASS' : 'FAIL', n, info); };
let CDP = null;
const V = async (p) => {
  const r = await Promise.race([p.evaluate(() => window.__bbView && window.__bbView()), new Promise((res) => setTimeout(() => res('__HANG__'), 8000))]);
  if (r === '__HANG__') {
    console.log('HANG erkannt – hole Stack');
    if (CDP) { await CDP.send('Debugger.enable'); CDP.on('Debugger.paused', (e) => { console.log('STACK:', e.callFrames.slice(0, 8).map((f) => f.functionName + ':' + (f.location.lineNumber + 1)).join(' <- ')); process.exit(3); }); await CDP.send('Debugger.pause'); await sleep(3000); }
    process.exit(3);
  }
  return r;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...(devices[DEV] || { viewport: { width: 1440, height: 900 } }) });
  const p = await ctx.newPage();
  CDP = await ctx.newCDPSession(p);
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const tag = DEV.replace(/\W+/g, '-').toLowerCase();
  let shotN = 0;
  const shot = async (n) => p.screenshot({ path: `${OUT}/T-${tag}-${String(++shotN).padStart(2, '0')}-${n}.png` });
  const bubble = () => p.locator('.coach-box .txt').innerText({ timeout: 8000 }).catch(() => '');
  const waitBubble = async (re, t = 15000) => { const s = Date.now(); while (Date.now() - s < t) { const b = await bubble(); if (re.test(b)) return b; await sleep(150); } throw new Error('Bubble nicht erschienen: ' + re + ' / aktuell: ' + (await bubble())); };

  await p.goto(BASE);
  await shot('home');
  check('Tutorial-Knopf auf der Startseite', await p.isVisible('[data-act=tutorial]'));
  await p.fill('#nm', 'Tobi');
  await p.click('[data-act=tutorial]');
  await p.waitForSelector('#g');
  await waitBubble(/Kalle/); await sleep(500); await shot('intro');
  const v = await V(p);
  check('Tutorial-Raum mit Bot, Spieler beginnt', v.tutorial && v.players[1].bot && v.turn === 'me' && v.tut);
  const { a, x, d } = v.tut;
  await p.click('[data-act=coachnext]');
  for (const re of [/deine Karte/, /Karte von/, /4 Kugeln/, /Schilder/]) { await waitBubble(re); await sleep(300); await shot(re.source.replace(/\W/g, '')); await p.click('[data-act=coachnext]'); }
  await waitBubble(new RegExp(`Tippe die Kugel ${a}`)); await shot('tippe-a');
  await p.locator(`.mball[data-n="${a}"]`).click({ force: true });
  await waitBubble(/setzen/); await sleep(300); await shot('setzen');
  await p.locator('#dock [data-act=take][data-use=set]').click({ force: true });
  await waitBubble(/zweimal dran/); await shot('bot-zieht');
  check('Bot zieht zweimal (Pacing)', true);
  await waitBubble(new RegExp(`liegen lassen`), 20000); await sleep(300); await shot('schnappen');
  await p.locator(`.mball[data-n="${x}"]`).click({ force: true });
  await waitBubble(/als Chip/); await shot('als-chip');
  await p.locator('#dock [data-act=take][data-use=chip]').click({ force: true });
  await waitBubble(/Geschnappt/); await sleep(500); await shot('geschnappt');
  const v2 = await V(p);
  check('Geschnappte Zahl beim Bot tot, Chip I erhalten', !v2.alive.includes(x) && v2.me.chips.join() === 'I');
  await p.click('[data-act=coachnext]');
  await waitBubble(/verdeckt eine Aktion/); await shot('aktionen');
  await p.click('[data-act=coachnext]');
  await waitBubble(/Eis/); await shot('eis');
  await p.locator('#actsheet .act[data-t="eis"]').click({ force: true });
  await waitBubble(new RegExp(`Friere die <?b?>?${d}|Friere die ${d}`)); await sleep(300); await shot('eis-ziel');
  await p.locator(`#card-opp .cell[data-i="${v2.opp.card.indexOf(d)}"]`).click({ force: true });
  await waitBubble(/Eis spielen/); await shot('eis-spielen');
  await p.locator('#actsheet [data-act=confirmact]').click({ force: true });
  await waitBubble(/Aufgedeckt|gleichzeitig/, 20000);
  await waitBubble(/Aufgedeckt! Das Eis sitzt/, 20000); await sleep(400); await shot('aufgedeckt');
  const v3 = await V(p);
  check('Eis beim Bot aktiv, Runde 2', v3.round === 2 && Object.keys(v3.opp.frozen).length === 1);
  await p.click('[data-act=coachnext]');
  await waitBubble(/Neue Runde/, 15000); await shot('neue-runde');
  await waitBubble(/TIPP/, 20000); await sleep(400); await shot('tipp');
  await p.click('[data-act=coachnext]');
  await waitBubble(/Viereck/); await sleep(300); await shot('chips-viereck');
  check('Chips im Kartenkopf sichtbar', await p.isVisible('#cr-me'));
  await p.click('[data-act=coachnext]');
  await waitBubble(/frei weiter/); await shot('frei');
  await p.click('[data-act=coachnext]');
  // Freies Spiel: Tipps folgen, Hinweise bestätigen, passen
  let hints = 0, sawFinal = false;
  for (let i = 0; i < 600; i++) {
    const vv = await V(p);
    if (await p.isVisible('[data-act=coachok]')) {
      hints++; await shot('hinweis-' + hints);
      if (vv.phase === 'over') break;
      await p.click('[data-act=coachok]'); continue;
    }
    if (vv.phase === 'over') { await sleep(800); continue; }
    try {
      if (vv.phase === 'draft' && vv.turn === 'me') {
        const tip = p.locator('.mball:has(.tip)');
        await ((!process.env.LOSE && (await tip.count())) ? tip.first() : p.locator('.mball:not([disabled])').first()).click({ force: true, timeout: 3000 });
        await p.locator('#dock [data-act=take]')[process.env.LOSE ? 'last' : 'first']().click({ force: true, timeout: 3000 });
      } else if (vv.phase === 'action' && !vv.myAction) {
        await p.locator('#actsheet [data-act=pass]').click({ force: true, timeout: 3000 });
      } else if (vv.phase === 'final' && vv.final.turn === 'me') {
        sawFinal = true;
        if (vv.final.stage === 'pick') await p.locator('[data-act=finalskip]').click({ force: true, timeout: 3000 });
        else await p.locator('#actsheet [data-act=pass]').click({ force: true, timeout: 3000 });
      } else { if (vv.phase === 'final') sawFinal = true; await sleep(300); }
    } catch { await sleep(300); }
  }
  const vo = await V(p);
  await sleep(1200); await shot('ende');
  check('Tutorial-Partie endet mit Kalle-Abschluss', vo.phase === 'over' && /Stark|gewonnen|Unentschieden|Tricks/.test(await bubble()), JSON.stringify(vo.result));
  check('Kalle gab Hinweise im freien Spiel', hints >= 2, hints + ' Hinweise');
  await p.click('[data-act=coachok]');
  await p.click('.over [data-act=rematch]');
  await p.waitForFunction(() => window.__bbView().matchNo === 2, null, { timeout: 8000 });
  check('Nochmal gegen Rudi startet sofort', (await V(p)).phase === 'draft');
  // Reload mitten im Tutorial setzt fort
  await p.reload(); await p.waitForSelector('#g'); await sleep(1000);
  check('Reload: Partie läuft weiter', (await V(p)).matchNo === 2);
  check('Keine JS-Fehler', errs.length === 0, errs.join(' | '));
  await browser.close();
  const bad = results.filter((r) => !r.ok);
  log(`${results.length - bad.length}/${results.length} bestanden`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(2); });
