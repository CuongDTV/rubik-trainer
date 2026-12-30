import { h, clear } from './dom';
import { methodsFor, data, getStep, progress, mainAlg, Status } from '../store';
import { cubeOfCase } from '../store';
import { caseSVG } from '../cube/render2d';
import { caseState, caseThumb, openCase, STATUS_LABEL } from './caseView';
import { algEl } from './algView';
import { openF2LFinder } from './f2lFinder';
import { setupFor } from '../setup';
import { groupTiles, groupsOf, groupLabel } from './groupFilter';

let curStep = 'oll';
let statusFilter: Status | 'all' = 'all';
const groupFilter: Record<string, Set<string>> = {};

export function libraryView(): HTMLElement {
  const root = h('div', { class: 'view library' });
  const grid = h('div', { class: 'grid' });
  const bar = h('div', { class: 'toolbar' });
  const tilesBox = h('div', { class: 'tiles-box' });

  function render() {
    const ids = methodsFor(data.settings.puzzle).flatMap((m) => m.steps.map((s) => s.id));
    if (!ids.includes(curStep)) curStep = ids[0];
    clear(bar);
    for (const m of methodsFor(data.settings.puzzle))
      for (const s of m.steps)
        bar.appendChild(h('button', { class: 'tab' + (s.id === curStep ? ' active' : ''), onclick: () => { curStep = s.id; render(); } }, s.name));
    bar.appendChild(h('div', { class: 'grow' }));
    bar.appendChild(h('select', { onchange: (e: Event) => { statusFilter = (e.target as HTMLSelectElement).value as any; render(); } },
      h('option', { value: 'all' }, 'Tất cả'),
      ...(['new', 'learning', 'known'] as Status[]).map((s) => h('option', { value: s, selected: statusFilter === s }, STATUS_LABEL[s]))));

    clear(grid);
    const step = getStep(curStep);
    const gf = (groupFilter[curStep] ??= new Set());
    clear(tilesBox);
    if (curStep === 'f2l') tilesBox.appendChild(h('button', { class: 'btn primary ff-open', onclick: () => openF2LFinder(render) }, '🔎 Tra theo vị trí 2 viên'));
    tilesBox.appendChild(groupTiles(curStep, (g) => gf.has(g), (g) => { if (gf.has(g)) gf.delete(g); else gf.add(g); render(); }));
    if (gf.size) tilesBox.appendChild(h('button', { class: 'btn small', onclick: () => { gf.clear(); render(); } }, 'Bỏ lọc'));
    let lastGroup = '';
    const known = step.cases.filter((c) => progress(c.id).status === 'known').length;
    grid.appendChild(h('div', { class: 'grid-summary muted' }, `${step.cases.length} ca · đã thuộc ${known}`));
    const order = groupsOf(curStep);
    const cases = step.cases.slice().sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
    for (const c of cases) {
      const p = progress(c.id);
      if (statusFilter !== 'all' && p.status !== statusFilter) continue;
      if (gf.size && !gf.has(c.group)) continue;
      if (c.group !== lastGroup) {
        grid.appendChild(h('div', { class: 'group-title' }, groupLabel(c.group)));
        lastGroup = c.group;
      }
      const setup = setupFor(c.id);
      grid.appendChild(h('div', { class: 'card status-' + p.status, onclick: () => openCase(c.id, render) },
        h('div', { class: 'thumb', html: caseThumb(c.id, step.view, 96) }),
        h('div', { class: 'card-name' }, c.name, h('span', { class: 'dot', title: STATUS_LABEL[p.status] })),
        h('div', { class: 'card-alg' }, algEl(mainAlg(c.id))),
        setup ? h('div', { class: 'card-setup muted small' }, 'Setup: ', algEl(setup)) : null));
    }
  }
  render();
  root.append(bar, tilesBox, grid);
  return root;
}
