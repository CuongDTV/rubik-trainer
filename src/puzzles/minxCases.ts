// Các ca lớp cuối Megaminx (4LLL): dựng ca, kiểm tra công thức, vẽ nhìn từ trên.
import { megaminx, MEGA_COLORS } from './twisty';

const GRAY = '#5a5f6b';
const AUF = ['', 'U', 'U2', "U2'", "U'"];

function layerSets() {
  const M = megaminx();
  const pU = M.perms.get('U')!;
  const inLL = M.stickers.map((st, i) => st.face === 'U' || pU[i] !== i);
  return { M, inLL };
}

export function minxCaseState(alg: string): number[] {
  const M = megaminx();
  const inv = invert(alg);
  for (const r of ['', 'y', 'y2', "y2'", "y'"]) {
    const t = M.applyAlg(M.applyAlg(M.solved(), r), inv);
    if (M.stickers.every((st, i) => st.kind !== 'center' || M.colorOf(t[i]) === st.face)) return t;
  }
  return M.applyAlg(M.solved(), inv);
}

// nghịch đảo công thức (có ngoặc, [..]*2, y)
export function invert(alg: string): string {
  const M = megaminx();
  const clean = alg.replace(/\[([^\]]*)\]\s*\*\s*(\d)/g, (_, a, n) => Array(+n).fill(a).join(' ')).replace(/[()[\]]/g, ' ').replace(/[’‘]/g, "'");
  return clean.split(/\s+/).filter(Boolean).reverse().map((tok) => {
    const m = /^([A-Za-z]+)(\d?)('?)$/.exec(tok);
    if (!m || !M.perms.has(m[1])) return '';
    return m[1] + m[2] + (m[3] ? '' : "'");
  }).filter(Boolean).join(' ');
}

const correct = (s: number[], i: number) => megaminx().colorOf(s[i]) === megaminx().stickers[i].face;
export function minxGoal(view: string, s: number[]): boolean {
  const { M, inLL } = layerSets();
  for (let i = 0; i < s.length; i++) if (!inLL[i] && !correct(s, i)) return false;
  const st = M.stickers;
  if (view === 'meo') return st.every((x, i) => !(x.face === 'U' && x.kind === 'edge') || M.colorOf(s[i]) === 'U');
  if (view === 'mco') return st.every((x, i) => x.face !== 'U' || M.colorOf(s[i]) === 'U');
  if (view === 'mep') return st.every((x, i) => !inLL[i] || x.kind !== 'edge' || correct(s, i)) && st.every((x, i) => x.face !== 'U' || M.colorOf(s[i]) === 'U');
  return M.isSolved(s);
}
export function minxSolvesWithAuf(view: string, s: number[], alg: string): string | null {
  const M = megaminx();
  for (const pre of AUF) {
    const t = M.applyAlg(M.applyAlg(s, pre), alg);
    for (const rot of ['', 'y', 'y2', "y2'", "y'"]) {
      const tr = M.applyAlg(t, rot);
      for (const post of AUF) if (minxGoal(view, M.applyAlg(tr, post))) return pre;
    }
  }
  return null;
}

export function minxTopSVG(s: number[], view: string, size = 110): string {
  const { M, inLL } = layerSets();
  let out = '';
  const items = M.stickers.map((st, i) => ({ st, i })).filter(({ i }) => inLL[i]);
  // vẽ sticker bên trước, mặt U sau
  items.sort((a, b) => (a.st.face === 'U' ? 1 : 0) - (b.st.face === 'U' ? 1 : 0));
  for (const { st, i } of items) {
    const c = M.colorOf(s[i]);
    let fill = MEGA_COLORS[c];
    if (view === 'meo') fill = st.kind === 'edge' && c === 'U' ? MEGA_COLORS.U : st.kind === 'center' ? MEGA_COLORS.U : GRAY;
    else if (view === 'mco') fill = c === 'U' ? MEGA_COLORS.U : GRAY;
    // sticker bên: đẩy ra ngoài một chút để thấy rõ
    const pts = st.poly3!.map((p) => {
      const k = st.face === 'U' ? 1 : 1.18;
      return `${(p[0] * k).toFixed(3)},${(p[2] * k).toFixed(3)}`;
    }).join(' ');
    out += `<polygon points="${pts}" fill="${fill}" stroke="#111" stroke-width="0.05" stroke-linejoin="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2.3 -2.3 4.6 4.6" width="${size}" height="${size}" class="cube2d">${out}</svg>`;
}
