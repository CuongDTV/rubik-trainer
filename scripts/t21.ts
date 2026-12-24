import { PYRA, SKEWB_INT } from '../src/data/twisty';
import { MINX4 } from '../src/data/minx';
import { twCfg, twCaseState, twSolvesWithAuf, twVariant } from '../src/puzzles/twistyCases';
let bad = 0, n = 0;
for (const m of [PYRA, SKEWB_INT, MINX4]) {
  const cfg = twCfg(m.puzzle)!;
  for (const st of m.steps) for (const c of st.cases) {
    const s = twCaseState(cfg, c.algs[0]);
    if (cfg.goal(st.view, s)) { console.log('ca đã giải?', c.id); bad++; }
    for (const a of c.algs) { n++; if (twSolvesWithAuf(cfg, st.view, s, a) === null) { console.log('BAD', c.id, a); bad++; } }
    for (let k = 0; k < 3; k++) { const v = twVariant(cfg, c.algs[0]); if (twSolvesWithAuf(cfg, st.view, v.state, c.algs[0]) === null) { console.log('BAD variant', c.id); bad++; } }
  }
}
console.log('algs', n, 'bad', bad);
