// Đồng bộ hai máy qua máy chủ thật chạy tại chỗ. Trước đó: npm run build && npx wrangler dev --port 8787
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch();
  const URL = 'file://' + process.cwd() + '/dist/index.html#settings';
  const errs = [];
  const device = async (seed) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL);
    await p.evaluate((s) => localStorage.setItem('rubik-trainer-v1', JSON.stringify(s)), seed);
    await p.reload();
    return p;
  };
  const get = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('rubik-trainer-v1')));
  const sv = (t) => ({ t, ms: 20000, scramble: 'R U', penalty: 0 });
  const join = async (p, s) => { await p.fill('.cloud-in', s); await p.click('button:has-text("Bật đồng bộ")'); };
  const sync = async (p) => { await p.click('button:has-text("Đồng bộ ngay")'); await p.waitForTimeout(700); };
  // sửa dữ liệu như app làm: ghi localStorage từ "tab khác" (tab này nhận qua sự kiện storage)
  const edit = async (p, f) => { const q = await p.context().newPage(); await q.goto('file://' + process.cwd() + '/index.html'); await q.evaluate(`{const d=JSON.parse(localStorage.getItem('rubik-trainer-v1'));(${f})(d);localStorage.setItem('rubik-trainer-v1',JSON.stringify(d))}`); await q.close(); await p.waitForTimeout(200); };

  const pc = await device({ version: 1, algs: { pc1: ['R U'] }, solvesBy: { 333: [sv(1)] } });
  const ip = await device({ version: 1, algs: { ip1: ['L'] }, solvesBy: { 333: [sv(2)] } });
  await join(pc, (process.env.SYNC || 'http://localhost:8787'));
  await pc.waitForSelector('button:has-text("Chép mã")');
  const code = await pc.inputValue('.cloud-in');
  await join(ip, (process.env.SYNC || 'http://localhost:8787')); await ip.waitForSelector('.cloud-sync .bad:not(:empty)');
  console.log('máy 2 không có mã:', await ip.textContent('.cloud-sync .bad'));
  await join(ip, code); await ip.waitForSelector('button:has-text("Chép mã")');
  await sync(pc);
  for (const p of [pc, ip]) { const d = await get(p); assert.deepEqual(Object.keys(d.algs).sort(), ['ip1', 'pc1']); assert.equal(d.solvesBy[333].length, 2); }
  console.log('ghép lần đầu ok');

  // sửa trên máy tính → điện thoại nhận
  await edit(pc, (d) => { d.algs.pc1 = ["R U R'"]; }); await sync(pc); await sync(ip);
  assert.deepEqual((await get(ip)).algs.pc1, ["R U R'"]); console.log('sửa công thức ok');

  // cùng thêm khi mất mạng rồi có lại
  await ip.context().setOffline(true);
  await edit(ip, (d) => { d.solvesBy[333].push({ t: 10, ms: 1, scramble: '', penalty: 0 }); }); await sync(ip);
  console.log('mất mạng:', await ip.textContent('.cloud-sync p.bad'));
  await edit(pc, (d) => { d.solvesBy[333].splice(0, 1); d.solvesBy[333].push({ t: 11, ms: 1, scramble: '', penalty: 0 }); }); await sync(pc);
  await ip.context().setOffline(false); await ip.waitForTimeout(1500); await sync(ip); await sync(pc);
  for (const p of [pc, ip]) assert.deepEqual((await get(p)).solvesBy[333].map((s) => s.t), [2, 10, 11]);
  console.log('mất mạng + xoá ok');

  // máy chủ đã nhận nhưng mất phản hồi: không cộng trùng
  await edit(ip, (d) => { d.progress.ip1 = { status: 'learning', box: 1, due: 1, reps: 3, lapses: 0, times: [5], recogN: 0, recogOk: 0, recogTimes: [], confusions: {} }; });
  await ip.route('**/data*', async (r) => { if (r.request().method() === 'PUT') { await r.fetch(); await r.abort(); } else await r.continue(); });
  await sync(ip); await ip.unroute('**/data*');
  await edit(ip, (d) => { d.progress.ip1.reps = 4; d.progress.ip1.times = [5, 6]; });
  await ip.reload(); await ip.waitForSelector('button:has-text("Chép mã")', { timeout: 3000 }); await ip.waitForTimeout(1500); await sync(pc);
  for (const p of [pc, ip]) { const g = (await get(p)).progress.ip1; assert.deepEqual([g.reps, g.times], [4, [5, 6]]); }
  console.log('mất phản hồi ok');

  await ip.evaluate(() => document.querySelector('.cloud-sync').scrollIntoView());
  await ip.screenshot({ path: 'shots/sync.png' });
  console.log(errs.length ? errs : 'no errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
