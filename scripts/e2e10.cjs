const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.goto('file://' + process.cwd() + '/dist/index.html#train'); await m.waitForTimeout(2000);
  await m.click('.tab:text-is("SB")'); await m.waitForTimeout(2500);
  await m.click('button:has-text("Xem lời giải")'); await m.waitForSelector('.sol-row');
  await m.screenshot({ path: 'shots/m-sb.png' });
  await b.close();
})();
