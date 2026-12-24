const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("CMLL")'); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/lib-cmll.png' });
  await p.click('.card >> nth=4'); await p.waitForTimeout(1200);
  await p.screenshot({ path: 'shots/case-cmll.png' });
  await p.keyboard.press('Escape'); await p.goto(url + '#recog'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("CMLL")'); await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/recog-cmll.png' });
  await p.goto(url + '#train'); await p.waitForTimeout(3000);
  await p.click('.tab:has-text("CMLL")'); await p.waitForTimeout(4000);
  await p.screenshot({ path: 'shots/train-cmll.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
