import { pyraminx, skewb } from '../src/puzzles/twisty';
const P = pyraminx(); const S = skewb();
// U trên pyraminx: sticker mặt F (gần U, không phải tip) đi sang mặt nào?
const pU = P.perms.get('U')!;
const i = P.stickers.findIndex((s) => s.face === 'F' && s.kind !== 'tip' && pU[P.stickers.indexOf(s)] !== P.stickers.indexOf(s));
console.log('pyra U: F ->', P.stickers[pU[i]].face, ' (clockwise from top expects L)');
const sU = S.perms.get('U')!;
// ULB clockwise nhìn từ góc ULB: tâm U -> ? (các mặt quanh góc: U, L, B)
const cU = S.stickers.findIndex((s) => s.face === 'U' && s.kind === 'center');
console.log('skewb U: center U ->', S.stickers[sU[cU]].face);
const sR = S.perms.get('R')!; const cR = S.stickers.findIndex((s) => s.face === 'R' && s.kind === 'center');
console.log('skewb R: center R ->', S.stickers[sR[cR]].face);
