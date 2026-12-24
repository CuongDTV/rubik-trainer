import { ROUX } from '../src/data/roux';
import { caseStateFromAlg, solvesWithAuf, cmllDone, normalizeM, signature } from '../src/cube/cases';
import { applyAlg } from '../src/cube/model';
let bad = 0; const sigs = new Map<string, string>();
for (const c of ROUX.steps[0].cases) {
  const s = caseStateFromAlg(c.algs[0]);
  let unsolved = true;
  for (const u of ['', 'U', 'U2', "U'"]) if (cmllDone(normalizeM(applyAlg(s, u)))) unsolved = false;
  const ok = unsolved && c.algs.every((a) => solvesWithAuf('cmll', s, a) !== null);
  if (!ok) { bad++; console.log('BAD', c.id, unsolved); }
  // chữ ký: chỉ màu góc U
  const sig = signature('cmll', s);
  if (sigs.has(sig)) { bad++; console.log('DUP', c.id, sigs.get(sig)); }
  sigs.set(sig, c.id);
}
console.log('cmll', ROUX.steps[0].cases.length, 'bad', bad);
