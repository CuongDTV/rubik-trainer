// Đoán PLL từ OLL: nhìn ca OLL (đủ màu), tưởng tượng làm công thức OLL chính, đoán PLL sẽ ra.
import { h, clear, fmtTime, isTyping, modalOpen } from './dom';
import { getCase, mainAlg, algsOf, avg } from '../store';
import { applyAlg, State } from '../cube/model';
import { caseStateFromAlg } from '../cube/cases';
import { isoViewSVG, caseSVG } from '../cube/render2d';
import { caseSelector, selectedCases } from './selector';
import { variantState, preAuf } from '../training';
import { openCase } from './caseView';
import { algEl } from './algView';
import { tipFor, pllOf } from '../recogTips';
import { visualSVG, legendEl } from '../recogVisual';

const PLL_ORDER = [['Aa', 'Ab', 'E', 'F', 'H', 'T', 'V'], ['Ga', 'Gb', 'Gc', 'Gd', 'Y', 'Z'], ['Ja', 'Jb', 'Na', 'Nb', 'Ra', 'Rb'], ['Ua', 'Ub', 'skip']];
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

let showAlg = true;
let rotate = true;

export function predictView(): HTMLElement {
  const root = h('div', { class: 'predict' });
  const selBox = h('div');
  const stage = h('div', { class: 'recog-stage' });
  const algBox = h('div', { class: 'predict-alg' });
  const clock = h('div', { class: 'recog-clock' }, '0.0');
  const answers = h('div', { class: 'answers pll' });
  const feedback = h('div', { class: 'recog-feedback' });
  const statsEl = h('div', { class: 'recog-stats' });
  const session = { n: 0, ok: 0, times: [] as number[], byCase: new Map<string, { n: number; ok: number }>() };
  let cur: { caseId: string; s: State; alg: string; pre: string; after: State; pll: string } | null = null;
  let shownAt = 0, answered = false, raf = 0;

  function tick() {
    if (!root.isConnected) return;
    if (!answered) clock.textContent = ((performance.now() - shownAt) / 1000).toFixed(1);
    raf = requestAnimationFrame(tick);
  }

  function renderAlg() {
    clear(algBox);
    if (!cur) return;
    if (!showAlg) { algBox.append(h('span', { class: 'muted small' }, `${getCase(cur.caseId).c.name} · công thức chính của bạn${cur.pre ? `, làm ${cur.pre} trước` : ''}`)); return; }
    algBox.append(h('div', { class: 'muted small' }, `${getCase(cur.caseId).c.name} · làm:`), h('div', { class: 'alg-line' }, ...(cur.pre ? [h('b', {}, cur.pre + ' ')] : []), algEl(cur.alg)));
  }

  function next() {
    const ids = selectedCases('oll');
    if (!ids.length) { stage.innerHTML = ''; clear(algBox); algBox.append('Chọn ít nhất một ca OLL ở trên.'); return; }
    for (let k = 0; k < 20; k++) {
      const caseId = rnd(ids);
      const alg = mainAlg(caseId) || algsOf(caseId)[0];
      const s = variantState(caseId, rotate);
      const pre = preAuf(caseId, s, alg);
      if (pre === null) continue;
      const after = applyAlg(applyAlg(s, pre), alg);
      const pll = pllOf(after);
      if (!pll) continue;
      cur = { caseId, s, alg, pre, after, pll };
      break;
    }
    if (!cur) return;
    stage.innerHTML = isoViewSVG(cur.s, 'full', 230);
    renderAlg();
    clear(feedback);
    answers.querySelectorAll('.ans').forEach((b) => b.classList.remove('right', 'wrong'));
    answered = false;
    shownAt = performance.now();
    cancelAnimationFrame(raf);
    tick();
  }

  function answer(name: string) {
    if (!cur) return;
    if (answered) { next(); return; }
    answered = true;
    const ms = performance.now() - shownAt;
    clock.textContent = (ms / 1000).toFixed(2);
    const ok = name === cur.pll;
    session.n++;
    if (ok) { session.ok++; session.times.push(ms); }
    const bc = session.byCase.get(cur.caseId) ?? { n: 0, ok: 0 };
    bc.n++; if (ok) bc.ok++;
    session.byCase.set(cur.caseId, bc);
    answers.querySelector(`[data-id="${cur.pll}"]`)?.classList.add('right');
    if (!ok) answers.querySelector(`[data-id="${name}"]`)?.classList.add('wrong');
    const label = (n: string) => (n === 'skip' ? 'PLL skip' : n);
    const pllId = 'pll-' + cur.pll;
    const tip = cur.pll !== 'skip' ? tipFor(pllId, '', cur.pll) : null;
    clear(feedback);
    feedback.append(
      h('div', { class: ok ? 'ok' : 'bad' }, ok ? `✓ Đúng: ${label(cur.pll)}` : `✗ Sai. Sau OLL ra ${label(cur.pll)}, bạn chọn ${label(name)}`),
      h('div', { class: 'row' },
        h('div', { class: 'fb-case' }, h('div', { html: cur.pll === 'skip' ? isoViewSVG(cur.after, 'full', 110) : visualSVG('pll', cur.after, 'iso', 110) }), h('div', { class: 'small' }, 'Sau OLL')),
        cur.pll !== 'skip' ? h('div', { class: 'fb-case' }, h('div', { html: visualSVG('pll', caseStateFromAlg(getCase(pllId).c.algs[0]), 'top', 80) }), h('div', { class: 'small' }, cur.pll)) : null,
        h('div', { class: 'col' },
          h('button', { class: 'btn primary', onclick: () => next() }, 'Tiếp (Enter)'),
          h('button', { class: 'btn small', onclick: () => openCase(cur!.caseId) }, 'Xem OLL'),
          cur.pll !== 'skip' ? h('button', { class: 'btn small', onclick: () => openCase(pllId) }, 'Xem PLL') : null)),
      ...(tip ? [legendEl('pll'), h('div', { class: 'tip' }, '💡 ', h('b', {}, cur.pll + ': '), tip)] : []),
    );
    renderStats();
  }

  function renderAnswers() {
    clear(answers);
    for (const row of PLL_ORDER)
      answers.appendChild(h('div', { class: 'ans-row' }, ...row.map((n) => h('button', { class: 'btn ans', 'data-id': n, onclick: () => answer(n) }, n === 'skip' ? 'Skip' : n))));
  }

  function renderStats() {
    clear(statsEl);
    statsEl.appendChild(h('div', { class: 'muted' }, session.n
      ? `Phiên này: ${session.ok}/${session.n} đúng (${Math.round((100 * session.ok) / session.n)}%), TB khi đúng ${fmtTime(avg(session.times))}s`
      : 'Chưa trả lời câu nào trong phiên này.'));
    const rows = [...session.byCase.entries()].sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 12);
    if (rows.length) statsEl.appendChild(h('div', { class: 'muted small' }, 'Theo ca OLL: ' + rows.map(([id, r]) => `${getCase(id).c.name} ${r.ok}/${r.n}`).join(' · ')));
  }

  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (modalOpen() || isTyping(e)) return;
    if ((e.key === 'Enter' || e.code === 'Space') && answered) { e.preventDefault(); next(); }
  };
  document.addEventListener('keydown', onKey);

  const opts = h('div', { class: 'row wrap' },
    h('label', { class: 'field small' }, h('input', { type: 'checkbox', checked: showAlg, onchange: (e: Event) => { showAlg = (e.target as HTMLInputElement).checked; renderAlg(); } }), ' Hiện công thức OLL'),
    h('label', { class: 'field small' }, h('input', { type: 'checkbox', checked: rotate, onchange: (e: Event) => { rotate = (e.target as HTMLInputElement).checked; next(); } }), ' Đổi màu ngẫu nhiên'));
  selBox.appendChild(caseSelector('oll', () => next()));
  renderAnswers();
  root.append(
    h('div', { class: 'muted' }, 'Nhìn ca OLL (đủ màu). Tưởng tượng làm công thức OLL chính của bạn (đúng góc như dòng "làm:"), rồi đoán PLL sẽ ra. Mẹo: theo dõi đèn pha hoặc khối 2 ô ở mặt bên mà công thức không phá.'),
    opts, selBox,
    h('div', { class: 'recog-main' },
      h('div', { class: 'recog-left' }, stage, algBox, clock),
      h('div', { class: 'recog-right' }, answers, feedback)),
    statsEl);
  next();
  renderStats();
  return root;
}
