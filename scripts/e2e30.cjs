const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#timer'); await p.waitForTimeout(1500);
  const scr = (await p.textContent('.scramble')).trim();
  await p.locator('.net-box').screenshot({ path: 'shots/net-timer.png' });
  await p.click('button:has-text("Giải scramble này")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 30000 });
  console.log(scr, '|', await p.inputValue('.scan-scr input[type=text]'));
  await p.locator('.scan-net').screenshot({ path: 'shots/net-scan.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
