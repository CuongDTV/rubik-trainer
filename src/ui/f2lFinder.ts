// Tra công thức F2L: chạm vào chỗ có mặt trắng của góc và mặt màu của cạnh → công thức ghép cặp.
import { h, clear, openModal } from './dom';
import { FACELETS, Face, parseAlg, colorOf, State } from '../cube/model';
import { faceColor, colorName, GRAY } from '../cube/render2d';
import { Cube3D } from '../cube/render3d';
import { F2L_SLOTS } from '../training';
import { lookupF2L, trackedStickers, slotAt, hiddenIds, cornerSpots, edgeSpots, Lookup } from '../f2lLookup';
import { algEl, algPlayerEls, fingerLine } from './algView';
import { openCase } from './caseView';
import { data } from '../store';

const DIR: Record<Face, string> = { U: 'lên trên', D: 'xuống dưới', F: 'ra trước', B: 'ra sau', R: 'sang phải', L: 'sang trái' };
const samePiece = (i: number, j: number) => FACELETS[i].pos.every((v, k) => v === FACELETS[j].pos[k]);
const spot = (x: number, y: number, z: number, face: Face) =>
  FACELETS.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);

// giữ lựa chọn khi đóng/mở lại trong phiên
let slot = 'FR';
let corner = spot(1, 1, 1, 'R');
let edge = spot(0, 1, -1, 'B');

// Lớp trên nhìn từ trên xuống, dải bên rộng để dễ chạm
function topMap(s: State, hide: (id: number) => boolean): string {
  const strip = 13, cell = 22, gap = 1.6, total = 2 * strip + 3 * cell;
  const at = (v: number) => (v < -1 ? 0 : v > 1 ? strip + 3 * cell : strip + (v + 1) * cell);
  const span = (v: number) => (Math.abs(v) > 1 ? strip : cell);
  const picked = [corner, edge];
  let out = '';
  FACELETS.forEach((f, i) => {
    if (f.pos[1] !== 1) return;
    const gx = f.pos[0] + f.normal[0], gz = f.pos[2] + f.normal[2];
    const center = i === 4;
    const own = center || picked.some((p) => samePiece(p, i));
    const fill = own && !hide(s[i]) ? faceColor(colorOf(s[i])) : GRAY;
    out += `<rect ${center ? '' : `data-i="${i}" `}x="${at(gx) + gap / 2}" y="${at(gz) + gap / 2}" width="${span(gx) - gap}" height="${span(gz) - gap}" rx="2.5" fill="${fill}"${picked.includes(i) ? ' stroke="var(--accent)" stroke-width="1.6"' : ''}/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${total + 2} ${total + 2}" class="cube2d">${out}</svg>`;
}

export function openF2LFinder(onChange?: () => void) {
  const root = h('div', { class: 'f2l-finder' });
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
  let res: Lookup;
  let cur = 0; // công thức đang xem
  let idx = 0;
  let run = 0; // tăng lên để dừng lượt chạy cũ
  let playing = false;

  const dot = (f: Face) => h('span', { class: 'ff-dot', style: { background: faceColor(f) } });
  const colors = () => { const t = trackedStickers(slot); return { c: colorOf(t.corner), e: colorOf(t.edge) }; };

  function pick(i: number) {
    if (cornerSpots.includes(i)) corner = i; else if (edgeSpots.includes(i)) edge = i;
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
    if (cube) { cube.hide = hiddenIds(slot, res.freeSlots); cube.setState(res.state, 'f2l'); }
    renderLine();
  }
  function renderLine() {
    clear(line);
    const a = res.algs[cur];
    if (!a) return;
    for (const { el, moveIdx } of algPlayerEls(a.alg)) {
      if (moveIdx >= 0 && moveIdx < idx) el.classList.add('done');
      if (moveIdx === idx) el.classList.add('cur');
      line.appendChild(el);
    }
  }
  async function togglePlay() {
    if (playing) return rewind();
    const a = res.algs[cur];
    if (!a || !cube) return;
    rewind();
    const my = ++run;
    playing = true;
    playBtn.textContent = '⏹ Dừng';
    for (const m of parseAlg(a.alg)) {
      cube.speed = data.settings.animSpeed;
      idx++;
      renderLine();
      await cube.play(m);
      if (my !== run || !root.isConnected) return;
    }
    playing = false;
    playBtn.textContent = '▶ Chạy lại';
  }

  function renderPickers() {
    const col = colors();
    clear(slotBar);
    slotBar.append(h('span', { class: 'muted small' }, 'Ghép vào ô:'), ...Object.entries(F2L_SLOTS).map(([k, v]) =>
      h('button', { class: 'chip small' + (k === slot ? ' active' : ''), onclick: () => { slot = k; update(); } }, v.name)));
    clear(guide);
    guide.append('Chạm vào ô có mặt ', dot(col.c), ` ${colorName(col.c)} của viên góc, rồi ô có mặt `, dot(col.e), ` ${colorName(col.e)} của viên cạnh.`);
    map.innerHTML = topMap(res.state, hiddenIds(slot, res.freeSlots));
    clear(inSlots);
    inSlots.append(h('div', { class: 'muted small ff-wide' }, 'Viên đang nằm trong ô phía dưới? Chọn ở đây:'), ...['BL', 'BR', 'FL', 'FR'].map((k) => {
      const [z, x] = [k[0] === 'F' ? 1 : -1, k[1] === 'R' ? 1 : -1];
      const btn = (label: string, on: boolean, i: number) => h('button', { class: 'chip small' + (on ? ' active' : ''), onclick: () => { if (!on) pick(i); } }, label);
      return h('div', { class: 'ff-slot' }, h('div', { class: 'small' }, F2L_SLOTS[k].name),
        h('div', { class: 'row' },
          btn('Góc', slotAt(corner) === k, spot(x, -1, z, 'D')),
          btn('Cạnh', slotAt(edge) === k, spot(x, 0, z, k[0] as Face))));
    }));
    clear(facing);
    const row = (label: string, f: Face, sel: number, all: number[]) => h('div', { class: 'row wrap' },
      h('span', { class: 'small' }, `${label}: mặt `, dot(f), ` ${colorName(f)} quay`),
      ...all.filter((i) => samePiece(i, sel)).map((i) =>
        h('button', { class: 'chip small' + (i === sel ? ' active' : ''), onclick: () => pick(i) }, DIR[FACELETS[i].face])));
    facing.append(row('Góc', col.c, corner, cornerSpots), row('Cạnh', col.e, edge, edgeSpots));
  }

  function renderResult() {
    clear(result);
    if (res.solved) { result.append(h('div', { class: 'res-head' }, '✓ Cặp này đã đúng chỗ, không cần làm gì.')); return; }
    const easiest = res.algs.reduce((b, a, i) => (a.cost < res.algs[b].cost ? i : b), 0);
    result.append(
      h('div', { class: 'row wrap res-head' }, h('b', {}, res.extract ? `Lấy viên ra, rồi làm ${res.caseName}` : res.caseName!),
        h('button', { class: 'btn small', onclick: () => { stop(); openCase(res.caseId!, () => { update(); onChange?.(); }); } }, 'Mở ca này')));
    if (res.extract)
      result.append(h('div', { class: 'muted small' }, `Có viên nằm trong ô khác nên cần đưa ra trước: ${res.extract}. Công thức dưới đây đã gồm bước này. Nó có thể làm xáo ô ${res.freeSlots.map((k) => F2L_SLOTS[k].name).join(', ')} (ô này chưa giải), các ô còn lại giữ nguyên.`));
    result.append(h('div', { class: 'alg-list' }, ...res.algs.map((a, i) =>
      h('div', { class: 'alg-row' + (i === cur ? ' main' : '') },
        h('div', { class: 'alg-text', title: 'Bấm để xem trên cube', onclick: () => { cur = i; rewind(); renderResult(); } }, algEl(a.alg),
          i === easiest && res.algs.length > 1 ? h('span', { class: 'easy-tag' }, ' ✋ dễ bấm nhất') : null,
          h('div', { class: 'muted small' }, a.note), fingerLine(a.alg, true)),
        h('button', { class: 'btn icon', title: 'Xem', onclick: () => { cur = i; rewind(); renderResult(); box3d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); togglePlay(); } }, '▶')))));
  }

  function update() {
    res = lookupF2L(slot, corner, edge);
    cur = 0;
    renderPickers();
    renderResult();
    playBtn.disabled = res.solved;
    rewind();
  }

  root.append(
    h('h2', {}, 'Tra F2L theo vị trí 2 viên'),
    h('div', { class: 'muted small' }, `Cầm ${colorName('U')} trên, ${colorName('F')} trước, cross đã xong.`),
    h('div', { class: 'case-body' },
      h('div', { class: 'col' }, slotBar, guide, h('div', { class: 'muted small ff-side' }, 'phía sau'), map, h('div', { class: 'muted small ff-side' }, 'phía trước'), facing, inSlots),
      h('div', { class: 'player' }, result, box3d, line, h('div', { class: 'row' }, playBtn, h('button', { class: 'btn', title: 'Đặt lại góc nhìn', onclick: () => cube?.resetCamera() }, '⟲')))));
  update();
  openModal(root, () => { stop(); cube?.dispose(); });
  requestAnimationFrame(() => {
    try { cube = new Cube3D(box3d); } catch { box3d.remove(); playBtn.remove(); return; }
    rewind();
  });
}
