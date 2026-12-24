import { buildTable, solveBlock, blockDistance } from '../src/blocks/blockSolver';
import { CUBE3 } from '../src/cube/model';
for (const k of ['lse', 'sb', 'fb'] as const) {
  const t0 = Date.now(); const t = buildTable(k);
  const hist: Record<number, number> = {};
  if (t.dense) for (const v of t.dense) if (v !== 255) hist[v] = (hist[v] || 0) + 1;
  if (t.sparse) for (const v of t.sparse.values()) hist[v] = (hist[v] || 0) + 1;
  console.log(k, Date.now() - t0, 'ms', JSON.stringify(hist));
}
const scr = "R U' F2 D L' B U2 R' F D2 L2 U B2 R2 D' F2";
const s = CUBE3.applyAlg(CUBE3.solved(), scr);
const sols = solveBlock('fb', s);
console.log('fb', blockDistance('fb', s), sols);
for (const sol of sols) console.log(blockDistance('fb', CUBE3.applyAlg(s, sol)));
