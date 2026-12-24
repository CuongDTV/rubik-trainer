import { faceColor } from '../cube/render2d';
import { fingerLine } from './algView';
import type { Face } from '../cube/model';
const CNAME: Record<string, string> = { '#ffd500': 'vàng', '#e8112d': 'đỏ', '#1d5fe0': 'xanh dương', '#ffffff': 'trắng', '#ff8a00': 'cam', '#14a33a': 'xanh lá' };
// Luyện Roux: First Block, Second Block, LSE. Scramble ngẫu nhiên → tự giải → xem lời giải tối ưu.
import { h, clear, fmtTime, isTyping, modalOpen } from './dom';
import { State, solved, applyAlg, centerFaces, parseAlg, invertAlg, FACELETS } from '../cube/model';
import { isoViewSVG } from '../cube/render2d';
import { Cube3D } from '../cube/render3d';
import { StackTimer } from './stackTimer';
import { randomStateScramble, scrambleFor } from '../solver';
import { netSVG } from '../wca';
import { randomLSE } from '../training';
import { prepareBlock, solveBlockAsync, randomBlockState, randomBlockScramble } from '../blocks/client';
import type { BlockKind } from '../blocks/blockSolver';
import { holdHint } from './trainer';
import { data, save, avg } from '../store';

const INFO: Record<BlockKind, { name: string; goal: string; view: 'fb' | 'sb' | 'full' }> = {
  fb: { name: 'First Block', goal: 'Giải khối 1x2x3 bên trái (mặt L, đáy là mặt D).', view: 'fb' },
  sb: { name: 'Second Block', goal: 'Khối trái đã xong. Giải khối 1x2x3 bên phải chỉ bằng R, r, U, M.', view: 'sb' },
  cross: { name: 'Cross', goal: 'Giải cross trắng ở đáy (mặt D) càng ít nước càng tốt: cross nào cũng giải được trong ≤ 8 nước. Lên kế hoạch cả cross trong 15 giây inspection rồi mới bấm.', view: 'full' },
  lse: { name: 'LSE', goal: 'Hai block và 4 góc đã xong. Giải 6 cạnh cuối bằng M và U.', view: 'full' },
};
// sticker thuộc cạnh trắng (đáy) hoặc tâm → hiện màu; còn lại xám
const crossPiece = (id: number) => { const p = FACELETS[id].pos; const z = p.filter((v) => v === 0).length; return z === 2 || (z === 1 && p[1] === -1); };
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function fixCenters(s: State): State {
  for (const m of ['', 'M', 'M2', "M'"]) {
    const t = applyAlg(s, m);
    if (centerFaces(t) === 'URFDLB') return t;
  }
  return s;
}

async function makeScramble(kind: BlockKind): Promise<{ scramble: string; state: State }> {
  if (kind === 'cross') {
    // scramble ~10 nước (ngẫu nhiên), cross tối ưu đúng độ khó đã chọn
    const scramble = await randomBlockScramble('cross', data.settings.crossLen, 10);
    if (scramble) return { scramble, state: applyAlg(solved(), scramble) };
    const st = applyAlg(solved(), await randomStateScramble());
    return { scramble: (await scrambleFor(st)) ?? '', state: st };
  }
  if (kind === 'fb') {
    const scramble = await randomStateScramble();
    return { scramble, state: applyAlg(solved(), scramble) };
  }
  let s: State;
  if (kind === 'sb') {
    const mv: string[] = [];
    for (let i = 0; i < 40; i++) mv.push(rnd(['R', 'r', 'U', 'M']) + rnd(['', "'", '2']));
    s = fixCenters(applyAlg(solved(), mv.join(' ')));
  } else {
    s = applyAlg(randomLSE().s, rnd(['', 'U', 'U2', "U'"]));
  }
  const scramble = (await scrambleFor(s)) ?? '';
  return { scramble, state: s };
}

export function blockPractice(kind: BlockKind): HTMLElement {
  const info = INFO[kind];
  const root = h('div', { class: 'train-main block-practice' });
  const scrambleEl = h('div', { class: 'scramble loading' }, 'Đang tạo scramble…');
  const netBox = h('div', { class: 'net-box' });
  const pic = h('div', { class: 'case-preview' });
  const status = h('div', { class: 'muted small' });
  const result = h('div', { class: 'result' });
  const sessionEl = h('div', { class: 'session muted small' });
  const timer = new StackTimer();
  timer.inspection = kind === 'cross' && data.settings.crossInspect;
  let cur: { scramble: string; state: State } | null = null;
  let nextP = makeScramble(kind);
  let gen = 0;
  const times: number[] = [];
  const showPic = h('input', { type: 'checkbox', checked: !!data.settings.trainerShowCase, onchange: (e: Event) => { data.settings.trainerShowCase = (e.target as HTMLInputElement).checked; save(); renderPic(); } });

  function renderPic() {
    pic.innerHTML = cur && kind !== 'fb' && kind !== 'cross' && (data.settings.trainerShowCase || result.childElementCount) ? isoViewSVG(cur.state, info.view, 110) : '';
  }

  const tablesReady = prepareBlock(kind);
  status.textContent = kind === 'cross' ? 'Đang chuẩn bị bộ giải cross…' : kind === 'fb' ? 'Đang chuẩn bị bộ giải First Block (lần đầu mất vài giây)…' : '';
  tablesReady.then((ok) => { if (status.textContent?.startsWith('Đang chuẩn bị')) status.textContent = ok ? '' : 'Không chạy được bộ giải trên trình duyệt này.'; });

  async function next() {
    const g = ++gen;
    clear(result);
    timer.reset();
    timer.enabled = false;
    scrambleEl.textContent = 'Đang tạo scramble…';
    scrambleEl.classList.add('loading');
    const c = await nextP;
    if (g !== gen || !root.isConnected) return;
    cur = c;
    nextP = makeScramble(kind);
    scrambleEl.classList.remove('loading');
    scrambleEl.textContent = c.scramble || '(không tạo được scramble)';
    netBox.innerHTML = kind === 'cross' ? netSVG(c.scramble, 200, true, crossPiece) : netSVG(c.scramble, 200, true);
    renderPic();
    timer.enabled = true;
  }

  async function reveal(ms?: number) {
    if (!cur) return;
    const c = cur;
    timer.enabled = false;
    clear(result);
    result.append(h('div', { class: 'muted' }, 'Đang tìm lời giải tối ưu…'));
    await tablesReady;
    const r = await solveBlockAsync(kind, c.state);
    if (c !== cur) return;
    clear(result);
    if (ms !== undefined) {
      times.push(ms);
      sessionEl.textContent = `Phiên này: ${times.length} lần · TB ${fmtTime(avg(times))}s · gần nhất: ${times.slice(-8).reverse().map(fmtTime).join(', ')}`;
    }
    const box3d = h('div', { class: 'scan-3d' });
    const nowEl = h('div', { class: 'scan-now small' }, 'Bấm ▶ ở một lời giải để xem');
    let cube: Cube3D | null = null;
    let playing = 0, lastSol = '';
    const rows: HTMLElement[] = [];
    const play = async (sol: string, label = '', row?: HTMLElement) => {
      const my = ++playing; lastSol = sol;
      if (!cube) cube = new Cube3D(box3d);
      cube.cancel();
      cube.speed = data.settings.animSpeed;
      cube.setState(c.state, 'full');
      rows.forEach((r) => r.classList.toggle('playing', r === row));
      const mv = parseAlg(sol);
      for (let k = 0; k < mv.length; k++) { if (my !== playing) return; nowEl.textContent = `${label} · nước ${k + 1}/${mv.length}`; await cube.play(mv[k]); }
      if (my === playing) nowEl.textContent = `✓ ${label}`;
    };
    const stop = () => { playing++; cube?.cancel(); };
    const cn = (f: Face) => CNAME[faceColor(f).toLowerCase()] ?? f;
    const easyRow = (e: any, k: number) => {
      const label = `Cầm ${cn(e.top)} trên, ${cn(e.front)} trước`;
      const row: HTMLElement = h('div', { class: 'sol-row cmp' + (k === 0 ? ' best' : ''), onclick: () => play(e.play ?? e.alg, label, row) },
        h('button', { class: 'btn icon small', title: 'Xem 3D (gồm xoay lúc đầu và cuối)' }, '▶'),
        h('div', { class: 'col' },
          h('div', { class: 'small' }, h('span', { class: 'dot', style: `background:${faceColor(e.top)}` }), h('span', { class: 'dot', style: `background:${faceColor(e.front)}` }),
            h('b', {}, ` ${label}`), h('span', { class: 'muted' }, ` · ${e.len} nước · điểm ${e.cost}${k === 0 ? ' ⭐' : ''}`)),
          h('div', {}, h('span', { class: 'alg' }, e.alg), e.post ? h('span', { class: 'muted' }, `  rồi xoay ${e.post}`) : null),
          fingerLine(e.alg, true)));
      rows.push(row);
      return row;
    };
    const optRow = (sol: string) => {
      const row: HTMLElement = h('div', { class: 'sol-row cmp', onclick: () => play(sol, 'Ít nước nhất', row) },
        h('button', { class: 'btn icon small', title: 'Xem 3D' }, '▶'),
        h('div', { class: 'col' }, h('span', { class: 'alg' }, sol), fingerLine(sol, true)));
      rows.push(row);
      return row;
    };
    const easy: any[] = r?.easy ?? [];
    const sols = r ? r.sols : [];
    const list = h('div', { class: 'scan-steps-list' },
      ...(easy.length ? [
        h('div', { class: 'res-sub', title: 'Cầm cube hướng nào cũng được (xoay trong 15s quan sát, không tính giờ), làm cross ở mặt đang có trắng, xong xoay để trắng về đáy. Điểm = mô phỏng 2 tay + nước xoay cuối.' }, h('b', {}, '✋ Dễ bấm nhất'), h('span', { class: 'muted small' }, ' · cầm hướng nào cũng được, xong trắng về đáy ⓘ')),
        ...easy.slice(0, 3).map(easyRow),
        ...(easy.length > 3 ? [h('details', { class: 'more' }, h('summary', { class: 'small' }, `Thêm ${easy.length - 3} cách cầm khác`), ...easy.slice(3).map((e, k) => easyRow(e, k + 3)))] : []),
      ] : []),
      ...(sols.length ? [easy.length
        ? h('details', { class: 'more' }, h('summary', { class: 'small' }, `🔢 Ít nước nhất (${r!.dist} nước, ${sols.length} cách)`), ...sols.map(optRow))
        : h('div', {}, h('div', { class: 'res-sub' }, h('b', {}, `Lời giải tối ưu (${r!.dist} nước)`)), ...sols.map(optRow))] : []),
      ...(r ? [] : [h('div', { class: 'muted' }, 'Không tìm được lời giải.')]),
    );
    const panel = h('div', { class: 'scan-3d-panel' }, box3d, nowEl,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onclick: () => lastSol && play(lastSol, nowEl.textContent?.replace(/^✓ | · nước.*$/g, '') ?? '', rows.find((x) => x.classList.contains('playing'))) }, '↻ Xem lại'),
        h('button', { class: 'btn small', onclick: stop }, '⏹ Dừng')),
      h('label', { class: 'row field small' }, '🐢', h('input', { type: 'range', min: 0.5, max: 10, step: 0.5, value: data.settings.animSpeed, class: 'grow', title: 'Tốc độ xoay', oninput: (ev: Event) => { data.settings.animSpeed = +(ev.target as HTMLInputElement).value; if (cube) cube.speed = data.settings.animSpeed; save(); } }), '🐇'));
    result.append(
      h('div', { class: 'res-head' }, h('b', {}, info.name), ms !== undefined ? ` · ${fmtTime(ms)}s` : '',
        r ? h('span', { class: 'muted' }, ` · tối ưu ${r.dist} nước`) : null),
      ...(kind === 'cross' && r ? [mineRow(r.dist)] : []),
      h('div', { class: 'scan-res-grid' }, panel, list),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => next() }, 'Scramble tiếp (Space)')),
    );
    cube = new Cube3D(box3d); cube.setState(c.state, 'full');
    renderPic();
  }

  timer.onStop = (ms) => reveal(ms);

  // so số nước của mình với tối ưu
  const diffs: number[] = [];
  function mineRow(opt: number): HTMLElement {
    const out = h('span', { class: 'muted small' });
    const inp = h('input', { type: 'number', min: '1', max: '20', class: 'num', placeholder: 'số nước', style: 'width:80px' }) as HTMLInputElement;
    const go = () => {
      const n = parseInt(inp.value);
      if (!n) return;
      diffs.push(n - opt);
      out.textContent = n <= opt ? ' 🎉 Bằng tối ưu!' : ` Hơn tối ưu ${n - opt} nước.`;
      out.textContent += ` Cả phiên: ${diffs.filter((d) => d <= 0).length}/${diffs.length} lần tối ưu, trung bình +${(diffs.reduce((a, b) => a + Math.max(0, b), 0) / diffs.length).toFixed(1)}.`;
      inp.disabled = true;
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } });
    return h('div', { class: 'row wrap' }, 'Cross của bạn mấy nước? ', inp, h('button', { class: 'btn small', onclick: go }, 'So'), out);
  }

  const crossOpts = kind !== 'cross' ? h('span') : h('div', { class: 'cross-opts' },
    h('label', { class: 'field small' }, 'Độ khó (số nước tối ưu) ',
      h('select', { onchange: (e: Event) => { data.settings.crossLen = parseInt((e.target as HTMLSelectElement).value); save(); nextP = makeScramble(kind); next(); } },
        ...[0, 4, 5, 6, 7, 8].map((n) => h('option', { value: String(n), selected: data.settings.crossLen === n }, n ? `${n} nước` : 'Ngẫu nhiên')))),
    h('label', { class: 'field small' },
      h('input', { type: 'checkbox', checked: data.settings.crossInspect, onchange: (e: Event) => { data.settings.crossInspect = (e.target as HTMLInputElement).checked; timer.inspection = data.settings.crossInspect; save(); } }),
      ' Inspection 15 giây'));

  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.defaultPrevented || modalOpen() || isTyping(e) || timer.enabled || !result.childElementCount) return;
    if (e.code === 'Space') { e.preventDefault(); next(); }
  };
  document.addEventListener('keydown', onKey);

  root.append(
    h('div', { class: 'muted' }, info.goal),
    crossOpts,
    kind === 'cross' ? h('details', { class: 'tips-panel' }, h('summary', {}, '✋ Mẹo fingertrick cho cross'),
      h('ul', {},
        h('li', {}, 'Ưu tiên R, U, D, L\' và r/r\'. Tránh B; F và L dùng ít thôi.'),
        h('li', {}, 'Thay F bằng nước rộng: cạnh cần đưa từ trước xuống thì dùng r\' U r hoặc r\' D r (tay phải làm hết, không phải đổi tay).'),
        h('li', {}, 'Cạnh ở phía sau: đừng làm B. Hãy D/D\' để đưa chỗ trống ra phải rồi chèn bằng R, hoặc xoay y trong lúc inspection.'),
        h('li', {}, 'Cross kéo dài lên 1–2 nước mà toàn R U D r thường vẫn nhanh hơn lời giải tối ưu có F B.'),
        h('li', {}, 'Lên kế hoạch xong cả cross trong 15 giây, rồi nhìn sang cặp F2L đầu tiên trước khi bấm.'))) : h('span'),
    h('div', { class: 'scramble-wrap' }, h('div', { class: 'scr-col' }, scrambleEl, h('div', { class: 'muted small' }, holdHint()), status), netBox, pic),
    h('div', { class: 'row wrap' },
      kind === 'fb' || kind === 'cross' ? h('span') : h('label', { class: 'field small' }, showPic, ' Hiện hình trước'),
      h('div', { class: 'grow' }),
      h('button', { class: 'btn small', onclick: () => reveal() }, 'Xem lời giải'),
      h('button', { class: 'btn small', onclick: () => next() }, 'Scramble khác')),
    timer.el, result, sessionEl,
  );
  next();
  return root;
}
