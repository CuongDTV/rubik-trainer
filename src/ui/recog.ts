// Luyện nhận diện: nhìn cube nghiêng 2 mặt (F + R) và chọn đúng ca. Hỗ trợ PLL và OLL.
import { h, clear, fmtTime, isTyping, modalOpen } from './dom';
import { getStep, getCase, pickNext, recogWeight, recordRecog, progress, data, save, avg, methodsFor, cubeOfCase } from '../store';
import { isoViewSVG, caseSVG } from '../cube/render2d';
import { caseState, caseThumb, openCase } from './caseView';
import { twCfg } from '../puzzles/twistyCases';
import { caseSelector, selectedCases } from './selector';
import { variantState } from '../training';
import { visualSVG, legendEl } from '../recogVisual';
import { predictView } from './predict';
import { tipFor, pllLookAlikes, pllViews, PAT_LABEL, PLL_GENERAL, OLL_GENERAL, OLL_CASE_TIPS, F2L_GENERAL } from '../recogTips';

let curStep = 'pll';
const recogSteps = (): string[] => (data.settings.puzzle === '333' ? ['pll', 'oll', 'f2l', 'cmll'] : methodsFor(data.settings.puzzle).flatMap((m) => m.steps.map((s) => s.id)));
// kiểu hình cho thumbnail đáp án
const thumbView = (id: string) => { const v = getCase(id).step.view; return v === 'pll' ? 'pll' : v === 'cmll' ? 'cmll' : v === 'oll' && getCase(id).method.puzzle === '333' ? 'oll' : v; };
let rotateColors = true;

const PLL_ORDER = [['Aa', 'Ab'], ['E', 'F', 'H', 'T', 'V', 'Y', 'Z'], ['Ga', 'Gb', 'Gc', 'Gd'], ['Ja', 'Jb', 'Na', 'Nb'], ['Ra', 'Rb', 'Ua', 'Ub']];

export function recogView(): HTMLElement {
  if (curStep === 'ollpll' && data.settings.puzzle === '333') {
    const v = h('div', { class: 'view recog' });
    const tb = h('div', { class: 'toolbar' });
    for (const st of recogSteps())
      tb.appendChild(h('button', { class: 'tab', onclick: () => { curStep = st; v.replaceWith(recogView()); } }, 'Nhận diện ' + getStep(st).name));
    tb.appendChild(h('button', { class: 'tab active' }, 'Đoán PLL từ OLL'));
    v.append(tb, predictView());
    return v;
  }
  if (!recogSteps().includes(curStep)) curStep = recogSteps()[0];
  const root = h('div', { class: 'view recog' });
  const bar = h('div', { class: 'toolbar' });
  const selBox = h('div');
  const stage = h('div', { class: 'recog-stage' });
  const clock = h('div', { class: 'recog-clock' }, '0.0');
  const feedback = h('div', { class: 'recog-feedback' });
  const answers = h('div', { class: 'answers' });
  const statsEl = h('div', { class: 'recog-stats' });
  const tipsBox = h('div');
  let current: string | null = null;
  let curState: any = null;
  // 333 PLL/OLL có hình mẹo
  const visKind = (id: string): 'pll' | 'oll' | null => (getCase(id).method.puzzle ? null : getCase(id).step.view === 'pll' ? 'pll' : getCase(id).step.view === 'oll' ? 'oll' : null);
  const hintBtn = h('button', { class: 'btn small', title: 'Tô các dấu hiệu nhận diện lên hình', onclick: () => {
    if (!current || !curState) return;
    const k = visKind(current);
    if (k) stage.innerHTML = visualSVG(k, curState, 'iso', 230);
  } }, '💡 Gợi ý');
  let shownAt = 0;
  let answered = false;
  let raf = 0;
  const session = { n: 0, ok: 0, times: [] as number[] };
  let autoTimer = 0;

  function renderBar() {
    clear(bar);
    for (const s of recogSteps())
      bar.appendChild(h('button', { class: 'tab' + (s === curStep ? ' active' : ''), onclick: () => { curStep = s; renderBar(); renderAnswers(); next(); } }, getStep(s).name.length > 12 ? getStep(s).name : 'Nhận diện ' + getStep(s).name));
    if (data.settings.puzzle === '333')
      bar.appendChild(h('button', { class: 'tab', title: 'Nhìn OLL, đoán PLL sẽ ra', onclick: () => { curStep = 'ollpll'; root.replaceWith(recogView()); } }, 'Đoán PLL từ OLL'));
    bar.appendChild(h('div', { class: 'grow' }));
    bar.appendChild(h('label', { class: 'field small' },
      h('input', { type: 'checkbox', checked: rotateColors, onchange: (e: Event) => { rotateColors = (e.target as HTMLInputElement).checked; next(); } }),
      ' Đổi góc/màu ngẫu nhiên'));
    bar.appendChild(h('label', { class: 'field small' },
      h('input', { type: 'checkbox', checked: data.settings.recogAutoNext, onchange: (e: Event) => { data.settings.recogAutoNext = (e.target as HTMLInputElement).checked; save(); } }),
      ' Tự chuyển khi đúng'));
    renderTips();
    clear(selBox);
    selBox.appendChild(caseSelector(curStep, () => { renderAnswers(); next(); }));
  }

  function renderAnswers() {
    clear(answers);
    const step = getStep(curStep);
    const sel = new Set(selectedCases(curStep));
    if (curStep === 'pll') {
      answers.className = 'answers pll';
      for (const row of PLL_ORDER) {
        answers.appendChild(h('div', { class: 'ans-row' }, ...row.map((n) => {
          const id = 'pll-' + n;
          return h('button', { class: 'btn ans' + (sel.has(id) ? '' : ' dim'), 'data-id': id, onclick: () => answer(id) }, n);
        })));
      }
    } else {
      answers.className = 'answers thumbs';
      for (const c of step.cases) {
        if (!sel.has(c.id)) continue;
        answers.appendChild(h('button', { class: 'ans thumb-btn', 'data-id': c.id, title: c.name, onclick: () => answer(c.id) },
          h('span', { html: caseThumb(c.id, thumbView(c.id) as any, 44) }), h('span', { class: 'mini-name' }, c.name.replace('OLL ', ''))));
      }
    }
  }

  function tick() {
    if (!root.isConnected) return;
    if (!answered) clock.textContent = ((performance.now() - shownAt) / 1000).toFixed(1);
    raf = requestAnimationFrame(tick);
  }

  function next() {
    clearTimeout(autoTimer);
    const ids = selectedCases(curStep);
    current = pickNext(ids, current, recogWeight);
    const view = getCase(current).step.view;
    const s = variantState(current, rotateColors);
    curState = s;
    hintBtn.style.display = visKind(current) ? '' : 'none';
    const pz = getCase(current).method.puzzle ?? '333';
    stage.innerHTML = twCfg(pz) ? twCfg(pz)!.svg(s, view, 230) : pz === '333' ? isoViewSVG(s, view === 'pll' ? 'full' : view === 'cmll' ? 'cmll' : view === 'f2l' ? 'f2l' : 'oll', 230) : caseSVG(s, view, 230, cubeOfCase(current));
    clear(feedback);
    answers.querySelectorAll('.ans').forEach((b) => b.classList.remove('right', 'wrong'));
    answered = false;
    shownAt = performance.now();
    cancelAnimationFrame(raf);
    tick();
  }

  function answer(id: string) {
    if (!current) return;
    if (answered) { next(); return; }
    answered = true;
    const ms = performance.now() - shownAt;
    clock.textContent = (ms / 1000).toFixed(2);
    const ok = id === current;
    recordRecog(current, id, ms);
    session.n++;
    if (ok) { session.ok++; session.times.push(ms); }
    answers.querySelector(`[data-id="${current}"]`)?.classList.add('right');
    if (!ok) answers.querySelector(`[data-id="${id}"]`)?.classList.add('wrong');
    const view = getCase(current).step.view;
    clear(feedback);
    feedback.append(
      h('div', { class: ok ? 'ok' : 'bad' }, ok ? `✓ Đúng: ${getCase(current).c.name}` : `✗ Sai. Đây là ${getCase(current).c.name}, bạn chọn ${getCase(id).c.name}`),
      h('div', { class: 'row' },
        ...(visKind(current) ? [h('div', { class: 'fb-case' }, h('div', { html: visualSVG(visKind(current)!, curState, 'iso', 96) }), h('div', { class: 'small' }, 'Bạn vừa thấy'))] : []),
        h('div', { class: 'fb-case' }, h('div', { html: visKind(current) ? visualSVG(visKind(current)!, caseState(current), 'top', 80) : caseThumb(current, view, 80) }), h('div', { class: 'small' }, getCase(current).c.name)),
        ok ? null : h('div', { class: 'fb-case' }, h('div', { html: visKind(id) ? visualSVG(visKind(id)!, caseState(id), 'top', 80) : caseThumb(id, view, 80) }), h('div', { class: 'small' }, getCase(id).c.name)),
        h('div', { class: 'col' },
          h('button', { class: 'btn primary', onclick: () => next() }, 'Tiếp (Enter)'),
          h('button', { class: 'btn small', onclick: () => openCase(current!) }, 'Xem công thức'))),
      ...(visKind(current) ? [legendEl(visKind(current)!)] : []),
      ...tipEls(current, ok ? null : id),
    );
    renderStats();
    if (ok && data.settings.recogAutoNext) autoTimer = window.setTimeout(() => { if (root.isConnected && answered) next(); }, 700);
  }

  function tipEls(cur: string, wrong: string | null): HTMLElement[] {
    const out: HTMLElement[] = [];
    for (const cid of [cur, wrong]) {
      if (!cid) continue;
      const { c } = getCase(cid);
      const t = tipFor(cid, c.group, c.name);
      if (t) out.push(h('div', { class: 'tip' }, '💡 ', h('b', {}, c.name + ': '), t));
    }
    if (cur.startsWith('pll-')) {
      const like = pllLookAlikes(getCase(cur).c.name);
      if (like.length) out.push(h('div', { class: 'muted small' }, `Có góc nhìn 2 mặt cùng kiểu với: ${like.join(', ')} — để ý màu để phân biệt.`));
    }
    return out;
  }

  function renderTips() {
    clear(tipsBox);
    if (data.settings.puzzle === '333' && curStep === 'f2l') {
      tipsBox.appendChild(h('details', { class: 'tips-panel' }, h('summary', {}, '💡 Mẹo nhận diện F2L'), h('ul', {}, ...F2L_GENERAL.map((t) => h('li', {}, t)))));
      return;
    }
    if (data.settings.puzzle !== '333' || (curStep !== 'pll' && curStep !== 'oll')) return;
    const list = curStep === 'pll' ? PLL_GENERAL : OLL_GENERAL;
    const det = h('details', { class: 'tips-panel' }, h('summary', {}, `💡 Mẹo nhận diện ${curStep.toUpperCase()}`),
      h('ul', {}, ...list.map((t) => h('li', {}, t))));
    det.appendChild(legendEl(curStep as 'pll' | 'oll'));
    const card = (cid: string, text: string | null) => h('div', { class: 'tip-card', onclick: () => openCase(cid) },
      h('div', { html: visualSVG(curStep as 'pll' | 'oll', caseState(cid), 'top', 92) }),
      h('div', { class: 'tc-body' }, h('b', {}, getCase(cid).c.name), text ? h('div', { class: 'small' }, text) : null));
    if (curStep === 'pll') {
      const v = pllViews();
      det.appendChild(h('div', { class: 'tip-grid' }, ...[...v.keys()].map((n) => {
        const el = card('pll-' + n, tipFor('pll-' + n, '', n));
        el.title = '4 cách nhìn (trước | phải): ' + v.get(n)!.map(([a, b]) => `${PAT_LABEL[a]} | ${PAT_LABEL[b]}`).join(' · ');
        return el;
      })));
    } else {
      const groups = new Map<string, string[]>();
      for (const c of getStep('oll').cases) (groups.get(c.group) ?? groups.set(c.group, []).get(c.group)!).push(c.id);
      for (const [g, ids] of groups) {
        det.appendChild(h('div', { class: 'tip-group' }, h('b', {}, g), ' · ', h('span', { class: 'muted small' }, tipFor(ids[0].replace(/\d+$/, '0'), g, '') ?? '')));
        det.appendChild(h('div', { class: 'tip-grid small' }, ...ids.map((cid) => card(cid, cid in OLL_CASE_TIPS ? OLL_CASE_TIPS[cid] : null))));
      }
    }
    tipsBox.appendChild(det);
  }

  function renderStats() {
    clear(statsEl);
    const step = getStep(curStep);
    statsEl.appendChild(h('div', { class: 'muted' },
      session.n ? `Phiên này: ${session.ok}/${session.n} đúng (${Math.round((100 * session.ok) / session.n)}%), TB ${fmtTime(avg(session.times))}s` : 'Chưa trả lời câu nào trong phiên này.'));
    const rows = step.cases
      .map((c) => ({ c, p: progress(c.id) }))
      .filter((r) => r.p.recogN > 0)
      .sort((a, b) => recogWeight(b.c.id) - recogWeight(a.c.id));
    if (!rows.length) return;
    statsEl.appendChild(h('table', { class: 'stats' },
      h('tr', {}, h('th', {}, 'Ca'), h('th', {}, 'Lần'), h('th', {}, 'Đúng'), h('th', {}, 'TB (s)'), h('th', {}, 'Hay nhầm với')),
      ...rows.slice(0, 30).map(({ c, p }) => {
        const conf = Object.entries(p.confusions).sort((a, b) => b[1] - a[1]).slice(0, 3)
          .map(([k, v]) => `${getCase(k)?.c.name ?? k} ×${v}`).join(', ');
        const pct = Math.round((100 * p.recogOk) / p.recogN);
        return h('tr', {},
          h('td', {}, h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); openCase(c.id); } }, c.name)),
          h('td', {}, p.recogN),
          h('td', { class: pct < 80 ? 'bad' : '' }, pct + '%'),
          h('td', {}, fmtTime(avg(p.recogTimes.slice(-10)))),
          h('td', { class: 'small' }, conf));
      })));
  }

  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (modalOpen() || isTyping(e)) return;
    if ((e.key === 'Enter' || e.code === 'Space') && answered) { e.preventDefault(); next(); }
  };
  document.addEventListener('keydown', onKey);

  renderBar();
  renderAnswers();
  root.append(bar, selBox,
    h('div', { class: 'recog-main' },
      h('div', { class: 'recog-left' }, stage, clock, hintBtn),
      h('div', { class: 'recog-right' }, answers, feedback)),
    tipsBox, statsEl);
  next();
  renderStats();
  return root;
}
