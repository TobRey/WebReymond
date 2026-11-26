const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const f = process.argv[2], out = process.argv[3];
  const views = [['phone', 390, 844, ''], ['phone', 390, 844, '&shop=1'], ['pad', 1180, 820, '&shop=1']];
  let i = 0;
  for (const [fr, w, h, s] of views) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.goto('file://' + __dirname + '/' + f + '?frame=' + fr + s);
    await p.waitForTimeout(900);
    await p.screenshot({ path: out + '-' + (i++) + '.png' });
    await p.close();
  }
  await b.close();
})();
