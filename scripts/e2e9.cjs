const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await p.goto(url + '#train'); await p.waitForTimeout(2500);
  for (const k of ['LSE', 'SB', 'FB']) {
    await p.click(`.tab:text-is("${k}")`); await p.waitForTimeout(k === 'FB' ? 3000 : 2500);
    const t0 = Date.now();
    await p.click('button:has-text("Xem lời giải")');
    await p.waitForSelector('.sol-row', { timeout: 60000 });
    console.log(k, 'solved in', Date.now() - t0, 'ms;', await p.locator('.scramble').innerText(), '|', await p.locator('.res-head').innerText(), '|', await p.locator('.sol-row .alg').first().innerText());
    await p.click('.sol-row button'); await p.waitForTimeout(4000);
    await p.screenshot({ path: `shots/block-${k}.png` });
  }
  await p.click('.tab:text-is("OLL")'); await p.waitForTimeout(2500);
  console.log('oll scramble', await p.locator('.scramble').innerText());
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
