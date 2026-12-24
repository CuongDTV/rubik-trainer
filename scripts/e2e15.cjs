const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  for (const pz of ['222','444','minx','333']) {
    await p.goto(url + '#lib'); await p.waitForTimeout(400);
    await p.selectOption('.puzzle-sel', pz); await p.waitForTimeout(500);
    await p.click('nav >> text=Nhận diện').catch(e=>errs.push('nav '+pz+e.message));
    await p.waitForTimeout(1000);
    await p.screenshot({ path: `shots/recog-${pz}.png` });
    const btn = p.locator('.recog-answers button, .answers button, .ans').first();
    if (await btn.count()) { await btn.click(); await p.waitForTimeout(500); await p.screenshot({ path: `shots/recog-${pz}-b.png` }); }
    else errs.push('no answer btn '+pz);
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
