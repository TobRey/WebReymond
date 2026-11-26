// Layout-Screenshots BINGO BEEF 2: derselbe Spieler auf verschiedenen Geräten, Phasen per tweak.
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8080/projekte/spiele/bingo-beef/';
const OUT = process.env.OUT, DATA = process.env.DATA;
const tweak = (code, php) => execFileSync('runuser', ['-u', 'www-data', '--', 'php', __dirname + '/tweak.php', DATA, code, php]).toString().trim();
const { code, tokA } = JSON.parse(fs.readFileSync(OUT + '/tok.json'));
const DEV = { 'iphone-se': devices['iPhone SE'], 'iphone13': devices['iPhone 13'], 'iphone13-quer': devices['iPhone 13 landscape'], 'ipad-hoch': devices['iPad Mini'], 'ipad-quer': devices['iPad Pro 11 landscape'], 'desktop': { viewport: { width: 1440, height: 900 } } };
(async () => {
  const browser = await chromium.launch();
  const base = `$m=&$s["m"]; $m["chips"]=[["B","I","G","N","O"],["I","G"]]; foreach([0,1,3,6,8,17,21] as $c) $m["marked"][0][$c]=true; foreach([5,6,7,9,13,22] as $c) $m["marked"][1][$c]=true; $m["frozen"][1]=["6"=>1]; $m["bunker"][1]=$m["round"]; $m["linesDone"]=[[],[]];`;
  const states = {
    draft: base + ' $s["phase"]="draft"; $m["order"]=[0,1,1,0]; $m["pickIdx"]=0; if(count($m["market"])<4){ while(count($m["market"])<4) $m["market"][]=array_pop($m["bag"]); }',
    action: base + ' foreach($m["market"] as $x) $m["bag"][]=$x; $m["market"]=[]; $s["phase"]="action"; $m["act"]=[null,null];',
  };
  for (const [st, php] of Object.entries(states)) {
    tweak(code, php);
    for (const [name, dev] of Object.entries(DEV)) {
      const ctx = await browser.newContext({ ...dev });
      await ctx.addInitScript(([c, t]) => { localStorage.setItem('bb:t:' + c, t); localStorage.setItem('bb:mute', '1'); }, [code, tokA]);
      const p = await ctx.newPage();
      await p.goto(BASE + '?r=' + code); await p.waitForSelector('#g'); await p.waitForTimeout(900);
      if (st === 'draft') { await p.locator('.mball').first().click({ force: true }); await p.waitForTimeout(300); }
      if (st === 'action') { await p.click('[data-act=pickact][data-t=joker]'); await p.click('#card-me .cell[data-i="2"]', { force: true }); await p.waitForTimeout(300); }
      const info = await p.evaluate(() => { const c = document.querySelector('#card-me').getBoundingClientRect(); const s = document.querySelector('.sheet.open'); return { card: [Math.round(c.width), Math.round(c.bottom)], sheetTop: s ? Math.round(s.getBoundingClientRect().top) : null, vh: innerHeight, overflowX: document.documentElement.scrollWidth > innerWidth, status: Math.round(document.querySelector('#status').getBoundingClientRect().height) }; });
      console.log(st, name, JSON.stringify(info));
      await p.screenshot({ path: `${OUT}/L-${st}-${name}.png` });
      await ctx.close();
    }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
