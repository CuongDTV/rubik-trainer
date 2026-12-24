// Tìm lời giải CFOP tốt nhất cho cả khối: thử nhiều cross, mọi thứ tự F2L, nhiều công thức (gương / xoay y),
// rồi chọn OLL + PLL phù hợp nhất với trạng thái cuối. Không giữ cố định hướng cầm: phép xoay x y z trong lời giải
// là xoay thật và bước sau tiếp tục từ hướng mới.
import { fingerCost } from './fingers';
import { State, solved, applyAlg, parseAlg, algToString, simplify, FACELETS, FACES, Face, ROTATIONS, normalize } from './cube/model';

export type Mode = 'ergo' | 'moves';
export interface AlgItem { id: string; name: string; alg: string }
export interface AlgSets { f2l: AlgItem[]; oll: AlgItem[]; pll: AlgItem[] }
export interface OptStep {
  kind: 'cross' | 'f2l' | 'oll' | 'pll' | 'auf';
  label: string;
  caseName?: string;
  caseId?: string;
  alg: string;
  play: string;
  moves: number;
  rots: number;
  cost: number;
  pair?: [Face, Face];
  note?: string;
}
export interface OptSolution { steps: OptStep[]; total: number; rots: number; cost: number; order: [Face, Face][]; oll: string; pll: string }

// ===== chi phí bấm =====
// R U dễ nhất; L, r ổn; D, M vừa; F, B, S khó; xoay y rẻ hơn một nước F (Cường thích xoay khối hơn bấm F)
export const ERGO: Record<string, number> = { R: 1, U: 1, L: 1.1, r: 1.15, l: 1.3, D: 1.4, M: 1.4, u: 1.7, d: 1.8, F: 2.3, f: 2.5, B: 2.9, b: 3.1, S: 2.9, E: 2.4, y: 1.3, x: 1.6, z: 2.3 };
const isRot = (b: string) => /^[xyz]$/.test(b);
export function algCost(alg: string, mode: Mode): number {
  if (mode === 'ergo') return fingerCost(alg);
  let c = 0;
  for (const m of parseAlg(alg)) {
    if (mode === 'moves') c += isRot(m.base) ? 0.25 : 1;
    else c += (ERGO[m.base] ?? 1.5) * (m.amount === 2 ? 1.15 : 1);
  }
  return c;
}
const nMoves = (alg: string) => parseAlg(alg).filter((m) => !isRot(m.base)).length;
const nRots = (alg: string) => parseAlg(alg).filter((m) => isRot(m.base)).length;

// ===== hoán vị =====
type Perm = Int16Array;
const ID = solved();
const permOf = (alg: string): Perm => Int16Array.from(applyAlg(ID, alg));
// màu (chỉ số mặt 0..5) tại từng vị trí
type Cols = Uint8Array;
const colsOf = (s: State): Cols => Uint8Array.from(s, (id) => Math.floor(id / 9));
const apply = (c: Cols, p: Perm): Cols => { const t = new Uint8Array(54); for (let i = 0; i < 54; i++) t[i] = c[p[i]]; return t; };
const CI = (i: number) => Math.floor(i / 9) * 9 + 4; // ô tâm cùng mặt
const ok = (c: Cols, i: number) => c[i] === c[CI(i)];
const idxWhere = (f: (p: number[]) => boolean) => FACELETS.map((_, i) => i).filter((i) => f(FACELETS[i].pos as number[]));
const CROSS = idxWhere((p) => p[1] === -1 && p.filter((v) => v === 0).length >= 1);
const F2L = idxWhere((p) => p[1] < 1);
const UFACE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ALL = FACELETS.map((_, i) => i);
const SLOT_POS: { x: number; z: number; name: string; idx: number[]; side: [number, number] }[] = [
  { x: 1, z: 1, name: 'trước-phải' }, { x: -1, z: 1, name: 'trước-trái' }, { x: 1, z: -1, name: 'sau-phải' }, { x: -1, z: -1, name: 'sau-trái' },
].map((s) => ({ ...s, idx: idxWhere((p) => p[1] < 1 && p[0] === s.x && p[2] === s.z), side: [FACES.indexOf(s.x > 0 ? 'R' : 'L') * 9 + 4, FACES.indexOf(s.z > 0 ? 'F' : 'B') * 9 + 4] as [number, number] }));
const D_CENTER = FACES.indexOf('D') * 9 + 4;
const all = (c: Cols, idx: number[]) => { for (const i of idx) if (!ok(c, i)) return false; return true; };
// bit cho mỗi cặp màu (theo màu 2 tâm bên cạnh ô), không phụ thuộc hướng cầm
const pairBit = (a: number, b: number) => 1 << (Math.min(a, b) * 6 + Math.max(a, b));
function slotMask(c: Cols): number {
  let m = 0;
  for (const s of SLOT_POS) if (all(c, s.idx)) m |= pairBit(c[s.side[0]], c[s.side[1]]);
  return m;
}
const popcnt = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

// ===== biến đổi công thức F2L =====
type Tbl = Record<string, [string, boolean]>;
const MIRROR_X: Tbl = { R: ['L', true], L: ['R', true], r: ['l', true], l: ['r', true], M: ['M', false], x: ['x', false], U: ['U', true], D: ['D', true], F: ['F', true], B: ['B', true], y: ['y', true], z: ['z', true], E: ['E', true], S: ['S', true], u: ['u', true], d: ['d', true], f: ['f', true], b: ['b', true] };
const MIRROR_Z: Tbl = { F: ['B', true], B: ['F', true], f: ['b', true], b: ['f', true], S: ['S', false], z: ['z', false], R: ['R', true], L: ['L', true], r: ['r', true], l: ['l', true], U: ['U', true], D: ['D', true], u: ['u', true], d: ['d', true], x: ['x', true], y: ['y', true], M: ['M', true], E: ['E', true] };
const transform = (alg: string, t: Tbl) => algToString(parseAlg(alg).map((m) => { const e = t[m.base]; return e ? { base: e[0], amount: e[1] ? (4 - m.amount) % 4 : m.amount } : m; }));
const Y_NEXT: Record<string, string> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D', f: 'r', r: 'b', b: 'l', l: 'f', u: 'u', d: 'd' };
function derotate(alg: string): string | null {
  let fr: Record<string, string> = Object.fromEntries(Object.keys(Y_NEXT).map((k) => [k, k]));
  const out: { base: string; amount: number }[] = [];
  for (const m of parseAlg(alg)) {
    if (m.base === 'y') { for (let k = 0; k < m.amount; k++) { const n: Record<string, string> = {}; for (const p in fr) n[p] = fr[Y_NEXT[p]]; fr = n; } continue; }
    if (!(m.base in fr)) return null;
    out.push({ base: fr[m.base], amount: m.amount });
  }
  return algToString(simplify(out));
}
const join = (...a: string[]) => {
  const s = a.filter(Boolean).join(' ');
  const m = algToString(simplify(parseAlg(s)));
  return parseAlg(m).length < parseAlg(s).length ? m : s;
};

interface Cand { id: string; name: string; alg: string; perm: Perm; cost: number; note?: string }
const AUF = ['', 'U', 'U2', "U'"];
const YROT = ['', 'y', "y'", 'y2'];
// "X y^b" viết thành "y^b X'": đổi tên nước để thay F/B bằng R/L (cùng tác dụng lên viên, chỉ khác hướng cầm sau đó)
const YMAP = Object.keys(Y_NEXT);
const ymapPow = (j: number) => { const m: Record<string, string> = Object.fromEntries(YMAP.map((k) => [k, k])); for (let t = 0; t < j; t++) for (const k of YMAP) m[k] = Y_NEXT[m[k]]; return m; };
const YB = ['', 'y', 'y2', "y'"];
const RELABEL: (Record<string, string> | null)[] = YB.map((yb, b) => {
  if (!b) return null;
  for (let j = 0; j < 4; j++) {
    const m = ymapPow(j);
    if (['R', 'F', 'r', 'f'].every((f) => permOf(`${yb} ${m[f]}`).join() === permOf(`${f} ${yb}`).join())) return m;
  }
  return null;
});
function withRot(alg: string, b: number): string | null {
  const m = RELABEL[b];
  if (!m) return null;
  const out: { base: string; amount: number }[] = [];
  for (const mv of parseAlg(alg)) { if (!(mv.base in m)) return null; out.push({ base: m[mv.base], amount: mv.amount }); }
  return algToString(out);
}
// list: mỗi mục có alg; key = công thức gốc (tác dụng thật) để gộp các cách viết khác hướng cầm
function compile(list: { id: string; name: string; alg: string; note?: string; key?: string }[], mode: Mode): Cand[] {
  const best = new Map<string, Cand>();
  const kmemo = new Map<string, string>();
  for (const c of list) {
    let perm: Perm;
    try { perm = permOf(c.alg); } catch { continue; }
    const kk = c.key ?? c.alg;
    let k = kmemo.get(kk);
    if (k === undefined) { k = c.key ? permOf(c.key).join(',') : perm.join(','); kmemo.set(kk, k); }
    const cost = algCost(c.alg, mode);
    const o = best.get(k);
    if (!o || cost < o.cost) best.set(k, { ...c, perm, cost });
  }
  return [...best.values()].sort((a, b) => a.cost - b.cost);
}
function f2lCands(f2l: AlgItem[], mode: Mode): Cand[] {
  const out: { id: string; name: string; alg: string; note?: string }[] = [];
  const base = f2l.flatMap((c) => { const d = /y/.test(c.alg) ? derotate(c.alg) : null; return d && d !== c.alg ? [c, { ...c, alg: d }] : [c]; });
  for (const c of base) {
    const vars: [string, string | undefined][] = [
      [c.alg, undefined], [transform(c.alg, MIRROR_X), 'gương tay trái'],
      [transform(c.alg, MIRROR_Z), 'gương ra ô sau'], [transform(transform(c.alg, MIRROR_X), MIRROR_Z), 'gương ra ô sau-trái'],
    ];
    for (const r of YROT) for (const a of AUF) for (const [v, note] of vars) addAlts(out, c, r, a, v, note);
  }
  return compile(out, mode);
}
function addAlts(out: { id: string; name: string; alg: string; note?: string; key?: string }[], c: { id: string; name: string }, r: string, a: string, v: string, note?: string) {
  const key = join(r, a, v);
  out.push({ id: c.id, name: c.name, alg: key, note, key });
  if (!/[FBfb]/.test(v)) return;
  for (let b = 1; b < 4; b++) {
    const w = withRot(join(a, v), b);
    if (w) out.push({ id: c.id, name: c.name, alg: join(r, YB[b], w), note: [note, `xoay ${YB[b]} thay cho bấm F/B`].filter(Boolean).join(' · '), key });
  }
}
function llCands(list: AlgItem[], mode: Mode): Cand[] {
  const out: { id: string; name: string; alg: string; note?: string; key?: string }[] = [];
  for (const c of list) for (const r of YROT) for (const a of AUF) addAlts(out, c, r, a, c.alg);
  return compile(out, mode);
}
// chuẩn hoá theo hướng cầm: 2 trạng thái chỉ khác nhau một phép xoay cả khối coi là một
const ROTP = ROTATIONS.map((r) => permOf(r));
const CENTERS = [4, 13, 22, 31, 40, 49];
function canonKey(c: Cols, ref: Cols): string {
  for (const p of ROTP) { if (CENTERS.every((i) => c[p[i]] === ref[i])) return apply(c, p).join(''); }
  return c.join('');
}
const EXTRACT = ["R U R'", "R U' R'", "F' U' F", "F' U F", "F U F'", "F U' F'", "L' U' L", "L' U L", "B U B'", "B U' B'", "R' U' R", "R' U R", "L U L'", "L U' L'", "B' U' B", "B' U B"];
// đưa cross về lại mặt dưới nếu một công thức (có x/z hoặc nước lớp giữa) làm lệch hướng
const FIXROT = ['', 'x2', 'z2', 'x', "x'", 'z', "z'"].map((r) => ({ r, p: permOf(r) }));

interface Node { c: Cols; cost: number; steps: OptStep[]; mask: number }

export function optimizeCFOP(start: State, crosses: string[], algs: AlgSets, opt: { mode?: Mode; beam?: number; keep?: number; timeMs?: number } = {}): OptSolution[] | { error: string } {
  const mode = opt.mode ?? 'ergo', B = opt.beam ?? 40, KEEP = opt.keep ?? 6;
  const t0 = Date.now(), budget = opt.timeMs ?? 6000;
  const F = f2lCands(algs.f2l, mode), OLL = llCands(algs.oll, mode), PLL = llCands(algs.pll, mode);
  const POST = AUF.map((a) => ({ a, p: permOf(a), cost: a ? algCost(a, mode) : 0 }));
  const EX = EXTRACT.map((e) => ({ e, p: permOf(e), cost: algCost(e, mode) }));
  const s0 = colsOf(start);
  const crossCol = s0[D_CENTER];
  const step = (kind: OptStep['kind'], label: string, alg: string, extra: Partial<OptStep> = {}): OptStep =>
    ({ kind, label, alg, play: alg, moves: nMoves(alg), rots: nRots(alg), cost: algCost(alg, mode), ...extra });

  // cross
  let level: Node[] = [];
  const seen0 = new Set<string>();
  for (const cr of crosses) {
    if (seen0.has(cr)) continue; seen0.add(cr);
    const c = apply(s0, permOf(cr));
    if (!all(c, CROSS) || c[D_CENTER] !== crossCol) continue;
    level.push({ c, cost: algCost(cr, mode), steps: [step('cross', 'Cross', cr)], mask: slotMask(c) });
  }
  if (!level.length) return { error: 'Không giải được cross.' };

  // F2L: tìm theo chùm (beam), mỗi tầng thêm 1 cặp
  for (let pair = 1; pair <= 4; pair++) {
    const next = new Map<string, Node>();
    for (const n of level) {
      const have = popcnt(n.mask);
      if (have >= 4) { next.set(n.c.join(''), n); continue; }
      // gom lựa chọn theo cặp được ghép, giữ vài cách rẻ nhất mỗi cặp
      const bySlot = new Map<number, Node[]>();
      const tryFrom = (base: Cols, pre: string, preCost: number) => {
        for (const cd of F) {
          const c = apply(base, cd.perm);
          if (c[D_CENTER] !== crossCol || !all(c, CROSS)) continue;
          const m = slotMask(c);
          if ((m & n.mask) !== n.mask || popcnt(m) <= have) continue;
          const added = m & ~n.mask;
          const arr = bySlot.get(added) ?? [];
          const cost = n.cost + preCost + cd.cost;
          if (arr.length >= KEEP && cost >= arr[arr.length - 1].cost) continue;
          const alg = join(pre, cd.alg);
          const pairCols = SLOT_POS.map((sp) => (all(c, sp.idx) && (pairBit(c[sp.side[0]], c[sp.side[1]]) & added) ? sp : null)).find(Boolean)!;
          const pf: [Face, Face] = [FACES[c[pairCols.side[0]]], FACES[c[pairCols.side[1]]]];
          const notes = [pre ? `lấy viên ra trước: ${pre}` : '', /[xyz]/.test(cd.alg) ? 'có xoay cả khối, bước sau tiếp tục từ hướng mới' : '', cd.note ?? ''].filter(Boolean);
          arr.push({ c, cost, mask: m, steps: [...n.steps, step('f2l', `Cặp ${have + 1}`, alg, { caseName: cd.name, caseId: cd.id, pair: pf, note: notes.join(' · ') || undefined, label: `Cặp ${have + 1} · vào ô ${pairCols.name}` })] });
          arr.sort((a, b) => a.cost - b.cost);
          if (arr.length > KEEP) arr.pop();
          bySlot.set(added, arr);
        }
      };
      tryFrom(n.c, '', 0);
      if (bySlot.size < 2) for (const e of EX) {
        const c = apply(n.c, e.p);
        if (!all(c, CROSS) || (slotMask(c) & n.mask) !== n.mask) continue;
        tryFrom(c, e.e, e.cost);
      }
      for (const arr of bySlot.values()) for (const x of arr) {
        const k = canonKey(x.c, s0);
        const o = next.get(k);
        if (!o || x.cost < o.cost) next.set(k, x);
      }
    }
    level = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, pair === 4 ? Math.max(B, 60) : B);
    if (!level.length) return { error: `Không tìm được cách ghép cặp F2L thứ ${pair}.` };
    if (Date.now() - t0 > budget) break;
  }
  level = level.filter((n) => popcnt(n.mask) === 4);
  if (!level.length) return { error: 'F2L chưa xong.' };

  // OLL + PLL: thử mọi công thức / AUF / xoay y cho từng trạng thái cuối F2L
  const pllMemo = new Map<string, { cost: number; steps: OptStep[] } | null>();
  const fixDown = (c: Cols) => FIXROT.find((f) => apply(c, f.p)[D_CENTER] === crossCol)!;
  function solvePLL(c: Cols): { cost: number; steps: OptStep[] } | null {
    const k = c.join('');
    if (pllMemo.has(k)) return pllMemo.get(k)!;
    let best: { cost: number; steps: OptStep[] } | null = null;
    for (const po of POST) if (all(apply(c, po.p), ALL)) { best = { cost: po.cost, steps: po.a ? [step('auf', 'AUF', po.a)] : [] }; break; }
    if (best && best.cost === 0) { pllMemo.set(k, best); return best; }
    const skip = best;
    for (const cd of PLL) {
      if (best && cd.cost >= best.cost) break;
      const t = apply(c, cd.perm);
      for (const po of POST) {
        const cost = cd.cost + po.cost;
        if (best && cost >= best.cost) continue;
        if (!all(apply(t, po.p), ALL)) continue;
        best = { cost, steps: [step('pll', 'PLL', cd.alg, { caseName: cd.name, caseId: cd.id }), ...(po.a ? [step('auf', 'AUF', po.a)] : [])] };
      }
    }
    if (best === skip && skip) best = { cost: skip.cost, steps: [step('pll', 'PLL', '', { caseName: 'PLL skip' }), ...skip.steps] };
    pllMemo.set(k, best);
    return best;
  }
  const results: (Node & { oll: string; pll: string })[] = [];
  for (const n of level) {
    if (Date.now() - t0 > budget * 1.6 && results.length) break;
    const fix = fixDown(n.c);
    const base = fix.r ? apply(n.c, fix.p) : n.c;
    const pre = fix.r ? [step('auf', 'Xoay lại', fix.r, { note: 'đưa cross về mặt dưới' })] : [];
    const preCost = fix.r ? algCost(fix.r, mode) : 0;
    const opts: { cost: number; steps: OptStep[]; oll: string; pll: string }[] = [];
    if (all(base, UFACE)) {
      const p = solvePLL(base);
      if (p) opts.push({ cost: p.cost, steps: [step('oll', 'OLL', '', { caseName: 'OLL skip' }), ...p.steps], oll: 'skip', pll: p.steps.find((s) => s.kind === 'pll')?.caseName ?? 'skip' });
    }
    for (const cd of OLL) {
      const t = apply(base, cd.perm);
      if (!all(t, UFACE) || !all(t, F2L)) continue;
      const f = fixDown(t);
      const t2 = f.r ? apply(t, f.p) : t;
      const p = solvePLL(t2);
      if (!p) continue;
      const fixS = f.r ? [step('auf', 'Xoay lại', f.r, { note: 'đưa mặt vàng lên trên' })] : [];
      opts.push({ cost: cd.cost + (f.r ? algCost(f.r, mode) : 0) + p.cost, steps: [step('oll', 'OLL', cd.alg, { caseName: cd.name, caseId: cd.id }), ...fixS, ...p.steps], oll: cd.name, pll: p.steps.find((s) => s.kind === 'pll')?.caseName ?? 'skip' });
    }
    if (!opts.length) continue;
    opts.sort((a, b) => a.cost - b.cost);
    const o = opts[0];
    results.push({ ...n, cost: n.cost + preCost + o.cost, steps: [...n.steps, ...pre, ...o.steps], oll: o.oll, pll: o.pll });
  }
  if (!results.length) return { error: 'Không tìm được OLL/PLL phù hợp (có thể thiếu công thức).' };
  results.sort((a, b) => a.cost - b.cost);
  // giữ các phương án khác nhau về thứ tự F2L hoặc ca OLL/PLL
  const out: OptSolution[] = [];
  const sigs = new Set<string>();
  for (const r of results) {
    const order = r.steps.filter((s) => s.pair).map((s) => s.pair!);
    const sig = order.map((p) => [...p].sort().join('')).join('|') + r.oll + r.pll;
    if (sigs.has(sig)) continue;
    sigs.add(sig);
    out.push({ steps: r.steps, total: r.steps.reduce((a, s) => a + s.moves, 0), rots: r.steps.reduce((a, s) => a + s.rots, 0), cost: Math.round(r.cost * 10) / 10, order, oll: r.oll, pll: r.pll });
    if (out.length >= 8) break;
  }
  return out;
}

// ===== cách bấm dễ nhất cho 1 công thức (dùng ở phần học) =====
// rot: phép xoay đưa ô về trước-phải ('' / y / y' / y2). Trả về các cách viết cùng tác dụng
// (chỉ khác hướng cầm lúc kết thúc), xếp theo điểm mô phỏng 2 tay.
const ROT_INV: Record<string, string> = { '': '', y: "y'", "y'": 'y', y2: 'y2' };
export function easyVariants(alg: string, rot = ''): { alg: string; cost: number; note: string }[] {
  const clean = algToString(parseAlg(alg));
  const target = normalize(applyAlg(solved(), join(rot, clean))).join();
  const out: { alg: string; cost: number; note: string }[] = [];
  const add = (a: string | null, note: string) => {
    if (!a || out.some((x) => x.alg === a)) return;
    try { if (normalize(applyAlg(solved(), a)).join() !== target) return; } catch { return; }
    out.push({ alg: a, cost: fingerCost(a), note });
  };
  const bases: [string, string][] = [[join(rot, clean), rot ? `xoay ${rot} rồi làm công thức` : 'công thức gốc']];
  if (rot) bases.push([derotate(join(rot, clean, ROT_INV[rot])) ?? '', 'làm thẳng ở ô này, không xoay']);
  const d = derotate(clean); if (d && d !== clean) bases.push([derotate(join(rot, d, ROT_INV[rot])) ?? '', 'bỏ xoay y trong công thức']);
  for (const [b, note] of bases) {
    if (!b) continue;
    add(b, note);
    if (/[FBfb]/.test(b)) for (let k = 1; k < 4; k++) { const w = withRot(b, k); if (w) add(join(YB[k], w), `xoay ${YB[k]} trước để khỏi bấm F/B`); }
  }
  return out.sort((a, b) => a.cost - b.cost);
}
