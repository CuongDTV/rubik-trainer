import { CFOP } from '../src/data/cfop';
import { caseStateFromAlg, f2lExceptFR, f2lDoneBut, f2lDone, ollDone, allDone, solvesWithAuf, signature } from '../src/cube/cases';

let errors = 0;
for (const step of CFOP.steps) {
  const sigs = new Map<string, string>();
  for (const c of step.cases) {
    const s = caseStateFromAlg(c.algs[0]);
    let ok = true;
    if (step.id === 'f2l') ok = f2lExceptFR(s) && !f2lDone(s);
    if (c.free) ok = !f2lDone(s) && !f2lDoneBut(s, c.free) && f2lDoneBut(s, c.free, c.slot);
    if (step.view === 'oll') ok = f2lDone(s) && !ollDone(s);
    if (step.view === 'pll') ok = ollDone(s) && !allDone(s);
    if (!ok) { errors++; console.log('BAD CASE', c.id, c.algs[0]); }
    for (const alt of c.algs.slice(1)) {
      if (solvesWithAuf(step.view, s, alt, undefined, c.free) === null) { errors++; console.log('ALT FAIL', c.id, alt); }
    }
    const sig = signature(step.view, s);
    if (sigs.has(sig)) { errors++; console.log('DUP', c.id, 'with', sigs.get(sig)); }
    sigs.set(sig, c.id);
  }
  console.log(step.id, step.cases.length, 'cases, distinct', sigs.size);
}
console.log('errors', errors);
