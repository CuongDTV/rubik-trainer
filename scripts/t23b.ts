import { CFOP } from '../src/data/cfop';
import { applyAlg, solved } from '../src/cube/model';
import { solvesWithAuf, signature, caseStateFromAlg } from '../src/cube/cases';
const pll = CFOP.steps.find((s) => s.id === 'pll')!;
const c = pll.cases.find((x) => x.name === 'T')!;
const st = caseStateFromAlg(c.algs[0]);
for (const a of ['', 'U', 'U2', "U'"]) for (const b of ['', 'U', 'U2', "U'"]) {
  const s = applyAlg(applyAlg(applyAlg(solved(), a), st as any), b);
  void s;
}
const s1 = applyAlg(applyAlg(st, 'U'), '');
const s2 = applyAlg(st, "y");
console.log(signature('pll', st) === signature('pll', s1), signature('pll', st) === signature('pll', s2));
// conjugation by U: U' X U
const x = caseStateFromAlg("U' " + c.algs[0] + " U");
console.log('conj', signature('pll', st) === signature('pll', x), solvesWithAuf('pll', x, c.algs[0]));
