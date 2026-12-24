const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#lib'); await p.waitForTimeout(400);
  await p.click('nav >> text=Nhận diện'); await p.waitForTimeout(600);
  await p.click('.tab:has-text("Đoán PLL từ OLL")'); await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/predict-a.png' });
  await p.click('.ans[data-id="T"]'); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/predict-b.png' });
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.click('.tab:has-text("Nhận diện PLL")'); await p.waitForTimeout(500);
  console.log(await p.locator('.tab.active').first().innerText());
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
