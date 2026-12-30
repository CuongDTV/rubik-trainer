// Cửa sổ chi tiết một ca: cube 3D chạy công thức, danh sách công thức (sửa/thêm/xoá), trạng thái học.
import { h, clear, openModal, toast, ask } from './dom';
import { Cube3D } from '../cube/render3d';
import { caseStateFromAlg, solvesWithAuf } from '../cube/cases';
import { applyAlg, parseAlg, Move, State, invertMoves, moveToString } from '../cube/model';
import { caseSVG, colorName } from '../cube/render2d';
import {
  getCase, cubeOfCase, algsOf, setAlgs, resetAlgs, mainAlgIndex, data, save, isCustomized, progress, setStatus, Status, avg,
} from '../store';
import { fmtTime } from './dom';
import { twCfg, twCaseState, twSolvesWithAuf } from '../puzzles/twistyCases';
import { Twisty3D } from '../puzzles/twisty3d';
import type { ViewKind } from '../data/types';
import { tipFor } from '../recogTips';
import { visualSVG, legendEl } from '../recogVisual';

const twOf = (id: string) => twCfg(getCase(id).method.puzzle);
// Hình ca (thumbnail) cho mọi loại puzzle
export function caseThumb(id: string, view: ViewKind, size: number): string {
  const tc = twOf(id);
  if (tc) return tc.svg(caseState(id), view, size);
  const g = cubeOfCase(id), s = caseState(id), one = (t: State, k: number) => caseSVG(t, drawView(id, view), k, g);
  if (!getCase(id).c.free || size < 90) return one(s, size);
  // viên có thể nằm ở phía sau: thêm hình nhìn từ sau
  const k = Math.round(size * 0.72);
  return `<span class="thumb-2"><span>${one(s, k)}<small>trước</small></span><span>${one(applyAlg(s, 'y2'), k)}<small>sau</small></span></span>`;
}
const drawView = (id: string, view: ViewKind): ViewKind => { const f = getCase(id).c.free; return f ? `f2l-${f}` : view; };
// AUF trước khi làm công thức, null nếu không giải được
export function checkAlg(id: string, s: State, alg: string): string | null {
  const tc = twOf(id);
  return tc ? twSolvesWithAuf(tc, getCase(id).step.view, s, alg) : solvesWithAuf(getCase(id).step.view, s, alg, cubeOfCase(id), getCase(id).c.free);
}
import { algEl, algPlayerEls, ftLegend, fingerLine } from './algView';
import { fingerCost } from '../fingers';
import { setupFor } from '../setup';
import { F2L_SLOTS } from '../training';

const stateCache = new Map<string, State>();
export function caseState(id: string): State {
  let s = stateCache.get(id);
  if (!s) {
    const tc = twOf(id);
    s = tc ? twCaseState(tc, getCase(id).c.algs[0]) : caseStateFromAlg(getCase(id).c.algs[0], cubeOfCase(id));
    stateCache.set(id, s);
  }
  return s;
}

export const STATUS_LABEL: Record<Status, string> = { new: 'Chưa học', learning: 'Đang học', known: 'Đã thuộc' };

export function openCase(id: string, onChange?: () => void) {
  const { c, step } = getCase(id);
  const view = step.view;
  const base = caseState(id);
  const g = cubeOfCase(id);
  const tc = twOf(id);
  const minx = !!tc;
  const setup = setupFor(id);
  const root = h('div', { class: 'case-view' });
  let cube: Cube3D | null = null;
  let tw: Twisty3D | null = null;
  let twMoves: { name: string; k: number }[] = [];
  let moves: Move[] = [];
  let idx = 0;
  let startState: State = base;
  let playing = false;
  let curAlg = algsOf(id)[mainAlgIndex(id)] ?? '';

  const algLine = h('div', { class: 'alg-line' });
  const aufNote = h('div', { class: 'muted small' });
  const cubeBox = h('div', { class: 'cube3d' });
  const playBtn = h('button', { class: 'btn primary', onclick: () => togglePlay() }, '▶ Chạy');

  function renderAlgLine() {
    clear(algLine);
    for (const { el, moveIdx } of algPlayerEls(curAlg)) {
      if (moveIdx >= 0) {
        if (moveIdx < idx) el.classList.add('done');
        if (moveIdx === idx) el.classList.add('cur');
      }
      algLine.appendChild(el);
    }
    void moveToString;
  }

  function load(alg: string) {
    curAlg = alg;
    playing = false;
    playBtn.textContent = '▶ Chạy';
    const pre = checkAlg(id, base, alg);
    startState = pre && !minx ? g.applyAlg(base, pre) : base;
    aufNote.textContent = pre === null ? '⚠ Công thức này không giải được ca này' : pre ? `Làm ${pre} trước (AUF) rồi chạy công thức` : '';
    moves = parseAlg(alg);
    idx = 0;
    if (minx) {
      twMoves = tc!.t().tokens(alg);
      startState = pre ? tc!.t().applyAlg(base, pre) : base;
      tw?.setState(startState);
    }
    cube?.setState(startState, view === 'pll' ? 'full' : drawView(id, view));
    renderAlgLine();
  }

  async function stepFwd() {
    if (tw) {
      if (idx >= twMoves.length) return;
      const m = twMoves[idx++];
      renderAlgLine();
      return tw.play(m.name, m.k);
    }
    if (!cube || idx >= moves.length) return;
    const m = moves[idx++];
    renderAlgLine();
    await cube.play(m);
  }
  async function stepBack() {
    if (tw) {
      if (idx <= 0 || tw.busy) return;
      const m = twMoves[--idx];
      renderAlgLine();
      return tw.play(m.name, -m.k);
    }
    if (!cube || idx <= 0 || cube.busy) return;
    const m = moves[--idx];
    renderAlgLine();
    await cube.play(invertMoves([m])[0]);
  }
  async function togglePlay() {
    const pl = tw ?? cube;
    if (!pl) return;
    const total = () => (tw ? twMoves.length : moves.length);
    if (playing) {
      playing = false;
      playBtn.textContent = '▶ Chạy';
      return;
    }
    if (idx >= total()) {
      if (tw) tw.setState(startState); else cube!.setState(startState);
      idx = 0;
      renderAlgLine();
      await new Promise((r) => setTimeout(r, 250));
    }
    playing = true;
    playBtn.textContent = '⏸ Dừng';
    while (playing && idx < total() && root.isConnected) {
      pl.speed = data.settings.animSpeed;
      await stepFwd();
    }
    playing = false;
    playBtn.textContent = '▶ Chạy lại';
  }

  const speed = h('input', {
    type: 'range', min: 1, max: 10, step: 0.5, value: data.settings.animSpeed,
    oninput: (e: Event) => {
      data.settings.animSpeed = +(e.target as HTMLInputElement).value;
      if (cube) cube.speed = data.settings.animSpeed;
      if (tw) tw.speed = data.settings.animSpeed;
      save();
    },
  });

  // ===== danh sách công thức =====
  const algList = h('div', { class: 'alg-list' });
  function renderAlgs() {
    clear(algList);
    const algs = algsOf(id);
    const is3 = !getCase(id).method.puzzle && (getCase(id).method.cube ?? 3) === 3;
    let easiest = -1, ec = Infinity;
    if (is3) algs.forEach((a, i) => { try { const c = fingerCost(a); if (c < ec) { ec = c; easiest = i; } } catch { /* */ } });
    algs.forEach((a, i) => {
      const valid = checkAlg(id, base, a) !== null;
      const row = h('div', { class: 'alg-row' + (i === mainAlgIndex(id) ? ' main' : '') },
        h('label', { class: 'radio', title: 'Dùng làm công thức chính' },
          h('input', {
            type: 'radio', name: 'main-' + id, checked: i === mainAlgIndex(id),
            onchange: () => { data.mainAlg[id] = i; save(); renderAlgs(); onChange?.(); },
          })),
        h('div', { class: 'alg-text', onclick: () => load(a), title: 'Bấm để xem trên cube' }, algEl(a), valid ? null : h('span', { class: 'warn' }, ' ⚠ không khớp ca'),
          is3 && algs.length > 1 && i === easiest ? h('span', { class: 'easy-tag' }, ' ✋ dễ bấm nhất') : null,
          is3 ? fingerLine(a, true) : null),
        h('button', { class: 'btn icon', title: 'Xem', onclick: () => { load(a); togglePlay(); } }, '▶'),
        h('button', { class: 'btn icon', title: 'Sửa', onclick: () => editRow(row, i) }, '✎'),
        h('button', {
          class: 'btn icon', title: 'Xoá',
          onclick: async () => {
            if (algs.length <= 1) return toast('Cần giữ ít nhất 1 công thức');
            if (!(await ask('Xoá công thức này?', 'Xoá'))) return;
            const n = algs.slice(); n.splice(i, 1);
            if (mainAlgIndex(id) >= i && mainAlgIndex(id) > 0) data.mainAlg[id] = mainAlgIndex(id) - 1;
            setAlgs(id, n); renderAlgs(); onChange?.();
          },
        }, '🗑'),
      );
      algList.appendChild(row);
    });
    algList.appendChild(addBox());
    if (isCustomized(id))
      algList.appendChild(h('button', {
        class: 'btn small', onclick: async () => {
          if (await ask('Khôi phục công thức mặc định cho ca này?', 'Khôi phục')) { resetAlgs(id); renderAlgs(); onChange?.(); }
        },
      }, '↺ Khôi phục mặc định'));
  }

  async function validate(a: string): Promise<boolean> {
    if (!a.trim()) { toast('Công thức trống'); return false; }
    if (checkAlg(id, base, a) === null)
      return ask('Công thức này KHÔNG giải được ca này (đã thử cả AUF). Vẫn lưu?', 'Vẫn lưu');
    return true;
  }

  function editRow(row: HTMLElement, i: number) {
    const algs = algsOf(id);
    const ta = h('textarea', { rows: 2, value: algs[i] }) as HTMLTextAreaElement;
    ta.value = algs[i];
    const box = h('div', { class: 'alg-edit' }, ta,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary small', onclick: async () => {
          const v = ta.value.trim();
          if (!(await validate(v))) return;
          const n = algs.slice(); n[i] = v; setAlgs(id, n); renderAlgs(); load(v); onChange?.();
        } }, 'Lưu'),
        h('button', { class: 'btn small', onclick: () => renderAlgs() }, 'Huỷ')));
    row.replaceWith(box);
    ta.focus();
  }

  function addBox() {
    const ta = h('textarea', { rows: 2, placeholder: "Thêm công thức, ví dụ: R U{p} R' U' ↓ R' F R F'{p}" }) as HTMLTextAreaElement;
    return h('div', { class: 'alg-edit' }, ta,
      h('button', { class: 'btn small', onclick: async () => {
        const v = ta.value.trim();
        if (!v || !(await validate(v))) return;
        setAlgs(id, [...algsOf(id), v]); renderAlgs(); onChange?.(); toast('Đã thêm công thức');
      } }, '+ Thêm'));
  }

  // ===== trạng thái học & thống kê =====
  const p = progress(id);
  const statusSel = h('select', {
    onchange: (e: Event) => { setStatus(id, (e.target as HTMLSelectElement).value as Status); onChange?.(); },
  }, ...(['new', 'learning', 'known'] as Status[]).map((s) => h('option', { value: s, selected: p.status === s }, STATUS_LABEL[s])));

  const stats = h('div', { class: 'muted small' },
    p.reps ? `Đã luyện ${p.reps} lần · TB ${fmtTime(avg(p.times))}s · quên ${p.lapses} lần` : 'Chưa luyện',
    view === 'pll' && p.recogN ? ` · Nhận diện đúng ${Math.round((100 * p.recogOk) / p.recogN)}% (${p.recogN} lần), TB ${fmtTime(avg(p.recogTimes))}s` : '');

  root.append(
    h('div', { class: 'case-head' },
      h('div', { class: 'thumb', html: caseThumb(id, view, 64) }),
      h('div', {}, h('h2', {}, c.name), h('div', { class: 'muted' }, `${step.name} · ${c.group}`),
        c.free ? h('div', { class: 'small' }, `Ghép vào ô ${F2L_SLOTS[c.slot!].name}. Chỉ dùng khi ô ${F2L_SLOTS[c.free].name} còn trống.`) : null, stats, ...(tipFor(id, c.group, c.name) && !getCase(id).method.puzzle ? [h('div', { class: 'tip tip-vis' },
        (view === 'pll' || view === 'oll') ? h('div', { html: visualSVG(view, base, 'top', 84) }) : null,
        h('div', {}, '💡 ', tipFor(id, c.group, c.name)!, (view === 'pll' || view === 'oll') ? legendEl(view) : null))] : [])),
      h('div', { class: 'grow' }),
      h('label', { class: 'field' }, 'Trạng thái ', statusSel)),
    h('div', { class: 'case-body' },
      h('div', { class: 'player' },
        cubeBox,
        algLine,
        aufNote,
        ftLegend(),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', title: 'Về đầu', onclick: () => { playing = false; idx = 0; cube?.setState(startState); tw?.setState(startState); renderAlgLine(); playBtn.textContent = '▶ Chạy'; } }, '⏮'),
          h('button', { class: 'btn', title: 'Lùi 1 nước', onclick: () => { playing = false; stepBack(); } }, '◀'),
          playBtn,
          h('button', { class: 'btn', title: 'Tiến 1 nước', onclick: () => { playing = false; if (!cube?.busy && !tw?.busy) stepFwd(); } }, '▶|'),
          h('button', { class: 'btn', title: 'Đặt lại góc nhìn', onclick: () => { cube?.resetCamera(); tw?.resetCamera(); } }, '⟲'),
          h('label', { class: 'field small' }, 'Tốc độ ', speed))),
      h('div', { class: 'algs' },
        setup ? h('div', { class: 'setup-box' }, h('h3', {}, 'Setup'), algEl(setup),
          h('div', { class: 'muted small' }, `Cầm khối đã giải, ${colorName('U')} trên, ${colorName('F')} trước, làm chuỗi này sẽ ra đúng ca.`)) : null,
        h('h3', {}, 'Công thức'), h('div', { class: 'muted small' }, 'Chọn ◉ để đặt làm công thức chính (dùng khi luyện). Bấm vào công thức để xem trên cube.'), ftLegend(), algList,
        h('div', { class: 'muted small' }, 'Ghi fingertrick khi sửa: thêm {p} pinch, {u} push, {m} middle, {t} thumb ngay sau nước đi, ví dụ U{p}; dùng ↓ / ↑ cho regrip.'))),
  );

  openModal(root, () => { playing = false; cube?.dispose(); tw?.dispose(); });
  requestAnimationFrame(() => {
    if (minx) {
      try {
        tw = new Twisty3D(cubeBox, tc!.t(), tc!.colors, tc!.cam);
        tw.speed = data.settings.animSpeed;
      } catch {
        cubeBox.innerHTML = tc!.svg(base, view, 240);
      }
      load(curAlg);
      return;
    }
    try {
      cube = new Cube3D(cubeBox, g);
      cube.speed = data.settings.animSpeed;
    } catch {
      cubeBox.innerHTML = caseSVG(base, drawView(id, view), 220, g);
    }
    load(curAlg);
  });
  renderAlgs();
}
