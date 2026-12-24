// F2L 4 ô: ca dựng ở ô X; làm (xoay ô) + công thức → F2L xong. Trước đó 3 ô còn lại + cross đã xong.
import { applyAlg, FACELETS, colorOf, FACES, normalize, solved, State, centerFaces } from '../src/cube/model';
import { goalReached } from '../src/cube/cases';
import { CFOP } from '../src/data/cfop';
import { F2L_SLOTS, applyInverse } from '../src/training';
const ok = (s: State, i: number) => colorOf(s[i]) === FACES[Math.floor(i / 9)];
const SL: Record<string, [number, number]> = { FR: [1, 1], FL: [-1, 1], BR: [1, -1], BL: [-1, -1] };
const AUF = ['', 'U', 'U2', "U'"];
const ROT_INV: Record<string, string> = { '': '', y: "y'", "y'": 'y', y2: 'y2' };
let bad = 0, n = 0;
for (const c of CFOP.steps[0].cases) for (const slot of Object.keys(F2L_SLOTS)) {
  const rot = F2L_SLOTS[slot].rot, alg = c.algs[0];
  let base = applyAlg(solved(), AUF[n % 4]);
  const b2 = applyAlg(base, rot);
  const s = normalize(applyAlg(applyInverse(b2, alg, centerFaces(b2)).s, ROT_INV[rot]));
  n++;
  // các sticker dưới lớp U, ngoài ô slot, phải đúng
  const [sx, sz] = SL[slot];
  const others = FACELETS.every((f, i) => f.pos[1] === 1 || (f.pos[0] === sx && f.pos[2] === sz) || ok(s, i));
  const slotBad = FACELETS.some((f, i) => f.pos[1] < 1 && f.pos[0] === sx && f.pos[2] === sz && !ok(s, i));
  const solves = AUF.some((pre) => AUF.some((post) => goalReached('f2l', applyAlg(applyAlg(s, `${pre} ${rot} ${alg}`), post))));
  if (!others || !slotBad || !solves) { bad++; console.log('BAD', c.name, slot, { others, slotBad, solves }); }
}
console.log('checked', n, 'bad', bad);
