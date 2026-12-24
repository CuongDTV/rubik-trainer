// Mẹo nhận diện bằng hình: tô viền các dấu hiệu (đèn pha, khối, thanh…) trên hình ca, làm mờ phần còn lại.
import { h } from './ui/dom';
import { colorOf, State } from './cube/model';
import { isoViewSVG, topViewSVG, Highlight } from './cube/render2d';
import { SIDE_STICKERS, sidePat, SidePat } from './recogTips';

export const MARK = { bar: '#ffffff', lights: '#ff4fd8', block: '#22e3ff', opp: '#ffffff' };

function marksFor(p: SidePat, idx: number[], out: Highlight['marks']) {
  const [a, m, b] = idx;
  if (p === 'bar3') for (const i of idx) out[i] = { c: MARK.bar };
  else if (p === 'lights-adj') { out[a] = out[b] = { c: MARK.lights }; }
  else if (p === 'lights-opp') { out[a] = out[b] = { c: MARK.lights }; out[m] = { c: MARK.opp, dash: true }; }
  else if (p === 'block-L') { out[a] = out[m] = { c: MARK.block }; }
  else if (p === 'block-R') { out[m] = out[b] = { c: MARK.block }; }
  else if (p === 'outer-opp') { out[a] = out[b] = { c: MARK.opp, dash: true }; }
}

// PLL: mọi mặt bên (hoặc chỉ trước + phải)
export function pllHighlight(s: State, sides = ['F', 'R', 'B', 'L']): Highlight {
  const marks: Highlight['marks'] = {};
  for (const f of sides) marksFor(sidePat(s, f), SIDE_STICKERS[f], marks);
  return { marks };
}
// OLL: sticker vàng ở mặt bên (đèn pha vàng, thanh vàng…); mặt trên giữ nguyên
export function ollHighlight(s: State): Highlight {
  const marks: Highlight['marks'] = {};
  for (const f of ['F', 'R', 'B', 'L']) {
    const idx = SIDE_STICKERS[f];
    const y = idx.map((i) => colorOf(s[i]) === 'U');
    if (y[0] && y[1] && y[2]) idx.forEach((i) => (marks[i] = { c: MARK.bar }));
    else if (y[0] && y[2]) { marks[idx[0]] = marks[idx[2]] = { c: MARK.lights }; }
    else if (y[0] && y[1]) { marks[idx[0]] = marks[idx[1]] = { c: MARK.block }; }
    else if (y[1] && y[2]) { marks[idx[1]] = marks[idx[2]] = { c: MARK.block }; }
    else idx.forEach((i, k) => { if (y[k]) marks[i] = { c: MARK.bar, dash: true }; });
  }
  return { marks, keepU: true };
}

export function visualSVG(kind: 'pll' | 'oll', s: State, mode: 'top' | 'iso', size: number): string {
  if (kind === 'pll') return mode === 'iso' ? isoViewSVG(s, 'full', size, { hl: pllHighlight(s, ['F', 'R']) }) : topViewSVG(s, 'pll', size, undefined, pllHighlight(s));
  return mode === 'iso' ? isoViewSVG(s, 'oll', size, { hl: ollHighlight(s) }) : topViewSVG(s, 'oll', size, undefined, ollHighlight(s));
}

const sw = (c: string, dash = false) => h('span', { class: 'mk' + (dash ? ' dash' : ''), style: `border-color:${c}` });
export function legendEl(kind: 'pll' | 'oll'): HTMLElement {
  return kind === 'pll'
    ? h('div', { class: 'mk-legend' },
      h('span', {}, sw(MARK.lights), 'đèn pha'), h('span', {}, sw(MARK.block), 'khối 2 ô'), h('span', {}, sw(MARK.bar), 'thanh 3 ô'),
      h('span', {}, sw(MARK.opp, true), 'hai đầu / ô giữa màu đối'), h('span', { class: 'muted' }, 'mờ = không phải dấu hiệu'))
    : h('div', { class: 'mk-legend' },
      h('span', {}, sw(MARK.lights), 'đèn pha vàng'), h('span', {}, sw(MARK.block), '2 vàng cạnh nhau'), h('span', {}, sw(MARK.bar), '3 vàng một mặt'), h('span', {}, sw(MARK.bar, true), 'vàng lẻ ở mặt bên'));
}
