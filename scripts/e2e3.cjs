const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  m.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await m.goto(url + '#train'); await m.waitForTimeout(5000);
  await m.screenshot({ path: 'shots/m-train2.png' });
  await m.goto(url + '#timer'); await m.waitForTimeout(3000);
  await m.screenshot({ path: 'shots/m-timer.png' });
  await m.goto(url + '#lib'); await m.waitForTimeout(500); await m.mouse.wheel(0, 800); await m.waitForTimeout(300);
  await m.screenshot({ path: 'shots/m-lib-scroll.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
