// Bộ giải tối ưu cho từng phần Roux (First Block, Second Block, LSE) bằng bảng khoảng cách (BFS).
// Chỉ theo dõi các mảnh cần thiết: mỗi mảnh = 1 sticker tham chiếu, vị trí của nó cho biết cả chỗ và hướng.
import { CUBE3 } from '../cube/model';
import type { State } from '../cube/nxn';

export type BlockKind = 'fb' | 'sb' | 'lse' | 'cross';

const F = CUBE3.facelets;
const zeros = (i: number) => F[i].pos.filter((v) => v === 0).length;
const CORNER_ST = F.map((_, i) => i).filter((i) => zeros(i) === 0);
const EDGE_ST = F.map((_, i) => i).filter((i) => zeros(i) === 1);
const CENTER_ST = F.map((_, i) => i).filter((i) => zeros(i) === 2);
const classOf = (i: number) => (zeros(i) === 0 ? CORNER_ST : zeros(i) === 1 ? EDGE_ST : CENTER_ST);

// sticker tại toạ độ pos, mặt face
const at = (face: string, x: number, y: number, z: number) =>
  F.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);

interface Spec { refs: number[]; moves: string[] }
const SPECS: Record<BlockKind, Spec> = {
  // khối trái 1x2x3: góc DLF, DLB; cạnh DL, FL, BL
  fb: { refs: [at('L', -1, -1, 1), at('L', -1, -1, -1), at('L', -1, -1, 0), at('L', -1, 0, 1), at('L', -1, 0, -1)], moves: ['U', 'D', 'L', 'R', 'F', 'B', 'M', 'r'] },
  // khối phải: góc DRF, DRB; cạnh DR, FR, BR
  sb: { refs: [at('R', 1, -1, 1), at('R', 1, -1, -1), at('R', 1, -1, 0), at('R', 1, 0, 1), at('R', 1, 0, -1)], moves: ['U', 'R', 'r', 'M'] },
  // cross trắng ở đáy: 4 cạnh D
  cross: { refs: [at('D', 0, -1, 1), at('D', 1, -1, 0), at('D', 0, -1, -1), at('D', -1, -1, 0)], moves: ['U', 'D', 'L', 'R', 'F', 'B'] },
  // 6 cạnh + tâm U + 1 góc U (để tính AUF)
  lse: {
    refs: [at('U', 0, 1, 1), at('U', 1, 1, 0), at('U', 0, 1, -1), at('U', -1, 1, 0), at('F', 0, -1, 1), at('B', 0, -1, -1), at('U', 0, 1, 0), at('U', 1, 1, 1)],
    moves: ['U', 'M'],
  },
};

interface Table {
  spec: Spec;
  classes: number[][];
  posIdx: Int16Array[]; // cho mỗi mảnh: vị trí sticker → chỉ số trong lớp
  moveNames: string[];
  moveMap: Int16Array[]; // vị trí → vị trí mới
  size: number;
  dense?: Uint8Array;
  sparse?: Map<number, number>;
  goal: number;
}
const tables: Partial<Record<BlockKind, Table>> = {};

function moveMaps(moves: string[]) {
  const names: string[] = [];
  const maps: Int16Array[] = [];
  for (const b of moves)
    for (const [amt, suf] of [[1, ''], [2, '2'], [3, "'"]] as [number, string][]) {
      const s = CUBE3.applyMove(CUBE3.solved(), { base: b, amount: amt });
      const m = new Int16Array(54);
      s.forEach((id, pos) => (m[id] = pos));
      names.push(b + suf);
      maps.push(m);
    }
  return { names, maps };
}

function encode(t: Table, pos: number[]): number {
  let k = 0;
  pos.forEach((p, j) => (k = k * t.classes[j].length + t.posIdx[j][p]));
  return k;
}
function decode(t: Table, k: number): number[] {
  const out = new Array(t.classes.length);
  for (let j = t.classes.length - 1; j >= 0; j--) {
    const n = t.classes[j].length;
    out[j] = t.classes[j][k % n];
    k = Math.floor(k / n);
  }
  return out;
}

export function buildTable(kind: BlockKind): Table {
  if (tables[kind]) return tables[kind]!;
  const spec = SPECS[kind];
  const classes = spec.refs.map(classOf);
  const posIdx = classes.map((c) => {
    const a = new Int16Array(54).fill(-1);
    c.forEach((p, i) => (a[p] = i));
    return a;
  });
  const { names, maps } = moveMaps(spec.moves);
  const size = classes.reduce((a, c) => a * c.length, 1);
  const t: Table = { spec, classes, posIdx, moveNames: names, moveMap: maps, size, goal: 0 };
  t.goal = encode(t, spec.refs);
  const dense = size <= 20_000_000;
  const dist = dense ? new Uint8Array(size).fill(255) : null;
  const sp = dense ? null : new Map<number, number>();
  const set = (k: number, d: number) => (dist ? (dist[k] = d) : sp!.set(k, d));
  const has = (k: number) => (dist ? dist[k] !== 255 : sp!.has(k));
  set(t.goal, 0);
  // bảng chuyển cho từng mảnh: chỉ số trong lớp × nước → chỉ số mới
  const nm = maps.length;
  const trans = classes.map((c, j) => {
    const a = new Int16Array(c.length * nm);
    c.forEach((p, i) => maps.forEach((m, mi) => (a[i * nm + mi] = posIdx[j][m[p]])));
    return a;
  });
  const lens = classes.map((c) => c.length);
  const np = classes.length;
  const cur = new Int32Array(np);
  let frontier = new Float64Array([t.goal]);
  let d = 0;
  while (frontier.length) {
    const next: number[] = [];
    for (let fi = 0; fi < frontier.length; fi++) {
      let r = frontier[fi];
      for (let j = np - 1; j >= 0; j--) { const n = lens[j]; cur[j] = r % n; r = (r - cur[j]) / n; }
      for (let mi = 0; mi < nm; mi++) {
        let nk = 0;
        for (let j = 0; j < np; j++) nk = nk * lens[j] + trans[j][cur[j] * nm + mi];
        if (!has(nk)) { set(nk, d + 1); next.push(nk); }
      }
    }
    frontier = Float64Array.from(next);
    d++;
  }
  if (dist) t.dense = dist; else t.sparse = sp!;
  return (tables[kind] = t);
}

const distOf = (t: Table, k: number) => (t.dense ? t.dense[k] : t.sparse!.get(k) ?? 255);

// Vị trí hiện tại của các sticker tham chiếu trong trạng thái s (state[i] = id ở vị trí i)
function positions(t: Table, s: State): number[] {
  return t.spec.refs.map((id) => s.indexOf(id));
}

export function blockDistance(kind: BlockKind, s: State): number {
  const t = buildTable(kind);
  return distOf(t, encode(t, positions(t, s)));
}

const AXIS: Record<string, number> = { L: 0, R: 0, M: 0, r: 0, U: 1, D: 1, F: 2, B: 2 };
const ORDER = ['R', 'r', 'M', 'L', 'U', 'D', 'F', 'B'];

// Tối đa `limit` lời giải tối ưu khác nhau
export function solveBlock(kind: BlockKind, s: State, limit = 5): string[] {
  const t = buildTable(kind);
  const start = positions(t, s);
  const d0 = distOf(t, encode(t, start));
  if (d0 === 255) return [];
  const out: string[] = [];
  const path: string[] = [];
  const dfs = (pos: number[], d: number, lastBase: string) => {
    if (out.length >= limit) return;
    if (d === 0) { out.push(path.join(' ')); return; }
    t.moveMap.forEach((m, mi) => {
      const name = t.moveNames[mi];
      const base = name.replace(/[2']/g, '');
      if (out.length >= limit || base === lastBase) return;
      // các nước cùng trục giao hoán: chỉ đi theo một thứ tự
      if (lastBase && AXIS[base] === AXIS[lastBase] && ORDER.indexOf(base) < ORDER.indexOf(lastBase)) return;
      const np = pos.map((p) => m[p]);
      if (distOf(t, encode(t, np)) === d - 1) {
        path.push(name);
        dfs(np, d - 1, base);
        path.pop();
      }
    });
  };
  dfs(start, d0, '');
  return out;
}
void decode;

// ===== Cross dễ bấm =====
// Nước "vật lý" (theo cách cầm) → nước trên mô hình qua khung xoay. Nước rộng: r = L + x, l = R + x'.
// Chi phí theo độ dễ bấm (cầm vàng trên, cross trắng dưới).
const ERGO: Record<string, number> = {
  R: 1, "R'": 1, R2: 1.4, U: 1, "U'": 1, U2: 1.5, D: 1.3, "D'": 1.4, D2: 1.8,
  L: 1.5, "L'": 1.4, L2: 1.8, r: 1.3, "r'": 1.2, r2: 1.8, l: 1.8, "l'": 1.9, l2: 2.2,
  F: 2.3, "F'": 2.1, F2: 2.6, B: 4, "B'": 4, B2: 4.2,
};
type Frame = Record<string, string>; // mặt vật lý → mặt mô hình đang ở đó
const ROT_X: Record<string, string> = { U: 'F', F: 'D', D: 'B', B: 'U', R: 'R', L: 'L' }; // sau x: U mới = F cũ
function rotX(fr: Frame, times: number): Frame {
  let f = fr;
  for (let k = 0; k < ((times % 4) + 4) % 4; k++) { const n: Frame = {}; for (const p of Object.keys(f)) n[p] = f[ROT_X[p]]; f = n; }
  return f;
}
const ROT_Y: Record<string, string> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' }; // sau y: F mới = R cũ
function rotY(fr: Frame, times: number): Frame {
  let f = fr;
  for (let k = 0; k < ((times % 4) + 4) % 4; k++) { const n: Frame = {}; for (const p of Object.keys(f)) n[p] = f[ROT_Y[p]]; f = n; }
  return f;
}
// xoay cả khối trong inspection (trắng vẫn ở đáy): gần như miễn phí, chỉ phạt nhẹ để ưu tiên không xoay
const PRE_ROT: [string, number, number][] = [['', 0, 0], ['y', 1, 0.3], ["y'", 3, 0.3], ['y2', 2, 0.4]];
// thứ tự chuẩn trong cùng trục (các nước cùng trục giao hoán) để cắt nhánh trùng
const EAXIS: Record<string, [number, number]> = { U: [0, 0], D: [0, 1], F: [1, 0], B: [1, 1], R: [2, 0], L: [2, 1], r: [2, 2], l: [2, 3] };
export function solveCrossEasy(s: State, extra = 2, limit = 4, budgetMs = 2800, rotations: boolean | string = true): { alg: string; cost: number; len: number }[] {
  let deadline = 0;
  let steps = 0, timeUp = false;
  const t = buildTable('cross');
  const start = positions(t, s);
  const d0 = distOf(t, encode(t, start));
  if (d0 === 255) return [];
  const idxOf = new Map(t.moveNames.map((n, i) => [n, i]));
  const PHYS = Object.keys(ERGO);
  const found: { alg: string; cost: number; len: number }[] = [];
  const path: string[] = [];
  let best = Infinity;
  const maxD = d0 + extra;
  const dfs = (pos: number[], fr: Frame, depth: number, cost: number, last: string) => {
    if (timeUp || (++steps & 1023) === 0 && Date.now() > deadline) { timeUp = true; return; }
    const h = distOf(t, encode(t, pos));
    if (h === 0 && fr.D === 'D') { found.push({ alg: path.join(' '), cost, len: depth }); found.sort((a, b) => a.cost - b.cost); if (found.length > 60) found.length = 60; best = found[Math.min(found.length, 30) - 1].cost; return; }
    if (depth + h > maxD || cost + h > best + 3) return;
    for (const pm of PHYS) {
      const base = pm[0];
      if (last) { const [a1, i1] = EAXIS[last], [a2, i2] = EAXIS[base]; if (a1 === a2 && i2 <= i1) continue; }
      let face = base, nfr = fr, amt = pm.endsWith('2') ? 2 : pm.endsWith("'") ? 3 : 1;
      if (base === 'r') { face = 'L'; nfr = rotX(fr, amt); }
      else if (base === 'l') { face = 'R'; nfr = rotX(fr, -amt); }
      const model = fr[face] + (amt === 2 ? '2' : amt === 3 ? "'" : '');
      const m = t.moveMap[idxOf.get(model)!];
      path.push(pm);
      dfs(pos.map((p) => m[p]), nfr, depth + 1, cost + ERGO[pm], base);
      path.pop();
    }
  };
  const id: Frame = { U: 'U', D: 'D', F: 'F', B: 'B', R: 'R', L: 'L' };
  const pres = typeof rotations === 'string' ? PRE_ROT.filter((p) => p[0] === rotations) : rotations ? PRE_ROT : PRE_ROT.slice(0, 1);
  for (const [rot, times, rc] of pres) {
    deadline = Date.now() + budgetMs / pres.length; timeUp = false;
    if (rot) path.push(rot);
    dfs(start, rotY(id, times), 0, rc, '');
    if (rot) path.pop();
  }
  const seen = new Set<string>();
  return found.filter((f) => !seen.has(f.alg) && seen.add(f.alg)).slice(0, limit);
}
