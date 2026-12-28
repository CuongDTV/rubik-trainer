// Tra F2L theo vị trí: chạm trên hình, đổi ô, viên kẹt ô khác, chạy 3D (máy tính + điện thoại)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [name, vp] of [['desktop', { width: 1100, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/dist/index.html#lib');
    await p.click('.tab:has-text("F2L")');
    await p.click('.ff-open');
    await p.waitForTimeout(600);
    const show = async (t) => console.log(name, t, '|', (await p.innerText('.ff-result')).replace(/\s+/g, ' ').slice(0, 260));
    await show('mặc định');
    await p.screenshot({ path: `shots/finder-${name}.png` });
    await p.click('.ff-map rect[data-i="6"]'); // góc trước-trái, trắng lên trên
    await p.click('.ff-map rect[data-i="5"]'); // cạnh bên phải
    await show('chạm góc UFL + cạnh UR');
    await p.click('.chip:has-text("sau-trái")');
    await show('ô sau-trái');
    await p.click('.ff-slot:has-text("trước-phải") button:has-text("Góc")');
    await p.click('.ff-slot:has-text("trước-trái") button:has-text("Cạnh")');
    await show('kẹt 2 ô khác');
    await p.locator('.alg-row .btn.icon').first().click();
    await p.waitForSelector('button:has-text("Chạy lại")', { timeout: 60000 });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/finder-${name}-end.png` });
    // cặp thứ hai
    await p.click('.ff-map rect[data-i="8"]'); await p.click('.ff-map rect[data-i="5"]');
    await p.click('.chip:has-text("trước-phải")');
    await p.click('.ff-add');
    await p.click('.ff-map rect[data-i="8"]'); // chỗ cặp 1 đang chiếm: không đổi gì
    await p.click('.ff-map rect[data-i="0"]'); await p.click('.ff-map rect[data-i="7"]');
    console.log(name, 'hai cặp', (await p.$$eval('.ff-way', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')))).join('\n   '));
    await p.screenshot({ path: `shots/finder2-${name}.png` });
    await p.locator('.ff-way').first().scrollIntoViewIfNeeded();
    await p.screenshot({ path: `shots/finder2-${name}-b.png` });
    await p.locator('.ff-way .btn.icon').first().click();
    await p.waitForSelector('button:has-text("Chạy lại")', { timeout: 60000 });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/finder2-${name}-end.png` });
    await p.click('button:has-text("Mở ca này")');
    await p.waitForTimeout(400);
    console.log(name, 'mở ca:', await p.innerText('.case-view h2'));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(name + ' tràn ngang');
    await p.close();
  }
  await b.close();
  console.log(errs.length ? errs : 'no errors');
  if (errs.length) process.exit(1);
})();
