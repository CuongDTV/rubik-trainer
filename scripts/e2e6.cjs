const { chromium } = require('playwright');
const url = 'file://' + process.cwd() + '/dist/index.html';
const store = {}; const pages = [];
const MOCK = `
window.__subs = [];
window.__dbPush = (docs) => { const snap = { metadata: { fromCache: false }, docs: Object.entries(docs).map(([id, b]) => ({ id, data: () => b })) }; window.__subs.forEach(f => f(snap)); };
const db = { collection: (p) => ({ onSnapshot: (cb) => { window.__subs.push(cb); window.__dbGet().then(d => window.__dbPush(d)); return () => {}; }, doc: (id) => ({ set: (b) => window.__dbSet(id, b) }) }) };
window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? { id: async () => 'u1' } : null };
`;
async function mk(b, init) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 800 } });
  await ctx.exposeFunction('__dbSet', async (id, body) => { store[id] = JSON.parse(JSON.stringify(body)); for (const p of pages) await p.evaluate((d) => window.__dbPush(d), store).catch(() => {}); });
  await ctx.exposeFunction('__dbGet', async () => store);
  await ctx.addInitScript(MOCK);
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  pages.push(p); return p;
}
(async () => {
  const b = await chromium.launch();
  // PC: dữ liệu cũ (solves cũ) → di chuyển + đẩy lên
  const pc = await mk(b, `if (!localStorage.getItem('rubik-trainer-v1')) localStorage.setItem('rubik-trainer-v1', JSON.stringify({version:1, solves:[{t:1,ms:20000,scramble:'R U',penalty:0},{t:2,ms:21000,scramble:'U R',penalty:0}], progress:{'oll-21':{status:'known',box:4,due:0,reps:5,lapses:0,times:[],recogN:0,recogOk:0,recogTimes:[],confusions:{}}}}))`);
  await pc.goto(url + '#timer'); await pc.waitForTimeout(3500);
  console.log('pc rows', await pc.locator('.solve-row').count(), 'sync', await pc.locator('.sync').getAttribute('class'));
  console.log('store keys', Object.keys(store));
  // Điện thoại: trống → nhận về
  const ph = await mk(b);
  await ph.goto(url + '#timer'); await ph.waitForTimeout(3500);
  console.log('phone ls', await ph.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('rubik-trainer-v1')||'{}').solvesBy)), await ph.evaluate(() => localStorage.getItem('rubik-trainer-sync')));
  await ph.reload(); await ph.waitForTimeout(1500);
  console.log('phone rows', await ph.locator('.solve-row').count());
  // các loại cube
  for (const id of ['222', '444', '555', '777', 'pyram', 'skewb', 'minx']) {
    await ph.selectOption('.puzzle-sel', id); await ph.waitForTimeout(id === '222' ? 1500 : 400);
    const scr = await ph.locator('.scramble').innerText();
    const net = await ph.locator('.net-box svg rect').count();
    console.log(id, scr.split(/\s+/).length, 'moves, net rects', net);
    if (id === '444' || id === 'minx') await ph.screenshot({ path: `shots/timer-${id}.png` });
  }
  await ph.goto(url + '#lib'); await ph.waitForTimeout(400);
  console.log('lib soon:', await ph.locator('.soon').innerText().catch(() => 'none'));
  await ph.selectOption('.puzzle-sel', '333'); await ph.waitForTimeout(500);
  console.log('lib grid tiles', await ph.locator('.case-card, .card').count());
  // sửa trên điện thoại → PC nhận
  await ph.evaluate(() => { document.querySelector('.puzzle-sel'); });
  await ph.goto(url + '#timer'); await ph.waitForTimeout(2500);
  await ph.keyboard.down('Space'); await ph.waitForTimeout(700); await ph.keyboard.up('Space'); await ph.waitForTimeout(300);
  await ph.keyboard.down('Space'); await ph.waitForTimeout(700); await ph.keyboard.up('Space'); await ph.waitForTimeout(800);
  await ph.keyboard.press('Space'); await ph.waitForTimeout(3000);
  console.log('phone rows after solve', await ph.locator('.solve-row').count(), 'store 333 len', JSON.parse(store['solves-333']?.v || '[]').length);
  const pcSolves = await pc.evaluate(() => JSON.parse(localStorage.getItem('rubik-trainer-v1')).solvesBy['333'].length);
  console.log('pc solves now', pcSolves);
  console.log('errors', pc.errs.concat(ph.errs).join('\n') || 'none');
  await b.close();
})();
