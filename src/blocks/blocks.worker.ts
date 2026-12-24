// Web worker: dựng bảng và giải tối ưu FB / SB / LSE.
import { buildTable, solveBlock, blockDistance, BlockKind, solveCrossEasy } from './blockSolver';
import { CUBE3 } from '../cube/model';
import { optimizeCFOP } from '../optimize';
import { fingerCost } from '../fingers';
import { crossAnyHold } from '../crossHolds';

const FACES = ['U', 'D', 'L', 'R', 'F', 'B'];
const OPPF: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
self.onmessage = (e: MessageEvent) => {
  const { id, type, kind, state } = e.data as { id: number; type: string; kind: BlockKind; state?: number[] };
  try {
    if (type === 'init') {
      buildTable(kind);
      (self as any).postMessage({ id, ok: true });
      return;
    }
    if (type === 'random') {
      // trạng thái ngẫu nhiên có khoảng cách tối ưu = target (0: bất kỳ)
      const target = (e.data as any).target as number;
      const F = ['U', 'D', 'L', 'R', 'F', 'B'];
      let s = CUBE3.solved();
      for (let tries = 0; tries < 20000; tries++) {
        s = CUBE3.solved();
        for (let i = 0; i < 30; i++) s = CUBE3.applyMove(s, { base: F[Math.floor(Math.random() * 6)], amount: 1 + Math.floor(Math.random() * 3) });
        if (!target || blockDistance(kind, s) === target) break;
      }
      (self as any).postMessage({ id, ok: true, state: s, dist: blockDistance(kind, s) });
      return;
    }
    if (type === 'scramble') {
      // chuỗi tráo ngẫu nhiên dài `len` nước, khoảng cách cross tối ưu = target (gần nhất nếu không tìm được)
      const { target, len } = e.data as { target: number; len: number };
      let best = '', bd = 99;
      for (let tries = 0; tries < 50000 && bd !== 0; tries++) {
        const mv: string[] = [];
        let last = '', prev = '';
        let s = CUBE3.solved();
        while (mv.length < len) {
          const f = FACES[Math.floor(Math.random() * 6)];
          if (f === last || (f === prev && OPPF[f] === last)) continue;
          const a = 1 + Math.floor(Math.random() * 3);
          s = CUBE3.applyMove(s, { base: f, amount: a });
          mv.push(f + (a === 2 ? '2' : a === 3 ? "'" : ''));
          prev = last; last = f;
        }
        const dist = blockDistance(kind, s);
        // target 0 = ngẫu nhiên: nhận chuỗi đầu tiên có cross chưa quá dễ (≥ 4 nước)
        const d = target ? Math.abs(dist - target) : Math.max(0, 4 - dist);
        if (d < bd) { bd = d; best = mv.join(' '); }
      }
      (self as any).postMessage({ id, ok: true, scramble: best });
      return;
    }
    if (type === 'optimize') {
      // lời giải CFOP tốt nhất cho cả khối (thử nhiều cross, mọi thứ tự F2L, chọn OLL/PLL)
      buildTable('cross');
      const d = e.data as any;
      const crosses = [...solveBlock('cross', state!, 8), ...solveCrossEasy(state!, 2, 40, 2000).map((x) => x.alg)];
      const res = optimizeCFOP(state!, crosses, d.algs, { mode: d.mode, beam: 100, timeMs: 7000 });
      (self as any).postMessage({ id, ok: true, res, dist: blockDistance('cross', state!) });
      return;
    }
    if (type === 'dist') {
      (self as any).postMessage({ id, ok: true, dist: blockDistance(kind, state!) });
      return;
    }
    const sols = solveBlock(kind, state!, 6);
    // dễ bấm: lấy nhiều cách gần tối ưu rồi xếp lại theo mô phỏng 2 tay (ngón bấm + đổi tay cầm)
    // mọi cách cầm (24 hướng, xoay trong lúc quan sát), cross làm ở mặt nào cũng được, xong xoay trắng về đáy
    const easy = kind === 'cross' && !e.data.noEasy ? crossAnyHold(state!) : undefined;
    (self as any).postMessage({ id, ok: true, sols, dist: blockDistance(kind, state!), easy });
  } catch (err) {
    (self as any).postMessage({ id, ok: false, error: String(err) });
  }
};
