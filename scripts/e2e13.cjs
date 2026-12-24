const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(500);
  await p.selectOption('.puzzle-sel', 'minx'); await p.waitForTimeout(800);
  await p.click('.tab:has-text("Định hướng góc")'); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/lib-minx-co.png' });
  await p.click('.tab:has-text("Hoán vị góc")'); await p.waitForTimeout(500);
  await p.click('.card >> nth=8'); await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/case-minx.png' });
  await p.keyboard.press('Escape');
  await p.goto(url + '#train'); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/train-minx.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
