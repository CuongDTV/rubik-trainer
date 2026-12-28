// Tra công thức F2L: chạm vào chỗ có mặt trắng của góc và mặt màu của cạnh → công thức ghép cặp.
// Thêm cặp thứ hai → so các cách giải cặp đầu (xoay cube / dùng F / không cần) và báo trước cặp sau đi đâu.
import { h, clear, openModal } from './dom';
import { FACELETS, Face, parseAlg, applyAlg, colorOf, State } from '../cube/model';
import { faceColor, colorName, GRAY } from '../cube/render2d';
import { Cube3D } from '../cube/render3d';
import { F2L_SLOTS } from '../training';
import { lookupF2L, planPairs, sceneOf, trackedStickers, slotAt, samePiece, cornerSpots, edgeSpots, Lookup, Pair, PairPlan, PairWay, Scene } from '../f2lLookup';
import { algEl, algPlayerEls, fingerLine } from './algView';
import { openCase } from './caseView';
import { data } from '../store';

const DIR: Record<Face, string> = { U: 'lên trên', D: 'xuống dưới', F: 'ra trước', B: 'ra sau', R: 'sang phải', L: 'sang trái' };
const KIND: Record<PairWay['kind'], string> = { none: 'không xoay, không F', rot: 'xoay cube', F: 'dùng F/B', both: 'xoay cube và dùng F/B' };
const FRONT = 22; // sticker tâm mặt trước
const spot = (x: number, y: number, z: number, face: Face) =>
  FACELETS.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);
const placeName = (i: number) => {
  const [x, , z] = FACELETS[i].pos, k = slotAt(i);
  if (k) return `trong ô ${F2L_SLOTS[k].name}`;
  return 'lớp trên, ' + [z === 1 ? 'trước' : z === -1 ? 'sau' : '', x === 1 ? 'phải' : x === -1 ? 'trái' : ''].filter(Boolean).join('-');
};

// giữ lựa chọn khi đóng/mở lại trong phiên
let first: Pair = { slot: 'FR', corner: spot(1, 1, 1, 'R'), edge: spot(0, 1, -1, 'B') };
let second: Pair | null = null;
let editing: 1 | 2 = 1;

// Lớp trên nhìn từ trên xuống, dải bên rộng để dễ chạm. marks = vị trí viền vàng
function topMap(s: State, shown: Set<number>, marks: number[]): string {
  const strip = 13, cell = 22, gap = 1.6, total = 2 * strip + 3 * cell;
  const at = (v: number) => (v < -1 ? 0 : v > 1 ? strip + 3 * cell : strip + (v + 1) * cell);
  const span = (v: number) => (Math.abs(v) > 1 ? strip : cell);
  let out = '';
  FACELETS.forEach((f, i) => {
    if (f.pos[1] !== 1) return;
    const gx = f.pos[0] + f.normal[0], gz = f.pos[2] + f.normal[2];
    const fill = shown.has(s[i]) ? faceColor(colorOf(s[i])) : GRAY;
    out += `<rect data-i="${i}" x="${at(gx) + gap / 2}" y="${at(gz) + gap / 2}" width="${span(gx) - gap}" height="${span(gz) - gap}" rx="2.5" fill="${fill}"${marks.includes(i) ? ' stroke="var(--accent)" stroke-width="1.6"' : ''}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${total + 2} ${total + 2}" class="cube2d">${out}</svg>`;
}

export function openF2LFinder(onChange?: () => void) {
  const root = h('div', { class: 'f2l-finder' });
  const pairBar = h('div', { class: 'row wrap ff-pairs' });
  const slotBar = h('div', { class: 'row wrap' });
  const guide = h('div', { class: 'small' });
  const map = h('div', { class: 'ff-map', onclick: (e: Event) => {
    const i = (e.target as Element).getAttribute('data-i');
    if (i !== null) pick(+i);
  } });
  const inSlots = h('div', { class: 'ff-slots' });
  const facing = h('div', { class: 'col' });
  const box3d = h('div', { class: 'cube3d' });
  const line = h('div', { class: 'alg-line' });
  const playBtn = h('button', { class: 'btn primary', onclick: () => togglePlay() }, '▶ Chạy');
  const result = h('div', { class: 'ff-result' });
  let cube: Cube3D | null = null;
  let look: Lookup;
  let plan: PairPlan | null = null;
  let scene: Scene;
  let cur = 0; // cách đang xem
  let idx = 0;
  let run = 0; // tăng lên để dừng lượt chạy cũ
  let playing = false;

  const dot = (f: Face) => h('span', { class: 'ff-dot', style: { background: faceColor(f) } });
  const active = () => (editing === 2 && second ? second : first);
  const other = () => (editing === 2 && second ? first : second);
  const colors = (p: Pair) => { const t = trackedStickers(p.slot); return { c: colorOf(t.corner), e: colorOf(t.edge) }; };
  const taken = (i: number) => { const o = other(); return !!o && (samePiece(o.corner, i) || samePiece(o.edge, i)); };
  // công thức sẽ chạy: một cặp, hoặc cặp 1 rồi cặp 2
  const parts = (): string[] => {
    if (!plan) return look.algs[cur] ? [look.algs[cur].alg] : [];
    const w = plan.ways[cur];
    return w ? [w.first.alg, ...(w.nextAlg ? [w.nextAlg.alg] : [])] : [];
  };

  function pick(i: number) {
    if (taken(i)) return;
    if (cornerSpots.includes(i)) active().corner = i; else if (edgeSpots.includes(i)) active().edge = i; else return;
    update();
  }
  function addSecond() {
    const freeOf = (list: number[], used: number) => list.find((i) => FACELETS[i].face === 'U' && !samePiece(i, used))!;
    second = { slot: ['FL', 'FR', 'BR', 'BL'].find((k) => k !== first.slot)!, corner: freeOf(cornerSpots, first.corner), edge: freeOf(edgeSpots, first.edge) };
    editing = 2;
    update();
  }

  function stop() {
    run++;
    playing = false;
    cube?.cancel();
    playBtn.textContent = '▶ Chạy';
  }
  function rewind() {
    stop();
    idx = 0;
    if (cube) { cube.hide = (id) => !scene.shown.has(id); cube.setState(scene.state, 'full'); }
    renderLine();
  }
  function renderLine() {
    clear(line);
    let off = 0;
    parts().forEach((a, k) => {
      if (k) line.appendChild(h('span', { class: 'ff-then' }, '→ cặp 2:'));
      for (const { el, moveIdx } of algPlayerEls(a)) {
        if (moveIdx >= 0 && off + moveIdx < idx) el.classList.add('done');
        if (moveIdx >= 0 && off + moveIdx === idx) el.classList.add('cur');
        line.appendChild(el);
      }
      off += parseAlg(a).length;
    });
  }
  async function togglePlay() {
    if (playing) return rewind();
    const list = parts();
    if (!list.length || !cube) return;
    rewind();
    const my = ++run;
    playing = true;
    playBtn.textContent = '⏹ Dừng';
    for (const [k, a] of list.entries()) {
      if (k) await new Promise((r) => setTimeout(r, 900)); // dừng một nhịp để nhìn cặp 2 đang ở đâu
      for (const m of parseAlg(a)) {
        if (my !== run || !root.isConnected) return;
        cube.speed = data.settings.animSpeed;
        idx++;
        renderLine();
        await cube.play(m);
      }
    }
    if (my !== run) return;
    playing = false;
    playBtn.textContent = '▶ Chạy lại';
  }
  function choose(i: number, play = false) {
    cur = i;
    rewind();
    renderResult();
    if (play) { box3d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); togglePlay(); }
  }

  function renderPickers() {
    const p = active(), col = colors(p);
    clear(pairBar);
    const tab = (n: 1 | 2, label: string) => h('button', { class: 'chip' + (editing === n ? ' active' : ''), onclick: () => { editing = n; update(); } }, label);
    if (second) pairBar.append(tab(1, 'Cặp 1: giải trước'), tab(2, 'Cặp 2: làm tiếp'), h('button', { class: 'btn small', onclick: () => { second = null; editing = 1; update(); } }, '✕ Bỏ cặp 2'));
    else pairBar.append(h('button', { class: 'btn small ff-add', onclick: addSecond }, '+ Thêm cặp định làm tiếp'));
    clear(slotBar);
    slotBar.append(h('span', { class: 'muted small' }, 'Ghép vào ô:'), ...Object.entries(F2L_SLOTS).map(([k, v]) =>
      h('button', { class: 'chip small' + (k === p.slot ? ' active' : ''), disabled: other()?.slot === k, onclick: () => { p.slot = k; update(); } }, v.name)));
    clear(guide);
    guide.append('Chạm vào ô có mặt ', dot(col.c), ` ${colorName(col.c)} của viên góc, rồi ô có mặt `, dot(col.e), ` ${colorName(col.e)} của viên cạnh.`);
    map.innerHTML = topMap(scene.state, scene.shown, [p.corner, p.edge]);
    clear(inSlots);
    inSlots.append(h('div', { class: 'muted small ff-wide' }, 'Viên đang nằm trong ô phía dưới? Chọn ở đây:'), ...['BL', 'BR', 'FL', 'FR'].map((k) => {
      const z = k[0] === 'F' ? 1 : -1, x = k[1] === 'R' ? 1 : -1;
      const btn = (label: string, on: boolean, i: number) => h('button', { class: 'chip small' + (on ? ' active' : ''), disabled: taken(i), onclick: () => { if (!on) pick(i); } }, label);
      return h('div', { class: 'ff-slot' }, h('div', { class: 'small' }, F2L_SLOTS[k].name),
        h('div', { class: 'row' },
          btn('Góc', slotAt(p.corner) === k, spot(x, -1, z, 'D')),
          btn('Cạnh', slotAt(p.edge) === k, spot(x, 0, z, k[0] as Face))));
    }));
    clear(facing);
    const row = (label: string, f: Face, sel: number, all: number[]) => h('div', { class: 'row wrap' },
      h('span', { class: 'small' }, `${label}: mặt `, dot(f), ` ${colorName(f)} quay`),
      ...all.filter((i) => samePiece(i, sel)).map((i) =>
        h('button', { class: 'chip small' + (i === sel ? ' active' : ''), onclick: () => pick(i) }, DIR[FACELETS[i].face])));
    facing.append(row('Góc', col.c, p.corner, cornerSpots), row('Cạnh', col.e, p.edge, edgeSpots));
  }

  const caseBtn = (id: string) => h('button', { class: 'btn small', onclick: () => { stop(); openCase(id, () => { update(); onChange?.(); }); } }, 'Mở ca này');

  function renderSingle() {
    if (look.solved) { result.append(h('div', { class: 'res-head' }, '✓ Cặp này đã đúng chỗ, không cần làm gì.')); return; }
    const easiest = look.algs.reduce((b, a, i) => (a.cost < look.algs[b].cost ? i : b), 0);
    result.append(h('div', { class: 'row wrap res-head' }, h('b', {}, look.extract ? `Lấy viên ra, rồi làm ${look.caseName}` : look.caseName!), caseBtn(look.caseId!)));
    if (look.extract)
      result.append(h('div', { class: 'muted small' }, `Có viên kẹt trong ô nên cần đưa ra trước: ${look.extract}. Công thức dưới đây đã gồm bước này${look.freeSlots.length ? ` và có thể làm xáo ô ${look.freeSlots.map((k) => F2L_SLOTS[k].name).join(', ')} (chưa giải)` : ''}. Các ô đã giải giữ nguyên.`));
    result.append(h('div', { class: 'alg-list' }, ...look.algs.map((a, i) =>
      h('div', { class: 'alg-row' + (i === cur ? ' main' : '') },
        h('div', { class: 'alg-text', title: 'Bấm để xem trên cube', onclick: () => choose(i) }, algEl(a.alg),
          i === easiest && look.algs.length > 1 ? h('span', { class: 'easy-tag' }, ' ✋ dễ bấm nhất') : null,
          h('div', { class: 'muted small' }, a.note), fingerLine(a.alg, true)),
        h('button', { class: 'btn icon', title: 'Xem', onclick: () => choose(i, true) }, '▶')))));
  }

  // một cách giải cặp 1 + dự báo cặp 2
  function wayEl(w: PairWay, i: number): HTMLElement {
    const st = applyAlg(scene.state, w.first.alg), col = colors(second!);
    const where = (label: string, f: Face, at: number) => h('div', {}, `${label}: ${placeName(at)}, mặt `, dot(f), ` ${colorName(f)} ${DIR[FACELETS[at].face]}`);
    return h('div', { class: 'ff-way alg-row' + (i === cur ? ' main' : '') },
      h('div', { class: 'alg-text', title: 'Bấm để xem trên cube', onclick: () => choose(i) },
        h('div', {}, h('b', {}, 'Cặp 1: '), algEl(w.first.alg)),
        h('div', { class: 'ff-tags small' }, h('span', { class: 'chip-s' }, KIND[w.kind]), i === 0 ? h('span', { class: 'easy-tag' }, '★ nên làm') : null,
          h('span', { class: 'muted' }, `điểm tay cả 2 cặp ${w.total.toFixed(1)}${w.first.note.startsWith('đường vòng') ? ' · ' + w.first.note : ''}`)),
        h('div', { class: 'ff-after' },
          h('div', { class: 'ff-mini', html: topMap(st, scene.shown, [w.after.corner, w.after.edge]) }),
          h('div', { class: 'small' }, h('b', {}, 'Lúc đó cặp 2 ở:'),
            w.next.solved ? h('div', {}, '✓ đã tự vào đúng ô') : [where('Góc', col.c, w.after.corner), where('Cạnh', col.e, w.after.edge)],
            h('div', { class: 'muted' }, `Mặt trước đang là ${colorName(colorOf(st[FRONT]))}, cần ghép vào ô ${F2L_SLOTS[w.after.slot].name}`))),
        w.nextAlg ? h('div', {}, h('b', {}, 'Cặp 2: '), algEl(w.nextAlg.alg), h('span', { class: 'muted small' }, ` ${w.next.extract ? 'lấy viên ra + ' : ''}${w.next.caseName}`)) : null),
      h('button', { class: 'btn icon', title: 'Xem', onclick: () => choose(i, true) }, '▶'));
  }
  function renderResult() {
    clear(result);
    if (!plan || !second) return renderSingle();
    if (plan.look.solved) { result.append(h('div', { class: 'res-head' }, '✓ Cặp 1 đã đúng chỗ. Bỏ cặp 2 rồi nhập nó làm cặp 1.')); return; }
    result.append(h('div', { class: 'row wrap res-head' }, h('b', {}, `Cặp 1: ${plan.look.extract ? 'lấy viên ra + ' : ''}${plan.look.caseName}`), caseBtn(plan.look.caseId!)),
      h('div', { class: 'muted small' }, 'Xếp theo độ dễ bấm khi làm liền cả hai cặp (điểm thấp là dễ). Vị trí cặp 2 tính theo hướng đang cầm lúc vừa xong cặp 1.'),
      h('div', { class: 'alg-list' }, ...plan.ways.map(wayEl)));
  }

  function update() {
    scene = sceneOf(second ? [first, second] : [first]);
    look = lookupF2L(first.slot, first.corner, first.edge);
    plan = second ? planPairs(first, second) : null;
    cur = 0;
    renderPickers();
    renderResult();
    playBtn.disabled = !parts().length;
    rewind();
  }

  root.append(
    h('h2', {}, 'Tra F2L theo vị trí 2 viên'),
    h('div', { class: 'muted small' }, `Cầm ${colorName('U')} trên, ${colorName('F')} trước, cross đã xong.`),
    h('div', { class: 'case-body' },
      h('div', { class: 'col' }, pairBar, slotBar, guide, h('div', { class: 'muted small ff-side' }, 'phía sau'), map, h('div', { class: 'muted small ff-side' }, 'phía trước'), facing, inSlots),
      h('div', { class: 'player' }, result, box3d, line, h('div', { class: 'row' }, playBtn, h('button', { class: 'btn', title: 'Đặt lại góc nhìn', onclick: () => cube?.resetCamera() }, '⟲')))));
  update();
  openModal(root, () => { stop(); cube?.dispose(); });
  requestAnimationFrame(() => {
    try { cube = new Cube3D(box3d); } catch { box3d.remove(); playBtn.remove(); return; }
    rewind();
  });
}
