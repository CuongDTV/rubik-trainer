// Tra F2L theo vị trí: chạm trên hình, đổi ô, viên kẹt ô khác, chạy 3D (máy tính + điện thoại)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  await Promise.all([['desktop', { width: 1100, height: 900 }], ['phone', { width: 390, height: 844 }]].map(async ([name, vp]) => {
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
    await p.click('.ff-map rect[data-i="29"]'); // góc đáy trước-phải, trắng ở mặt đáy
    await p.click('.ff-map rect[data-i="21"]'); // cạnh giữa trước-trái
    await show('kẹt 2 ô khác');
    await p.locator('.alg-row .btn.icon').first().click();
    await p.waitForSelector('button:has-text("Chạy lại")', { timeout: 60000 });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/finder-${name}-end.png` });
    // đổi hướng cầm: xanh lá trước, rồi trắng trên
    await p.click('[aria-label="Mặt trước xanh lá"]');
    console.log(name, 'xanh lá trước:', await p.innerText('.slot-now'));
    await p.click('[aria-label="Mặt trên trắng"]');
    console.log(name, 'trắng trên:', await p.innerText('.slot-now'));
    await p.screenshot({ path: `shots/hold-${name}.png` });
    await p.click('[aria-label="Mặt trên vàng"]');
    await p.click('[aria-label="Mặt trước xanh dương"]');
    // chạm trên cube 3D: giữa hình là góc trên-trước-phải
    const before = await p.innerText('.slot-now');
    await p.locator('.cube3d').scrollIntoViewIfNeeded();
    const bb = await p.locator('.cube3d canvas').boundingBox();
    await p.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.36); // mặt trên: không phải tâm thì đổi vị trí
    await p.mouse.click(bb.x + bb.width * 0.53, bb.y + bb.height * 0.36);
    for (const [fx, fy] of [[0.42, 0.42], [0.58, 0.38], [0.5, 0.46], [0.56, 0.5]]) await p.mouse.click(bb.x + bb.width * fx, bb.y + bb.height * fy);
    const after = await p.innerText('.slot-now');
    if (before === after) errs.push(name + ' chạm 3D không ăn');
    console.log(name, 'chạm 3D:', after);
    // cặp thứ hai
    await p.click('.ff-map rect[data-i="8"]'); await p.click('.ff-map rect[data-i="5"]');
    await p.click('.chip:has-text("trước-phải")');
    await p.click('.ff-add');
    await p.click('.ff-map rect[data-i="8"]'); // chỗ cặp 1 đang chiếm: không đổi gì
    await p.click('.ff-map rect[data-i="0"]'); await p.click('.ff-map rect[data-i="7"]');
    console.log(name, 'hai cặp', (await p.$$eval('.ff-way', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')))).join('\n   '));
    await p.screenshot({ path: `shots/finder2-${name}.png` });
    await p.locator('.ff-way').first().scrollIntoViewIfNeeded();
    await p.locator('.ff-way').last().scrollIntoViewIfNeeded();
    await p.screenshot({ path: `shots/finder2-${name}-b.png` });
    const box = await p.locator('.ff-3d').boundingBox();
    if (box.y < -1 || box.y + box.height > vp.height) errs.push(name + ' cube 3D không cố định khi cuộn: ' + JSON.stringify(box));
    await p.locator('.ff-way .btn.icon').first().click();
    await p.waitForSelector('button:has-text("Chạy lại")', { timeout: 60000 });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `shots/finder2-${name}-end.png` });
    await p.click('button:has-text("Mở ca này")');
    await p.waitForTimeout(400);
    console.log(name, 'mở ca:', await p.innerText('.case-view h2'));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push(name + ' tràn ngang');
    await p.close();
  }));
  await b.close();
  console.log(errs.length ? errs : 'no errors');
  if (errs.length) process.exit(1);
})();
