const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [vw, vh, tag] of [[1100, 1400, 'desk'], [390, 1500, 'phone']]) {
    const p = await b.newPage({ viewport: { width: vw, height: vh } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const url = 'file://' + process.cwd() + '/dist/index.html';
    await p.goto(url + '#lib'); await p.waitForTimeout(300);
    await p.evaluate(() => {
      const KEY = 'rubik-trainer-v1';
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      const solves = []; let t = Date.now() - 20 * 86400000;
      for (let i = 0; i < 180; i++) { t += 86400000 * 20 / 180; const base = 26000 - i * 40; solves.push({ t, ms: Math.round(base + (Math.random() - 0.5) * 6000), scramble: 'R U', penalty: i === 50 ? -1 : 0 }); }
      d.solvesBy = { '333': solves }; d.settings = { ...(d.settings || {}), inspection: false, puzzle: '333' };
      localStorage.setItem(KEY, JSON.stringify(d));
    });
    await p.goto(url + '#timer'); await p.reload(); await p.waitForTimeout(1500);
    await p.screenshot({ path: `shots/timer-${tag}-a.png`, fullPage: true });
    const svg = p.locator('.chart-svg').first(); const bb = await svg.boundingBox();
    await p.mouse.move(bb.x + bb.width * 0.6, bb.y + bb.height / 2); await p.waitForTimeout(200);
    await p.screenshot({ path: `shots/timer-${tag}-hover.png`, clip: { x: 0, y: bb.y - 80, width: vw, height: bb.height + 120 } });
    await p.click('.chip:has-text("Phân bố")'); await p.waitForTimeout(200);
    await p.screenshot({ path: `shots/timer-${tag}-dist.png`, clip: { x: 0, y: bb.y - 80, width: vw, height: bb.height + 120 } });
    await p.click('.chip:has-text("Theo ngày")'); await p.waitForTimeout(200);
    await p.screenshot({ path: `shots/timer-${tag}-day.png`, clip: { x: 0, y: bb.y - 80, width: vw, height: bb.height + 120 } });
    // giải siêu nhanh → kỷ lục
    await p.keyboard.down('Space'); await p.waitForTimeout(700); await p.keyboard.up('Space'); await p.waitForTimeout(400);
    await p.keyboard.down('Space'); await p.waitForTimeout(50); await p.keyboard.up('Space');
    await p.waitForTimeout(900);
    await p.screenshot({ path: `shots/timer-${tag}-pb.png` });
    console.log(tag, await p.locator('.pb-banner').count(), errs.join('\n') || 'no errors');
    await p.close();
  }
  await b.close();
})();
