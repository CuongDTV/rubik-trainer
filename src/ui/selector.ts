// Chọn tập ca để luyện (lưu theo bước).
import { h, clear } from './dom';
import { data, save, getStep, progress } from '../store';
import { cubeOfCase } from '../store';
import { caseSVG } from '../cube/render2d';
import { caseState, caseThumb } from './caseView';
import { groupTiles } from './groupFilter';

export function selectedCases(stepId: string): string[] {
  const step = getStep(stepId);
  const sel = data.selections[stepId];
  const all = step.cases.map((c) => c.id);
  if (!sel || !sel.length) return all;
  const s = all.filter((id) => sel.includes(id));
  return s.length ? s : all;
}

export function caseSelector(stepId: string, onChange: () => void): HTMLElement {
  const step = getStep(stepId);
  const root = h('div', { class: 'selector' });
  const set = (ids: string[]) => {
    data.selections[stepId] = ids;
    save();
    render();
    onChange();
  };
  function render() {
    clear(root);
    const cur = new Set(selectedCases(stepId));
    const groups = [...new Set(step.cases.map((c) => c.group))];
    const quick = h('div', { class: 'row wrap' },
      h('span', { class: 'muted small' }, `Đang chọn ${cur.size}/${step.cases.length} ca:`),
      h('button', { class: 'btn small', onclick: () => set([]) }, 'Tất cả'),
      h('button', { class: 'btn small', onclick: () => set(step.cases.filter((c) => progress(c.id).status === 'learning').map((c) => c.id)) }, 'Đang học'),
      h('button', { class: 'btn small', onclick: () => set(step.cases.filter((c) => progress(c.id).status !== 'known').map((c) => c.id)) }, 'Chưa thuộc'),
    );
    const tiles = groupTiles(stepId, (g) => {
      const ids = step.cases.filter((c) => c.group === g).map((c) => c.id);
      return cur.size !== step.cases.length && ids.every((i) => cur.has(i));
    }, (g, ids) => {
      const base = cur.size === step.cases.length ? new Set<string>() : new Set(cur);
      const on = cur.size !== step.cases.length && ids.every((i) => cur.has(i));
      if (on) ids.forEach((i) => base.delete(i));
      else ids.forEach((i) => base.add(i));
      set([...base]);
    });
    void groups;
    const grid = h('div', { class: 'mini-grid' },
      ...step.cases.map((c) =>
        h('div', {
          class: 'mini' + (cur.has(c.id) && cur.size !== step.cases.length ? ' on' : cur.size === step.cases.length ? ' all' : ''),
          title: c.name,
          onclick: () => {
            const base = cur.size === step.cases.length ? new Set<string>() : new Set(cur);
            if (base.has(c.id)) base.delete(c.id);
            else base.add(c.id);
            set([...base]);
          },
        }, h('div', { html: caseThumb(c.id, step.view, 46) }), h('div', { class: 'mini-name' }, c.name.replace(/^(OLL|F2L) /, '')))));
    const details = h('details', {}, h('summary', {}, 'Chọn từng ca'), grid);
    root.append(quick, tiles, details);
  }
  render();
  return root;
}
