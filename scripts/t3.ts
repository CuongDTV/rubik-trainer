export {};
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
(globalThis as any).window = globalThis;
const { makeDrill, variantState } = await import('../src/training');
const { data, getStep, getCase } = await import('../src/store');
const { solvesWithAuf, signature, caseStateFromAlg } = await import('../src/cube/cases');
const { applyAlg, solved, sameColors, normalize } = await import('../src/cube/model');
data.settings.realScramble = false;
let bad = 0, n = 0;
for (const st of ['f2l','oll','pll']) for (const c of getStep(st).cases) for (let k=0;k<5;k++) {
  const d = await makeDrill(c.id); n++;
  if (!sameColors(normalize(applyAlg(solved(), d.scramble)), normalize(d.state))) { bad++; console.log('scramble mismatch', c.id); }
  if (solvesWithAuf(st as any, d.state, c.algs[0]) === null) { bad++; console.log('not case', c.id); }
  if (st !== 'f2l') {
    const v = variantState(c.id);
    if (solvesWithAuf(st as any, v, c.algs[0]) === null || (st==='oll' && signature('oll', normalize(v)) !== signature('oll', caseStateFromAlg(c.algs[0])))) { bad++; console.log('variant mismatch', c.id); }
  }
}
console.log('checked', n, 'bad', bad);
