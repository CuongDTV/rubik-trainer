import { crossAnyHold } from '../src/crossHolds';
import { CUBE3, normalize, applyAlg } from '../src/cube/model';
import { blockDistance, buildTable } from '../src/blocks/blockSolver';
buildTable('cross');
let bad = 0, tops: Record<string, number> = {};
for (let k = 0; k < 8; k++) {
  const F = ['U','D','L','R','F','B'];
  const scr = Array.from({ length: 12 }, () => F[Math.floor(Math.random() * 6)] + ['', "'", '2'][Math.floor(Math.random() * 3)]).join(' ');
  const s = applyAlg(CUBE3.solved(), scr);
  const r = crossAnyHold(s);
  for (const x of r) { const t = applyAlg(s, x.play); if (blockDistance('cross', normalize(t)) !== 0 || (t[31] / 9 | 0) !== 3) { bad++; console.log('BAD', x); } }
  tops[r[0].top] = (tops[r[0].top] ?? 0) + 1;
  if (k < 2) console.log(r.map((x) => `${x.top}/${x.front} [${x.hold}] ${x.alg} → ${x.post} ${x.cost}`).join('\n'));
}
console.log('bad', bad, tops);
