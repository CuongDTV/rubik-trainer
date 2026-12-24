import { YAU4 } from '../src/data/yau';
import { caseStateFromAlg, solvesWithAuf } from '../src/cube/cases';
import { cubeN } from '../src/cube/nxn';
const g = cubeN(4);
const h = 1.5;
const cen = (s: number[]) => s.map((id, i) => (g.facelets[i].pos.filter((v) => Math.abs(v) === h).length === 1 ? g.colorOf(id) : '.')).join('');
for (const [label, map] of [['r=Rw', (a: string) => a], ['r=slice', (a: string) => a.replace(/3r/g, 'Q').replace(/\br/g, '2R').replace(/Q/g, '3R')], ['r=slice,3r=3Rw', (a: string) => a.replace(/3r/g, 'Q').replace(/\br/g, '2R').replace(/Q/g, '3Rw')]] as const) {
  const seen = new Map<string, number>(); let triv = 0;
  YAU4.steps[0].cases.forEach((c, i) => {
    const a = map(c.algs[0]);
    const s = caseStateFromAlg(a, g);
    if (solvesWithAuf('centers', s, '', g) !== null) triv++;
    const sigs = ['', 'U', 'U2', "U'"].map((u) => cen(g.applyAlg(s, u))).sort()[0];
    seen.set(sigs, (seen.get(sigs) || 0) + 1);
  });
  console.log(label, 'trivial', triv, 'distinct', seen.size);
}
