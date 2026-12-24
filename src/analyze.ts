// Phân tích cube quét được: dựng trạng thái từ màu, kiểm tra hợp lệ, giải theo CFOP (cross → 4 cặp F2L → OLL → PLL).
import { State, solved, applyAlg, parseAlg, algToString, simplify, FACELETS, FACES, colorOf, centerFaces, normalize, ROTATIONS, Face } from './cube/model';
import { solvesWithAuf, ollDone, f2lDone, allDone } from './cube/cases';
import { getStep, algsOf, mainAlg } from './store';

// ===== Dựng trạng thái =====
const key = (p: number[]) => p.join(',');
// nhóm facelet theo viên (cùng vị trí)
const GROUPS: number[][] = (() => {
  const m = new Map<string, number[]>();
  FACELETS.forEach((f, i) => { if (f.pos.filter((v) => v === 0).length < 2) (m.get(key(f.pos)) ?? m.set(key(f.pos), []).get(key(f.pos))!).push(i); });
  return [...m.values()];
})();
const sig = (cols: string[]) => [...cols].sort().join('');

export type BuildResult = { ok: true; state: State } | { ok: false; error: string };

// colors[i] = mặt (U R F D L B) có màu của sticker tại vị trí i
export function stateFromColors(colors: Face[]): BuildResult {
  const cnt: Record<string, number> = {};
  colors.forEach((c) => (cnt[c] = (cnt[c] ?? 0) + 1));
  const badCnt = FACES.filter((f) => cnt[f] !== 9);
  if (badCnt.length) return { ok: false, error: `Mỗi màu phải có đúng 9 ô. Đang sai: ${badCnt.map((f) => `${f} ${cnt[f] ?? 0}`).join(', ')}` };
  for (let f = 0; f < 6; f++) if (colors[f * 9 + 4] !== FACES[f]) return { ok: false, error: 'Tâm các mặt không khớp thứ tự quét.' };
  const s: number[] = solved();
  const used = new Set<number>();
  const homeOf = new Map<string, number[]>();
  GROUPS.forEach((g, gi) => homeOf.set(sig(g.map((i) => FACELETS[i].face)), [gi]));
  for (const g of GROUPS) {
    const cols = g.map((i) => colors[i]);
    const hit = homeOf.get(sig(cols));
    if (!hit || new Set(cols).size !== cols.length) return { ok: false, error: `Có viên màu không tồn tại (${cols.join('-')}). Kiểm tra lại các ô quanh viên đó.` };
    const hg = GROUPS[hit[0]];
    if (used.has(hit[0])) return { ok: false, error: `Viên ${cols.join('-')} xuất hiện 2 lần.` };
    used.add(hit[0]);
    for (const i of g) s[i] = hg.find((j) => FACELETS[j].face === colors[i])!;
  }
  const err = solvableError(s);
  return err ? { ok: false, error: err } : { ok: true, state: s };
}

// ===== Kiểm tra giải được: xoay góc, lật cạnh, chẵn lẻ hoán vị =====
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const CORNERS = GROUPS.filter((g) => g.length === 3).map((g) => {
  // sắp 3 facelet theo chiều kim đồng hồ nhìn từ ngoài, bắt đầu từ facelet U/D
  const p = FACELETS[g[0]].pos;
  const ud = g.find((i) => FACELETS[i].normal[1] !== 0)!;
  const rest = g.filter((i) => i !== ud);
  const n0 = FACELETS[ud].normal;
  const a = rest[0], b = rest[1];
  return dot(cross3(n0, FACELETS[a].normal), p) < 0 ? [ud, a, b] : [ud, b, a];
});
const EDGES = GROUPS.filter((g) => g.length === 2).map((g) => {
  const ref = g.find((i) => FACELETS[i].normal[1] !== 0) ?? g.find((i) => FACELETS[i].normal[2] !== 0)!;
  return [ref, g.find((i) => i !== ref)!];
});
const isUD = (f: Face) => f === 'U' || f === 'D';
const isFB = (f: Face) => f === 'F' || f === 'B';
function parity(perm: number[]): number {
  const seen = new Array(perm.length).fill(false);
  let p = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let j = i, len = 0;
    while (!seen[j]) { seen[j] = true; j = perm[j]; len++; }
    p += len - 1;
  }
  return p % 2;
}
function solvableError(s: State): string | null {
  let twist = 0;
  const cperm: number[] = [];
  CORNERS.forEach((c) => {
    const k = c.findIndex((i) => isUD(colorOf(s[i])));
    twist += k;
    cperm.push(CORNERS.findIndex((h) => h.includes(s[c[0]])));
  });
  let flip = 0;
  const eperm: number[] = [];
  EDGES.forEach((e) => {
    const home = EDGES.find((h) => h.includes(s[e[0]]))!;
    const primaryFace = FACELETS[home[0]].face; // màu chính của viên (U/D, hoặc F/B với cạnh lớp giữa)
    if (colorOf(s[e[0]]) !== primaryFace) flip++;
    eperm.push(EDGES.indexOf(home));
  });
  void isFB;
  if (twist % 3) return 'Có một góc bị xoay (không thể có trên cube thật). Kiểm tra lại màu các góc.';
  if (flip % 2) return 'Có một cạnh bị lật (không thể có trên cube thật). Kiểm tra lại màu các cạnh.';
  if (parity(cperm) !== parity(eperm)) return 'Có 2 viên bị đổi chỗ (không thể có trên cube thật). Kiểm tra lại màu.';
  return null;
}

// ===== Giải CFOP =====
export interface StepResult {
  kind: 'cross' | 'f2l' | 'oll' | 'pll' | 'auf';
  label: string; // vd "Cặp 1 · ô BR"
  caseName?: string;
  caseId?: string;
  alg: string; // nước hiển thị (cầm vàng trên, xanh dương trước)
  play: string; // nước để phát lại 3D (kèm xoay về hướng chuẩn nếu cần)
  moves: number;
  note?: string;
}

const AUF = ['', 'U', 'U2', "U'"];
const isRot = (b: string) => /^[xyz]$/.test(b);
export const countMoves = (alg: string) => parseAlg(alg).filter((m) => !isRot(m.base)).length;
const correct = (s: State, i: number) => colorOf(s[i]) === FACES[Math.floor(i / 9)];
const CROSS_IDX = FACELETS.map((_, i) => i).filter((i) => { const p = FACELETS[i].pos; return p[1] === -1 && p.filter((v) => v === 0).length >= 1; });
export const crossDone = (s: State) => CROSS_IDX.every((i) => correct(s, i));
export const SLOTS: Record<string, { x: number; z: number; rot: string; name: string }> = {
  FR: { x: 1, z: 1, rot: '', name: 'trước-phải' },
  FL: { x: -1, z: 1, rot: "y'", name: 'trước-trái' },
  BR: { x: 1, z: -1, rot: 'y', name: 'sau-phải' },
  BL: { x: -1, z: -1, rot: 'y2', name: 'sau-trái' },
};
const SLOT_IDX: Record<string, number[]> = Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => [k, FACELETS.map((_, i) => i).filter((i) => { const p = FACELETS[i].pos; return p[1] < 1 && p[0] === v.x && p[2] === v.z; })]));
export const slotDone = (s: State, k: string) => SLOT_IDX[k].every((i) => correct(s, i));
// lấy viên ra khỏi ô (nước mặt, không xoay)
const EXTRACT = ["R U R'", "R U' R'", "F' U' F", "F' U F", "F U F'", "F U' F'", "L' U' L", "L' U L", "B U B'", "B U' B'", "R' U' R", "R' U R", "L U L'", "L U' L'", "B' U' B", "B' U B"];

// đưa tâm về hướng chuẩn; trả về state + phép xoay đã dùng
function toStd(s: State): { s: State; rot: string } {
  if (centerFaces(s) === 'URFDLB') return { s, rot: '' };
  for (const r of ROTATIONS) { const t = applyAlg(s, r); if (centerFaces(t) === 'URFDLB') return { s: t, rot: r }; }
  return { s: normalize(s), rot: '' };
}

export function caseAlgs(stepId: string): { id: string; name: string; alg: string }[] {
  const out: { id: string; name: string; alg: string }[] = [];
  for (const c of getStep(stepId).cases) {
    const list = [mainAlg(c.id), ...algsOf(c.id)].filter(Boolean);
    for (const a of [...new Set(list)]) out.push({ id: c.id, name: c.name, alg: a });
  }
  return out;
}

// ===== Biến đổi công thức F2L sang ô khác mà không xoay cả khối =====
type Tbl = Record<string, [string, boolean]>; // nước → [nước mới, đảo chiều]
const MIRROR_X: Tbl = { R: ['L', true], L: ['R', true], r: ['l', true], l: ['r', true], M: ['M', false], x: ['x', false], U: ['U', true], D: ['D', true], F: ['F', true], B: ['B', true], y: ['y', true], z: ['z', true], E: ['E', true], S: ['S', true], u: ['u', true], d: ['d', true], f: ['f', true], b: ['b', true] };
const MIRROR_Z: Tbl = { F: ['B', true], B: ['F', true], f: ['b', true], b: ['f', true], S: ['S', false], z: ['z', false], R: ['R', true], L: ['L', true], r: ['r', true], l: ['l', true], U: ['U', true], D: ['D', true], u: ['u', true], d: ['d', true], x: ['x', true], y: ['y', true], M: ['M', true], E: ['E', true] };
function transform(alg: string, t: Tbl): string {
  return algToString(parseAlg(alg).map((m) => { const e = t[m.base]; return e ? { base: e[0], amount: e[1] ? (4 - m.amount) % 4 : m.amount } : m; }));
}
// chi phí bấm: nước thường 1, F/B/D khó hơn, xoay cả khối đắt
const ERGO: Record<string, number> = { R: 1, U: 1, L: 1.1, r: 1.2, l: 1.3, D: 1.4, F: 1.6, d: 1.6, u: 1.6, B: 2.2, f: 2, b: 2.4, M: 1.4, S: 2.5, E: 2, x: 3, y: 3, z: 3 };
export const ergo = (alg: string) => parseAlg(alg).reduce((a, m) => a + (ERGO[m.base] ?? 1.5), 0);
// bỏ phép xoay y trong công thức: đổi tên các nước sau đó theo khung đã xoay (null nếu có nước khó đổi)
const Y_NEXT: Record<string, string> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D', f: 'r', r: 'b', b: 'l', l: 'f', u: 'u', d: 'd' };
export function derotate(alg: string): string | null {
  let fr: Record<string, string> = Object.fromEntries(Object.keys(Y_NEXT).map((k) => [k, k]));
  const out: { base: string; amount: number }[] = [];
  for (const m of parseAlg(alg)) {
    if (m.base === 'y') { for (let k = 0; k < m.amount; k++) { const n: Record<string, string> = {}; for (const p in fr) n[p] = fr[Y_NEXT[p]]; fr = n; } continue; }
    if (!(m.base in fr)) return null;
    out.push({ base: fr[m.base], amount: m.amount });
  }
  return algToString(simplify(out));
}
interface Cand { id: string; name: string; alg: string; cost: number; note?: string }
function slotCandidates(f2l: { id: string; name: string; alg: string }[]): Record<string, Cand[]> {
  const out: Record<string, Cand[]> = { FR: [], FL: [], BR: [], BL: [] };
  const add = (slot: string, c: { id: string; name: string }, alg: string, note?: string) => {
    if (!out[slot].some((x) => x.alg === alg)) out[slot].push({ id: c.id, name: c.name, alg, cost: ergo(alg), note });
  };
  const base = f2l.flatMap((c) => { const d = /y/.test(c.alg) ? derotate(c.alg) : null; return d ? [c, { ...c, alg: d }] : [c]; });
  for (const c of base) {
    add('FR', c, c.alg);
    add('FL', c, transform(c.alg, MIRROR_X), 'công thức gương sang tay trái');
    add('BR', c, transform(c.alg, MIRROR_Z), 'công thức gương ra ô sau');
    add('BL', c, transform(transform(c.alg, MIRROR_X), MIRROR_Z), 'công thức gương ra ô sau-trái');
    for (const [slot, rot] of [['FL', "y'"], ['BR', 'y'], ['BL', 'y2']]) add(slot, c, `${rot} ${c.alg}`, `xoay ${rot} để đưa ô ra trước-phải`);
  }
  for (const k in out) out[k].sort((a, b) => a.cost - b.cost);
  return out;
}

export interface Analysis { steps: StepResult[]; total: number; }

// crossSolve: lời giải cross tối ưu (từ worker)
export function analyzeCFOP(start: State, crossSol: string): Analysis | { error: string } {
  const steps: StepResult[] = [];
  let s = applyAlg(start, crossSol);
  if (!crossDone(s)) return { error: 'Không giải được cross.' };
  steps.push({ kind: 'cross', label: 'Cross', alg: crossSol, play: crossSol, moves: countMoves(crossSol) });
  const f2l = caseAlgs('f2l');
  const solvedSlots = () => Object.keys(SLOTS).filter((k) => slotDone(s, k));
  const keep = (t: State, need: string[]) => crossDone(t) && need.every((k) => slotDone(t, k));
  const cands = slotCandidates(f2l);
  for (let pair = 1; pair <= 4 && solvedSlots().length < 4; pair++) {
    const done = solvedSlots();
    const todo = Object.keys(SLOTS).filter((k) => !done.includes(k));
    type Best = { cost: number; ext: string; pre: string; slot: string; c: Cand; after: State };
    const box: { v: Best | null } = { v: null };
    const tryWith = (ext: string, base: State, extCost: number) => {
      for (const slot of todo) for (const pre of AUF) {
        const b2 = applyAlg(base, pre);
        for (const c of cands[slot]) {
          const cost = extCost + (pre ? 1 : 0) + c.cost;
          if (box.v && cost >= box.v.cost) continue;
          const t = toStd(applyAlg(b2, c.alg)).s;
          if (!slotDone(t, slot) || !keep(t, done)) continue;
          box.v = { cost, ext, pre, slot, c, after: t };
        }
      }
    };
    tryWith('', s, 0);
    if (!box.v) for (const e of EXTRACT) { const t = applyAlg(s, e); if (keep(t, done)) tryWith(e, t, ergo(e)); }
    if (!box.v) for (const e1 of EXTRACT) for (const e2 of EXTRACT) { const e = `${e1} ${e2}`; const t = applyAlg(s, e); if (keep(t, done)) tryWith(e, t, ergo(e)); }
    if (!box.v) return { error: `Không tìm được cách ghép cặp F2L thứ ${pair}.` };
    const b = box.v;
    const joined = [b.ext, b.pre, b.c.alg].filter(Boolean).join(' ');
    // gộp nước liền nhau cùng mặt (vd U2 U → U'); giữ nguyên chữ gốc nếu không có gì để gộp
    const merged = algToString(simplify(parseAlg(joined)));
    const shown = parseAlg(merged).length < parseAlg(joined).length ? merged : joined;
    const back = toStd(applyAlg(s, shown)).rot;
    steps.push({
      kind: 'f2l', label: `Cặp ${pair} · ô ${b.slot} (${SLOTS[b.slot].name})`, caseName: b.c.name, caseId: b.c.id,
      alg: shown, play: `${shown} ${back}`.trim(), moves: countMoves(shown),
      note: [b.ext ? `lấy viên ra: ${b.ext}` : '', b.c.note].filter(Boolean).join(' · ') || undefined,
    });
    s = b.after;
  }
  if (!f2lDone(s)) return { error: 'F2L chưa xong.' };
  // OLL
  if (!ollDone(s)) {
    let hit: { c: { id: string; name: string; alg: string }; pre: string } | null = null;
    for (const c of caseAlgs('oll')) { const pre = solvesWithAuf('oll', s, c.alg); if (pre !== null) { hit = { c, pre }; break; } }
    if (!hit) return { error: 'Không nhận ra ca OLL (có thể sai màu mặt trên).' };
    const shown = `${hit.pre} ${hit.c.alg}`.trim();
    const t = toStd(applyAlg(s, shown));
    steps.push({ kind: 'oll', label: 'OLL', caseName: hit.c.name, caseId: hit.c.id, alg: shown, play: `${shown} ${t.rot}`.trim(), moves: countMoves(shown) });
    s = t.s;
  } else steps.push({ kind: 'oll', label: 'OLL', caseName: 'OLL skip', alg: '', play: '', moves: 0 });
  // PLL
  const doneAfter = (t: State) => AUF.find((a) => allDone(applyAlg(t, a)));
  if (doneAfter(s) === undefined) {
    let hit: { c: { id: string; name: string; alg: string }; pre: string } | null = null;
    for (const c of caseAlgs('pll')) { const pre = solvesWithAuf('pll', s, c.alg); if (pre !== null) { hit = { c, pre }; break; } }
    if (!hit) return { error: 'Không nhận ra ca PLL (có thể sai màu).' };
    const shown = `${hit.pre} ${hit.c.alg}`.trim();
    const t = toStd(applyAlg(s, shown));
    steps.push({ kind: 'pll', label: 'PLL', caseName: hit.c.name, caseId: hit.c.id, alg: shown, play: `${shown} ${t.rot}`.trim(), moves: countMoves(shown) });
    s = t.s;
  } else steps.push({ kind: 'pll', label: 'PLL', caseName: 'PLL skip', alg: '', play: '', moves: 0 });
  const auf = doneAfter(s);
  if (auf === undefined) return { error: 'Chưa về trạng thái giải xong.' };
  if (auf) { steps.push({ kind: 'auf', label: 'AUF', alg: auf, play: auf, moves: 1 }); s = applyAlg(s, auf); }
  return { steps, total: steps.reduce((a, x) => a + x.moves, 0) };
}
