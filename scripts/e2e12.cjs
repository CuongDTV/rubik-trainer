const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 900, height: 600 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#timer'); await p.waitForTimeout(800);
  for (const id of ['pyram', 'skewb']) { await p.selectOption('.puzzle-sel', id); await p.waitForTimeout(800); await p.screenshot({ path: `shots/timer-${id}.png`, clip: { x: 0, y: 50, width: 900, height: 280 } }); }
  // net đã giải
  const html = await p.evaluate(() => 1);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
