import { caseStateFromAlg } from '../src/cube/cases';
import { cubeN } from '../src/cube/nxn';
const g = cubeN(4);
const show = (alg: string) => {
  const s = caseStateFromAlg(alg, g);
  const grid = (f: string) => [1, 2].map((r) => [1, 2].map((c) => { const i = g.facelets.findIndex((x) => x.face === f && x.row === r && x.col === c); return g.colorOf(s[i]) === 'U' ? 'red' : g.colorOf(s[i]) === 'F' ? 'grn' : g.colorOf(s[i]); }).join(' ')).join(' / ');
  console.log(alg.padEnd(22), 'U:', grid('U'), '  F:', grid('F'));
};
for (const a of ["2R U' 2R'", "2L' U 2R", "3R 2R' U2 2R", "2R U' 2R2' 3R U 2R", "r U' r2' 3r U r", "3r r' U2 r"]) show(a);
