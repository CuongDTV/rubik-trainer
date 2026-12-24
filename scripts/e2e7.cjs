const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.goto('file://' + process.cwd() + '/dist/index.html#timer'); await m.waitForTimeout(800);
  await m.selectOption('.puzzle-sel', '555'); await m.waitForTimeout(600);
  await m.screenshot({ path: 'shots/m-timer-555.png' });
  await b.close();
})();
