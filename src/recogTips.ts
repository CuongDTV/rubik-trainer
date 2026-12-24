// Mẹo nhận diện PLL / OLL. Đặc điểm 2 mặt của PLL được tính từ trạng thái ca (không gõ tay) để luôn đúng.
import { applyAlg, FACELETS, colorOf, State } from './cube/model';
import { caseStateFromAlg, solvesWithAuf } from './cube/cases';
import { CFOP } from './data/cfop';

const at = (face: string, x: number, y: number, z: number) => FACELETS.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);
// 3 sticker lớp trên của mỗi mặt bên, đọc từ trái sang phải khi nhìn thẳng vào mặt đó
export const SIDE_STICKERS: Record<string, number[]> = {
  F: [at('F', -1, 1, 1), at('F', 0, 1, 1), at('F', 1, 1, 1)],
  R: [at('R', 1, 1, 1), at('R', 1, 1, 0), at('R', 1, 1, -1)],
  B: [at('B', 1, 1, -1), at('B', 0, 1, -1), at('B', -1, 1, -1)],
  L: [at('L', -1, 1, -1), at('L', -1, 1, 0), at('L', -1, 1, 1)],
};
const OPP: Record<string, string> = { F: 'B', B: 'F', R: 'L', L: 'R', U: 'D', D: 'U' };
export type SidePat = 'bar3' | 'lights-adj' | 'lights-opp' | 'block-L' | 'block-R' | 'outer-opp' | 'none';
function pat(c: string[]): SidePat {
  const [a, m, b] = c;
  if (a === m && m === b) return 'bar3';
  if (a === b) return OPP[a] === m ? 'lights-opp' : 'lights-adj';
  if (a === m) return 'block-L';
  if (m === b) return 'block-R';
  return OPP[a] === b ? 'outer-opp' : 'none';
}
export const PAT_LABEL: Record<SidePat, string> = {
  bar3: 'thanh 3 ô',
  'lights-adj': 'đèn pha, ô giữa màu kề',
  'lights-opp': 'đèn pha, ô giữa màu đối',
  'block-L': 'khối 2 ô bên trái',
  'block-R': 'khối 2 ô bên phải',
  'outer-opp': 'hai đầu màu đối nhau',
  none: '3 màu khác nhau',
};
export function sidePat(s: State, f: string): SidePat {
  return pat(SIDE_STICKERS[f].map((i) => colorOf(s[i])));
}
function sidePats(s: State): SidePat[] {
  return ['F', 'R', 'B', 'L'].map((f) => pat(SIDE_STICKERS[f].map((i) => colorOf(s[i]))));
}

// 4 cách nhìn (mặt trước | mặt phải) của mỗi PLL, theo 4 AUF
let views: Map<string, [SidePat, SidePat][]> | null = null;
export function pllViews(): Map<string, [SidePat, SidePat][]> {
  if (views) return views;
  views = new Map();
  for (const c of CFOP.steps.find((s) => s.id === 'pll')!.cases) {
    const s0 = caseStateFromAlg(c.algs[0]);
    views.set(c.name, ['', 'U', 'U2', "U'"].map((a) => { const p = sidePats(applyAlg(s0, a)); return [p[0], p[1]] as [SidePat, SidePat]; }));
  }
  return views;
}
// Những PLL có ít nhất một cách nhìn 2 mặt giống hệt về kiểu (dễ nhầm)
export function pllLookAlikes(name: string): string[] {
  const v = pllViews();
  const mine = new Set(v.get(name)!.map((x) => x.join('|')));
  return [...v.entries()].filter(([n, vs]) => n !== name && vs.some((x) => mine.has(x.join('|')))).map(([n]) => n);
}

export const PLL_GENERAL = [
  'Chỉ nhìn 2 mặt (trước + phải), mỗi mặt 3 sticker lớp trên. Tìm theo thứ tự: thanh 3 ô → đèn pha → khối 2 ô → hai đầu màu đối.',
  'Đèn pha = 2 góc cùng màu trên một mặt. Ô giữa cùng màu mặt kề hay màu đối diện sẽ tách H/Z, U, G, T…',
  'Một mặt có hai đầu là 2 màu đối nhau (vd đỏ–cam) chỉ gặp ở E, F, T, V, Y, Ga, Gc, Ra, Rb. E thì cả 4 mặt đều vậy.',
  'Có thanh 3 ô: chỉ có Ua, Ub, Ja, Jb, F. Cả 4 mặt đều đèn pha: H, Z. Cả 4 mặt đều khối 2 ô: Na, Nb.',
  'Luyện nhận diện xong mới luyện tốc độ: chậm mà đúng trước, rồi mới bấm nhanh.',
];

export const PLL_TIPS: Record<string, string> = {
  Aa: 'Chỉ góc đổi chỗ, cạnh đều đúng. Đèn pha ở mặt trái, mặt bên phải có khối 2 ô ở đầu xa đèn pha.',
  Ab: 'Gương của Aa: khối 2 ô ở đầu trái mặt trước, đèn pha ở mặt phải.',
  E: 'Không đèn pha, không khối, không thanh. Cả 4 mặt đều có hai góc đầu là 2 màu đối nhau.',
  F: 'Có thanh 3 ô ở một mặt; mặt đối diện có hai đầu màu đối; hai mặt còn lại 3 màu khác nhau.',
  Ga: 'Có 1 đèn pha (ô giữa màu kề) và 1 khối 2 ô ở mặt kề. Đèn pha bên trái, khối bên phải và nằm xa đèn pha.',
  Gb: 'Đèn pha có ô giữa màu đối. Khi đèn pha ở mặt trái thì mặt phải có khối 2 ô ở phía sau.',
  Gc: 'Gương của Ga: khối 2 ô bên trái (xa đèn pha), đèn pha (ô giữa màu kề) bên phải.',
  Gd: 'Đèn pha có ô giữa màu đối. Khi đèn pha ở mặt trái thì mặt phải có khối 2 ô ở phía trước.',
  H: 'Cả 4 mặt đều là đèn pha, ô giữa là màu đối diện (kiểu đỏ–cam–đỏ).',
  Ja: 'Một mặt là thanh 3 ô, 3 mặt còn lại đều có khối 2 ô nằm bên trái.',
  Jb: 'Một mặt là thanh 3 ô, 3 mặt còn lại đều có khối 2 ô nằm bên phải.',
  Na: 'Cả 4 mặt đều có khối 2 ô nằm bên phải.',
  Nb: 'Cả 4 mặt đều có khối 2 ô nằm bên trái.',
  Ra: 'Đèn pha (ô giữa màu kề) ở mặt trái, khối 2 ô ở mặt trước nằm sát đèn pha (khác A/G: khối ở đầu xa).',
  Rb: 'Đèn pha (ô giữa màu kề) ở mặt phải, khối 2 ô ở mặt trái nằm sát đèn pha.',
  T: 'Đèn pha có ô giữa màu đối; hai mặt kề đều có khối 2 ô nằm sát đèn pha; mặt đối diện hai đầu màu đối.',
  Ua: 'Có thanh 3 ô, 3 mặt còn lại là đèn pha. Đặt thanh ở trước: mặt trái có đèn pha ô giữa màu đối → Ua.',
  Ub: 'Có thanh 3 ô, 3 mặt còn lại là đèn pha. Đặt thanh ở trước: mặt phải có đèn pha ô giữa màu đối → Ub.',
  V: 'Hai khối 2 ô ở hai mặt kề, cùng chụm vào một góc; hai mặt còn lại hai đầu màu đối.',
  Y: 'Hai khối 2 ô ở hai mặt kề nhưng nằm ở hai đầu xa nhau (không chụm); hai mặt còn lại hai đầu màu đối.',
  Z: 'Cả 4 mặt đều là đèn pha, ô giữa là màu mặt kề.',
};

export const F2L_GENERAL = [
  'Chỉ nhìn 2 viên của cặp: góc trắng và cạnh cùng màu với ô trước-phải. Các viên khác tô xám.',
  'Bước 1: góc ở đâu (lớp trên hay trong ô)? Bước 2: sticker trắng của góc nhìn lên, ra trước hay sang phải?',
  'Bước 3: cạnh ở đâu, và màu nào của cạnh nhìn lên. So màu đó với màu sticker bên cạnh trắng trên góc: cùng màu hay khác màu sẽ tách các ca gần giống nhau.',
  'Cạnh ở lớp trên mà góc trắng nhìn lên: để ý cạnh đứng kề góc (đã ghép) hay tách rời.',
  'Ca ở lớp trên có thể nằm ở bất kỳ góc nào của mặt U: tưởng tượng xoay U (AUF) để đưa góc về trên ô trước-phải.',
];

export const OLL_GENERAL = [
  'Nhìn cạnh trước: không cạnh vàng (Dot), đường thẳng (Line), chữ L / mũi tên, hay chữ thập (đã xong cạnh, chỉ còn góc: OCLL).',
  'Rồi nhìn góc: đếm góc vàng trên mặt U, xem sticker vàng ở mặt bên tạo đèn pha (2 vàng cùng mặt) hay xoay vòng.',
  'Nhóm hình (Square, Lightning, Fish, Knight, P, W, C, T, Awkward…) đọc từ khối vàng 2x2 hay hình chữ trên mặt U.',
  'Phần lớn ca có cặp gương (trái/phải): học một ca rồi nhận diện ca gương bằng hướng đối xứng.',
];
export const OLL_GROUP_TIPS: Record<string, string> = {
  Dot: 'Chỉ có tâm vàng, không cạnh vàng nào. Phân biệt bằng số góc vàng và sticker vàng ở mặt bên.',
  Line: 'Hai cạnh vàng thẳng hàng với tâm (đường thẳng). Xem các góc tạo đèn pha hay xoay vòng.',
  L: 'Hai cạnh vàng tạo chữ L (mũi tên) với tâm, không góc vàng nào trên mặt U.',
  Square: 'Một khối vàng 2x2 ở góc mặt U (hình vuông).',
  Lightning: 'Hình tia chớp: các ô vàng trên U nối thành đường gấp khúc (zig-zag).',
  Fish: 'Hình con cá: các ô vàng trên U tạo thân cá chéo qua mặt.',
  Knight: 'Hình quân mã cờ vua: các ô vàng tạo chữ L dài như nước đi quân mã.',
  Awkward: 'Hình "khó chịu": không thuộc các hình quen thuộc khác, nhớ theo vị trí sticker vàng ở mặt bên.',
  P: 'Hình chữ P: khối 2x2 vàng thêm 1 cạnh (một đường + 2 góc kề).',
  T: 'Hình chữ T: một đường thẳng và 2 góc vàng ở một đầu.',
  C: 'Hình chữ C: hai góc vàng kề nhau + đường thẳng song song với chúng, chừa ô giữa.',
  W: 'Hình chữ W / bậc thang: góc và cạnh vàng xếp thành bậc thang.',
  OCLL: 'Chữ thập đã xong, chỉ còn định hướng góc (7 ca kinh điển).',
  CO: 'Bốn góc đã vàng hết, chỉ còn cạnh sai: H (đối diện) hoặc chữ L.',
};
// OCLL: dựa trên trạng thái ca trong app (đúng hướng cầm của công thức)
export const OLL_CASE_TIPS: Record<string, string> = {
  'oll-21': 'H (chữ thập đôi): không góc vàng trên U; mặt trước và sau mỗi mặt có 2 sticker vàng (đèn pha).',
  'oll-22': 'Pi: không góc vàng trên U; đèn pha vàng ở mặt trái, mặt trước và sau mỗi mặt 1 vàng.',
  'oll-23': 'Headlights (U): 2 góc vàng ở phía sau, đèn pha vàng ở mặt trước.',
  'oll-24': 'T (Chameleon): 2 góc vàng bên phải; 2 sticker vàng còn lại nhìn ra trước và sau.',
  'oll-25': 'Bowtie (L): 2 góc vàng chéo nhau (trước-trái, sau-phải); góc trước-phải có vàng nhìn ra trước.',
  'oll-26': 'Antisune: 1 góc vàng ở trước-phải; góc trước-trái có vàng nhìn ra trước.',
  'oll-27': 'Sune: 1 góc vàng ở trước-trái; góc trước-phải có vàng nhìn ra trước.',
};

export function tipFor(caseId: string, group: string, name: string): string | null {
  if (caseId.startsWith('pll-')) return PLL_TIPS[name] ?? null;
  if (caseId.startsWith('oll-')) return OLL_CASE_TIPS[caseId] ?? OLL_GROUP_TIPS[group] ?? null;
  return null;
}

// PLL còn lại của trạng thái đã xong OLL ('skip' nếu chỉ cần AUF), null nếu không phải trạng thái PLL
export function pllOf(s: State): string | null {
  if (solvesWithAuf('pll', s, '') !== null) return 'skip';
  for (const c of CFOP.steps.find((x) => x.id === 'pll')!.cases) if (solvesWithAuf('pll', s, c.algs[0]) !== null) return c.name;
  return null;
}
