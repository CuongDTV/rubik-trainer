// Setup F2L: từ khối đã giải phải ra đúng trạng thái đang vẽ của ca, không xoay cả khối, và công thức của ca giải được nó.
import { getStep } from '../src/store';
import { setupFor } from '../src/setup';
import { applyAlg, centerFaces, solved } from '../src/cube/model';
import { caseStateFromAlg, solvesWithAuf } from '../src/cube/cases';

let bad = 0, n = 0;
for (const c of [...getStep('f2l').cases, ...getStep('f2la').cases]) {
  const setup = setupFor(c.id);
  const s = setup && applyAlg(solved(), setup);
  const ok = s && !/[xyz]/.test(setup) && centerFaces(s) === 'URFDLB'
    && s.join() === caseStateFromAlg(c.algs[0]).join() && c.algs.every((a) => solvesWithAuf('f2l', s, a, undefined, c.free) !== null);
  n++;
  if (!ok) { bad++; console.log('LỖI', c.id, setup); }
}
console.log('setup F2L:', n, 'ca, lỗi', bad);
if (bad || n !== 56 || setupFor('oll-1') !== null) process.exit(1);
