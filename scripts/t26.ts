// Quét: dựng lại trạng thái từ màu + kiểm tra hợp lệ + phân tích CFOP trên scramble ngẫu nhiên
import { solved, applyAlg, colorOf, FACELETS, State } from '../src/cube/model';
import { stateFromColors, analyzeCFOP } from '../src/analyze';
import { solveBlock } from '../src/blocks/blockSolver';
import { allDone } from '../src/cube/cases';
const F = ['U', 'D', 'L', 'R', 'F', 'B'];
const rndScr = () => Array.from({ length: 25 }, () => F[Math.floor(Math.random() * 6)] + ['', "'", '2'][Math.floor(Math.random() * 3)]).join(' ');
const cols = (s: State) => s.map((id) => colorOf(id));
const N = +(process.env.N || 30);
let bad = 0, tot = 0, maxMs = 0;
const t0 = Date.now();
for (let k = 0; k < N; k++) {
  const s = applyAlg(solved(), rndScr());
  const r = stateFromColors(cols(s));
  if (!r.ok || r.state.join() !== s.join()) { bad++; console.log('BUILD', r); continue; }
  const t1 = Date.now();
  const cross = solveBlock('cross', s, 1)[0] ?? '';
  const a = analyzeCFOP(s, cross);
  maxMs = Math.max(maxMs, Date.now() - t1);
  if ('error' in a) { bad++; console.log('ANALYZE', a.error); continue; }
  const play = a.steps.map((x) => x.play).join(' ');
  if (!allDone(applyAlg(s, play))) { bad++; console.log('NOT SOLVED'); }
  tot += a.total;
  if (k < 1) console.log(a.steps.map((x) => `${x.label} ${x.caseName ?? ''}: ${x.alg} [${x.moves}] ${x.note ?? ''}`).join('\n'), '\n');
}
const c = solved().map((id) => colorOf(id));
const at = (face: string, pos: string) => FACELETS.findIndex((f) => f.face === face && f.pos.join() === pos);
const uf = at('U', '0,1,1'), fu = at('F', '0,1,1'), ur = at('U', '1,1,0'), ru = at('R', '1,1,0');
const c1 = [...c]; [c1[uf], c1[fu]] = [c1[fu], c1[uf]];
console.log('flip ->', (stateFromColors(c1) as any).error);
const ids = FACELETS.map((_, i) => i).filter((i) => FACELETS[i].pos.join() === '1,1,1');
const c2 = [...c]; const v = ids.map((i) => c2[i]); ids.forEach((i, j) => (c2[i] = v[(j + 1) % 3]));
console.log('twist ->', (stateFromColors(c2) as any).error);
const c3 = [...c]; [c3[uf], c3[ur]] = [c3[ur], c3[uf]]; [c3[fu], c3[ru]] = [c3[ru], c3[fu]];
console.log('swap ->', (stateFromColors(c3) as any).error);
const c4 = [...c]; c4[uf] = 'D';
console.log('count ->', (stateFromColors(c4) as any).error);
console.log('bad', bad, 'avg moves', (tot / N).toFixed(1), 'ms/case', ((Date.now() - t0) / N).toFixed(0), 'max ms', maxMs);
// số lần xoay cả khối trong F2L
{
  let rots = 0, n = 0;
  for (let k = 0; k < 100; k++) {
    const s = applyAlg(solved(), rndScr());
    const a = analyzeCFOP(s, solveBlock('cross', s, 1)[0] ?? '');
    if ('error' in a) continue;
    n++; rots += a.steps.filter((x) => x.kind === 'f2l').reduce((m, x) => m + (x.alg.match(/[xyz]/g)?.length ?? 0), 0);
  }
  console.log('rotations per solve (F2L):', (rots / n).toFixed(2));
}
