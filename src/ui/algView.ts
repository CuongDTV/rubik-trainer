import { fingering } from '../fingers';
// Hiển thị công thức có fingertrick: {p} pinch, {u} push, {m} middle, {t} thumb, ↓/↑ regrip.
import { h } from './dom';

export type AlgToken = { kind: 'move'; text: string; ft?: string } | { kind: 'sym'; text: string };

export const FT_NAMES: Record<string, string> = { p: 'Pinch', u: 'Push', m: 'Middle', t: 'Thumb' };
const FT_VI: Record<string, string> = {
  p: 'Pinch: kẹp/kéo bằng ngón trỏ',
  u: 'Push: đẩy bằng ngón trỏ',
  m: 'Middle: dùng ngón giữa',
  t: 'Thumb: dùng ngón cái',
};

export function algTokens(alg: string): AlgToken[] {
  const s = alg.replace(/[’‘`´]/g, "'").replace(/⭣/g, '↓').replace(/⭡/g, '↑');
  const re = /((?:DBR|DBL|DB|DR|DL|BR|BL|[RLUDFBMESxyzrludfb])w?\d*'?)(?:\{([a-z])\})?|[↓↑]|[()[\]]|\*\d/g;
  const out: AlgToken[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[1]) out.push({ kind: 'move', text: m[1], ft: m[2] });
    else out.push({ kind: 'sym', text: m[0] });
  }
  return out;
}

export function hasFingertricks(alg: string) {
  return /\{[a-z]\}|[↓↑⭣⭡]/.test(alg);
}

function tokenEl(t: AlgToken): HTMLElement {
  if (t.kind === 'move')
    return h('span', { class: 'mv' + (t.ft ? ' ft-' + t.ft : ''), title: t.ft ? FT_VI[t.ft] : null }, t.text);
  if (t.text === '↓' || t.text === '↑')
    return h('span', { class: 'regrip', title: t.text === '↓' ? 'Regrip xuống' : 'Regrip lên' }, t.text);
  return h('span', { class: 'paren' }, t.text);
}

// Công thức dạng chữ có màu
export function algEl(alg: string, cls = 'alg'): HTMLElement {
  const el = h('span', { class: cls });
  algTokens(alg).forEach((t, i, arr) => {
    const prev = arr[i - 1];
    const noSpace = (t.kind === 'sym' && (t.text === ')' || t.text === ']')) || (prev && prev.kind === 'sym' && (prev.text === '(' || prev.text === '['));
    if (i > 0 && !noSpace) el.appendChild(document.createTextNode(' '));
    el.appendChild(tokenEl(t));
  });
  return el;
}

// Từng token cho player (trả thêm chỉ số nước đi tương ứng)
export function algPlayerEls(alg: string): { el: HTMLElement; moveIdx: number }[] {
  let k = 0;
  return algTokens(alg).map((t) => ({ el: tokenEl(t), moveIdx: t.kind === 'move' ? k++ : -1 }));
}

export function ftLegend(): HTMLElement {
  return h('div', { class: 'ft-legend small' },
    ...Object.keys(FT_NAMES).map((k) => h('span', { class: 'mv ft-' + k, title: FT_VI[k] }, FT_NAMES[k])),
    h('span', { class: 'muted' }, '↓ regrip xuống · ↑ regrip lên'));
}

// ===== dòng ngón bấm (mô phỏng 2 tay từ home grip), đánh dấu chỗ phải đổi tay cầm =====
const SHORT: [RegExp, string][] = [[/cổ tay phải/, 'cổ tay P'], [/cổ tay trái/, 'cổ tay T'], [/trỏ \+ giữa phải/, 'trỏ+giữa P'], [/trỏ \+ giữa trái/, 'trỏ+giữa T'], [/áp út \+ giữa phải/, 'áp út+giữa P'], [/phải/, 'P'], [/trái/, 'T']];
const shortF = (f: string) => { for (const [re, t] of SHORT) if (re.test(f)) return f.replace(re, t).replace(/\s*\(.*\)/, ''); return f; };
export function fingerLine(alg: string, compact = false): HTMLElement {
  const fg = fingering(alg);
  const rg = fg.moves.filter((m) => m.regrip).length;
  return h('div', { class: 'finger-line' + (compact ? ' compact' : '') },
    ...fg.moves.map((m) => h('span', { class: 'fm' + (m.regrip ? ' regrip' : ''), title: (m.regrip ? m.regrip + ', rồi ' : '') + m.finger }, h('b', {}, m.move), h('small', {}, (m.regrip ? '⟳ ' : '') + shortF(m.finger)))),
    h('span', { class: 'muted small' }, ` điểm tay ${fg.cost}${rg ? ` · ${rg} lần đổi tay cầm` : ' · liền mạch'}`));
}
