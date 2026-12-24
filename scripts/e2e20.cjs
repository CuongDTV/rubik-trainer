const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [vw, vh, tag, hash] of [[1100, 800, 'desk', '#lib'], [390, 800, 'phone', '#timer'], [1100, 800, 'desk2', '#recog']]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/dist/index.html' + hash); await p.waitForTimeout(1500);
    await p.screenshot({ path: `shots/space-${tag}.png` });
    const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); }));
    console.log(tag, 'raf/s', fps, errs.join('\n') || 'no errors');
    await p.close();
  }
  await b.close();
})();
