// Tối ưu CFOP cả khối: beam search F2L + chọn OLL/PLL; so với cách cũ (tham lam, cố định hướng)
import { solved, applyAlg, normalize } from '../src/cube/model';
import { analyzeCFOP, caseAlgs } from '../src/analyze';
import { optimizeCFOP, algCost } from '../src/optimize';
import { solveBlock, solveCrossEasy } from '../src/blocks/blockSolver';
import { allDone } from '../src/cube/cases';
const F = ['U', 'D', 'L', 'R', 'F', 'B'];
const rnd = () => Array.from({ length: 25 }, () => F[Math.floor(Math.random() * 6)] + ['', "'", '2'][Math.floor(Math.random() * 3)]).join(' ');
const N = +(process.env.N || 10), mode = (process.env.MODE || 'ergo') as any;
const algs = { f2l: caseAlgs('f2l'), oll: caseAlgs('oll'), pll: caseAlgs('pll') };
console.log('algs', algs.f2l.length, algs.oll.length, algs.pll.length);
let bad = 0, sumNew = 0, sumOld = 0, sumNewC = 0, sumOldC = 0, sumRot = 0, maxMs = 0;
for (let k = 0; k < N; k++) {
  const s = applyAlg(solved(), rnd());
  const crosses = [...solveBlock('cross', s, 6), ...(process.env.EASY ? solveCrossEasy(s, 2, 40, 2000).map((e) => e.alg) : [])];
  const t1 = Date.now();
  const r = optimizeCFOP(s, crosses, algs, { mode, beam: +(process.env.BEAM || 40) });
  const ms = Date.now() - t1; maxMs = Math.max(maxMs, ms);
  if ('error' in r) { bad++; console.log('ERR', r.error); continue; }
  const best = r[0];
  const play = best.steps.map((x) => x.play).join(' ');
  if (!allDone(normalize(applyAlg(s, play)))) { bad++; console.log('NOT SOLVED', play); }
  const old = analyzeCFOP(s, crosses[0]);
  if (!('error' in old)) { sumOld += old.total; sumOldC += algCost(old.steps.map((x) => x.play).join(' '), mode); }
  sumNew += best.total; sumNewC += best.cost; sumRot += best.rots;
  if (k === 0) { console.log(best.steps.map((x) => `${x.label} ${x.caseName ?? ''}: ${x.alg} [${x.moves}] ${x.note ?? ''}`).join('\n')); console.log(r.map((x) => `${x.total}m ${x.rots}r cost ${x.cost} ${x.order.map((p) => p.join('')).join(' ')} ${x.oll}/${x.pll}`).join('\n')); }
  console.log(k, ms + 'ms', 'new', best.total, best.cost, 'old', 'error' in old ? '-' : old.total);
}
console.log('bad', bad, 'avg moves new', (sumNew / N).toFixed(1), 'old', (sumOld / N).toFixed(1), '| cost new', (sumNewC / N).toFixed(1), 'old', (sumOldC / N).toFixed(1), '| rots', (sumRot / N).toFixed(2), 'max ms', maxMs);
