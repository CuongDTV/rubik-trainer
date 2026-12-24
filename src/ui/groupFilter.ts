// Thanh lọc theo nhóm: mỗi nhóm là một ô có hình đại diện, tên và số ca đã thuộc.
import { h } from './dom';
import { getStep, progress } from '../store';
import { cubeOfCase } from '../store';
import { caseSVG } from '../cube/render2d';
import { caseState, caseThumb } from './caseView';

const LABEL: Record<string, string> = {
  CO: 'Đủ góc (CO)', OCLL: 'OCLL (đủ cạnh)', Dot: 'Dot', Square: 'Square', Lightning: 'Lightning', Fish: 'Fish',
  Knight: 'Knight Move', Awkward: 'Awkward', P: 'P', T: 'T', C: 'C', W: 'W', L: 'L', Line: 'Line',
};
export const groupLabel = (g: string) => LABEL[g] ?? g;

export function groupsOf(stepId: string): string[] {
  const step = getStep(stepId);
  const gs = [...new Set(step.cases.map((c) => c.group))];
  return stepId === 'oll' ? gs.sort((a, b) => groupLabel(a).localeCompare(groupLabel(b))) : gs;
}

export function groupTiles(stepId: string, isOn: (g: string) => boolean, onClick: (g: string, ids: string[]) => void): HTMLElement {
  const step = getStep(stepId);
  return h('div', { class: 'group-tiles' },
    h('span', { class: 'gt-label' }, 'Lọc:'),
    ...groupsOf(stepId).map((g) => {
      const cases = step.cases.filter((c) => c.group === g);
      const known = cases.filter((c) => progress(c.id).status === 'known').length;
      return h('button', { class: 'gtile' + (isOn(g) ? ' on' : ''), title: cases.map((c) => c.name).join(', '), onclick: () => onClick(g, cases.map((c) => c.id)) },
        h('span', { class: 'gt-img', html: caseThumb(cases[0].id, step.view, 34) }),
        h('span', { class: 'gt-name' }, groupLabel(g)),
        h('span', { class: 'gt-count' }, `${known}/${cases.length}`));
    }));
}
