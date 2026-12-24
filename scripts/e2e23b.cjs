// Quét bằng ảnh: tự tìm cube (vị trí/cỡ ngẫu nhiên, nền lộn xộn), mặt U chụp lệch 90° phải được tự xoay lại
const { chromium } = require('playwright');
(async () => {
  const D = process.env.FACES;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#scan'); await p.waitForTimeout(600);
  for (const f of ['F', 'R', 'B', 'L', 'U', 'D']) {
    await p.setInputFiles('.scan-cam input[type=file]', D + '/' + f + (process.env.EXT || '.png'));
    await p.waitForSelector('canvas.align');
    console.log(f, await p.textContent('.scan-cam .small'));
    if (f === 'F') await p.screenshot({ path: 'shots/scan-align.png' });
    await p.click('button:has-text("Dùng ảnh này")'); await p.waitForTimeout(200);
  }
  console.log(await p.textContent('.scan-msg'));
  await p.click('button:has-text("Phân tích")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 20000 });
  console.log((await p.textContent('.scan-result')).slice(0, 300));
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/scan-a.png', fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.locator('.scan-step >> nth=3').click();
  await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(1200);
  await p.screenshot({ path: 'shots/scan-phone.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
