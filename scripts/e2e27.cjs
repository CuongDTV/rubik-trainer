// Quét nhanh: chọn 6 ảnh một lần (xáo thứ tự) → app tự nhận mặt theo màu tâm; rồi chụp từng ảnh → tự nhận, không cần bấm xác nhận
const { chromium } = require('playwright');
(async () => {
  const D = process.env.FACES, EXT = process.env.EXT || '.jpg';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/dist/index.html#scan'); await p.waitForTimeout(600);
  const shuffled = ['D', 'L', 'F', 'U', 'B', 'R'].map(f => D + '/' + f + EXT);
  await p.setInputFiles('.scan-cam input[multiple]', shuffled);
  await p.waitForFunction(() => /Đã tự nhận/.test(document.querySelector('.scan-msg')?.textContent || ''), null, { timeout: 20000 });
  console.log('batch:', await p.textContent('.scan-msg'));
  await p.click('button:has-text("Phân tích")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 20000 });
  console.log((await p.textContent('.scan-result')).slice(0, 200));
  // từng ảnh
  await p.click('button:has-text("Làm lại")'); await p.waitForTimeout(200);
  for (const f of ['F', 'R', 'B', 'L', 'U', 'D']) {
    await p.setInputFiles('.scan-cam input[capture]', D + '/' + f + EXT);
    await p.waitForFunction((n) => (document.querySelector('.scan-msg')?.textContent || '').includes(n), f === 'D' ? 'đủ 6' : 'Đã quét', { timeout: 10000 });
    console.log(f, '->', await p.textContent('.scan-cam .row.small'));
  }
  await p.click('button:has-text("Phân tích")');
  await p.waitForSelector('.scan-step, .scan-result .bad', { timeout: 20000 });
  console.log((await p.textContent('.scan-result')).slice(0, 200));
  await p.screenshot({ path: 'shots/scan-quick.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
