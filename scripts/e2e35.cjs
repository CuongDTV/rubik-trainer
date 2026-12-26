// App và máy chủ chung một địa chỉ. Trước đó: npx wrangler dev --port 8787 (kho trống)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8787/#settings');
  assert.ok(await p.evaluate(async () => (await fetch('manifest.webmanifest')).ok && (await fetch('apple-touch-icon.png')).ok));
  assert.equal(await p.evaluate(async () => (await fetch('/data?v=0')).status), 401);
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
  await c.setOffline(true); await p.reload(); await p.waitForSelector('.cloud-sync', { timeout: 5000 }); console.log('mở khi mất mạng ok');
  await c.setOffline(false); await p.fill('.cloud-in', 'http://localhost:8787'); await p.click('button:has-text("Bật đồng bộ")');
  await p.waitForSelector('button:has-text("Chép mã")', { timeout: 5000 }); console.log('đồng bộ cùng địa chỉ ok');
  await p.screenshot({ path: 'shots/home.png' });
  console.log(errs.length ? errs : 'no errors'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
