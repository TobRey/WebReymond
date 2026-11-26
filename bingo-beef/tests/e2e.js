// E2E: zwei unabhängige Browser-Sessions gegen Apache unter verschachtelter URL.
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8080/projekte/spiele/bingo-beef/';
const OUT = process.env.OUT || __dirname + '/out';
const DATA = process.env.DATA;
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log('[' + new Date().toISOString().slice(14, 23) + ']', ...a);
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); log(ok ? 'PASS' : 'FAIL', name, info); };
const tweak = (code, php) => execFileSync('runuser', ['-u', 'www-data', '--', 'php', __dirname + '/tweak.php', DATA, code, php]).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function view(page) { return page.evaluate(() => window.__bbView && window.__bbView()); }
async function waitFor(page, fn, arg, timeout = 60000) { return page.waitForFunction(fn, arg, { timeout, polling: 100 }); }
const phaseIs = (p) => (ph) => { const v = window.__bbView && window.__bbView(); return v && v.phase === ph; };

module.exports = { chromium, devices, BASE, OUT, DATA, log, check, results, tweak, sleep, view, waitFor };

if (require.main === module) (async () => {
  const browser = await chromium.launch();
  const errs = [];
  const mk = async (dev, name) => {
    const ctx = await browser.newContext({ ...dev });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text()); });
    return { ctx, page };
  };
  const A = await mk(devices['iPhone 13'], 'A');           // iPhone hoch
  const B = await mk(devices['iPad Pro 11 landscape'], 'B'); // iPad quer
  const pa = A.page, pb = B.page;
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });

  // 1) Raum erstellen
  await pa.goto(BASE);
  await shot(pa, '01-home-phone');
  await pa.fill('#nm', 'Tobi');
  await pa.click('[data-act=create]');
  await pa.waitForSelector('.roomcode');
  const code = (await pa.textContent('.roomcode')).trim();
  const link = await pa.inputValue('.invite input');
  check('Einladungslink enthält nur Raumcode, kein Token', link === BASE + '?r=' + code, link);
  check('URL von A enthält kein Token', !pa.url().includes('token') && pa.url().endsWith('?r=' + code), pa.url());
  await shot(pa, '02-lobby-phone');

  // 2) B tritt über den Link bei (anderer Browser-Kontext = anderes Gerät)
  await pb.goto(link);
  await pb.waitForSelector('[data-act=join]');
  await shot(pb, '03-join-ipad');
  await pb.fill('#nm', 'Jonas');
  await pb.click('[data-act=join]');
  await pb.waitForSelector('.roomcode');
  await pa.waitForFunction(() => document.querySelectorAll('.slot.filled').length === 2, null, { timeout: 8000 });
  check('Lobby zeigt beide Spieler', true);

  // 3) Dritter Browser kann nicht beitreten
  const C = await mk(devices['Pixel 7'], 'C');
  await C.page.goto(link);
  await C.page.waitForSelector('.panel');
  check('Raum voll für dritte Person', (await C.page.textContent('.panel')).includes('voll'));
  await C.ctx.close();

  // 4) Bereit → Start
  await pa.click('[data-act=ready]');
  await sleep(600);
  check('Startet nicht mit nur einem bereit', !(await pa.$('#g')));
  await pb.click('[data-act=ready]');
  await pa.waitForSelector('#g'); await pb.waitForSelector('#g');
  await sleep(400);
  await shot(pa, '04-start-phone');
  fs.writeFileSync(OUT + '/code.txt', code);
  log('Raum', code, 'Fehler bisher:', errs);
  await browser.close();
})();
