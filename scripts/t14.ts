import { ORTEGA, CLL2 } from '../src/data/cube2';
import { caseStateFromAlg, solvesWithAuf } from '../src/cube/cases';
import { cubeN } from '../src/cube/nxn';
const g = cubeN(2);
let bad = 0;
for (const m of [ORTEGA, CLL2]) for (const st of m.steps) {
  const sigs = new Map<string, string>();
  for (const c of st.cases) {
    const s = caseStateFromAlg(c.algs[0], g);
    const triv = solvesWithAuf(st.view, s, '', g) !== null;
    const res = c.algs.map((a) => solvesWithAuf(st.view, s, a, g));
    if (triv || res.some((r) => r === null)) { bad++; console.log('BAD', c.id, triv, res); }
  }
  console.log(st.id, st.cases.length);
}
console.log('bad', bad);
