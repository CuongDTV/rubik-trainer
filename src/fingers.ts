// Mô phỏng 2 tay khi xoay (bắt đầu từ home grip) và tìm cách bấm rẻ nhất cho một chuỗi nước.
// Trạng thái mỗi tay = vị trí cổ tay: -1 / 0 (home) / +1.
//  · tay phải: R đưa cổ tay 0 → +1 (ngón cái xuống dưới), R' đưa 0 → -1
//  · tay trái: L' đưa 0 → +1, L đưa 0 → -1 (đối xứng với tay phải)
// Mỗi nước có vài cách bấm (ngón nào, cần cổ tay ở đâu, xong cổ tay ở đâu, tốn bao nhiêu).
// Nếu không bấm được từ tư thế hiện tại thì phải đổi tay cầm (regrip), tốn thêm thời gian.
// Quy hoạch động trên 9 tư thế (3 × 3) cho cách bấm rẻ nhất, kèm ghi chú ngón cho từng nước.
import { parseAlg } from './cube/model';

type W = -1 | 0 | 1;
interface Opt { hand: 'R' | 'L' | '2'; finger: string; need: (w: W) => boolean; next: (w: W) => W; cost: number }
const any = () => true;
const keep = (w: W) => w;
const in_ = (...a: W[]) => (w: W) => a.includes(w);
const REGRIP = 1.0; // dừng lại đổi tay cầm 1 tay
const ROT = { x: 1.4, y: 1.3, z: 2.0 } as Record<string, number>; // xoay cả khối, sau đó 2 tay về home

// cổ tay: dịch +1 / -1, không vượt quá ±1
const wrist = (d: number) => ({ need: (w: W) => w + d >= -1 && w + d <= 1, next: (w: W) => (w + d) as W });
function options(base: string, amt: number): Opt[] {
  const cw = amt === 1, ccw = amt === 3, dbl = amt === 2;
  const o: Opt[] = [];
  const R = (finger: string, need: (w: W) => boolean, next: (w: W) => W, cost: number) => o.push({ hand: 'R', finger, need, next, cost });
  const L = (finger: string, need: (w: W) => boolean, next: (w: W) => W, cost: number) => o.push({ hand: 'L', finger, need, next, cost });
  switch (base) {
    case 'R': case 'r': {
      const k = base === 'r' ? 0.15 : 0;
      if (cw) { const t = wrist(1); R('cổ tay phải ↑', t.need, t.next, 1 + k); }
      if (ccw) { const t = wrist(-1); R('cổ tay phải ↓', t.need, t.next, 1 + k); }
      if (dbl) { R('cổ tay phải ×2', in_(-1), () => 1, 1.3 + k); R('cổ tay phải ×2', in_(1), () => -1, 1.35 + k); R('cổ tay phải ×2', in_(0), () => 1, 1.6 + k); }
      break;
    }
    case 'L': case 'l': {
      const k = base === 'l' ? 0.2 : 0.1;
      if (ccw) { const t = wrist(1); L('cổ tay trái ↑', t.need, t.next, 1 + k); }
      if (cw) { const t = wrist(-1); L('cổ tay trái ↓', t.need, t.next, 1 + k); }
      if (dbl) { L('cổ tay trái ×2', in_(-1), () => 1, 1.35 + k); L('cổ tay trái ×2', in_(1), () => -1, 1.4 + k); L('cổ tay trái ×2', in_(0), () => 1, 1.65 + k); }
      break;
    }
    case 'U': case 'u': {
      const k = base === 'u' ? 0.6 : 0;
      // sau R (cổ tay phải ↑) trỏ phải chỉ đẩy được U, không U2; sau R' thì không với tới U
      // tay trái đối xứng: sau L' (cổ tay trái ↑) trỏ trái chỉ kéo được U'; sau L thì không được
      if (cw) { R('trỏ phải', in_(0, 1), keep, 1 + k); L('cái trái', in_(0), keep, 2.0 + k); }
      if (ccw) { L('trỏ trái', in_(0, 1), keep, 1 + k); R('cái phải', in_(0), keep, 2.0 + k); }
      if (dbl) { R('trỏ + giữa phải', in_(0), keep, 1.4 + k); L('trỏ + giữa trái', in_(0), keep, 1.5 + k); }
      break;
    }
    case 'D': case 'd': {
      const k = base === 'd' ? 0.5 : 0;
      if (cw) L('áp út trái', in_(0), keep, 1.3 + k);
      if (ccw) R('áp út phải', in_(0), keep, 1.3 + k);
      if (dbl) { L('áp út trái ×2', in_(0), keep, 1.8 + k); R('áp út phải ×2', in_(0), keep, 1.8 + k); }
      break;
    }
    case 'F': case 'f': {
      const k = base === 'f' ? 0.3 : 0;
      if (cw) { R('trỏ phải (mặt trước)', in_(-1), keep, 1.4 + k); R('cái phải', in_(0), keep, 2.0 + k); }
      if (ccw) { L('cái trái', in_(0), keep, 1.6 + k); R('trỏ phải kéo', in_(-1), keep, 1.8 + k); }
      if (dbl) { R('trỏ phải ×2', in_(-1), keep, 2.1 + k); L('cái trái ×2', in_(0), keep, 2.3 + k); }
      break;
    }
    case 'B': case 'b': {
      const k = base === 'b' ? 0.3 : 0;
      if (ccw) R('áp út phải (mặt sau)', in_(0), keep, 2.4 + k);
      if (cw) L('áp út trái (mặt sau)', in_(0), keep, 2.5 + k);
      if (dbl) { R('áp út phải ×2', in_(0), keep, 2.6 + k); L('áp út trái ×2', in_(0), keep, 2.7 + k); }
      break;
    }
    case 'M': {
      if (ccw) R('áp út phải đẩy lên', in_(0, 1), keep, 1.3);
      if (cw) R('trỏ phải kéo xuống', in_(0, 1), keep, 1.5);
      if (dbl) R('áp út + giữa phải', in_(0, 1), keep, 1.8);
      break;
    }
    case 'S': o.push({ hand: '2', finger: 'trỏ 2 tay', need: any, next: keep, cost: dbl ? 3 : 2.4 }); break;
    case 'E': o.push({ hand: '2', finger: 'áp út 2 tay', need: any, next: keep, cost: dbl ? 2.8 : 2.2 }); break;
  }
  return o;
}

export interface Fingering { cost: number; moves: { move: string; finger: string; regrip?: string; rw: W; lw: W }[] }
const memo = new Map<string, Fingering>();
const S = (r: W, l: W) => (r + 1) * 3 + (l + 1);
const WS: W[] = [-1, 0, 1];

export function fingering(alg: string): Fingering {
  const hit = memo.get(alg);
  if (hit) return hit;
  const mv = parseAlg(alg);
  const INF = 1e9;
  let dp = new Array(9).fill(INF); dp[S(0, 0)] = 0;
  // back[i][s] = { prev, choice, regrip }
  const back: { prev: number; finger: string; regrip: string; mid: number }[][] = [];
  for (const m of mv) {
    const nd = new Array(9).fill(INF);
    const bk: { prev: number; finger: string; regrip: string; mid: number }[] = new Array(9);
    const name = m.base + (m.amount === 2 ? '2' : m.amount === 3 ? "'" : '');
    if (m.base in ROT) {
      const c = ROT[m.base] * (m.amount === 2 ? 1.4 : 1);
      let bp = -1;
      for (let s = 0; s < 9; s++) if (dp[s] < INF && (bp < 0 || dp[s] < dp[bp])) bp = s;
      if (bp >= 0) { nd[S(0, 0)] = dp[bp] + c; bk[S(0, 0)] = { prev: bp, finger: 'xoay cả khối', regrip: '', mid: bp }; }
    } else {
      const opts = options(m.base, m.amount);
      if (!opts.length) { // nước lạ: coi như tốn 2.5, không đổi tư thế
        for (let s = 0; s < 9; s++) if (dp[s] < INF) { nd[s] = dp[s] + 2.5; bk[s] = { prev: s, finger: '?', regrip: '', mid: s }; }
      }
      for (let s = 0; s < 9; s++) {
        if (dp[s] >= INF) continue;
        const r0 = WS[Math.floor(s / 3)], l0 = WS[s % 3];
        for (const op of opts) {
          // tay bấm cần đúng tư thế; nếu không thì đổi tay cầm trước (chỉ tay đó)
          const cands: { r: W; l: W; rc: number; txt: string }[] = [];
          if (op.hand === 'R') for (const r of WS) { if (op.need(r)) cands.push({ r, l: l0, rc: r === r0 ? 0 : REGRIP, txt: r === r0 ? '' : 'đổi tay cầm phải' }); }
          else if (op.hand === 'L') for (const l of WS) { if (op.need(l)) cands.push({ r: r0, l, rc: l === l0 ? 0 : REGRIP, txt: l === l0 ? '' : 'đổi tay cầm trái' }); }
          else cands.push({ r: r0, l: l0, rc: 0, txt: '' });
          for (const c of cands) {
            const nr = op.hand === 'R' ? op.next(c.r) : c.r;
            const nl = op.hand === 'L' ? op.next(c.l) : c.l;
            const v = dp[s] + c.rc + op.cost;
            const ns = S(nr, nl);
            if (v < nd[ns]) { nd[ns] = v; bk[ns] = { prev: s, finger: op.finger, regrip: c.txt, mid: S(c.r, c.l) }; }
          }
        }
      }
    }
    back.push(bk);
    dp = nd;
    void name;
  }
  let end = 0;
  for (let s = 1; s < 9; s++) if (dp[s] < dp[end]) end = s;
  const out: Fingering = { cost: mv.length ? Math.round(dp[end] * 100) / 100 : 0, moves: [] };
  for (let i = mv.length - 1, s = end; i >= 0; i--) {
    const b = back[i][s];
    const m = mv[i];
    out.moves.unshift({ move: m.base + (m.amount === 2 ? '2' : m.amount === 3 ? "'" : ''), finger: b.finger, regrip: b.regrip || undefined, rw: WS[Math.floor(s / 3)], lw: WS[s % 3] });
    s = b.prev;
  }
  if (memo.size > 50000) memo.clear();
  memo.set(alg, out);
  return out;
}
export const fingerCost = (alg: string) => fingering(alg).cost;
export const regrips = (alg: string) => fingering(alg).moves.filter((m) => m.regrip).length;
const wtxt = (w: W, hand: string) => (w === 0 ? `${hand}: home` : `${hand}: cổ tay ${w > 0 ? '↑' : '↓'}`);
export const gripText = (m: { rw: W; lw: W }) => `${wtxt(m.lw, 'trái')} · ${wtxt(m.rw, 'phải')}`;

// ===== hình 2 bàn tay (SVG đơn giản): cổ tay nghiêng theo tư thế, ngón đang bấm được tô sáng =====
const FINGERS = ['cái', 'trỏ', 'giữa', 'áp út', 'út'];
function handSVG(side: 'L' | 'R', w: W, active: string | null, x0: number): string {
  const sg = side === 'R' ? 1 : -1;
  const ang = w * 22 * (side === 'R' ? -1 : 1);
  const on = (f: string) => !!active && active.includes(f);
  const wristOn = !!active && active.includes('cổ tay');
  const col = (hit: boolean) => (hit ? 'var(--accent, #ffb400)' : 'var(--hand, #c9a27e)');
  // ngón: cái ở dưới (phía trước), trỏ trên cùng ôm mặt U; ngón chĩa vào trong (về phía cube)
  const fs = FINGERS.map((f, i) => {
    const y = [52, 6, 18, 30, 42][i], len = [26, 34, 36, 33, 26][i];
    const x = sg > 0 ? -len - 6 : 6;
    return `<rect x="${x}" y="${y - 5}" width="${len}" height="10" rx="5" fill="${col(on(f) && !(f === 'giữa' && !on('giữa')))}" stroke="#0006"/>`;
  }).join('');
  const palm = `<rect x="${sg > 0 ? -8 : -22}" y="0" width="30" height="62" rx="10" fill="${col(wristOn)}" stroke="#0006"/>`;
  return `<g transform="translate(${x0},20) rotate(${ang} 0 30)">${palm}${fs}</g>`;
}
export function handsSVG(m: { rw: W; lw: W; finger: string } | null, width = 220): string {
  const f = m?.finger ?? '';
  const right = f.includes('phải') || (f.includes('2 tay')) ? f : null;
  const left = f.includes('trái') || (f.includes('2 tay')) ? f : null;
  return `<svg viewBox="0 0 220 102" width="${width}" class="hands-svg"><rect x="80" y="20" width="60" height="60" rx="6" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/>`
    + handSVG('L', m?.lw ?? 0, left, 50) + handSVG('R', m?.rw ?? 0, right, 170)
    + `<text x="40" y="98" font-size="10" fill="currentColor" opacity=".7" text-anchor="middle">Tay trái</text><text x="180" y="98" font-size="10" fill="currentColor" opacity=".7" text-anchor="middle">Tay phải</text></svg>`;
}
