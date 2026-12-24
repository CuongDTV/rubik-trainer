import { YAU4 } from '../src/data/yau';
import { caseStateFromAlg, solvesWithAuf } from '../src/cube/cases';
import { cubeN } from '../src/cube/nxn';
const g = cubeN(4);
let bad = 0;
for (const st of YAU4.steps) for (const c of st.cases) {
  const s = caseStateFromAlg(c.algs[0], g);
  const triv = solvesWithAuf(st.view, s, '', g) !== null;
  const res = c.algs.map((a) => solvesWithAuf(st.view, s, a, g));
  if (triv || res.some((r) => r === null)) { bad++; console.log('BAD', c.id, triv, res); }
}
console.log('bad', bad);
