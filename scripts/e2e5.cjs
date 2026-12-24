const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(500);
  await p.click('.gtile:has-text("Lightning")'); await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/lib-filter.png' });
  await p.click('.tab:has-text("PLL")'); await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/lib-pll-groups.png' });
  await p.goto(url + '#train'); await p.waitForTimeout(4000);
  await p.click('.gtile >> nth=2'); await p.waitForTimeout(4000);
  await p.screenshot({ path: 'shots/train-filter.png' });
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.goto(url + '#lib'); await m.waitForTimeout(600);
  await m.screenshot({ path: 'shots/m-lib-filter.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
