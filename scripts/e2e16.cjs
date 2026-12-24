const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + process.cwd() + '/dist/index.html';
  for (const [pz, tab] of [['pyram','L3E'],['pyram','L4E'],['skewb','Góc lớp trên'],['skewb','Tâm']]) {
    await p.goto(url + '#lib'); await p.waitForTimeout(400);
    await p.selectOption('.puzzle-sel', pz); await p.waitForTimeout(600);
    await p.click(`.tab:has-text("${tab}")`); await p.waitForTimeout(500);
    const n = tab.replace(/\W/g,'');
    await p.screenshot({ path: `shots/lib-${pz}-${n}.png` });
    await p.click('.card >> nth=0'); await p.waitForTimeout(1200);
    await p.screenshot({ path: `shots/case-${pz}-${n}-a.png` });
    await p.click('button:has-text("Chạy")'); await p.waitForTimeout(9000);
    await p.screenshot({ path: `shots/case-${pz}-${n}-b.png` });
    await p.keyboard.press('Escape');
  }
  for (const pz of ['pyram','skewb']) {
    await p.goto(url + '#lib'); await p.waitForTimeout(400);
    await p.selectOption('.puzzle-sel', pz); await p.waitForTimeout(500);
    await p.click('nav >> text=Nhận diện'); await p.waitForTimeout(800);
    await p.screenshot({ path: `shots/recog-${pz}.png` });
    await p.click('nav >> text=Luyện công thức'); await p.waitForTimeout(1500);
    await p.screenshot({ path: `shots/train-${pz}.png` });
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
