// Tra F2L theo vị trí: mọi vị trí góc × cạnh × 4 ô phải ra công thức ghép đúng cặp, giữ cross và các ô đã giải
import { lookupF2L, trackedStickers, cornerSpots, edgeSpots } from '../src/f2lLookup';
import { applyAlg, normalize, centerFaces } from '../src/cube/model';
import { crossDone, slotDone, countMoves, SLOTS } from '../src/analyze';

let bad = 0, n = 0, algs = 0, solvedN = 0, ext = 0, max = 0, worst = 0;
const t00 = Date.now();
for (const slot of Object.keys(SLOTS)) {
  const t = trackedStickers(slot);
  for (const c of cornerSpots) for (const e of edgeSpots) {
    n++;
    const t0 = Date.now();
    const r = lookupF2L(slot, c, e);
    worst = Math.max(worst, Date.now() - t0);
    const fail = (why: string, a = '') => { if (bad++ < 10) console.log('LỖI', why, slot, c, e, r.caseName, a); };
    if (r.solved) { solvedN++; if (c !== t.corner || e !== t.edge) fail('báo xong sai'); continue; }
    if (r.extract) ext++;
    const keep = Object.keys(SLOTS).filter((k) => k !== slot && !r.freeSlots.includes(k));
    if (centerFaces(r.state) !== 'URFDLB' || r.state[c] !== t.corner || r.state[e] !== t.edge) fail('trạng thái không khớp vị trí đã chọn');
    if (!crossDone(r.state) || !keep.every((k) => slotDone(r.state, k))) fail('trạng thái đầu');
    if (!r.algs.length) fail('không có công thức');
    for (const a of r.algs) {
      algs++;
      const s = normalize(applyAlg(r.state, a.alg));
      if (!crossDone(s) || ![slot, ...keep].every((k) => slotDone(s, k))) fail('không giải được', a.alg);
    }
    max = Math.max(max, countMoves(r.algs[0].alg));
  }
}
console.log({ viTri: n, congThuc: algs, daGiai: solvedN, canLayVienRa: ext, daiNhat: max, chamNhatMs: worst, tongMs: Date.now() - t00, loi: bad });
if (bad || solvedN !== 4 || n !== 1536) process.exit(1);
