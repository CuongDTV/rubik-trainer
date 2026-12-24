// Cross dễ bấm: lời giải phải thực sự giải cross (kiểm bằng mô phỏng, gồm nước rộng r/l)
import { solveCrossEasy, blockDistance, solveBlock } from '../src/blocks/blockSolver';
import { CUBE3 } from '../src/cube/model';
const F = ['U', 'D', 'L', 'R', 'F', 'B'];
let bad = 0, t0 = Date.now(), better = 0;
for (let k = 0; k < 60; k++) {
  let s = CUBE3.solved();
  for (let i = 0; i < 25; i++) s = CUBE3.applyMove(s, { base: F[Math.floor(Math.random() * 6)], amount: 1 + Math.floor(Math.random() * 3) });
  const easy = solveCrossEasy(s);
  const opt = solveBlock('cross', s, 1)[0];
  for (const e of easy) {
    const after = CUBE3.applyAlg(s, e.alg);
    // cross giải tương đối với tâm: chuẩn hoá bằng cách thử xoay y
    const ok = ['', 'y', 'y2', "y'"].some((r) => blockDistance('cross', CUBE3.applyAlg(after, r)) === 0);
    if (!ok) { bad++; console.log('BAD', e.alg); }
  }
  if (k < 8) console.log('opt:', opt, ' | dễ:', easy.slice(0, 2).map((e) => `${e.alg} (${e.cost.toFixed(1)})`).join(' ; '));
  if (easy[0] && easy[0].alg !== opt) better++;
}
console.log('bad', bad, 'ms/case', (Date.now() - t0) / 60, 'khác tối ưu', better);
