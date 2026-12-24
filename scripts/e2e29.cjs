// Dán scramble → lời giải; Timer → nút "Giải scramble này" mở tab Quét
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#scan'); await p.waitForTimeout(600);
  await p.fill('.scan-scr input[type=text]', "D2 R2 B2 U' F2 D' R2 U' L2 D2 F2 R' D' L' B' F2 L' U2 F' R2");
  await p.click('button:has-text("Giải scramble này")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 30000 });
  console.log(await p.textContent('.res-head'));
  console.log((await p.$$eval('.scan-step', els => els.map(e => e.innerText.replace(/\s+/g, ' ')))).join('\n'));
  await p.screenshot({ path: 'shots/scr-a.png', fullPage: true });
  await p.goto('file://' + process.cwd() + '/dist/index.html#timer'); await p.waitForTimeout(1500);
  const scr = await p.textContent('.scramble');
  await p.click('button:has-text("Giải scramble này")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 30000 });
  console.log('timer scr', scr, '\n', await p.textContent('.res-head'), '\n', await p.textContent('.scan-result .muted.small'));
  await p.fill('.scan-scr input[type=text]', 'R U Q');
  await p.click('button:has-text("Giải scramble này")'); await p.waitForTimeout(300);
  console.log('bad input:', await p.textContent('.scan-msg'));
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
