// Mô phỏng 2 tay: dòng ngón bấm + hình 2 tay khi phát 3D
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#scan'); await p.waitForTimeout(600);
  await p.fill('.scan-scr input[type=text]', "D2 R2 F2 R2 D L2 D F2 D2 L2 B2 L' R U R2 F L F L' B D' F2");
  await p.click('button:has-text("Giải scramble này")');
  await p.waitForSelector('.scan-step', { timeout: 30000 });
  console.log(await p.textContent('.res-head'));
  console.log((await p.$$eval('.finger-line', els => els.map(e => e.innerText.replace(/\s+/g, ' ')))).join('\n'));
  await p.locator('.scan-step >> nth=2').click(); await p.waitForTimeout(900);
  console.log(await p.textContent('.scan-hand'), '|', await p.textContent('.scan-3d-panel .muted.small'));
  await p.locator('.scan-res-grid').screenshot({ path: 'shots/hands.png' });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  await p.locator('.scan-step >> nth=1').click(); await p.waitForTimeout(700);
  await p.screenshot({ path: 'shots/hands-phone.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
