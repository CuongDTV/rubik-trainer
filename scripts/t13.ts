import { YAU4 } from '../src/data/yau';
import { cubeN, parseAlg, invertAlg } from '../src/cube/nxn';
const g = cubeN(4); const h = 1.5;
const isC = (i: number) => g.facelets[i].pos.filter((v) => Math.abs(v) === h).length === 1;
const opts = ['2R', "2R'", '3R', "3R'", 'r', "r'", '3r', "3r'", '2L', "2L'", '3L', "3L'", 'l', "l'", '3l', "3l'"];
const tok = (a: string, X: string, Y: string, Z: string) => {
  // thay từng token theo nghĩa thử
  return parseAlg(a).map((m) => {
    const sub = m.base === 'r' ? X : m.base === '3r' ? Y : m.base === '2L' ? Z : null;
    const rep = (s: string, k: number) => Array(k).fill(s).join(' ');
    return sub ? rep(sub, m.amount) : m.base + (m.amount === 1 ? '' : m.amount === 2 ? '2' : "'");
  }).join(' ');
};
const res: string[] = [];
for (const X of opts) for (const Y of opts) for (const Z of opts) {
  let ok = 0; const pairs = new Set<string>();
  for (const c of YAU4.steps[0].cases) {
    const s = g.applyAlg(g.solved(), invertAlg(tok(c.algs[0], X, Y, Z)));
    const bad = new Set<string>();
    s.forEach((id, i) => { if (!isC(i)) return; const f = g.facelets[i].face, col = g.colorOf(id); if (col !== f) { bad.add(f); bad.add(col); } });
    if (bad.size === 2) { ok++; pairs.add([...bad].sort().join('')); }
  }
  if (ok >= 15) res.push(`${ok} r=${X} 3r=${Y} 2L=${Z} ${[...pairs].join(',')}`);
}
console.log(res.sort().reverse().slice(0, 15).join('\n') || 'none');
