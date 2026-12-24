// Luyện F2L lookahead: cross đã giải sẵn, giải 4 cặp liên tục (có metronome để tập xoay chậm đều, không dừng),
// và bài "Theo dõi cặp": xem 1 cặp được giải trên 3D trong khi cặp tiếp theo bị che, rồi đoán nó nằm ở đâu.
import { h, clear, fmtTime } from './dom';
import { State, solved, applyAlg, parseAlg, normalize, FACELETS, FACES, Face } from '../cube/model';
import { faceColor } from '../cube/render2d';
import { Cube3D } from '../cube/render3d';
import { StackTimer } from './stackTimer';
import { randomStateScramble, scrambleFor } from '../solver';
import { netSVG } from '../wca';
import { prepareBlock, solveBlockAsync, optimizeAsync } from '../blocks/client';
import { caseAlgs } from '../analyze';
import type { OptStep } from '../optimize';
import { algEl, fingerLine } from './algView';
import { holdHint } from './trainer';
import { data, save, avg } from '../store';

const CNAME: Record<string, string> = { '#ffd500': 'vàng', '#e8112d': 'đỏ', '#1d5fe0': 'xanh dương', '#ffffff': 'trắng', '#ff8a00': 'cam', '#14a33a': 'xanh lá' };
const cn = (f: Face) => CNAME[faceColor(f).toLowerCase()] ?? f;
const RING: Face[] = ['F', 'R', 'B', 'L'];
const pairTxt = (p: [Face, Face]) => { const [a, b] = RING[(RING.indexOf(p[0]) + 1) % 4] === p[1] ? p : [p[1], p[0]]; return `${cn(a)}-${cn(b)}`; };

// ===== tạo bài: trạng thái ngẫu nhiên, cross đã giải =====
interface Plan { start: State; scramble: string; steps: OptStep[] }
async function makePlan(): Promise<Plan | null> {
  for (let tries = 0; tries < 3; tries++) {
    const s0 = applyAlg(solved(), await randomStateScramble());
    await prepareBlock('cross');
    const cr = await solveBlockAsync('cross', s0, true);
    if (!cr) continue;
    const start = normalize(applyAlg(s0, cr.sols[0] ?? ''));
    const scramble = (await scrambleFor(start)) ?? '';
    const algs = { f2l: caseAlgs('f2l'), oll: caseAlgs('oll'), pll: caseAlgs('pll') };
    const r = await optimizeAsync(start, algs, 'ergo');
    if (!r || 'error' in r.res) continue;
    const steps = r.res[0].steps.filter((x) => x.kind === 'f2l');
    if (steps.length) return { start, scramble, steps };
  }
  return null;
}

// ===== vị trí viên =====
type V = number[];
const posName = (p: V) => {
  const parts = [p[1] === 1 ? 'trên' : p[1] === -1 ? 'dưới' : 'giữa', p[2] === 1 ? 'trước' : p[2] === -1 ? 'sau' : '', p[0] === 1 ? 'phải' : p[0] === -1 ? 'trái' : ''];
  return parts.filter(Boolean).join('-');
};
const key = (p: V) => p.join(',');
// id sticker của viên có các màu (mặt) cho trước
function pieceIds(faces: Face[]): number[] {
  const want = [...faces].sort().join('');
  const byPos = new Map<string, number[]>();
  FACELETS.forEach((f, i) => { const k = key(f.pos as V); (byPos.get(k) ?? byPos.set(k, []).get(k)!).push(i); });
  for (const ids of byPos.values()) if (ids.map((i) => FACELETS[i].face).sort().join('') === want) return ids;
  return [];
}
const whereIs = (s: State, ids: number[]) => FACELETS[s.findIndex((id) => ids.includes(id))].pos as V;
const CORNER_POS: V[] = [[1, 1, 1], [-1, 1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1]];
const EDGE_POS: V[] = [[0, 1, 1], [1, 1, 0], [0, 1, -1], [-1, 1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]];

// ===== metronome (WebAudio) =====
class Metronome {
  private ctx: AudioContext | null = null;
  private timer = 0;
  bpm = 90;
  start() {
    this.stop();
    try { this.ctx ??= new AudioContext(); } catch { return; }
    let n = 0;
    const tick = () => {
      const c = this.ctx!; const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = n++ % 4 === 0 ? 1320 : 880; g.gain.setValueAtTime(0.25, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.05);
      o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.06);
    };
    tick();
    this.timer = window.setInterval(tick, 60000 / this.bpm);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = 0; }
}

export function lookaheadPractice(): HTMLElement {
  const root = h('div', { class: 'train-main block-practice lookahead' });
  const set = data.settings as any;
  let mode: 'solve' | 'track' = set.laMode ?? 'solve';
  const body = h('div');
  const modeBar = h('div', { class: 'row wrap' });
  const renderModes = () => {
    clear(modeBar);
    const chip = (m: typeof mode, label: string, tip: string) => h('button', { class: 'chip small' + (mode === m ? ' active' : ''), title: tip, onclick: () => { mode = m; set.laMode = m; save(); renderModes(); start(); } }, label);
    modeBar.append(chip('solve', '⏱ Giải 4 cặp liên tục', 'Cross đã xong. Giải cả 4 cặp không dừng, có thể bật metronome để tập xoay chậm đều'),
      chip('track', '👁 Theo dõi cặp tiếp theo', 'Xem 1 cặp được giải trên 3D trong khi cặp tiếp theo bị che, rồi đoán nó nằm ở đâu'));
  };
  const met = new Metronome();
  let timer: StackTimer | null = null;
  const start = () => { met.stop(); timer?.destroy(); timer = null; clear(body); body.append(mode === 'solve' ? solveMode() : trackMode()); };

  // ---------- chế độ 1: giải 4 cặp ----------
  function solveMode(): HTMLElement {
    const box = h('div');
    const scrEl = h('div', { class: 'scramble loading' }, 'Đang tạo scramble (cross đã giải)…');
    const netBox = h('div', { class: 'net-box' });
    const result = h('div', { class: 'result' });
    const sessionEl = h('div', { class: 'session muted small' });
    const times: number[] = [];
    timer = new StackTimer();
    const t = timer;
    met.bpm = set.laBpm ?? 90;
    const metCb = h('input', { type: 'checkbox', checked: !!set.laMet, onchange: (e: Event) => { set.laMet = (e.target as HTMLInputElement).checked; save(); if (!set.laMet) met.stop(); } }) as HTMLInputElement;
    const bpmLbl = h('span', { class: 'small' }, `${met.bpm} nhịp/phút (${(met.bpm / 60).toFixed(1)} TPS)`);
    const bpm = h('input', { type: 'range', min: 40, max: 240, step: 10, value: met.bpm, oninput: (e: Event) => { met.bpm = set.laBpm = +(e.target as HTMLInputElement).value; bpmLbl.textContent = `${met.bpm} nhịp/phút (${(met.bpm / 60).toFixed(1)} TPS)`; save(); } });
    let plan: Plan | null = null;
    let next: Promise<Plan | null> = makePlan();
    async function load() {
      clear(result); scrEl.textContent = 'Đang tạo scramble (cross đã giải)…'; scrEl.classList.add('loading'); t.enabled = false;
      plan = await next; next = makePlan();
      if (!plan) { scrEl.textContent = 'Không tạo được bài, thử lại.'; return; }
      scrEl.textContent = plan.scramble; scrEl.classList.remove('loading');
      netBox.innerHTML = netSVG(plan.scramble, 220, true);
      t.reset(); t.enabled = true;
    }
    t.onStart = () => { if (set.laMet) met.start(); };
    t.onStop = (ms) => {
      met.stop();
      if (!plan) return;
      times.push(ms);
      const moves = plan.steps.reduce((a, x) => a + x.moves, 0);
      sessionEl.textContent = `Phiên này: ${times.length} lần · TB ${fmtTime(avg(times))}s`;
      clear(result);
      result.append(
        h('div', { class: 'res-head' }, h('b', {}, `F2L · ${fmtTime(ms)}s`), h('span', { class: 'muted' }, ` · lời giải gợi ý ${moves} nước → ${(moves / (ms / 1000)).toFixed(1)} TPS nếu bấm theo nó`)),
        h('div', { class: 'muted small' }, `Thứ tự gợi ý: ${plan.steps.map((x) => (x.pair ? pairTxt(x.pair) : '?')).join(' → ')}. Lúc làm cặp nào, mắt đã tìm cặp kế tiếp.`),
        planList(plan, true),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => load() }, 'Bài tiếp (Space)')),
      );
      t.enabled = false;
      const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && result.isConnected) { e.preventDefault(); window.removeEventListener('keydown', onKey); load(); } };
      setTimeout(() => window.addEventListener('keydown', onKey), 300);
    };
    box.append(
      h('div', { class: 'muted' }, 'Cross đã giải sẵn. Giải liền 4 cặp F2L, không dừng giữa các cặp. Mẹo: bật metronome ở nhịp chậm, mỗi tiếng "tích" bấm 1 nước; nếu phải dừng để tìm cặp thì giảm nhịp. Khi đã đều thì tăng dần.'),
      h('div', { class: 'row wrap small' }, h('label', { class: 'field' }, metCb, ' 🎵 Metronome khi bấm giờ'), bpm, bpmLbl),
      h('div', { class: 'scramble-wrap' }, h('div', { class: 'scr-col' }, scrEl, h('div', { class: 'muted small' }, `${holdHint()} · cross trắng ở đáy đã xong`)), netBox),
      t.el, sessionEl, result,
    );
    load();
    return box;
  }

  // danh sách cặp kèm 3D
  function planList(plan: Plan, with3d: boolean): HTMLElement {
    const box3d = h('div', { class: 'scan-3d' });
    const nowEl = h('div', { class: 'scan-now small' }, 'Bấm một cặp để xem');
    let cube: Cube3D | null = null, playing = 0;
    const stateAt = (k: number) => plan.steps.slice(0, k).reduce((s, x) => applyAlg(s, x.play), plan.start);
    const rows: HTMLElement[] = [];
    const play = async (from: number, to: number) => {
      const my = ++playing;
      cube ??= new Cube3D(box3d); cube.cancel(); cube.speed = data.settings.animSpeed; cube.setState(stateAt(from), 'full');
      for (let k = from; k < to; k++) {
        rows.forEach((r, i) => r.classList.toggle('playing', i === k));
        const st = plan.steps[k];
        nowEl.textContent = `${st.label}${st.pair ? ' · ' + pairTxt(st.pair) : ''}`;
        for (const m of parseAlg(st.play)) { if (my !== playing) return; await cube.play(m); }
      }
      if (my === playing) { nowEl.textContent = '✓ F2L xong'; rows.forEach((r) => r.classList.remove('playing')); }
    };
    const list = h('div', { class: 'scan-steps-list' }, ...plan.steps.map((st, k) => {
      const row = h('div', { class: 'sol-row cmp', onclick: () => play(k, k + 1) },
        h('button', { class: 'btn icon small' }, '▶'),
        h('div', { class: 'col' },
          h('div', { class: 'small' }, h('b', {}, `Cặp ${k + 1}${st.pair ? ' · ' + pairTxt(st.pair) : ''}`), h('span', { class: 'muted' }, ` · ${st.caseName ?? ''} · ${st.moves} nước`)),
          h('div', { class: 'alg-line' }, algEl(st.alg)), fingerLine(st.alg, true),
          st.note ? h('div', { class: 'muted small' }, st.note) : null));
      rows.push(row);
      return row;
    }));
    if (!with3d) return list;
    const panel = h('div', { class: 'scan-3d-panel' }, box3d, nowEl,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn small primary', onclick: () => play(0, plan.steps.length) }, '▶ Cả F2L'), h('button', { class: 'btn small', onclick: () => { playing++; cube?.cancel(); } }, '⏹ Dừng')),
      speedSlider(() => cube));
    setTimeout(() => { cube ??= new Cube3D(box3d); cube.setState(plan.start, 'full'); }, 0);
    return h('div', { class: 'scan-res-grid' }, panel, list);
  }
  const speedSlider = (get: () => Cube3D | null) => h('label', { class: 'row field small' }, '🐢', h('input', { type: 'range', min: 0.5, max: 10, step: 0.5, value: data.settings.animSpeed, class: 'grow', title: 'Tốc độ xoay', oninput: (e: Event) => { data.settings.animSpeed = +(e.target as HTMLInputElement).value; const c = get(); if (c) c.speed = data.settings.animSpeed; save(); } }), '🐇');

  // ---------- chế độ 2: theo dõi cặp tiếp theo ----------
  function trackMode(): HTMLElement {
    const box = h('div');
    const box3d = h('div', { class: 'scan-3d' });
    const info = h('div', { class: 'la-info' }, 'Đang tạo bài…');
    const ask = h('div', { class: 'la-ask' });
    const stat = h('div', { class: 'muted small' });
    let cube: Cube3D | null = null;
    let plan: Plan | null = null, k = 0, s: State = solved();
    let right = 0, total = 0;
    const hideCb = h('input', { type: 'checkbox', checked: set.laHide !== false, onchange: (e: Event) => { set.laHide = (e.target as HTMLInputElement).checked; save(); } }) as HTMLInputElement;
    async function newPlan() {
      info.textContent = 'Đang tạo bài…'; clear(ask);
      plan = await makePlan();
      if (!plan) { info.textContent = 'Không tạo được bài, thử lại.'; return; }
      k = 0; s = plan.start; round();
    }
    function round() {
      if (!plan) return;
      cube ??= new Cube3D(box3d);
      cube.hide = null; cube.setState(s, 'full');
      clear(ask);
      if (k >= plan.steps.length - 1) {
        info.textContent = '✓ Hết cặp để theo dõi trong bài này.';
        ask.append(h('button', { class: 'btn primary', onclick: newPlan }, 'Bài mới'));
        return;
      }
      const cur = plan.steps[k], nx = plan.steps[k + 1];
      const cIds = pieceIds(['D', ...nx.pair!]), eIds = pieceIds([...nx.pair!]);
      clear(info);
      info.append(
        h('div', {}, h('b', {}, `Bước ${k + 1}: `), `app sẽ giải cặp ${pairTxt(cur.pair!)} bằng `, algEl(cur.alg), ` (${cur.moves} nước).`),
        h('div', {}, '👁 Trong lúc đó, theo dõi cặp ', h('b', {}, pairTxt(nx.pair!)), `: góc đang ở ${posName(whereIs(s, cIds))}, cạnh đang ở ${posName(whereIs(s, eIds))}. Nhìn kỹ rồi bấm Xem.`));
      const go = h('button', { class: 'btn primary', onclick: async () => {
        go.setAttribute('disabled', '');
        if (hideCb.checked) { cube!.hide = (id) => cIds.includes(id) || eIds.includes(id); cube!.repaint(); }
        cube!.speed = data.settings.animSpeed;
        for (const m of parseAlg(cur.play)) await cube!.play(m);
        const after = applyAlg(s, cur.play);
        quiz(after, cIds, eIds, nx);
      } }, `▶ Xem giải cặp ${k + 1}`);
      ask.append(go);
    }
    function quiz(after: State, cIds: number[], eIds: number[], nx: OptStep) {
      clear(ask);
      const cPos = key(whereIs(after, cIds)), ePos = key(whereIs(after, eIds));
      let cAns = '', eAns = '';
      const grid = (title: string, list: V[], set_: (v: string) => void) => {
        const g = h('div', { class: 'la-grid' });
        list.forEach((p) => g.appendChild(h('button', { class: 'chip small', onclick: (e: Event) => { g.querySelectorAll('button').forEach((b) => b.classList.remove('active')); (e.currentTarget as HTMLElement).classList.add('active'); set_(key(p)); check(); } }, posName(p))));
        return h('div', {}, h('div', { class: 'small' }, h('b', {}, title)), g);
      };
      const res = h('div');
      const check = () => {
        if (!cAns || !eAns) return;
        total++;
        const ok = cAns === cPos && eAns === ePos;
        if (ok) right++;
        stat.textContent = `Đúng ${right}/${total}`;
        cube!.hide = null; cube!.repaint();
        clear(res);
        res.append(
          h('div', { class: ok ? 'ok' : 'bad' }, ok ? '✓ Chính xác!' : `✗ Góc ở ${posName(cPos.split(',').map(Number))}${cAns === cPos ? ' (bạn đúng)' : ''}, cạnh ở ${posName(ePos.split(',').map(Number))}${eAns === ePos ? ' (bạn đúng)' : ''}.`),
          h('div', { class: 'muted small' }, `Cặp ${pairTxt(nx.pair!)} sẽ giải tiếp bằng: `, algEl(nx.alg)),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn primary', onclick: () => { s = after; k++; round(); } }, 'Tiếp tục cặp sau'),
            h('button', { class: 'btn', onclick: () => { cube!.setState(s, 'full'); round(); } }, '↺ Xem lại bước này'),
            h('button', { class: 'btn', onclick: newPlan }, 'Bài mới')));
        ask.querySelectorAll('.la-grid button').forEach((b) => b.setAttribute('disabled', ''));
      };
      ask.append(h('div', { class: 'small' }, `Cặp ${pairTxt(nx.pair!)} giờ nằm ở đâu? (vị trí theo hướng cầm hiện tại trên khung 3D)`),
        grid('Góc (có trắng)', CORNER_POS, (v) => (cAns = v)), grid('Cạnh', EDGE_POS, (v) => (eAns = v)), res);
    }
    box.append(
      h('div', { class: 'muted' }, 'Tập nhìn trước: app giải 1 cặp trên khung 3D, bạn theo dõi cặp tiếp theo bằng mắt (bật "che" thì cặp đó bị tô xám khi xoay, phải nhớ vị trí). Sau đó chọn góc và cạnh của cặp đó đang ở đâu.'),
      h('div', { class: 'row wrap small' }, h('label', { class: 'field' }, hideCb, ' Che cặp cần theo dõi khi xoay (khó hơn)'), stat),
      h('div', { class: 'scan-res-grid' }, h('div', { class: 'scan-3d-panel' }, box3d, speedSlider(() => cube)), h('div', {}, info, ask)),
    );
    newPlan();
    return box;
  }

  renderModes();
  root.append(modeBar, body);
  start();
  // dừng metronome khi rời tab
  const obs = setInterval(() => { if (!root.isConnected) { met.stop(); timer?.destroy(); clearInterval(obs); } }, 1000);
  return root;
}
void FACES;
