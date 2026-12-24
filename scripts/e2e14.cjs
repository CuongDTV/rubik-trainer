const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(500);
  await p.selectOption('.puzzle-sel', 'minx'); await p.waitForTimeout(800);
  await p.click('.tab:has-text("Định hướng góc")'); await p.waitForTimeout(500);
  await p.click('.card >> nth=0'); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/minx3d-a.png' });
  await p.click('button:has-text("Chạy")'); await p.waitForTimeout(1800);
  await p.screenshot({ path: 'shots/minx3d-b.png' });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: 'shots/minx3d-c.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
