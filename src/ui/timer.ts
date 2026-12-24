// Timer giải full: scramble trạng thái ngẫu nhiên (chuẩn WCA), ao5/ao12.
import { h, clear, fmtTime, ask } from './dom';
import { data, save, Solve, solvesOf } from '../store';
import { StackTimer } from './stackTimer';
import { puzzle } from '../puzzles/registry';
import { openScanScramble } from './scan';
import { records, newRecords, recordsEl, celebrate, chartsPanel, REC_LABEL } from './timerCharts';

function value(s: Solve) {
  return s.penalty === -1 ? Infinity : s.ms + (s.penalty === 2 ? 2000 : 0);
}
export function aoN(solves: Solve[], n: number): number {
  if (solves.length < n) return NaN;
  const v = solves.slice(-n).map(value).sort((a, b) => a - b);
  const trim = Math.ceil(n * 0.05);
  const mid = v.slice(trim, n - trim);
  if (mid.some((x) => !isFinite(x))) return Infinity;
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}
const fmt = (ms: number) => (ms === Infinity ? 'DNF' : fmtTime(ms));

export function timerView(): HTMLElement {
  const pz = puzzle(data.settings.puzzle);
  const root = h('div', { class: 'view timer-view' });
  const scrambleEl = h('div', { class: 'scramble' + (pz.id === '333' || pz.id === '222' ? '' : ' long') }, '…');
  const netBox = h('div', { class: 'net-box' });
  const statsEl = h('div', { class: 'timer-stats' });
  const listEl = h('div', { class: 'solve-list' });
  const recEl = h('div');
  const chartEl = h('div');
  const timer = new StackTimer();
  let scramble = '';
  let nextScr: Promise<string> = pz.scramble();

  async function newScramble() {
    scrambleEl.textContent = 'Đang tạo scramble…';
    timer.enabled = false;
    scramble = await nextScr;
    nextScr = pz.scramble();
    scrambleEl.textContent = scramble;
    optEl.textContent = '';
    netBox.innerHTML = pz.preview ? pz.preview(scramble) : '';
    timer.enabled = true;
  }

  timer.inspection = data.settings.inspection;
  const optEl = h('div', { class: 'muted small opt-sol' });
  timer.onStop = (ms, penalty) => {
    if (pz.optimal) { const sc = scramble; setTimeout(() => { optEl.textContent = `Lời giải tối ưu cho scramble vừa rồi: ${pz.optimal!(sc)}`; }, 0); }
    const before = records(solvesOf(pz.id));
    solvesOf(pz.id).push({ t: Date.now(), ms: Math.round(ms), scramble, penalty });
    save();
    const nr = newRecords(before, records(solvesOf(pz.id)));
    if (nr.length) celebrate(nr.map((r) => `${REC_LABEL[r.key]}: ${fmt(r.v)} (nhanh hơn ${fmtTime(r.diff)}s)`));
    render();
    newScramble();
  };

  function render() {
    const s = solvesOf(pz.id);
    clear(statsEl);
    const vals = s.map(value).filter(isFinite);
    const best = vals.length ? Math.min(...vals) : NaN;
    const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : NaN;
    const stat = (label: string, v: number) => h('div', { class: 'stat' }, h('div', { class: 'muted small' }, label), h('div', { class: 'big' }, isNaN(v) ? '–' : fmt(v)));
    statsEl.append(stat('Hiện tại', s.length ? value(s[s.length - 1]) : NaN), stat('ao5', aoN(s, 5)), stat('ao12', aoN(s, 12)), stat('ao100', aoN(s, 100)), stat(`TB (${s.length})`, mean));
    clear(recEl);
    recEl.appendChild(recordsEl(records(s)));
    clear(chartEl);
    chartEl.appendChild(chartsPanel(s));
    clear(listEl);
    s.slice(-50).reverse().forEach((sv, k) => {
      const i = s.length - 1 - k;
      listEl.appendChild(h('div', { class: 'solve-row' },
        h('span', { class: 'muted' }, `${i + 1}.`),
        h('b', {}, fmt(value(sv)) + (sv.penalty === 2 ? '+' : '')),
        h('span', { class: 'muted small scr' }, sv.scramble),
        pz.id === '333' ? h('button', { class: 'btn icon small', title: 'Xem lời giải tối ưu cho scramble này', onclick: () => openScanScramble(sv.scramble) }, '🔍') : null,
        h('button', { class: 'btn icon small', title: '+2', onclick: () => { sv.penalty = sv.penalty === 2 ? 0 : 2; save(); render(); } }, '+2'),
        h('button', { class: 'btn icon small', title: 'DNF', onclick: () => { sv.penalty = sv.penalty === -1 ? 0 : -1; save(); render(); } }, 'DNF'),
        h('button', { class: 'btn icon small', title: 'Xoá', onclick: () => { s.splice(i, 1); save(); render(); } }, '🗑')));
    });
  }

  root.append(
    h('div', { class: 'scramble-wrap' }, h('div', { class: 'scr-col' }, scrambleEl, h('div', { class: 'muted small' }, `${pz.name} · ${pz.hint}`)), netBox),
    timer.el, optEl, statsEl, recEl, chartEl,
    h('div', { class: 'row' }, h('h3', {}, 'Các lần giải'), h('div', { class: 'grow' }),
      h('label', { class: 'field small' }, h('input', { type: 'checkbox', id: 'insp', checked: data.settings.inspection, onchange: (e: Event) => { data.settings.inspection = timer.inspection = (e.target as HTMLInputElement).checked; save(); } }), ' Quan sát 15s (WCA)'),
      h('button', { class: 'btn small', onclick: () => newScramble() }, 'Scramble khác'),
      pz.id === '333' ? h('button', { class: 'btn small', title: 'Mở tab Quét với scramble đang hiện và tìm lời giải tối ưu', onclick: () => scramble && openScanScramble(scramble) }, '🔍 Giải scramble này') : null,
      h('button', { class: 'btn small', onclick: async () => { if (await ask(`Xoá toàn bộ lần giải ${pz.name}?`, 'Xoá hết')) { data.solvesBy[pz.id] = []; save(); render(); } } }, 'Xoá hết')),
    listEl);
  const onRemote = () => { if (root.isConnected) render(); else window.removeEventListener('remote-data', onRemote); };
  window.addEventListener('remote-data', onRemote);
  render();
  newScramble();
  return root;
}
