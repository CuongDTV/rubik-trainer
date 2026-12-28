// Tra F2L theo vị trí.
// 1) Một cặp: mọi vị trí góc × cạnh × 4 ô phải ra công thức ghép đúng cặp, giữ cross và các ô đã giải.
// 2) Hai cặp (mẫu ngẫu nhiên cố định): dự báo chỗ của cặp 2 khớp mô phỏng, làm liền hai công thức thì xong cả hai.
import { lookupF2L, planPairs, sceneOf, slotAt, trackedStickers, cornerSpots, edgeSpots, samePiece, Pair } from '../src/f2lLookup';
import { applyAlg, normalize, State } from '../src/cube/model';
import { crossDone, slotDone, countMoves, SLOTS } from '../src/analyze';

const ALL = Object.keys(SLOTS);
let bad = 0;
const fail = (...a: unknown[]) => { if (bad++ < 10) console.log('LỖI', ...a); };
const okState = (s: State, pairs: Pair[], keep: string[]) =>
  new Set(s).size === 54 && crossDone(s) && keep.every((k) => slotDone(s, k)) && pairs.every((p) => { const t = trackedStickers(p.slot); return s[p.corner] === t.corner && s[p.edge] === t.edge; });
const keepOf = (pairs: Pair[]) => ALL.filter((k) => !pairs.some((p) => p.slot === k || slotAt(p.corner) === k || slotAt(p.edge) === k));

let n = 0, algs = 0, done = 0, ext = 0, max = 0;
for (const slot of ALL) for (const corner of cornerSpots) for (const edge of edgeSpots) {
  n++;
  const p = { slot, corner, edge }, t = trackedStickers(slot), r = lookupF2L(slot, corner, edge), s = sceneOf([p]).state, keep = keepOf([p]);
  if (r.solved) { done++; if (corner !== t.corner || edge !== t.edge) fail('báo xong sai', p); continue; }
  if (r.extract) ext++;
  if (!okState(s, [p], keep)) fail('trạng thái đầu', p);
  if (!r.algs.length) fail('không có công thức', p);
  for (const a of r.algs) {
    algs++;
    const e = normalize(applyAlg(s, a.alg));
    if (!crossDone(e) || ![slot, ...keep].every((k) => slotDone(e, k))) fail('không giải được', p, a.alg);
  }
  max = Math.max(max, countMoves(r.algs[0].alg));
}
console.log('một cặp:', { viTri: n, congThuc: algs, daGiai: done, canLayVienRa: ext, daiNhat: max });
if (n !== 1536 || done !== 4) fail('thiếu vị trí', n, done);

let seed = 7;
const rnd = <T,>(a: T[]) => { seed = (seed * 1103515245 + 12345) % 2147483648; return a[Math.floor((seed / 2147483648) * a.length)]; };
const N = +(process.env.N ?? 300);
let ways = 0, slow = 0, gain = 0;
for (let i = 0; i < N; i++) {
  const a: Pair = { slot: rnd(ALL), corner: rnd(cornerSpots), edge: rnd(edgeSpots) };
  const b: Pair = { slot: rnd(ALL.filter((k) => k !== a.slot)), corner: rnd(cornerSpots.filter((c) => !samePiece(c, a.corner))), edge: rnd(edgeSpots.filter((e) => !samePiece(e, a.edge))) };
  const t = trackedStickers(a.slot);
  if (a.corner === t.corner && a.edge === t.edge) continue;
  const s = sceneOf([a, b]).state, keep = keepOf([a, b]), t0 = Date.now();
  const plan = planPairs(a, b);
  slow = Math.max(slow, Date.now() - t0);
  if (!okState(s, [a, b], keep)) fail('trạng thái 2 cặp', a, b);
  if (!plan.ways.length) fail('không có cách', a, b);
  const tb = trackedStickers(b.slot);
  for (const w of plan.ways) {
    ways++;
    const m = applyAlg(s, w.first.alg), nm = normalize(m);
    if (!crossDone(nm) || ![a.slot, ...keep].every((k) => slotDone(nm, k))) fail('cặp 1 chưa xong', a, b, w.first.alg);
    if (m[w.after.corner] !== tb.corner || m[w.after.edge] !== tb.edge) fail('dự báo sai', a, b, w.first.alg);
    const e = normalize(applyAlg(m, w.nextAlg?.alg ?? ''));
    if (!crossDone(e) || ![a.slot, b.slot, ...keep].every((k) => slotDone(e, k))) fail('cặp 2 chưa xong', a, b, w.first.alg, w.nextAlg?.alg);
  }
  if (plan.ways[0].first.note.includes('vòng')) gain++;
}
console.log('hai cặp:', { mau: N, cach: ways, duongVongTotHon: gain, chamNhatMs: slow });
console.log('lỗi', bad);
if (bad) process.exit(1);
