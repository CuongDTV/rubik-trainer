// Vẽ cube 2D bằng SVG cho mọi NxN: nhìn từ trên (OLL/PLL/CLL), nhìn nghiêng 3 mặt, mặt bằng (net).
import { NxN, State, Face, Vec, FACE_FRAME, FACES } from './nxn';
import { CUBE3 } from './model';
import type { ViewKind } from '../data/types';
import { data } from '../store';

export const SCHEMES: Record<string, { name: string; colors: Record<Face, string> }> = {
  'yellow-blue': {
    name: 'Vàng trên, xanh dương trước, đỏ phải',
    colors: { U: '#ffd500', R: '#e8112d', F: '#1d5fe0', D: '#ffffff', L: '#ff8a00', B: '#14a33a' },
  },
  'yellow-green': {
    name: 'Vàng trên, xanh lá trước, cam phải',
    colors: { U: '#ffd500', R: '#ff8a00', F: '#14a33a', D: '#ffffff', L: '#e8112d', B: '#1d5fe0' },
  },
  'white-green': {
    name: 'Trắng trên, xanh lá trước, đỏ phải',
    colors: { U: '#ffffff', R: '#e8112d', F: '#14a33a', D: '#ffd500', L: '#ff8a00', B: '#1d5fe0' },
  },
};
export const GRAY = '#5a5f6b';
// Màu WCA cố định (trắng trên, xanh lá trước) cho scramble
export const WCA_COLORS: Record<Face, string> = { U: '#ffffff', R: '#e8112d', F: '#14a33a', D: '#ffd500', L: '#ff8a00', B: '#1d5fe0' };

export function faceColor(f: Face): string {
  return (SCHEMES[data.settings.scheme] ?? SCHEMES['yellow-blue']).colors[f];
}

const COLOR_NAMES: Record<string, string> = { '#ffd500': 'vàng', '#e8112d': 'đỏ', '#1d5fe0': 'xanh dương', '#ffffff': 'trắng', '#ff8a00': 'cam', '#14a33a': 'xanh lá' };
export const colorName = (f: Face): string => COLOR_NAMES[faceColor(f)] ?? f;

const zeros = (p: Vec) => p.filter((v) => v === 0).length;

// Màu sticker tại vị trí i theo kiểu hiển thị (mask)
export function stickerColor(s: State, i: number, view: ViewKind, g: NxN = CUBE3): string {
  const id = s[i];
  const c = g.colorOf(id);
  const h = (g.n - 1) / 2;
  const home = g.facelets[id].pos;
  const isCenter = g.n % 2 === 1 && zeros(home) === 2;
  switch (view) {
    case 'cll':
      // CLL: lớp U đủ màu (nhìn từ trên + dải bên), lớp dưới giữ nguyên
      return faceColor(c);
    case 'oll':
      if (g.facelets[i].pos[1] === h && !isCenter) return c === 'U' ? faceColor('U') : GRAY;
      return faceColor(c);
    case 'f2l':
      if (home[1] === h && !isCenter) return GRAY;
      return faceColor(c);
    case 'f2l-FL': case 'f2l-BR': case 'f2l-BL': // như f2l, bỏ màu 2 viên của ô còn trống
      if (home[1] < h && home[0] === (view[5] === 'L' ? -h : h) && home[2] === (view[4] === 'B' ? -h : h)) return GRAY;
      return stickerColor(s, i, 'f2l', g);
    case 'cmll':
      // cạnh lớp U và cạnh lớp giữa M => xám (chỉ góc + 2 block)
      if (!isCenter && zeros(home) === 1 && (home[1] === h || home[0] === 0)) return GRAY;
      return faceColor(c);
    case 'fb':
      // chỉ hiện block trái 1x2x3 (x = -h, y < h)
      if (home[0] === -h && home[1] < h) return faceColor(c);
      if (isCenter && home[0] === -h) return faceColor(c);
      return GRAY;
    case 'sb':
      if ((home[0] === -h || home[0] === h) && home[1] < h) return faceColor(c);
      if (isCenter && Math.abs(home[0]) === h) return faceColor(c);
      return GRAY;
    case 'eo': {
      // LSE EO: chỉ tô sticker U/D của cạnh để xem cạnh tốt/xấu
      if (zeros(home) === 1 && (home[1] !== 0) && home[0] === 0) return c === 'U' || c === 'D' ? faceColor(c) : GRAY;
      return faceColor(c);
    }
    case 'centers':
      // chỉ hiện tâm (bỏ góc và cạnh)
      if (zeros(home.map((v) => (Math.abs(v) === h ? 1 : 0)) as Vec) !== 2) return GRAY;
      return faceColor(c);
    default:
      return faceColor(c);
  }
}

const SVGNS = 'http://www.w3.org/2000/svg';

// Tô dấu hiệu nhận diện: sticker (theo vị trí) → màu viền, nét đứt; sticker khác làm mờ
export interface Highlight { marks: Record<number, { c: string; dash?: boolean }>; keepU?: boolean }
function hlAttrs(hl: Highlight | undefined, i: number, face: string, _sw: number): { fill: string } {
  if (!hl || hl.marks[i]) return { fill: '' };
  return { fill: face === 'U' && hl.keepU ? '' : ' fill-opacity="0.28"' };
}
const strokeSvg = (tag: string, pts: string, c: string, dash: boolean, w: number) =>
  `<${tag} ${pts} fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${w * 1.6} ${w * 1.1}"` : ''}/>`;

// Nhìn từ trên: mặt U + dải sticker bên
export function topViewSVG(s: State, view: ViewKind, size = 120, g: NxN = CUBE3, hl?: Highlight): string {
  const n = g.n;
  const h = (n - 1) / 2;
  const cell = 60 / n;
  const strip = 7;
  const gap = 1.6;
  // toạ độ lưới: -h-1 (dải trái) .. h+1 (dải phải)
  const coord = (v: number) => (v < -h ? 0 : v > h ? strip + n * cell : strip + (v + h) * cell);
  const span = (v: number) => (Math.abs(v) > h ? strip : cell);
  const total = 2 * strip + n * cell;
  let out = `<svg xmlns="${SVGNS}" viewBox="-1 -1 ${total + 2} ${total + 2}" width="${size}" height="${size}" class="cube2d">`;
  let over = '';
  g.facelets.forEach((f, i) => {
    if (f.pos[1] !== h) return;
    const gx = f.pos[0] + f.normal[0];
    const gz = f.pos[2] + f.normal[2];
    const x = coord(gx), y = coord(gz);
    const w = span(gx), hh = span(gz);
    const a = hlAttrs(hl, i, f.face, 1.4);
    out += `<rect x="${x + gap / 2}" y="${y + gap / 2}" width="${w - gap}" height="${hh - gap}" rx="2" fill="${stickerColor(s, i, view, g)}"${a.fill}/>`;
    const m = hl?.marks[i];
    if (m) over += strokeSvg('rect', `x="${x + gap / 2 - 0.3}" y="${y + gap / 2 - 0.3}" width="${w - gap + 0.6}" height="${hh - gap + 0.6}" rx="2.4"`, m.c, !!m.dash, 1.4);
  });
  return out + over + '</svg>';
}

function project(p: Vec): [number, number] {
  return [(p[0] - p[2]) * 0.866, (p[0] + p[2]) * 0.5 - p[1]];
}

// Nhìn nghiêng thấy U, F, R
export function isoViewSVG(s: State, view: ViewKind, size = 140, opts: { hideU?: boolean; hl?: Highlight } = {}, g: NxN = CUBE3): string {
  const sc = 3 / g.n; // chuẩn hoá về kích thước khối 3
  let polys = '';
  let over = '';
  g.facelets.forEach((f, i) => {
    if (!['U', 'F', 'R'].includes(f.face)) return;
    const fr = FACE_FRAME[f.face];
    const c: Vec = [0, 1, 2].map((k) => (f.pos[k] + fr.n[k] * 0.5) * sc) as Vec;
    const k = 0.46 * sc;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) =>
      project([0, 1, 2].map((j) => c[j] + a * k * fr.r[j] + b * k * fr.d[j]) as Vec));
    const fill = opts.hideU && f.face === 'U' ? GRAY : stickerColor(s, i, view, g);
    const pts = corners.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' ');
    const a = hlAttrs(opts.hl, i, f.face, 0.09);
    polys += `<polygon points="${pts}" fill="${fill}"${a.fill} stroke="#111" stroke-width="0.05" stroke-linejoin="round"/>`;
    const m = opts.hl?.marks[i];
    if (m) over += strokeSvg('polygon', `points="${pts}"`, m.c, !!m.dash, 0.09);
  });
  const outline = [[-1.5, 1.5, -1.5], [1.5, 1.5, -1.5], [1.5, -1.5, -1.5], [1.5, -1.5, 1.5], [-1.5, -1.5, 1.5], [-1.5, 1.5, 1.5]].map((p) => project(p as Vec));
  const bg = `<polygon points="${outline.map((p) => p.join(',')).join(' ')}" fill="#111" stroke="#111" stroke-width="0.12" stroke-linejoin="round"/>`;
  return `<svg xmlns="${SVGNS}" viewBox="-2.75 -3.15 5.5 6.3" width="${size}" height="${size * 1.145}" class="cube2d">${bg}${polys}${over}</svg>`;
}

export function caseSVG(s: State, view: ViewKind, size = 110, g: NxN = CUBE3): string {
  return view.startsWith('f2l-') || ['f2l', 'fb', 'sb', 'lse', 'eo', 'full', 'centers'].includes(view) ? isoViewSVG(s, view, size, {}, g) : topViewSVG(s, view, size, g);
}

// Mặt bằng 6 mặt (chữ thập): colors = 'wca' (trắng trên) hoặc 'scheme' (màu cài đặt)
export function netStateSVG(s: State, g: NxN, width = 220, colors: 'wca' | 'scheme' = 'wca'): string {
  const n = g.n;
  const off: Record<Face, [number, number]> = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
  const c = 30 / n;
  const pad = c * 0.06;
  let r = '';
  g.facelets.forEach((f, i) => {
    const [ox, oy] = off[f.face];
    const x = ox * 31 + f.col * c, y = oy * 31 + f.row * c;
    const face = g.colorOf(s[i]);
    const fill = colors === 'wca' ? WCA_COLORS[face] : faceColor(face);
    r += `<rect x="${(x + pad).toFixed(2)}" y="${(y + pad).toFixed(2)}" width="${(c - 2 * pad).toFixed(2)}" height="${(c - 2 * pad).toFixed(2)}" rx="${(c * 0.12).toFixed(2)}" fill="${fill}"/>`;
  });
  void FACES;
  return `<svg xmlns="${SVGNS}" viewBox="-1 -1 126 95" width="${width}" height="${(width * 95) / 126}" class="net">${r}</svg>`;
}
