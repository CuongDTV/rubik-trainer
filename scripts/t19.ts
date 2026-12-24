import { megaminx } from '../src/puzzles/twisty';
const M = megaminx();
console.log('stickers', M.stickers.length, 'faces', [...new Set(M.stickers.map((s) => s.face))].join(','));
for (const m of ['U', 'R', 'F', 'L', 'BR', 'BL', 'y']) console.log(m, 'moved', M.perms.get(m)!.filter((v, i) => v !== i).length);
let s = M.applyAlg(M.solved(), "R U R' U'"); for (let i = 0; i < 4; i++) s = M.applyAlg(s, "R U R' U'"); console.log('sexy x5 solved', M.isSolved(s));
// hướng: U chiều kim đồng hồ nhìn từ trên: sticker mặt F lớp trên đi sang mặt nào?
const pU = M.perms.get('U')!; const i = M.stickers.findIndex((st, k) => st.face === 'F' && pU[k] !== k); console.log('U: F ->', M.stickers[pU[i]].face, '(expect L)');
const pR = M.perms.get('R')!; const j = M.stickers.findIndex((st, k) => st.face === 'U' && pR[k] !== k); console.log('R: U ->', M.stickers[pR[j]].face, '(expect BR)');
