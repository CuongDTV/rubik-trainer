// Cross từ mọi cách cầm (24 hướng): làm cross ở mặt nào cũng được, xong xoay để trắng về đáy.
// Ý tưởng: lời giải B (trắng ở đáy, cầm P) ⇔ cầm H = P·T⁻¹, làm A = T·B·T⁻¹ (đổi tên mặt), rồi xoay T.
// A bấm khác B (vd D thành U khi cross ở trên) nên điểm tay khác.
import { solveCrossEasy } from './blocks/blockSolver';
import { fingerCost } from './fingers';
import { CUBE3, parseAlg, algToString } from './cube/model';

const ID = CUBE3.solved();
const permKey = (alg: string) => CUBE3.applyAlg(ID, alg).join(',');
const INV: Record<string, string> = { '': '', x: "x'", "x'": 'x', x2: 'x2', z: "z'", "z'": 'z', z2: 'z2', y: "y'", "y'": 'y', y2: 'y2' };
const POST = ['', 'x2', 'z2', 'x', "x'", 'z', "z'"];
const LET = ['U', 'D', 'F', 'B', 'R', 'L'];
// bảng đổi tên: nước X (sau khi xoay T) = nước map[X] trước khi xoay T
const MAPS: Record<string, Record<string, string> | null> = Object.fromEntries(POST.map((t) => {
  if (!t) return [t, Object.fromEntries([...LET, ...LET.map((l) => l.toLowerCase())].map((l) => [l, l]))];
  const m: Record<string, string> = {};
  for (const f of LET) {
    const g = LET.find((g) => permKey(`${g} ${t}`) === permKey(`${t} ${f}`));
    if (!g) return [t, null];
    m[f] = g; m[f.toLowerCase()] = g.toLowerCase();
  }
  return [t, m];
}));
const ROT_COST: Record<string, number> = { '': 0, x2: 1.8, z2: 2.6, x: 1.4, "x'": 1.4, z: 2.0, "z'": 2.0 };
const COLOR: Record<string, string> = { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' };

export interface HoldSol { hold: string; top: string; front: string; alg: string; post: string; play: string; len: number; cost: number }
// trả về mặt (theo màu tâm ở trạng thái chuẩn) nằm trên và trước sau phép xoay
function holdFaces(rot: string): [string, string] {
  const s = CUBE3.applyAlg(ID, rot);
  const f = (i: number) => COLOR['URFDLB'[Math.floor(s[i] / 9)]];
  return [f(4), f(22)];
}
export function crossAnyHold(state: number[], perHoldMs = 700, keep = 8): HoldSol[] {
  const best = new Map<string, HoldSol>();
  for (const pre of ['', 'y', 'y2', "y'"]) {
    const list = solveCrossEasy(state, 2, 30, perHoldMs, pre);
    for (const x of list) {
      const body = pre ? x.alg.split(' ').slice(1).join(' ') : x.alg;
      for (const t of POST) {
        const m = MAPS[t];
        if (!m) continue;
        let a: string;
        try { a = algToString(parseAlg(body).map((mv) => ({ base: m[mv.base] ?? mv.base, amount: mv.amount }))); } catch { continue; }
        const hold = [pre, INV[t]].filter(Boolean).join(' ');
        const [top, front] = holdFaces(hold);
        const cost = fingerCost(a) + ROT_COST[t];
        const k = top + front;
        const o = best.get(k);
        if (!o || cost < o.cost) best.set(k, { hold, top, front, alg: a, post: t, play: [hold, a, t].filter(Boolean).join(' '), len: x.len, cost: Math.round(cost * 100) / 100 });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, keep);
}
