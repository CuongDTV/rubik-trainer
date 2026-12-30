// Setup F2L hiện trên thẻ và trong cửa sổ ca; các bước khác chưa có (máy tính + điện thoại)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  await Promise.all([['desktop', { width: 1100, height: 900 }], ['phone', { width: 390, height: 844 }]].map(async ([name, vp]) => {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/dist/index.html#lib');
    await p.click('.tab:has-text("F2L")');
    const n = await p.locator('.card-setup').count();
    if (n !== 41) errs.push(`${name}: ${n} thẻ có setup`);
    await p.locator('.card').first().scrollIntoViewIfNeeded();
    await p.screenshot({ path: `shots/setup-${name}-lib.png` });
    await p.locator('.card', { hasText: 'F2L 9' }).first().click();
    const t = (await p.innerText('.setup-box')).replace(/\s+/g, ' ');
    console.log(name, t);
    if (!t.includes("F' U F U' R U R' U")) errs.push(name + ' setup F2L 9 sai');
    await p.locator('.setup-box').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/setup-${name}-case.png` });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(name + ' tràn ngang');
    await p.goto('file://' + process.cwd() + '/dist/index.html?2#lib');
    await p.click('.tab:has-text("OLL")');
    if (await p.locator('.card-setup').count()) errs.push(name + ' OLL có setup');
  }));
  await b.close();
  console.log(errs.length ? errs : 'no errors');
  if (errs.length) process.exit(1);
})();
