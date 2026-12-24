import { pyraScramble, skewbScramble, pyraSolverInst, skewbSolverInst, pyraminx, skewb } from '../src/puzzles/twisty';
let t0 = Date.now(); pyraSolverInst(); console.log('pyra tables', Date.now() - t0, 'ms', pyraSolverInst().groups.map((g) => g.table.size));
t0 = Date.now(); skewbSolverInst(); console.log('skewb tables', Date.now() - t0, 'ms', skewbSolverInst().groups.map((g) => g.table.size));
for (let i = 0; i < 3; i++) { t0 = Date.now(); const sc = pyraScramble(); console.log('pyra', sc, Date.now() - t0, 'ms'); }
for (let i = 0; i < 3; i++) { t0 = Date.now(); const sc = skewbScramble(); console.log('skewb', sc, Date.now() - t0, 'ms');
  // kiểm tra: áp scramble rồi giải lại
  const S = skewb(); const st = S.applyAlg(S.solved(), sc); const sol = skewbSolverInst().solve(st)!; console.log('  re-solve', sol.length, S.isSolved(S.applyAlg(st, sol.join(' '))));
}
const P = pyraminx(); const sc = pyraScramble().split(' ').filter((m) => m === m.toUpperCase() || m.endsWith("'") && m[0] === m[0].toUpperCase()).join(' ');
const st = P.applyAlg(P.solved(), sc); const sol = pyraSolverInst().solve(st)!; console.log('pyra re-solve', sol.join(' '), P.isSolved(P.applyAlg(st, sol.join(' '))));
