// E2E BINGO BEEF 2: zwei unabhängige Browser-Sessions (iPhone + iPad) gegen Apache unter verschachtelter URL.
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8080/projekte/spiele/bingo-beef/';
const OUT = process.env.OUT || __dirname + '/out';
const DATA = process.env.DATA;
fs.mkdirSync(OUT, { recursive: true });
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); log(ok ? 'PASS' : 'FAIL', name, info); };
const tweak = (code, php) => execFileSync('runuser', ['-u', 'www-data', '--', 'php', __dirname + '/tweak.php', DATA, code, php]).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const V = (p) => p.evaluate(() => window.__bbView && window.__bbView());
const until = (p, fn, arg, t = 20000) => p.waitForFunction(fn, arg, { timeout: t, polling: 100 });

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  const mk = async (dev, name) => {
    const ctx = await browser.newContext({ ...dev });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_INTERNET_DISCONNECTED')) errs.push(name + ' console: ' + m.text()); });
    return { ctx, page };
  };
  const A = await mk(devices['iPhone 13'], 'A');
  const B = await mk(devices['iPad Pro 11 landscape'], 'B');
  const pa = A.page, pb = B.page;
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
  const P = { A: pa, B: pb };

  // Raum + Einladung
  await pa.goto(BASE); await shot(pa, '01-home-phone');
  await pa.fill('#nm', 'Tobi'); await pa.click('[data-act=create]');
  await pa.waitForSelector('.roomcode'); const code = (await pa.textContent('.roomcode')).trim();
  const link = await pa.inputValue('.invite input');
  check('Einladungslink enthält nur den Raumcode', link === BASE + '?r=' + code, link);
  await pb.goto(link); await pb.fill('#nm', 'Jonas'); await pb.click('[data-act=join]');
  await pb.waitForSelector('.roomcode');
  await until(pa, () => document.querySelectorAll('.slot.filled').length === 2);
  await shot(pa, '02-lobby-phone');
  await pa.click('[data-act=ready]'); await sleep(500);
  check('Kein Start mit nur einem Bereit', !(await pa.$('#g')));
  await pb.click('[data-act=ready]');
  await pa.waitForSelector('#g'); await pb.waitForSelector('#g');
  await sleep(800);
  const tokA = await pa.evaluate((c) => localStorage.getItem('bb:t:' + c), code);
  fs.writeFileSync(OUT + '/tok.json', JSON.stringify({ code, tokA }));

  let va = await V(pa), vb = await V(pb);
  check('Beide sehen dieselbe Auslage', JSON.stringify(va.market) === JSON.stringify(vb.market) && va.market.length === 4, va.market.join(','));
  check('Verschiedene Karten, Gegnerkarte korrekt gespiegelt', JSON.stringify(va.me.card) !== JSON.stringify(vb.me.card) && JSON.stringify(va.me.card) === JSON.stringify(vb.opp.card));
  check('Genau einer ist am Zug', (va.turn === 'me') !== (vb.turn === 'me'));
  await shot(pa, '03-draft-phone'); await shot(pb, '04-draft-ipad');

  // Wer ist dran? Zug ausser der Reihe per API ablehnen
  const first = va.turn === 'me' ? 'A' : 'B', second = first === 'A' ? 'B' : 'A';
  const wrong = await P[second].evaluate(async ([c, n]) => { const t = localStorage.getItem('bb:t:' + c); return (await (await fetch('api.php?a=pick', { method: 'POST', body: JSON.stringify({ code: c, token: t, n, use: 'chip' }) })).json()).actionError; }, [code, va.market[0]]);
  check('Zug ausser der Reihe wird abgelehnt', !!wrong, wrong);

  // Manueller Pick: Kugel antippen → Setzen/Chip-Auswahl
  const pf = P[first];
  const vf = await V(pf);
  await pf.click('.mball:not([disabled])');
  await sleep(300);
  await shot(pf, first === 'A' ? '05-ball-selected-phone' : '05-ball-selected-ipad');
  const btns = await pf.$$eval('#dock [data-act=take]', (b) => b.map((x) => x.dataset.use));
  check('Pick-Leiste zeigt Setzen/Chip-Wahl', btns.length >= 1, btns.join(','));
  const sel = await pf.evaluate(() => +document.querySelector('.mball.sel').dataset.n);
  const pOther = P[second];
  const sawHand = pOther.waitForFunction(() => !!document.querySelector('.grab.opp .hand'), null, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
  await pf.locator('#dock [data-act=take]').last().click();
  const handOk = await sawHand;
  await sleep(200);
  await shot(pOther, second === 'A' ? '05b-hand-phone' : '05b-hand-ipad');
  check('Gegner sieht eine Hand, die die Kugel wegnimmt', handOk);
  await sleep(600);
  const vf2 = await V(pf);
  check('Pick ausgeführt, Gegner ist dran', !vf2.market.includes(sel) && vf2.turn === 'opp', `genommen ${sel}`);
  const vs2 = await V(P[second]);
  await until(P[second], (n) => !window.__bbView().market.includes(n), sel);
  check('Gegner sieht den Pick sofort (≤1 s Polling)', true);

  // Auto-Setzen für B einschalten
  await pb.click('[data-act=autoset]');
  check('Auto-Setzen umschaltbar', await pb.evaluate(() => localStorage.getItem('bb:autoset') === '1'));

  // Generischer Spieler-Bot über die UI
  async function playTurn(p, allowAct = true) {
    const v = await V(p);
    try {
      if (v.phase === 'draft' && v.turn === 'me') {
        const tip = p.locator('.mball:has(.tip)');
        await ((await tip.count()) ? tip.first() : p.locator('.mball:not([disabled])').first()).click({ force: true, timeout: 3000 });
        await p.locator('#dock [data-act=take]').first().click({ force: true, timeout: 3000 });
        await sleep(250); return true;
      }
      if (v.phase === 'final' && v.final.turn === 'me') {
        if (v.final.stage === 'pick') await p.locator('[data-act=finalskip]').click({ force: true, timeout: 3000 });
        else await p.locator('#actsheet [data-act=pass]').click({ force: true, timeout: 3000 });
        await sleep(250); return true;
      }
      if (allowAct && v.phase === 'action' && !v.myAction) {
        await p.locator('#actsheet [data-act=pass]').click({ force: true, timeout: 3000 });
        await sleep(250); return true;
      }
    } catch { await sleep(300); return true; }
    return false;
  }
  async function runUntil(cond, maxSteps = 200, allowAct = true) {
    for (let i = 0; i < maxSteps; i++) {
      const [a, b] = [await V(pa), await V(pb)];
      if (await cond(a, b)) return true;
      const did = (await playTurn(pa, allowAct)) || (await playTurn(pb, allowAct));
      if (!did) await sleep(400);
    }
    return false;
  }

  // Bis zur ersten Aktionsphase
  await runUntil((a) => a.phase === 'action', 200, false);
  await sleep(500);
  await shot(pa, '06-action-phone'); await shot(pb, '07-action-ipad');
  va = await V(pa); vb = await V(pb);
  check('Nach 4 Picks: Aktionsphase, Auslage leer', va.phase === 'action' && va.market.length === 0);
  const totalBalls = va.alive.length + Object.keys(va.taken).length;
  check('Kugelbilanz stimmt (75)', totalBalls === 75, String(totalBalls));

  // ---- Szenario: Eis gegen Bunker, verdeckt ----
  tweak(code, '$s["m"]["chips"]=[["I","I","B","N","G"],["B","I","O","G","N"]]; $s["m"]["marked"][1][0]=true; $s["m"]["marked"][0][1]=true;');
  await sleep(1300);
  await pa.click('#actsheet [data-act=pickact][data-t=eis]');
  await sleep(250);
  check('Eis-Zielwahl vergrössert Gegnerkarte (Handy)', await pa.evaluate(() => document.getElementById('g').classList.contains('aim-opp')));
  await pa.click('#card-opp .cell[data-i="0"]', { force: true });
  await sleep(200);
  await shot(pa, '08-eis-target-phone');
  await pa.click('#actsheet [data-act=confirmact]');
  await until(pb, () => window.__bbView().oppDecided === true, null, 5000);
  vb = await V(pb);
  check('Verdeckt: B sieht nur, dass A gewählt hat', vb.oppDecided === true && !JSON.stringify({ ...vb, actions: null }).includes('"eis"') && JSON.stringify(vb.opp.chips) === JSON.stringify(["I","I","B","N","G"]));
  await shot(pb, '09-opp-decided-ipad');
  await pb.click('#actsheet [data-act=pickact][data-t=bunker]');
  await pb.click('#actsheet [data-act=confirmact]');
  await until(pa, () => document.querySelector('.reveal'), null, 5000);
  await sleep(900);
  await shot(pa, '10-reveal-bunker-phone'); await shot(pb, '11-reveal-bunker-ipad');
  va = await V(pa); vb = await V(pb);
  check('Bunker blockt Eis; beide Chips bezahlt', Object.keys(vb.me.frozen).length === 0 && va.me.chips.length === 4 && vb.me.chips.length === 4 && vb.me.bunker === true);
  check('Nächste Runde mit neuer Auslage', va.phase === 'draft' && va.round === 2 && va.market.length === 4);

  // ---- Szenario: Wegschnappen ----
  // Lege eine Zahl von B's Karte (unmarkiert) in die Auslage, A ist zuerst dran
  tweak(code, '$m=&$s["m"]; foreach($m["cards"][1] as $i=>$n){ if(!$n || $m["marked"][1][$i] || in_array($n,$m["cards"][0],true)) continue; $k=array_search($n,$m["bag"],true); $j=array_search($n,$m["market"],true); if($j!==false){ [$m["market"][0],$m["market"][$j]]=[$m["market"][$j],$m["market"][0]]; break; } if($k!==false){ array_splice($m["bag"],$k,1); $m["bag"][]=$m["market"][0]; $m["market"][0]=$n; break; } } $m["order"]=[0,1,1,0]; $m["pickIdx"]=0;');
  await sleep(1300);
  va = await V(pa);
  const snatchN = va.market[0];
  await pa.click(`.mball[data-n="${snatchN}"]`);
  await sleep(250);
  await shot(pa, '12-snatch-preview-phone');
  await pa.click('#dock [data-act=take][data-use=chip]');
  await until(pb, () => document.querySelector('.banner'), null, 5000);
  await sleep(300);
  await shot(pb, '13-snatched-ipad');
  vb = await V(pb);
  const idx = vb.me.card.indexOf(snatchN);
  check('Weggeschnappte Zahl ist für B tot (Feld ausgegraut)', idx >= 0 && !vb.alive.includes(snatchN) && await pb.evaluate((i) => document.querySelectorAll('#card-me .cell')[i].classList.contains('dead'), idx));

  // ---- Reload mitten in der Partie ----
  const before = await V(pa);
  await pa.reload(); await pa.waitForSelector('#g'); await sleep(1200);
  const after = await V(pa);
  check('Reload: gleiche Partie, gleicher Stand', after.matchNo === before.matchNo && after.round === before.round && JSON.stringify(after.me.card) === JSON.stringify(before.me.card));

  // ---- Verbindungsabbruch ----
  await B.ctx.setOffline(true); await sleep(4000);
  const net = await pb.evaluate(() => !!document.querySelector('.net'));
  await B.ctx.setOffline(false);
  await until(pb, () => !document.querySelector('.net'), null, 15000);
  check('Offline-Hinweis erscheint und verschwindet', net);

  // ---- Sack-Übersicht ----
  await pa.click('[data-act=sack]'); await sleep(400);
  await shot(pa, '14-sack-phone');
  check('Sack-Übersicht zeigt 75 Zahlen', (await pa.$$('.sack .sk')).length === 75);
  await pa.click('#sacksheet [data-act=closesheet]');

  // ---- Anstupsen ----
  va = await V(pa);
  const waiter = va.turn === 'me' ? pb : pa, mover = waiter === pa ? pb : pa;
  await waiter.waitForSelector('.status .nudge');
  await waiter.click('.status .nudge');
  await until(mover, () => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('stupst')), null, 5000);
  check('Anstupsen kommt beim Gegner an', true);

  // ---- Reaktionen: Emoji und Spruch erscheinen sofort beim Gegner ----
  await pa.click('.reactbtn');
  await pa.waitForSelector('.reactpop');
  await shot(pa, '14b-reaktionen-phone');
  const emoOk = pb.waitForFunction(() => !!document.querySelector('.emofly'), null, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
  await pa.click('.reactpop [data-k="e1"]');
  check('Emoji erscheint beim Gegner', await emoOk);
  await sleep(300); await shot(pb, '14c-emoji-ipad');
  await sleep(1400);
  const sayOk = pb.waitForFunction(() => (document.querySelector('.saybubble')?.textContent || '').includes('langsam'), null, { timeout: 4000, polling: 50 }).then(() => true).catch(() => false);
  await pa.click('.reactbtn'); await pa.click('.reactpop [data-k="t0"]');
  check('Sprechblase erscheint beim Gegner', await sayOk);
  await sleep(300); await shot(pb, '14d-spruch-ipad');

  // ---- Gratis-Bombe (Rubbellos-Jackpot) ----
  await runUntil((a) => a.phase === 'action', 60, false);
  tweak(code, '$m=&$s["m"]; $m["bombs"][0]=1; $m["chips"][0]=[]; $m["marked"][1][3]=true; $m["frozen"][1]=[]; $m["bunker"][1]=0;');
  await sleep(1300);
  await shot(pa, '14e-gratisbombe-phone');
  check('Bombe zeigt GRATIS und ist ohne Chips wählbar', await pa.isEnabled('#actsheet .act[data-t="bombe"]') && /GRATIS/.test(await pa.textContent('#actsheet .act[data-t="bombe"]')));
  await pa.click('#actsheet .act[data-t="bombe"]');
  await pa.click('#card-opp .cell[data-i="3"]', { force: true });
  await pa.click('#actsheet [data-act=confirmact]');
  await pb.locator('#actsheet [data-act=pass]').click({ force: true });
  await until(pa, () => window.__bbView().phase !== 'action', null, 6000);
  va = await V(pa);
  check('Gratis-Bombe wirkt und ist verbraucht', va.me.bombs === 0 && va.opp.marked[3] === false);

  // ---- Viereck → Rubbellos → freirubbeln ----
  await runUntil((a) => a.phase === 'draft' && a.turn === 'me', 60, true);
  // Felder 0,1,5 von A gestempelt, Zahl von Feld 6 liegt aus; A hat keine Chips
  tweak(code, '$m=&$s["m"]; foreach([0,1,5] as $c) $m["marked"][0][$c]=true; $m["marked"][0][6]=false; $m["chips"][0]=[]; $m["squares"][0]=[]; $m["tickets"][0]=0; $n=$m["cards"][0][6]; unset($m["taken"][(string)$n]); $k=array_search($n,$m["bag"],true); if($k!==false) array_splice($m["bag"],$k,1); $j=array_search($n,$m["market"],true); if($j===false){ $m["bag"][]=$m["market"][0]; $m["market"][0]=$n; }');
  await sleep(1300);
  va = await V(pa);
  const sqN = va.me.card[6];
  await pa.click(`.mball[data-n="${sqN}"]`, { force: true });
  await pa.locator('#dock [data-act=take][data-use=set]').click({ force: true });
  await until(pa, () => window.__bbView().me.tickets === 1, null, 5000);
  await sleep(400);
  await shot(pa, '15a-viereck-phone');
  check('Viereck gibt ein Rubbellos (Knopf sichtbar)', await pa.isVisible('.ticketbtn'));
  await pa.click('.ticketbtn', { force: true });
  await pa.waitForSelector('.scratch canvas');
  await sleep(400);
  await shot(pa, '15b-rubbellos-phone');
  // Mit dem Finger rubbeln (Zickzack über das Feld)
  const box = await pa.locator('.t-field canvas').boundingBox();
  // Erst nur die linke Hälfte rubbeln – das darf noch nicht reichen
  await pa.mouse.move(box.x + 5, box.y + 10); await pa.mouse.down();
  for (let row = 0; row < 6; row++) for (let i = 0; i <= 6; i++) await pa.mouse.move(box.x + (row % 2 ? (6 - i) : i) * box.width / 12, box.y + 8 + row * (box.height - 16) / 5);
  await pa.mouse.up(); await sleep(300);
  await shot(pa, '15b2-halb-gerubbelt-phone');
  check('Halb gerubbelt reicht nicht (Los bleibt zu)', !(await pa.$('.scratch [data-act=scratchclose]')));
  await pa.mouse.move(box.x + 5, box.y + 10); await pa.mouse.down();
  for (let row = 0; row < 6; row++) for (let i = 0; i <= 12; i++) {
    const x = box.x + (row % 2 ? (12 - i) : i) * box.width / 12, y = box.y + 8 + row * (box.height - 16) / 5;
    await pa.mouse.move(x, y);
  }
  await pa.mouse.up();
  await pa.waitForSelector('.scratch [data-act=scratchclose]', { timeout: 5000 });
  await sleep(700);
  await shot(pa, '15c-rubbellos-frei-phone');
  const vt = await V(pa);
  check('Freirubbeln bringt 3 Chips', vt.me.chips.length === 3 && vt.me.tickets === 0, vt.me.chips.join(''));
  await pa.click('.scratch [data-act=scratchclose]');
  check('Rubbellos geschlossen, Los verbraucht', !(await pa.$('.scratch')) && !(await pa.isVisible('.ticketbtn')));

  // ---- B-I-N-G-O-Chips gewinnen NICHT mehr ----
  await runUntil((a) => a.phase === 'draft' && a.turn === 'me', 60, true);
  tweak(code, '$m=&$s["m"]; $m["chips"][0]=["B","I","N","G"]; $o=null; foreach($m["bag"] as $k=>$n) if($n>=61){$o=$n; array_splice($m["bag"],$k,1); break;} $m["bag"][]=$m["market"][0]; $m["market"][0]=$o;');
  await sleep(1300);
  va = await V(pa);
  const oBall = va.market.find((n) => n >= 61);
  await pa.click(`.mball[data-n="${oBall}"]`, { force: true });
  await pa.locator('#dock [data-act=take][data-use=chip]').click({ force: true });
  await sleep(1200);
  va = await V(pa);
  check('B-I-N-G-O-Chips gewinnen nicht mehr', va.me.chips.join('') === 'BINGO' && va.phase !== 'over' && va.phase !== 'final', va.me.chips.join('') + ' / ' + va.phase);
  await shot(pa, '15-bingo-chips-kein-sieg-phone');

  // ---- 2 Linien: sofortiger Sieg, Gegner bekommt einen letzten Zug ----
  await runUntil((a) => a.phase === 'draft' && a.turn === 'me', 80, true);
  tweak(code, '$m=&$s["m"]; for($i=0;$i<9;$i++) $m["marked"][0][$i]=true; $m["marked"][0][9]=false; $m["frozen"][0]=[]; $n=$m["cards"][0][9]; unset($m["taken"][(string)$n]); $k=array_search($n,$m["bag"],true); if($k!==false) array_splice($m["bag"],$k,1); if(array_search($n,$m["market"],true)===false){ $m["bag"][]=$m["market"][0]; $m["market"][0]=$n; }');
  await sleep(1300);
  va = await V(pa);
  const winN = va.me.card[9];
  await pa.click(`.mball[data-n="${winN}"]`, { force: true });
  await pa.locator('#dock [data-act=take][data-use=set]').click({ force: true });
  await until(pb, () => window.__bbView().phase === 'final', null, 5000);
  await sleep(700);
  await shot(pb, '16-letzter-zug-ipad'); await shot(pa, '17-bingo-wartet-phone');
  vb = await V(pb);
  check('2 Linien sofort erkannt, Gegner hat letzten Zug', vb.phase === 'final' && vb.final.turn === 'me' && vb.final.reason === 'lines' && /Letzter Zug/.test(await pb.textContent('#status')));
  check('Sieger kann im letzten Zug nicht ziehen', !!(await pa.evaluate(async ([c, n]) => { const t = localStorage.getItem('bb:t:' + c); return (await (await fetch('api.php?a=pick', { method: 'POST', body: JSON.stringify({ code: c, token: t, n, use: 'chip' }) })).json()).actionError; }, [code, (await V(pa)).market[0] || 1])));
  if (vb.final.stage === 'pick') await pb.click('[data-act=finalskip]');
  await pb.waitForSelector('#actsheet.open [data-act=pass]');
  await shot(pb, '18-letzter-zug-aktion-ipad');
  check('Letzter Zug bietet nur Joker und Tausch', (await pb.$$eval('#actsheet .act', (x) => x.map((b) => b.dataset.t))).join() === 'joker,tausch');
  await pb.click('#actsheet [data-act=pass]');
  await until(pa, () => window.__bbView().phase === 'over', null, 6000);
  await sleep(1500);
  await shot(pa, '19-over-phone'); await shot(pb, '20-over-ipad');
  va = await V(pa); vb = await V(pb);
  check('Siegeranzeige sofort nach dem letzten Zug (2 Linien)', va.result.winner === 'me' && va.result.how === 'lines' && vb.result.winner === 'opp' && /2 Linien/.test(await pa.textContent('.over .res')));

  // ---- Revanche ----
  await pa.click('[data-act=rematch]'); await sleep(1500);
  check('Revanche startet nicht einseitig', (await V(pa)).phase === 'over');
  await until(pb, () => (document.querySelector('.over [data-rm]')?.textContent || '').includes('will'), null, 6000);
  await pb.click('[data-act=rematch]');
  await until(pa, () => window.__bbView().matchNo === 2, null, 8000);
  await sleep(800);
  va = await V(pa);
  check('Revanche: alles zurückgesetzt', va.phase === 'draft' && va.round === 1 && va.me.chips.length === 0 && va.opp.chips.length === 0 && va.me.marked.filter(Boolean).length === 1 && va.alive.length === 75 && (va.series[0] + va.series[1]) >= 1);
  await shot(pa, '17-rematch-phone');

  check('Keine JS-Fehler', errs.length === 0, errs.join(' | '));
  fs.writeFileSync(OUT + '/results.json', JSON.stringify(results, null, 1));
  await browser.close();
  const bad = results.filter((r) => !r.ok);
  log(`${results.length - bad.length}/${results.length} bestanden`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
