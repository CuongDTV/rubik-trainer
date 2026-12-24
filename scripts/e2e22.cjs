const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1100 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#lib'); await p.waitForTimeout(400);
  await p.click('nav >> text=Luyện công thức'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("F2L")'); await p.waitForTimeout(800);
  await p.click('.slot-picker button:has-text("Cả 4 ô")'); await p.waitForTimeout(500);
  const hints = [];
  for (let i = 0; i < 6; i++) {
    await p.waitForFunction(() => !document.querySelector('.scramble.loading'), null, { timeout: 20000 });
    hints.push(await p.textContent('.scr-col .muted'));
    if (i === 0) await p.screenshot({ path: 'shots/f2l-a.png' });
    await p.keyboard.down('Space'); await p.waitForTimeout(600); await p.keyboard.up('Space'); await p.waitForTimeout(300);
    await p.keyboard.down('Space'); await p.keyboard.up('Space'); await p.waitForTimeout(300);
    if (i === 0) await p.screenshot({ path: 'shots/f2l-b.png' });
    await p.keyboard.press('3'); await p.waitForTimeout(300);
  }
  console.log(hints.map(h => h.split('·').pop()).join('\n'));
  await p.click('nav >> text=Nhận diện'); await p.waitForTimeout(500);
  await p.click('.tab:has-text("F2L")'); await p.waitForTimeout(800);
  await p.click('.answers .ans >> nth=0'); await p.waitForTimeout(400);
  await p.screenshot({ path: 'shots/f2l-recog.png', fullPage: false });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})();
