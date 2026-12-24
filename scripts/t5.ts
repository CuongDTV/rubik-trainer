import Cube from 'cubejs';
import { toFaceletString, applyAlg, solved } from '../src/cube/model';
import { cubeN } from '../src/cube/nxn';
for (const a of ["R U F' D2 L B'", "Rw U' x M E S r'"]) {
  const c = new Cube(); c.move(a.replace('Rw','r'));
}
const c = new Cube(); c.move("R U F' D2 L B'");
console.log(toFaceletString(applyAlg(solved(), "R U F' D2 L B'")) === c.asString());
// NxN sanity: order of moves
for (const n of [2,4,5,7]) { const g = cubeN(n); let s = g.solved();
  for (let i=0;i<6;i++) s = g.applyAlg(s, "R U R' U'");
  const t = g.applyAlg(g.solved(), "Rw 3Uw' 2R x y z");
  console.log(n, g.isSolved(s), g.isSolved(g.applyAlg(t, "z' y' x' 2R' 3Uw Rw'")), g.isSolved(g.applyAlg(g.solved(),"R")) ); }
