// Chuẩn WCA: tráo khi cầm trắng trên, xanh lá trước. Sau đó xoay cả khối về hướng luyện (vàng trên...).
import { parseAlg, algToString, Move, State, solved, applyAlg, FACELETS, colorOf } from './cube/model';
import { data } from './store';
import { faceColor } from './cube/render2d';
import type { Face } from './cube/model';

// bảng đổi nước đi: tên mới + có đảo chiều không
type Tbl = Record<string, [string, boolean]>;
const X2: Tbl = { U: ['D', false], D: ['U', false], F: ['B', false], B: ['F', false], u: ['d', false], d: ['u', false], f: ['b', false], b: ['f', false], E: ['E', true], S: ['S', true], y: ['y', true], z: ['z', true] };
const Z2: Tbl = { U: ['D', false], D: ['U', false], R: ['L', false], L: ['R', false], u: ['d', false], d: ['u', false], r: ['l', false], l: ['r', false], M: ['M', true], E: ['E', true], x: ['x', true], y: ['y', true] };

export const SCHEME_ROT: Record<string, { rot: string; tbl: Tbl | null }> = {
  'yellow-blue': { rot: 'x2', tbl: X2 },
  'yellow-green': { rot: 'z2', tbl: Z2 },
  'white-green': { rot: '', tbl: null },
};

export function currentRot() {
  return SCHEME_ROT[data.settings.scheme] ?? SCHEME_ROT['yellow-blue'];
}

// scramble (theo hướng luyện) -> scramble theo hướng WCA (trắng trên, xanh lá trước)
export function toWca(scramble: string): string {
  const { tbl } = currentRot();
  if (!tbl) return scramble;
  const out: Move[] = parseAlg(scramble).map((m) => {
    const t = tbl[m.base];
    if (!t) return m;
    return { base: t[0], amount: t[1] ? (4 - m.amount) % 4 : m.amount };
  });
  return algToString(out);
}

// Màu WCA cố định theo mặt khi cầm chuẩn
const WCA_COLORS: Record<string, string> = { U: '#ffffff', R: '#e8112d', F: '#14a33a', D: '#ffd500', L: '#ff8a00', B: '#1d5fe0' };

// Hình mặt bằng (net) của cube sau khi tráo theo hướng WCA
// practice=true: scramble theo hướng luyện, tô màu theo cài đặt màu (vàng trên...)
export function netSVG(wcaScramble: string, width = 220, practice = false, show?: (stickerId: number) => boolean): string {
  const s: State = applyAlg(solved(), wcaScramble);
  const col = (f: string) => (practice ? faceColor(f as Face) : WCA_COLORS[f]);
  const off: Record<string, [number, number]> = { U: [3, 0], L: [0, 3], F: [3, 3], R: [6, 3], B: [9, 3], D: [3, 6] };
  const c = 10;
  let r = '';
  FACELETS.forEach((f, i) => {
    const k = i % 9;
    const [ox, oy] = off[f.face];
    const x = (ox + (k % 3)) * c, y = (oy + Math.floor(k / 3)) * c;
    r += `<rect x="${x + 0.6}" y="${y + 0.6}" width="${c - 1.2}" height="${c - 1.2}" rx="1.2" fill="${show && !show(s[i]) ? '#3a3f4d' : col(colorOf(s[i]))}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 122 92" width="${width}" height="${(width * 92) / 122}" class="net">${r}</svg>`;
}

export function wcaHint(forCases: boolean): string {
  const { rot } = currentRot();
  const base = 'Cầm trắng trên, xanh lá trước (chuẩn WCA)';
  if (!forCases || !rot) return base;
  return `${base}. Tráo xong xoay ${rot} để ${rot === 'x2' ? 'vàng trên, xanh dương trước' : 'vàng trên, xanh lá trước'} rồi giải.`;
}
