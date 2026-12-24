// tự căn trên ảnh thật (cube stickerless) do người dùng gửi
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 700, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#scan'); await p.waitForTimeout(500);
  await p.setInputFiles('.scan-cam input[type=file]', process.env.IMG);
  await p.waitForSelector('canvas.align'); await p.waitForTimeout(300);
  console.log(await p.textContent('.scan-cam .small'));
  const sw = await p.$$eval('.scan-live span', (els) => els.map((e) => e.style.background));
  console.log(sw.join(' | '));
  await p.locator('.scan-cam').screenshot({ path: 'shots/scan-real.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
