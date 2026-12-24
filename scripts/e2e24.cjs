// camera giả của Chromium: mở camera, thấy lưới + màu trực tiếp, chụp được
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 1000 }, permissions: ['camera'] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4199/#scan'); await p.waitForTimeout(600);
  await p.click('button:has-text("Mở camera")'); await p.waitForTimeout(1500);
  console.log('live cells', await p.locator('.scan-live span').count());
  await p.screenshot({ path: 'shots/scan-cam.png' });
  await p.click('button:has-text("Chụp mặt")'); await p.waitForTimeout(300);
  console.log(await p.textContent('.scan-instr'));
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
