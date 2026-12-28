// Tra công thức F2L: chạm vào chỗ có mặt trắng của góc và mặt màu của cạnh → công thức ghép cặp.
// Thêm cặp thứ hai → so các cách giải cặp đầu (xoay cube / dùng F / không cần) và báo trước cặp sau đi đâu.
import { h, clear, openModal } from './dom';
import { FACELETS, Face, FACES, ROTATIONS, solved, centerFaces, parseAlg, applyAlg, colorOf, State } from '../cube/model';
import { faceColor as schemeColor, colorName as schemeName, GRAY } from '../cube/render2d';
import { Cube3D } from '../cube/render3d';
import { F2L_SLOTS } from '../training';
import { lookupF2L, planPairs, sceneOf, trackedStickers, slotAt, samePiece, cornerSpots, edgeSpots, Lookup, Pair, PairPlan, PairWay, Scene } from '../f2lLookup';
import { algEl, algPlayerEls, fingerLine } from './algView';
import { openCase } from './caseView';
import { data, save } from '../store';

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

// Hướng cầm: "UF" = mặt gốc (theo cài đặt màu) đang ở trên + ở trước. Chỉ đổi màu, vị trí và công thức không đổi.
const set = data.settings as { f2lHold?: string };
const HOLDS: Record<string, string> = Object.fromEntries(ROTATIONS.map((r) => { const c = centerFaces(applyAlg(solved(), r)); return [c[0] + c[2], c]; }));
const hold = () => HOLDS[set.f2lHold ?? 'UF'] ?? HOLDS.UF;
const held = (f: Face) => hold()[FACES.indexOf(f)] as Face;
const faceColor = (f: Face) => schemeColor(held(f));
const colorName = (f: Face) => schemeName(held(f));

// Cube trải phẳng, nhìn từ trên: mặt U ở giữa, 4 mặt bên gập ra ngoài (vòng ngoài cùng = tầng đáy), sticker đáy của góc ở 4 góc hình.
// marks = vị trí viền vàng
const CELL = 22, SIDE = 17, HALF = 1.5 * CELL + 3 * SIDE;
function rectOf(i: number): [number, number, number, number] | null {
  const { pos: [x, y, z], face, normal: [nx, , nz] } = FACELETS[i];
  if (face === 'U') return [x * CELL, z * CELL, CELL, CELL];
  const out = HALF - SIDE / 2;
  if (face === 'D') return x && z ? [x * out, z * out, SIDE, SIDE] : null;
  const d = 1.5 * CELL + (1 - y + 0.5) * SIDE;
  return nx ? [nx * d, z * CELL, SIDE, CELL] : [x * CELL, nz * d, CELL, SIDE];
}
function cubeMap(s: State, shown: Set<number>, marks: number[]): string {
  const gap = 1.6, mid = 1.5 * CELL + 1.5 * SIDE, far = HALF - SIDE / 2;
  let out = '';
  // nét nối các sticker của cùng một viên ở tầng giữa và tầng đáy
  for (const x of [-1, 1]) for (const z of [-1, 1])
    for (const d of [mid, far]) out += `<path d="M${x * CELL} ${z * d}H${x * d}V${z * CELL}" fill="none" stroke="var(--border)" stroke-width="2.5"/>`;
  FACELETS.forEach((_, i) => {
    const r = rectOf(i);
    if (!r) return;
    const [cx, cy, w, h2] = r;
    const fill = shown.has(s[i]) ? faceColor(colorOf(s[i])) : GRAY;
    out += `<rect data-i="${i}" x="${cx - w / 2 + gap / 2}" y="${cy - h2 / 2 + gap / 2}" width="${w - gap}" height="${h2 - gap}" rx="2.5" fill="${fill}" stroke="${marks.includes(i) ? 'var(--accent)' : '#0005'}" stroke-width="${marks.includes(i) ? 2.6 : 0.5}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-HALF - 1} ${-HALF - 1} ${2 * HALF + 2} ${2 * HALF + 2}" class="cube2d">${out}</svg>`;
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
  const now = h('div', { class: 'small slot-now' });
  const holdBar = h('div', { class: 'ff-hold small' });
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
  // chạm (không kéo) lên cube 3D cũng chọn được vị trí
  let down: [number, number] | null = null;
  box3d.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  box3d.addEventListener('pointerup', (e) => {
    if (!down || !cube || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    if (idx) return rewind(); // đang giữa công thức: về vị trí đầu trước đã
    const i = cube.stickerAt(e.clientX, e.clientY);
    if (i !== null) pick(i);
  });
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
    if (cube) { cube.hide = (id) => !scene.shown.has(id); cube.colors = faceColor; cube.setState(scene.state, 'full'); }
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
    if (play) togglePlay();
  }

  function renderPickers() {
    const p = active(), col = colors(p);
    clear(pairBar);
    const tab = (n: 1 | 2, label: string) => h('button', { class: 'chip' + (editing === n ? ' active' : ''), onclick: () => { editing = n; update(); } }, label);
    if (second) pairBar.append(tab(1, 'Cặp 1: giải trước'), tab(2, 'Cặp 2: làm tiếp'), h('button', { class: 'btn small', onclick: () => { second = null; editing = 1; update(); } }, '✕ Bỏ cặp 2'));
    else pairBar.append(h('button', { class: 'btn small ff-add', onclick: addSecond }, '+ Thêm cặp định làm tiếp'));
    clear(slotBar);
    slotBar.append(h('span', { class: 'muted small' }, 'Ghép vào ô:'), ...Object.entries(F2L_SLOTS).map(([k, v]) =>
      h('button', { class: 'chip small' + (k === p.slot ? ' active' : ''), disabled: other()?.slot === k, onclick: () => { p.slot = k; update(); } }, dot(k[0] as Face), dot(k[1] as Face), ' ' + v.name)));
    clear(guide);
    guide.append('Chạm vào ô có mặt ', dot(col.c), ` ${colorName(col.c)} của viên góc, rồi ô có mặt `, dot(col.e), ` ${colorName(col.e)} của viên cạnh. Hai vòng ngoài là tầng giữa và tầng đáy, 4 ô ở góc hình là mặt đáy. Chạm trên cube 3D cũng được.`);
    map.innerHTML = cubeMap(scene.state, scene.shown, [p.corner, p.edge]);
    clear(now);
    const where = (label: string, f: Face, at: number) => h('div', {}, `${label}: ${placeName(at)}, mặt `, dot(f), ` ${colorName(f)} ${DIR[FACELETS[at].face]}`);
    now.append(where('Góc', col.c, p.corner), where('Cạnh', col.e, p.edge));
    clear(holdBar);
    const code = set.f2lHold && HOLDS[set.f2lHold] ? set.f2lHold : 'UF';
    const choose1 = (label: string, faces: Face[], cur1: string, to: (f: Face) => string) => h('div', { class: 'row' }, h('span', { class: 'ff-hold-lbl' }, label),
      ...faces.map((f) => h('button', { class: 'ff-color' + (f === cur1 ? ' active' : ''), title: schemeName(f), 'aria-label': `${label} ${schemeName(f)}`, style: { background: schemeColor(f) },
        onclick: () => { set.f2lHold = to(f); save(); update(); } })));
    const fronts = (u: string) => FACES.filter((f) => HOLDS[u + f]);
    holdBar.append(
      choose1('Mặt trên', FACES.slice(), code[0], (f) => (HOLDS[f + code[1]] ? f + code[1] : f + fronts(f)[0])),
      choose1('Mặt trước', fronts(code[0]), code[1], (f) => code[0] + f));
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
          h('div', { class: 'ff-mini', html: cubeMap(st, scene.shown, [w.after.corner, w.after.edge]) }),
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
    h('div', { class: 'muted small' }, 'Chọn màu theo cách bạn đang cầm cube. Cross ở đáy đã xong.'), holdBar,
    h('div', { class: 'case-body' },
      h('div', { class: 'col' }, pairBar, slotBar, guide, h('div', { class: 'muted small ff-side' }, 'phía sau'), map, h('div', { class: 'muted small ff-side' }, 'phía trước'), now),
      h('div', { class: 'ff-right' },
        h('div', { class: 'ff-3d' }, box3d, h('div', { class: 'ff-ctl' }, line, h('div', { class: 'row' }, playBtn, h('button', { class: 'btn', title: 'Đặt lại góc nhìn', onclick: () => cube?.resetCamera() }, '⟲')))),
        result)));
  update();
  openModal(root, () => { stop(); cube?.dispose(); });
  requestAnimationFrame(() => {
    try { cube = new Cube3D(box3d); } catch { box3d.remove(); playBtn.remove(); return; }
    rewind();
  });
}
