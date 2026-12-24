import { MINX4 } from '../src/data/minx';
import { minxCaseState, minxSolvesWithAuf, minxGoal } from '../src/puzzles/minxCases';
let bad = 0;
for (const st of MINX4.steps) for (const c of st.cases) {
  const s = minxCaseState(c.algs[0]);
  const triv = minxSolvesWithAuf(st.view, s, '') !== null;
  const ok = minxSolvesWithAuf(st.view, s, c.algs[0]);
  // điều kiện bước trước phải đạt
  if (triv || ok === null) { bad++; console.log('BAD', c.id, triv, ok); }
}
console.log('bad', bad); void minxGoal;
