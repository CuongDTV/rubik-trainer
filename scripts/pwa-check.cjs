const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:4300/'); await p.waitForTimeout(2500);
  console.log('sw', await p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())));
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1500);
  console.log('offline title', await p.title(), (await p.textContent('nav')).slice(0, 60));
  await p.screenshot({ path: 'shots/pwa-iphone.png' });
  console.log(errs.length ? errs : 'no errors'); await b.close();
})();
