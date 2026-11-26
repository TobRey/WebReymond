// Layout-Screenshots: gleicher Spieler (Token) auf verschiedenen Geräten, eingefrorene Phasen per tweak.
const { chromium, devices, BASE, OUT, log, tweak, sleep } = require('./e2e.js');
const fs = require('fs');
const { code, tokA } = JSON.parse(fs.readFileSync(OUT + '/tokA.json'));
const DEV = {
  'iphone-se': devices['iPhone SE'],
  'iphone13': devices['iPhone 13'],
  'iphone13-quer': devices['iPhone 13 landscape'],
  'ipad-hoch': devices['iPad Mini'],
  'ipad-quer': devices['iPad Pro 11 landscape'],
  'desktop': { viewport: { width: 1440, height: 900 } },
};
const only = process.argv[2] ? process.argv[2].split(',') : null;
(async () => {
  const browser = await chromium.launch();
  // Spielzustand vorbereiten: einige Treffer, Linie, Freeze, Kopfgeld
  tweak(code, `
    $m=&$s["m"]; $m["coins"]=[9,6]; if (!$m["drawn"]) { $m["drawn"]=array_slice($m["order"],0,7); }
    foreach ([0,1,2,3,4,6,8,17,21] as $c) $m["marked"][0][$c]=true;
    foreach ([5,6,7,9,0,13,22] as $c) $m["marked"][1][$c]=true;
    $m["frozen"][1]=["6"=>2]; $m["shields"][0]=1; $m["piggy"][1]=2;
    $m["bounty"][0]=["line"=>1,"from"=>max(0,count($m["drawn"])-2),"until"=>count($m["drawn"])+3,"state"=>"active"];
    $m["linesDone"]=[[0],[]];
    $s["phase"]="draw"; $s["phaseStart"]=microtime(true); $s["phaseEnds"]=microtime(true)+900;`);
  const states = {
    draw: '$s["phase"]="draw"; $s["phaseStart"]=microtime(true)-2; $s["phaseEnds"]=microtime(true)+900;',
    shop: '$s["phase"]="shop"; $s["m"]["buy"]=[null,null]; $s["m"]["offers"]=[["joker","freeze","piggy"],["shield","shuffle","comeback"]]; $s["phaseStart"]=microtime(true)-4; $s["phaseEnds"]=microtime(true)+900;',
    bounty: '$s["phase"]="bounty"; $s["m"]["bounty"][0]=null; $s["m"]["bountyDecided"]=[false,false]; $s["phaseStart"]=microtime(true)-3; $s["phaseEnds"]=microtime(true)+900;',
  };
  for (const [st, php] of Object.entries(states)) {
    tweak(code, php);
    for (const [name, dev] of Object.entries(DEV)) {
      if (only && !only.includes(name)) continue;
      const ctx = await browser.newContext({ ...dev });
      await ctx.addInitScript(([c, t]) => { localStorage.setItem('bb:t:' + c, t); localStorage.setItem('bb:mute', '1'); }, [code, tokA]);
      const p = await ctx.newPage();
      await p.goto(BASE + '?r=' + code);
      await p.waitForSelector('#g');
      await sleep(900);
      if (st === 'shop') { await p.click('[data-act=offer][data-item=joker]'); await p.click('#card-me .cell[data-i="5"]', { force: true }); await sleep(500); }
      if (st === 'bounty') { await p.click('[data-act=bline][data-l="2"]'); await sleep(500); }
      const info = await p.evaluate(() => [getComputedStyle(document.getElementById('g')).getPropertyValue('--sheet-h'), document.querySelector('#card-me').getBoundingClientRect().bottom, (document.querySelector('.sheet.open')||{getBoundingClientRect:()=>({top:0})}).getBoundingClientRect().top, innerWidth, innerHeight, document.documentElement.scrollWidth]);
      log(st, name, JSON.stringify(info));
      await p.screenshot({ path: `${OUT}/L-${st}-${name}.png` });
      if (st === 'shop' && name === 'iphone13') {
        await p.click('[data-act=offer][data-item=freeze]'); await p.click('#card-opp .cell[data-i="5"]', { force: true }); await sleep(400);
        await p.screenshot({ path: `${OUT}/L-shop-freeze-${name}.png` });
      }
      await ctx.close();
    }
  }
  tweak(code, '$s["phaseEnds"]=microtime(true)+1;');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
