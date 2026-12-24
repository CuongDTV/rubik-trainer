// Ngón bấm ở phần học: F2L trainer (các ô), Cross trainer, cửa sổ công thức
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1300 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(400);
  await p.click('nav >> text=Luyện công thức'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("F2L")'); await p.waitForTimeout(800);
  await p.click('.slot-picker button:has-text("Cả 4 ô")'); await p.waitForTimeout(500);
  for (let i = 0; i < 4; i++) {
    await p.waitForFunction(() => !document.querySelector('.scramble.loading'), null, { timeout: 20000 });
    await p.keyboard.down('Space'); await p.waitForTimeout(600); await p.keyboard.up('Space'); await p.waitForTimeout(300);
    await p.keyboard.down('Space'); await p.keyboard.up('Space'); await p.waitForTimeout(300);
    console.log('F2L', (await p.textContent('.res-head')).trim(), '|', (await p.$$eval('.easy-alg', els => els.map(e => e.innerText.replace(/\s+/g, ' ')))).join(' / '));
    if (i === 0) await p.screenshot({ path: 'shots/learn-f2l.png' });
    await p.keyboard.press('3'); await p.waitForTimeout(300);
  }
  await p.click('.tab:has-text("Cross")'); await p.waitForTimeout(1500);
  await p.waitForFunction(() => !document.querySelector('.scramble.loading'), null, { timeout: 30000 });
  await p.click('button:has-text("Xem lời giải")');
  await p.waitForSelector('.sol-row .finger-line', { timeout: 30000 }); await p.waitForTimeout(500);
  console.log('CROSS', (await p.$$eval('.sol-row', els => els.map(e => e.innerText.replace(/\s+/g, ' ')))).join('\n'));
  await p.locator('.sol-row.cmp >> nth=0').click(); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/learn-cross.png' });
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  await p.locator('.scan-res-grid').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/learn-cross-phone.png' });
  await p.setViewportSize({ width: 1100, height: 1300 });
  await p.goto(url + '#lib'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("PLL")').catch(() => {}); await p.waitForTimeout(500);
  await p.locator('.card >> nth=0').click(); await p.waitForTimeout(800);
  console.log('CASE', (await p.$$eval('.alg-row', els => els.map(e => e.innerText.replace(/\s+/g, ' ')))).join('\n'));
  await p.screenshot({ path: 'shots/learn-case.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
