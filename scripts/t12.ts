import { YAU4 } from '../src/data/yau';
import { cubeN, invertAlg } from '../src/cube/nxn';
const g = cubeN(4); const h = 1.5;
const isC = (i: number) => g.facelets[i].pos.filter((v) => Math.abs(v) === h).length === 1;
const maps: Record<string, (a: string) => string> = {
  Rw: (a) => a,
  slice: (a) => a.replace(/3r/g, 'Q').replace(/(^|[^\d])r/g, '$12R').replace(/Q/g, '3R'),
  slice3w: (a) => a.replace(/3r/g, 'Q').replace(/(^|[^\d])r/g, '$12R').replace(/Q/g, '3r'),
};
for (const [k, f] of Object.entries(maps)) for (const dir of ['inverse', 'forward']) {
  let ok = 0; const bad: number[] = [];
  YAU4.steps[0].cases.forEach((c, n) => {
    const a = f(c.algs[0]);
    const s = g.applyAlg(g.solved(), dir === 'inverse' ? invertAlg(a) : a);
    let good = true;
    s.forEach((id, i) => { if (!isC(i)) return; const face = g.facelets[i].face; const col = g.colorOf(id);
      if (face === 'U' || face === 'F') { if (col !== 'U' && col !== 'F') good = false; } else if (col !== face) good = false; });
    if (good) ok++; else bad.push(n + 1);
  });
  console.log(k, dir, ok, bad.join(','));
}
