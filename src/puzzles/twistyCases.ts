// Ca công thức cho các puzzle "twisty" (Megaminx, Pyraminx, Skewb): dựng ca, kiểm tra công thức, hình ca, 3D.
import { megaminx, pyraminx, skewb, Twisty, MEGA_COLORS, PYRA_COLORS, SKEWB_COLORS, twistyNetSVG } from './twisty';
import { minxGoal, minxTopSVG } from './minxCases';

type V3 = [number, number, number];
export interface TwCfg {
  t: () => Twisty;
  colors: Record<string, string>; // màu hiển thị ca
  cam: V3;
  pre: string[]; // AUF / xoay trước công thức
  post: string[]; // AUF sau công thức
  rots: string[]; // xoay cả khối được chấp nhận khi kiểm tra
  caseRots?: string[]; // xoay để chuẩn hoá trạng thái ca (mặc định = rots)
  goal: (view: string, s: number[]) => boolean;
  svg: (s: number[], view: string, size: number) => string;
  hint: string;
}

const MA = ['', 'U', 'U2', "U2'", "U'"];
const GRAY = '#5a5f6b';

// Skewb: luyện với lớp đầu ở dưới → hiển thị trắng dưới, vàng trên
export const SKEWB_CASE_COLORS: Record<string, string> = { ...SKEWB_COLORS, U: SKEWB_COLORS.D, D: SKEWB_COLORS.U };

function pyraGoal(_view: string, s: number[]): boolean {
  const P = pyraminx();
  return P.stickers.every((st, i) => st.kind === 'tip' || P.colorOf(s[i]) === st.face);
}
function skewbGoal(view: string, s: number[]): boolean {
  const S = skewb();
  return S.stickers.every((st, i) => (view === 'skc' && st.kind === 'center' && st.face !== 'D') || S.colorOf(s[i]) === st.face);
}

// Skewb nhìn từ trên: mặt U + nửa trên các mặt bên gập ra ngoài
function skewbTopSVG(s: number[], view: string, size: number): string {
  const S = skewb();
  let out = '';
  S.stickers.forEach((st, i) => {
    const n = st.face;
    if (n === 'D' || (n !== 'U' && st.c[1] < -0.3)) return;
    const c = S.colorOf(s[i]);
    let fill = SKEWB_CASE_COLORS[c];
    if (view === 'skc' && st.kind === 'center') fill = GRAY;
    const nx = n === 'R' ? 1 : n === 'L' ? -1 : 0, nz = n === 'F' ? 1 : n === 'B' ? -1 : 0;
    const pts = st.poly3!.map((p) => {
      const k = n === 'U' ? 0 : (1 - p[1]) * 0.55;
      return `${(p[0] + nx * (k + 0.08)).toFixed(3)},${(p[2] + nz * (k + 0.08)).toFixed(3)}`;
    }).join(' ');
    out += `<polygon points="${pts}" fill="${fill}" stroke="#111" stroke-width="0.05" stroke-linejoin="round"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2.3 -2.3 4.6 4.6" width="${size}" height="${size}" class="cube2d">${out}</svg>`;
}

const CFG: Record<string, TwCfg> = {
  minx: {
    t: megaminx, colors: MEGA_COLORS, cam: [0, 4.2, 4.6], pre: MA, post: MA, rots: ['', 'y', 'y2', "y2'", "y'"],
    goal: minxGoal, svg: minxTopSVG, hint: 'Cầm Megaminx: vàng trên, xanh lá trước',
  },
  pyram: {
    t: pyraminx, colors: PYRA_COLORS, cam: [4.6, 1.6, 3.0], caseRots: [''], pre: ['', 'y', "y'", 'U', "U'"], post: ['', 'U', "U'"], rots: ['', 'y', "y'"],
    goal: pyraGoal, svg: (s, _v, size) => twistyNetSVG(pyraminx(), s, PYRA_COLORS, size), hint: 'Cầm vàng dưới, xanh lá trước',
  },
  skewb: {
    t: skewb, colors: SKEWB_CASE_COLORS, cam: [3.2, 3.2, 5], caseRots: [''], pre: ['', 'y', 'y2', "y'"], post: [''], rots: ['', 'y', 'y2', "y'"],
    goal: skewbGoal, svg: skewbTopSVG, hint: 'Cầm lớp đầu (trắng) ở dưới, vàng trên, xanh lá trước',
  },
};
export function twCfg(puzzle: string | undefined): TwCfg | null {
  return (puzzle && CFG[puzzle]) || null;
}

// nghịch đảo công thức (ngoặc, [..]*2, xoay)
export function twInvert(t: Twisty, alg: string): string {
  const clean = alg.replace(/\[([^\]]*)\]\s*\*\s*(\d)/g, (_, a, n) => Array(+n).fill(a).join(' ')).replace(/\{[^}]*\}/g, ' ').replace(/[()[\]]/g, ' ').replace(/[’‘]/g, "'");
  return clean.split(/\s+/).filter(Boolean).reverse().map((tok) => {
    const m = /^([A-Za-z]+)(\d?)('?)$/.exec(tok);
    if (!m || !t.perms.has(m[1])) return '';
    return m[1] + m[2] + (m[3] ? '' : "'");
  }).filter(Boolean).join(' ');
}

// Trạng thái ca = nghịch đảo công thức trên khối đã giải, xoay để nhiều sticker đúng chỗ nhất
export function twCaseState(cfg: TwCfg, alg: string): number[] {
  const t = cfg.t();
  const inv = twInvert(t, alg);
  let best: number[] = [], bs = -1;
  for (const r of cfg.caseRots ?? cfg.rots) {
    const s = t.applyAlg(t.applyAlg(t.solved(), r), inv);
    const sc = t.stickers.reduce((a, st, i) => a + (st.kind === 'center' && t.colorOf(s[i]) === st.face ? 100 : 0) + (t.colorOf(s[i]) === st.face ? 1 : 0), 0);
    if (sc > bs) { bs = sc; best = s; }
  }
  return best;
}

// AUF/xoay cần làm trước công thức; null nếu công thức không giải được ca
export function twSolvesWithAuf(cfg: TwCfg, view: string, s: number[], alg: string): string | null {
  const t = cfg.t();
  for (const pre of cfg.pre) {
    const a = t.applyAlg(t.applyAlg(s, pre), alg);
    for (const rot of cfg.rots) {
      const tr = t.applyAlg(a, rot);
      for (const post of cfg.post) if (cfg.goal(view, t.applyAlg(tr, post))) return pre;
    }
  }
  return null;
}

// Biến thể ngẫu nhiên (AUF trước/sau)
export function twVariant(cfg: TwCfg, alg: string): { state: number[]; setup: string } {
  const t = cfg.t();
  const rnd = (a: string[]) => a[Math.floor(Math.random() * a.length)];
  const auf = cfg.post.length > 1 ? cfg.post : [''];
  let setup = `${rnd(auf)} ${twInvert(t, alg)} ${rnd(auf)}`;
  // không có AUF (Skewb): nhìn ca từ một phía ngẫu nhiên
  if (auf.length === 1 && cfg.pre.includes('y')) { const r = rnd(cfg.pre.filter((x) => /^y/.test(x) || !x)); if (r) setup = `${r} ${setup} ${twInvert(t, r)}`; }
  setup = setup.replace(/\s+/g, ' ').trim();
  return { state: t.applyAlg(t.solved(), setup), setup };
}
