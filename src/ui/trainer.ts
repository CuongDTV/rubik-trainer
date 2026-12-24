import { algToString, parseAlg as parseAlg_ } from './../cube/model';
import { twCfg } from '../puzzles/twistyCases';
// Luyện công thức: scramble → bấm giờ thực hiện → xem lại → tự chấm (ôn tập ngắt quãng).
import { h, clear, fmtTime, isTyping, modalOpen } from './dom';
import { methodsFor, getCase, getStep, mainAlg, grade, Grade, pickNext, trainWeight, progress, data, save, avg } from '../store';
import { cubeOfCase } from '../store';
import { caseSVG, faceColor, SCHEMES, netStateSVG } from '../cube/render2d';
import { caseState, caseThumb, openCase } from './caseView';
import { caseSelector, selectedCases } from './selector';
import { StackTimer } from './stackTimer';
import { makeDrill, Drill, preAuf, F2L_SLOTS } from '../training';
import { toWca, netSVG, wcaHint } from '../wca';
import { algEl, fingerLine } from './algView';
import { easyVariants } from '../optimize';
import { blockPractice } from './blockPractice';
import { lookaheadPractice } from './lookahead';
import type { BlockKind } from '../blocks/blockSolver';

let curStep = 'oll';

export function holdHint(): string {
  const sc = SCHEMES[data.settings.scheme];
  return `Cầm cube: ${sc.name.split(',').slice(0, 2).join(',').toLowerCase()}`;
}

const BLOCK_STEPS: [BlockKind, string][] = [['fb', 'FB'], ['sb', 'SB'], ['lse', 'LSE']];
const isBlock = (s: string) => s === 'cross' || s === 'la' || BLOCK_STEPS.some(([k]) => k === s);

export function trainerView(): HTMLElement {
  const outer = h('div', { class: 'view trainer' });
  const ms = methodsFor(data.settings.puzzle);
  const ids = ms.flatMap((m) => m.steps.map((s) => s.id)).concat(ms.some((m) => m.id === 'roux') ? BLOCK_STEPS.map(([k]) => k) : []).concat(ms.some((m) => m.id === 'cfop') ? ['cross', 'la'] : []);
  if (!ids.includes(curStep)) curStep = ids[0];
  const show = (step: string) => {
    curStep = step;
    clear(outer);
    outer.append(...(isBlock(step) ? blockTrainer(show) : caseTrainer(show)));
  };
  show(curStep);
  return outer;
}

function stepTabs(bar: HTMLElement, show: (s: string) => void) {
  if (methodsFor(data.settings.puzzle).some((m) => m.id === 'cfop'))
    bar.appendChild(h('button', { class: 'tab' + ('cross' === curStep ? ' active' : ''), title: 'Luyện cross ≤ 8 nước', onclick: () => show('cross') }, 'Cross'));
  for (const m of methodsFor(data.settings.puzzle))
    for (const s of m.steps)
    {
      bar.appendChild(h('button', { class: 'tab' + (s.id === curStep ? ' active' : ''), onclick: () => show(s.id) }, s.name));
      if (m.id === 'cfop' && s.id === 'f2l') bar.appendChild(h('button', { class: 'tab' + ('la' === curStep ? ' active' : ''), title: 'Luyện F2L lookahead: nhìn trước cặp tiếp theo', onclick: () => show('la') }, 'F2L lookahead'));
    }
  if (methodsFor(data.settings.puzzle).some((m) => m.id === 'roux'))
    for (const [k, label] of BLOCK_STEPS)
      bar.appendChild(h('button', { class: 'tab' + (k === curStep ? ' active' : ''), title: 'Luyện Roux', onclick: () => show(k) }, label));
}

function blockTrainer(show: (s: string) => void): HTMLElement[] {
  const bar = h('div', { class: 'toolbar' });
  stepTabs(bar, show);
  return [bar, curStep === 'la' ? lookaheadPractice() : blockPractice(curStep as BlockKind)];
}

function caseTrainer(show: (s: string) => void): HTMLElement[] {
  const root = h('div', { class: 'trainer-case' });
  const bar = h('div', { class: 'toolbar' });
  const selBox = h('div');
  const scrambleEl = h('div', { class: 'scramble' }, '…');
  const caseBox = h('div', { class: 'case-preview' });
  const netBox = h('div', { class: 'net-box', title: 'Hình cube sau khi tráo (nhìn mặt trước là xanh lá)' });
  const hintEl = h('div', { class: 'muted small' });
  const result = h('div', { class: 'result' });
  const sessionEl = h('div', { class: 'session muted small' });
  const timer = new StackTimer();
  let drill: Drill | null = null;
  let nextDrill: Promise<Drill> | null = null;
  let last: string | null = null;
  let awaitingGrade = false;
  const session: { id: string; ms: number }[] = [];

  const showCaseCb = h('input', {
    type: 'checkbox', checked: data.settings.trainerShowCase,
    onchange: (e: Event) => { data.settings.trainerShowCase = (e.target as HTMLInputElement).checked; save(); renderPreview(); },
  });

  function renderBar() {
    clear(bar);
    stepTabs(bar, show);
    bar.appendChild(h('div', { class: 'grow' }));
    bar.appendChild(h('label', { class: 'field small' }, showCaseCb, ' Hiện hình ca trước'));
    clear(selBox);
    if (curStep === 'f2l') selBox.appendChild(slotPicker());
    selBox.appendChild(caseSelector(curStep, restart));
  }

  // chọn ô F2L để luyện (ít nhất 1 ô)
  function slotPicker(): HTMLElement {
    const box = h('div', { class: 'row wrap slot-picker' }, h('span', { class: 'muted small' }, 'Luyện ở ô:'));
    const cur = () => new Set(data.settings.f2lSlots?.length ? data.settings.f2lSlots : ['FR']);
    for (const [k, v] of Object.entries(F2L_SLOTS)) {
      const b = h('button', { class: 'chip small' + (cur().has(k) ? ' active' : ''), title: `Ô ${v.name}`, onclick: () => {
        const s = cur();
        if (s.has(k)) { if (s.size > 1) s.delete(k); } else s.add(k);
        data.settings.f2lSlots = Object.keys(F2L_SLOTS).filter((x) => s.has(x));
        save(); renderBar(); restart();
      } }, `${k} · ${v.name}`);
      box.appendChild(b);
    }
    box.appendChild(h('button', { class: 'chip small', onclick: () => { data.settings.f2lSlots = Object.keys(F2L_SLOTS); save(); renderBar(); restart(); } }, 'Cả 4 ô'));
    return box;
  }

  function queueNext() {
    const ids = selectedCases(curStep);
    const id = pickNext(ids, drill?.caseId ?? last, trainWeight);
    nextDrill = makeDrill(id);
  }

  let gen = 0;
  async function next() {
    const g = ++gen;
    awaitingGrade = false;
    clear(result);
    timer.reset();
    timer.enabled = false;
    scrambleEl.textContent = 'Đang tạo scramble…';
    scrambleEl.classList.add('loading');
    if (!nextDrill) queueNext();
    const d = await nextDrill!;
    if (g !== gen || !root.isConnected) return;
    nextDrill = null;
    drill = d;
    last = d.caseId;
    scrambleEl.classList.remove('loading');
    scrambleEl.textContent = d.scramble;
    const gc = cubeOfCase(d.caseId);
    const tcz = twCfg(getCase(d.caseId).method.puzzle);
    netBox.innerHTML = tcz ? (getCase(d.caseId).method.puzzle === 'minx' ? '' : tcz.svg(d.state, 'full', 220)) : gc.n === 3 ? netSVG(d.scramble, 220, true) : netStateSVG(d.state, gc, 220, 'scheme');
    hintEl.textContent = tcz ? tcz.hint : holdHint();
    if (d.slot && (d.slot !== 'FR' || (data.settings.f2lSlots?.length ?? 1) > 1)) hintEl.textContent += ` · ca nằm ở ô ${d.slot} (${F2L_SLOTS[d.slot!].name})`;
    void toWca; void wcaHint;
    renderPreview();
    timer.enabled = true;
    queueNext();
  }

  function renderPreview() {
    clear(caseBox);
    if (!drill) return;
    const { step } = getCase(drill.caseId);
    if (data.settings.trainerShowCase || awaitingGrade)
      caseBox.innerHTML = caseThumb(drill.caseId, step.view, 110);
  }

  function restart() {
    drill = null;
    nextDrill = null;
    session.length = 0;
    renderSession();
    next();
  }

  timer.onStop = (ms) => {
    if (!drill) return;
    awaitingGrade = true;
    timer.enabled = false;
    renderPreview();
    const id = drill.caseId;
    const { c, step } = getCase(id);
    const alg = mainAlg(id);
    const pre = preAuf(id, caseState(id), alg);
    clear(result);
    const p = progress(id);
    result.append(
      h('div', { class: 'res-head' },
        h('b', {}, c.name), ` · ${fmtTime(ms)}s`,
        p.times.length ? h('span', { class: 'muted' }, ` (TB trước: ${fmtTime(avg(p.times))}s)`) : null),
      ...(drill.slot && drill.slot !== 'FR' ? [h('div', { class: 'muted small' }, `Ô ${drill.slot} (${F2L_SLOTS[drill.slot].name}): xoay ${F2L_SLOTS[drill.slot].rot} để đưa ô về trước-phải rồi làm công thức, hoặc tự làm thẳng ở ô đó.`)] : []),
      h('div', { class: 'res-alg' }, pre ? h('span', { class: 'muted' }, `(${pre}) `) : null, algEl(alg)),
      ...(!getCase(id).method.puzzle && (getCase(id).method.cube ?? 3) === 3 ? easyBlock(alg, step.id === 'f2l' ? (drill.slot ? F2L_SLOTS[drill.slot].rot : '') : '') : []),
      h('div', { class: 'row wrap' },
        gradeBtn('again', '1 · Quên/sai', ms),
        gradeBtn('hard', '2 · Chậm/khó', ms),
        gradeBtn('good', '3 · Tốt', ms),
        h('button', { class: 'btn', onclick: () => openCase(id) }, 'Xem chi tiết')),
      h('div', { class: 'muted small' }, 'Phím tắt: 1 / 2 / 3, Space = Tốt'),
    );
    void step;
  };

  function gradeBtn(g: Grade, label: string, ms: number) {
    return h('button', { class: 'btn grade-' + g, onclick: () => doGrade(g, ms) }, label);
  }

  function doGrade(g: Grade, ms: number) {
    if (!drill || !awaitingGrade) return;
    grade(drill.caseId, g, ms);
    session.push({ id: drill.caseId, ms });
    renderSession();
    next();
  }

  function renderSession() {
    clear(sessionEl);
    if (!session.length) return;
    sessionEl.append(
      `Phiên này: ${session.length} lần · TB ${fmtTime(avg(session.map((s) => s.ms)))}s · `,
      ...session.slice(-8).reverse().map((s) => h('span', { class: 'chip-s' }, `${getCase(s.id).c.name.replace(/^(OLL|F2L) /, '#')} ${fmtTime(s.ms)}`)),
    );
  }

  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.defaultPrevented || !awaitingGrade || modalOpen() || isTyping(e)) return;
    const ms = timer.elapsed;
    if (e.key === '1') doGrade('again', ms);
    else if (e.key === '2') doGrade('hard', ms);
    else if (e.key === '3' || e.code === 'Space') { e.preventDefault(); doGrade('good', ms); }
  };
  document.addEventListener('keydown', onKey);

  renderBar();
  root.append(
    bar, selBox,
    h('div', { class: 'train-main' },
      h('div', { class: 'scramble-wrap' }, h('div', { class: 'scr-col' }, scrambleEl, hintEl), netBox, caseBox),
      timer.el, result, sessionEl),
  );
  next();
  void getStep; void faceColor; void restart;
  return [root];
}

// cách bấm dễ nhất theo mô phỏng 2 tay (ô F2L khác trước-phải: làm thẳng hoặc xoay y)
function easyBlock(alg: string, rot: string): HTMLElement[] {
  let vs: { alg: string; cost: number; note: string }[] = [];
  try { vs = easyVariants(alg, rot); } catch { return [fingerLine(alg)]; }
  if (!vs.length) return [fingerLine(alg)];
  const best = vs[0];
  const out: HTMLElement[] = [];
  const same = !rot && best.alg === algToStringSafe(alg);
  out.push(h('div', { class: 'easy-alg' },
    h('div', { class: 'small' }, h('b', {}, '✋ Dễ bấm nhất: '), same ? 'chính công thức này' : best.note),
    same ? null : h('div', { class: 'res-alg' }, algEl(best.alg)),
    fingerLine(best.alg)));
  if (vs.length > 1) out.push(h('details', { class: 'small' }, h('summary', {}, `Cách bấm khác (${vs.length - 1})`),
    ...vs.slice(1, 4).map((v) => h('div', { class: 'easy-alt' }, h('div', { class: 'muted' }, v.note), algEl(v.alg), fingerLine(v.alg)))));
  return out;
}
const algToStringSafe = (a: string) => { try { return algToString(parseAlg_(a)); } catch { return a; } };
