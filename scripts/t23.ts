// Kiểm tra đoán PLL: mọi OLL × biến thể → PLL nhận ra được, và công thức PLL đó giải xong
import { CFOP } from '../src/data/cfop';
import { applyAlg, isSolved } from '../src/cube/model';
import { solvesWithAuf } from '../src/cube/cases';
import { variantState, preAuf } from '../src/training';
import { pllOf } from '../src/recogTips';
const oll = CFOP.steps.find((s) => s.id === 'oll')!, pll = CFOP.steps.find((s) => s.id === 'pll')!;
let bad = 0, n = 0; const seen = new Map<string, number>();
for (const c of oll.cases) for (let k = 0; k < 30; k++) {
  const s = variantState(c.id, true);
  const pre = preAuf(c.id, s, c.algs[0]);
  if (pre === null) { bad++; console.log('no pre', c.id); continue; }
  const after = applyAlg(applyAlg(s, pre), c.algs[0]);
  const p = pllOf(after); n++;
  seen.set(p ?? 'null', (seen.get(p ?? 'null') ?? 0) + 1);
  if (!p) { bad++; continue; }
  if (p === 'skip') { if (!['', 'U', 'U2', "U'"].some((a) => isSolved(applyAlg(after, a)))) bad++; continue; }
  const pc = pll.cases.find((x) => x.name === p)!;
  if (solvesWithAuf('pll', after, pc.algs[0]) === null) { bad++; console.log('wrong', c.id, p); }
}
console.log('n', n, 'bad', bad, [...seen].map(([a, b]) => a + ':' + b).join(' '));
