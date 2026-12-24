import { CFOP } from '../src/data/cfop';
import { caseStateFromAlg } from '../src/cube/cases';
import { applyAlg, FACELETS, colorOf } from '../src/cube/model';
const oll = CFOP.steps.find((s) => s.id === 'oll')!;
const corners: Record<string, [number, number, number]> = { FL: [-1, 1, 1], FR: [1, 1, 1], BR: [1, 1, -1], BL: [-1, 1, -1] };
for (const id of [21,22,23,24,25,26,27]) {
  const c = oll.cases.find((x) => x.id === 'oll-' + id)!;
  for (const auf of ['', 'U', 'U2', "U'"]) {
    const s = applyAlg(caseStateFromAlg(c.algs[0]), auf);
    const out = Object.entries(corners).map(([k, p]) => {
      const f = FACELETS.map((ff, i) => ({ ff, i })).filter(({ ff }) => ff.pos.every((v, j) => v === p[j])).find(({ i }) => colorOf(s[i]) === 'U')!;
      return k + ':' + f.ff.face;
    });
    console.log(id, auf || '-', out.join(' '));
  }
}
