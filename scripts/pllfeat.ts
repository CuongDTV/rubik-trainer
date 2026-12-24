import { CFOP } from '../src/data/cfop';
import { caseStateFromAlg } from '../src/cube/cases';
import { applyAlg, FACELETS, colorOf } from '../src/cube/model';
const at = (face: string, x: number, y: number, z: number) => FACELETS.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);
// các mặt bên theo thứ tự nhìn từ trái sang phải
const SIDES: Record<string, number[]> = {
  F: [at('F', -1, 1, 1), at('F', 0, 1, 1), at('F', 1, 1, 1)],
  R: [at('R', 1, 1, 1), at('R', 1, 1, 0), at('R', 1, 1, -1)],
  B: [at('B', 1, 1, -1), at('B', 0, 1, -1), at('B', -1, 1, -1)],
  L: [at('L', -1, 1, -1), at('L', -1, 1, 0), at('L', -1, 1, 1)],
};
const OPP: Record<string, string> = { F: 'B', B: 'F', R: 'L', L: 'R', U: 'D', D: 'U' };
function pat(c: string[]) {
  const [a, m, b] = c;
  if (a === m && m === b) return 'bar3';
  if (a === b) return OPP[a] === m ? 'lights-opp' : 'lights-adj';
  if (a === m) return 'block-L';
  if (m === b) return 'block-R';
  return OPP[a] === b ? 'outer-opp' : 'none';
}
const pll = CFOP.steps.find((s) => s.id === 'pll')!;
for (const c of pll.cases) {
  const s0 = caseStateFromAlg(c.algs[0]);
  const views: string[] = [];
  for (const auf of ['', 'U', 'U2', "U'"]) {
    const s = applyAlg(s0, auf);
    const p = (f: string) => pat(SIDES[f].map((i) => colorOf(s[i])));
    views.push(`${p('F')}|${p('R')}`);
  }
  const s = s0;
  console.log(c.name.padEnd(3), ['F','R','B','L'].map((f) => pat(SIDES[f].map((i) => colorOf(s[i])))).join(' '), ' views:', views.join('  '));
}
