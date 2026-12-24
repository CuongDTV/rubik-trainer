import { pyraminx, skewb } from '../src/puzzles/twisty';
const P = pyraminx(); const S = skewb();
console.log('pyra stickers', P.stickers.length, 'tips', P.stickers.filter((s) => s.kind === 'tip').length);
for (const m of ['U', 'L', 'R', 'B', 'u']) {
  let s = P.solved(); for (let i = 0; i < 3; i++) s = P.apply1(s, m);
  console.log(m, 'order3', P.isSolved(s) && s.every((v, i) => v === i), 'moved', P.perms.get(m)!.filter((v, i) => v !== i).length);
}
console.log('skewb stickers', S.stickers.length);
for (const m of ['U', 'R', 'L', 'B']) {
  let s = S.solved(); for (let i = 0; i < 3; i++) s = S.apply1(s, m);
  console.log(m, 'order3', s.every((v, i) => v === i), 'moved', S.perms.get(m)!.filter((v, i) => v !== i).length);
}
let s = P.applyAlg(P.solved(), "R U R' U'"); console.log('pyra sexy solved?', P.isSolved(s));
