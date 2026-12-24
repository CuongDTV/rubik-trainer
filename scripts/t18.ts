import { pyraScramble, pyraSolve, skewbScramble, skewbSolve, pyraminx, skewb } from '../src/puzzles/twisty';
for (let i = 0; i < 5; i++) { const sc = pyraScramble(); const so = pyraSolve(sc); const P = pyraminx(); console.log(sc, '=>', so, P.isSolved(P.applyAlg(P.applyAlg(P.solved(), sc), so))); }
for (let i = 0; i < 3; i++) { const sc = skewbScramble(); const so = skewbSolve(sc); const S = skewb(); console.log(sc, '=>', so, S.isSolved(S.applyAlg(S.applyAlg(S.solved(), sc), so))); }
