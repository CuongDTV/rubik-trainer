// Biểu đồ timer (tiến bộ, phân bố), bảng kỷ lục, pháo hoa khi phá kỷ lục.
import { h, clear, fmtTime } from './dom';
import type { Solve } from '../store';

export function value(s: Solve) {
  return s.penalty === -1 ? Infinity : s.ms + (s.penalty === 2 ? 2000 : 0);
}
// aoN kết thúc tại vị trí end (không gồm end); NaN nếu chưa đủ
export function aoAt(vals: number[], end: number, n: number): number {
  if (end < n) return NaN;
  const v = vals.slice(end - n, end).sort((a, b) => a - b);
  const trim = n === 3 ? 0 : Math.ceil(n * 0.05);
  const mid = v.slice(trim, n - trim);
  if (mid.some((x) => !isFinite(x))) return Infinity;
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}
const fmt = (ms: number) => (ms === Infinity ? 'DNF' : isNaN(ms) ? '–' : fmtTime(ms));

// ===== Kỷ lục =====
export interface Records { single: number; ao5: number; ao12: number; ao50: number; ao100: number }
export const REC_KEYS: (keyof Records)[] = ['single', 'ao5', 'ao12', 'ao50', 'ao100'];
export const REC_LABEL: Record<keyof Records, string> = { single: 'Đơn', ao5: 'ao5', ao12: 'ao12', ao50: 'ao50', ao100: 'ao100' };
export function records(solves: Solve[]): Records {
  const vals = solves.map(value);
  const r: Records = { single: NaN, ao5: NaN, ao12: NaN, ao50: NaN, ao100: NaN };
  for (const v of vals) if (isFinite(v) && !(v >= r.single)) r.single = v;
  for (const [k, n] of [['ao5', 5], ['ao12', 12], ['ao50', 50], ['ao100', 100]] as [keyof Records, number][])
    for (let e = n; e <= vals.length; e++) { const a = aoAt(vals, e, n); if (isFinite(a) && !(a >= r[k])) r[k] = a; }
  return r;
}
// Kỷ lục mới sau khi thêm lần giải cuối (so với trước đó)
export function newRecords(before: Records, after: Records): { key: keyof Records; v: number; diff: number }[] {
  return REC_KEYS.filter((k) => isFinite(after[k]) && isFinite(before[k]) && after[k] < before[k]).map((k) => ({ key: k, v: after[k], diff: before[k] - after[k] }));
}
export function recordsEl(r: Records): HTMLElement {
  return h('div', { class: 'records' },
    ...REC_KEYS.map((k) => h('div', { class: 'rec' }, h('div', { class: 'muted small' }, '🏆 ' + REC_LABEL[k]), h('div', { class: 'big' }, fmt(r[k])))));
}

// ===== Pháo hoa =====
export function celebrate(lines: string[]) {
  try { navigator.vibrate?.([60, 40, 120]); } catch { /* không có rung */ }
  const banner = h('div', { class: 'pb-banner' }, h('div', { class: 'pb-title' }, '🎉 Kỷ lục mới!'), ...lines.map((l) => h('div', {}, l)));
  document.body.appendChild(banner);
  requestAnimationFrame(() => banner.classList.add('show'));
  setTimeout(() => { banner.classList.remove('show'); setTimeout(() => banner.remove(), 400); }, 3200);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas');
  cv.className = 'fireworks';
  document.body.appendChild(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d')!;
  ctx.scale(dpr, dpr);
  const COLORS = ['#ffd500', '#ff5c5c', '#3ccf6e', '#338ced', '#ff8a00', '#ffffff', '#e24d8b'];
  type P = { x: number; y: number; vx: number; vy: number; life: number; c: string; r: number };
  const parts: P[] = [];
  const rockets: { x: number; y: number; vy: number; ty: number; c: string }[] = [];
  const burst = (x: number, y: number, c: string) => {
    const n = 70;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2, sp = 2 + Math.random() * 4.5;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c: Math.random() < 0.25 ? '#ffffff' : c, r: 1.5 + Math.random() * 1.8 });
    }
  };
  let launched = 0;
  const launch = () => {
    rockets.push({ x: W * (0.15 + Math.random() * 0.7), y: H, vy: -(9 + Math.random() * 4), ty: H * (0.15 + Math.random() * 0.3), c: COLORS[Math.floor(Math.random() * COLORS.length)] });
    if (++launched < 6) setTimeout(launch, 220 + Math.random() * 250);
  };
  launch();
  const t0 = performance.now();
  const frame = (t: number) => {
    ctx.clearRect(0, 0, W, H);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy; r.vy *= 0.985;
      ctx.fillStyle = r.c; ctx.beginPath(); ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2); ctx.fill();
      if (r.y <= r.ty || r.vy > -2) { burst(r.x, r.y, r.c); rockets.splice(i, 1); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.011;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if ((parts.length || rockets.length || launched < 6) && t - t0 < 7000) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}

// ===== Biểu đồ =====
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
function niceStep(range: number, target: number) {
  const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}
const chartW = () => Math.max(320, Math.min(720, (window.innerWidth || 720) - 56));
const sec = (ms: number) => (ms / 1000).toFixed(ms < 10000 ? 2 : 1);

let range = 100;
let tab: 'progress' | 'dist' | 'day' = 'progress';

export function chartsPanel(solves: Solve[]): HTMLElement {
  const root = h('div', { class: 'chart-card' });
  const body = h('div', { class: 'chart-body' });
  const tabs = h('div', { class: 'chart-tabs' });
  const ranges = h('div', { class: 'chart-ranges' });
  function renderTabs() {
    clear(tabs); clear(ranges);
    for (const [k, l] of [['progress', 'Tiến bộ'], ['dist', 'Phân bố'], ['day', 'Theo ngày']] as const)
      tabs.appendChild(h('button', { class: 'chip' + (tab === k ? ' active' : ''), onclick: () => { tab = k; renderTabs(); draw(); } }, l));
    if (tab !== 'day')
      for (const [n, l] of [[50, '50 gần nhất'], [100, '100'], [500, '500'], [0, 'Tất cả']] as const)
        ranges.appendChild(h('button', { class: 'chip small' + (range === n ? ' active' : ''), onclick: () => { range = n; renderTabs(); draw(); } }, l));
  }
  function draw() {
    clear(body);
    if (solves.length < 2) { body.appendChild(h('div', { class: 'muted chart-empty' }, 'Giải ít nhất 2 lần để xem biểu đồ.')); return; }
    if (tab === 'progress') body.appendChild(progressChart(solves, range));
    else if (tab === 'dist') body.appendChild(distChart(solves, range));
    else body.appendChild(dayChart(solves));
  }
  renderTabs();
  draw();
  root.append(h('div', { class: 'chart-head' }, tabs, h('div', { class: 'grow' }), ranges), body);
  return root;
}

// khung chung: trục y (giây), lưới, tooltip
function frame(w: number, hgt: number, yMin: number, yMax: number, pad = { l: 44, r: 52, t: 12, b: 26 }) {
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'chart-svg', role: 'img' }) as SVGSVGElement;
  const step = niceStep(yMax - yMin, 4);
  const lo = Math.floor(yMin / step) * step, hi = Math.ceil(yMax / step) * step;
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (hgt - pad.t - pad.b);
  for (let v = lo; v <= hi + 1e-6; v += step) {
    svg.appendChild(svgEl('line', { x1: pad.l, x2: w - pad.r, y1: y(v), y2: y(v), class: 'grid' }));
    const t = svgEl('text', { x: pad.l - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' });
    t.textContent = sec(v);
    svg.appendChild(t);
  }
  return { svg, y, pad, lo, hi };
}
function tipBox(wrap: HTMLElement) {
  const tip = h('div', { class: 'chart-tip' });
  wrap.appendChild(tip);
  return {
    show(x: number, yy: number, html: string) {
      tip.innerHTML = html;
      tip.style.display = 'block';
      const ww = wrap.clientWidth, tw = tip.offsetWidth;
      tip.style.left = Math.min(ww - tw - 4, Math.max(4, x + 12)) + 'px';
      tip.style.top = Math.max(0, yy - 10) + 'px';
    },
    hide() { tip.style.display = 'none'; },
  };
}

function progressChart(all: Solve[], n: number): HTMLElement {
  const vals = all.map(value);
  const start = n ? Math.max(0, all.length - n) : 0;
  const idx = vals.map((_, i) => i).slice(start);
  const a5 = idx.map((i) => aoAt(vals, i + 1, 5)), a12 = idx.map((i) => aoAt(vals, i + 1, 12));
  const fin = [...idx.map((i) => vals[i]), ...a5, ...a12].filter((v) => isFinite(v));
  if (!fin.length) return h('div', { class: 'muted chart-empty' }, 'Chưa có lần giải hợp lệ.');
  // cắt bớt lần giải quá chậm để biểu đồ không bị dẹt
  const sorted = [...fin].sort((a, b) => a - b);
  const cap = sorted[Math.floor(sorted.length * 0.97)] * 1.08;
  const W = chartW(), H = W < 500 ? 220 : 260;
  const { svg, y, pad } = frame(W, H, sorted[0] * 0.95, Math.min(cap, sorted[sorted.length - 1]));
  const yc = (v: number) => y(Math.min(v, cap));
  const x = (k: number) => pad.l + (idx.length === 1 ? 0 : (k / (idx.length - 1)) * (W - pad.l - pad.r));
  // trục x: số thứ tự
  const xs = niceStep(idx.length, 6);
  for (let k = 0; k < idx.length; k++) if ((idx[k] + 1) % xs === 0) {
    const t = svgEl('text', { x: x(k), y: H - 6, 'text-anchor': 'middle', class: 'axis' });
    t.textContent = String(idx[k] + 1);
    svg.appendChild(t);
  }
  // điểm từng lần giải
  const pbIdx = new Set<number>();
  let best = Infinity;
  vals.forEach((v, i) => { if (isFinite(v) && v < best) { best = v; pbIdx.add(i); } });
  idx.forEach((i, k) => {
    const v = vals[i];
    if (!isFinite(v)) { svg.appendChild(svgEl('text', { x: x(k), y: pad.t + 8, 'text-anchor': 'middle', class: 'dnf' })).textContent = '×'; return; }
    svg.appendChild(svgEl('circle', { cx: x(k), cy: yc(v), r: pbIdx.has(i) ? 4.5 : 2.6, class: pbIdx.has(i) ? 'pt pb' : 'pt' }));
  });
  const lblY: number[] = [];
  const line = (arr: number[], cls: string, label: string) => {
    let d = '', pen = false, lastK = -1;
    arr.forEach((v, k) => {
      if (!isFinite(v)) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(k).toFixed(1)},${yc(v).toFixed(1)}`; pen = true; lastK = k;
    });
    if (!d) return;
    svg.appendChild(svgEl('path', { d, class: 'ln ' + cls }));
    let ly = yc(arr[lastK]) + 4;
    for (const o of lblY) if (Math.abs(ly - o) < 13) ly = ly <= o ? o - 13 : o + 13;
    lblY.push(ly);
    const t = svgEl('text', { x: x(lastK) + 6, y: ly, class: 'endlbl ' + cls });
    t.textContent = label;
    svg.appendChild(t);
  };
  line(a12, 's3', 'ao12');
  line(a5, 's2', 'ao5');
  // hover: đường dọc + tooltip
  const cross = svgEl('line', { y1: pad.t, y2: H - pad.b, class: 'cross', visibility: 'hidden' });
  svg.appendChild(cross);
  const hit = svgEl('rect', { x: pad.l, y: 0, width: W - pad.l - pad.r, height: H, fill: 'transparent' });
  svg.appendChild(hit);
  const wrap = h('div', { class: 'chart-wrap' });
  wrap.appendChild(svg);
  const tip = tipBox(wrap);
  const move = (ev: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    const k = Math.max(0, Math.min(idx.length - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (idx.length - 1))));
    cross.setAttribute('x1', String(x(k))); cross.setAttribute('x2', String(x(k))); cross.setAttribute('visibility', 'visible');
    const i = idx[k];
    tip.show((x(k) / W) * r.width, ((yc(isFinite(vals[i]) ? vals[i] : cap) / H) * r.height),
      `<b>#${i + 1}</b> · ${fmt(vals[i])}${pbIdx.has(i) ? ' 🏆' : ''}<br><span class="sw s2"></span>ao5 ${fmt(a5[k])}<br><span class="sw s3"></span>ao12 ${fmt(a12[k])}<br><span class="muted">${new Date(all[i].t).toLocaleDateString('vi-VN')}</span>`);
  };
  hit.addEventListener('pointermove', move as any);
  hit.addEventListener('pointerdown', move as any);
  hit.addEventListener('pointerleave', () => { tip.hide(); cross.setAttribute('visibility', 'hidden'); });
  return h('div', {},
    h('div', { class: 'legend' }, h('span', {}, h('span', { class: 'sw s1' }), 'Từng lần giải'), h('span', {}, h('span', { class: 'sw s2' }), 'ao5'), h('span', {}, h('span', { class: 'sw s3' }), 'ao12'), h('span', {}, h('span', { class: 'sw pb' }), 'Kỷ lục đơn mới')),
    wrap);
}

function distChart(all: Solve[], n: number): HTMLElement {
  const sl = n ? all.slice(-n) : all;
  const vals = sl.map(value).filter(isFinite);
  if (!vals.length) return h('div', { class: 'muted chart-empty' }, 'Chưa có lần giải hợp lệ.');
  const sorted = [...vals].sort((a, b) => a - b);
  const lo = sorted[0], hi = sorted[Math.floor(sorted.length * 0.98)];
  const bw = niceStep(Math.max(1000, hi - lo), 10);
  const b0 = Math.floor(lo / bw) * bw;
  const nb = Math.max(1, Math.ceil((hi - b0 + 1) / bw));
  const cnt = new Array(nb).fill(0);
  let over = 0;
  for (const v of vals) { const b = Math.floor((v - b0) / bw); if (b >= nb) over++; else cnt[b]++; }
  const W = chartW(), H = W < 500 ? 200 : 240, pad = { l: 36, r: 12, t: 16, b: 30 };
  const maxC = Math.max(...cnt, 1);
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img' });
  const cs = niceStep(maxC, 4);
  const y = (c: number) => pad.t + (1 - c / (Math.ceil(maxC / cs) * cs)) * (H - pad.t - pad.b);
  for (let c = 0; c <= Math.ceil(maxC / cs) * cs; c += cs) {
    svg.appendChild(svgEl('line', { x1: pad.l, x2: W - pad.r, y1: y(c), y2: y(c), class: 'grid' }));
    svg.appendChild(svgEl('text', { x: pad.l - 6, y: y(c) + 4, 'text-anchor': 'end', class: 'axis' })).textContent = String(c);
  }
  const slot = (W - pad.l - pad.r) / nb;
  const wrap = h('div', { class: 'chart-wrap' });
  wrap.appendChild(svg);
  const tip = tipBox(wrap);
  const med = sorted[Math.floor(sorted.length / 2)];
  cnt.forEach((c, b) => {
    const x0 = pad.l + b * slot + 1, bwPx = Math.max(2, slot - 2);
    const yy = y(c), hh = H - pad.b - yy;
    if (c) {
      const r = Math.min(4, bwPx / 2, hh);
      svg.appendChild(svgEl('path', { d: `M${x0},${H - pad.b}V${yy + r}Q${x0},${yy} ${x0 + r},${yy}H${x0 + bwPx - r}Q${x0 + bwPx},${yy} ${x0 + bwPx},${yy + r}V${H - pad.b}Z`, class: 'bar' + (med >= b0 + b * bw && med < b0 + (b + 1) * bw ? ' med' : '') }));
    }
    if (nb <= 16 || b % Math.ceil(nb / 12) === 0) svg.appendChild(svgEl('text', { x: x0 + bwPx / 2, y: H - 10, 'text-anchor': 'middle', class: 'axis' })).textContent = sec(b0 + b * bw).replace(/\.0+$/, '');
    const hit = svgEl('rect', { x: pad.l + b * slot, y: pad.t, width: slot, height: H - pad.t - pad.b, fill: 'transparent' });
    const show = (ev: PointerEvent) => { const r = svg.getBoundingClientRect(); tip.show(ev.clientX - r.left, ev.clientY - r.top - 40, `${sec(b0 + b * bw)}–${sec(b0 + (b + 1) * bw)}s<br><b>${c}</b> lần (${Math.round((100 * c) / vals.length)}%)`); };
    hit.addEventListener('pointermove', show as any);
    hit.addEventListener('pointerdown', show as any);
    hit.addEventListener('pointerleave', () => tip.hide());
    svg.appendChild(hit);
  });
  return h('div', {},
    h('div', { class: 'legend' }, h('span', {}, h('span', { class: 'sw s1' }), `Số lần giải theo khoảng ${sec(bw).replace(/\.0+$/, '')}s`), h('span', {}, h('span', { class: 'sw med' }), `Cột chứa trung vị (${sec(med)}s)`), over ? h('span', { class: 'muted' }, `${over} lần chậm hơn không hiện`) : null),
    wrap);
}

function dayChart(all: Solve[]): HTMLElement {
  const by = new Map<string, number[]>();
  for (const s of all) {
    const v = value(s); if (!isFinite(v)) continue;
    const d = new Date(s.t); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    (by.get(k) ?? by.set(k, []).get(k)!).push(v);
  }
  const days = [...by.keys()].sort().slice(-60);
  if (!days.length) return h('div', { class: 'muted chart-empty' }, 'Chưa có lần giải hợp lệ.');
  const mean = days.map((d) => { const a = by.get(d)!; return a.reduce((x, y) => x + y, 0) / a.length; });
  const best = days.map((d) => Math.min(...by.get(d)!));
  const W = chartW(), H = W < 500 ? 200 : 240;
  const { svg, y, pad } = frame(W, H, Math.min(...best) * 0.95, Math.max(...mean) * 1.03);
  const x = (k: number) => pad.l + (days.length === 1 ? (W - pad.l - pad.r) / 2 : (k / (days.length - 1)) * (W - pad.l - pad.r));
  const ln = (arr: number[], cls: string, label: string) => {
    svg.appendChild(svgEl('path', { d: arr.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(''), class: 'ln ' + cls }));
    arr.forEach((v, k) => svg.appendChild(svgEl('circle', { cx: x(k), cy: y(v), r: 3.5, class: 'dot ' + cls })));
    svg.appendChild(svgEl('text', { x: x(arr.length - 1) + 6, y: y(arr[arr.length - 1]) + 4, class: 'endlbl ' + cls })).textContent = label;
  };
  ln(mean, 's2', 'TB');
  ln(best, 's1', 'Tốt nhất');
  const lab = (k: number) => { const [, m, d] = days[k].split('-'); return `${+d}/${+m}`; };
  const every = Math.ceil(days.length / 8);
  days.forEach((_, k) => { if (k % every === 0 || k === days.length - 1) svg.appendChild(svgEl('text', { x: x(k), y: H - 6, 'text-anchor': 'middle', class: 'axis' })).textContent = lab(k); });
  const wrap = h('div', { class: 'chart-wrap' });
  wrap.appendChild(svg);
  const tip = tipBox(wrap);
  const cross = svgEl('line', { y1: pad.t, y2: H - pad.b, class: 'cross', visibility: 'hidden' });
  svg.appendChild(cross);
  const hit = svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' });
  svg.appendChild(hit);
  const move = (ev: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    const k = days.length === 1 ? 0 : Math.max(0, Math.min(days.length - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (days.length - 1))));
    cross.setAttribute('x1', String(x(k))); cross.setAttribute('x2', String(x(k))); cross.setAttribute('visibility', 'visible');
    tip.show((x(k) / W) * r.width, (y(mean[k]) / H) * r.height, `<b>${lab(k)}</b> · ${by.get(days[k])!.length} lần<br><span class="sw s2"></span>TB ${fmt(mean[k])}<br><span class="sw s1"></span>Tốt nhất ${fmt(best[k])}`);
  };
  hit.addEventListener('pointermove', move as any);
  hit.addEventListener('pointerdown', move as any);
  hit.addEventListener('pointerleave', () => { tip.hide(); cross.setAttribute('visibility', 'hidden'); });
  return h('div', {},
    h('div', { class: 'legend' }, h('span', {}, h('span', { class: 'sw s1' }), 'Tốt nhất trong ngày'), h('span', {}, h('span', { class: 'sw s2' }), 'Trung bình trong ngày')),
    wrap);
}
