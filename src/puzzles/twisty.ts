// Mô hình sticker tổng quát cho Pyraminx và Skewb, dựng từ hình học 3D.
// state[i] = id sticker gốc đang ở vị trí i; màu = mặt gốc của id.
type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));
const avg = (ps: V3[]): V3 => mul(ps.reduce(add, [0, 0, 0]), 1 / ps.length);

function rotate(v: V3, axis: V3, ang: number): V3 {
  const k = norm(axis), c = Math.cos(ang), s = Math.sin(ang);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}

export interface Sticker { face: string; c: V3; poly: [number, number][]; kind: string; verts?: number[]; poly3?: V3[] }
export interface MoveSpec { axis: V3; angle: number; sel: (s: Sticker) => boolean; order?: number }

export class Twisty {
  stickers: Sticker[];
  faces: string[];
  perms = new Map<string, number[]>();
  orders = new Map<string, number>();
  specs = new Map<string, MoveSpec>();
  constructor(stickers: Sticker[], faces: string[], moves: Record<string, MoveSpec>) {
    this.stickers = stickers;
    this.faces = faces;
    for (const [name, m] of Object.entries(moves)) {
      const p = stickers.map((s, i) => {
        if (!m.sel(s)) return i;
        const t = rotate(s.c, m.axis, m.angle);
        let best = -1, bd = 1e9;
        stickers.forEach((u, j) => { const d = Math.hypot(u.c[0] - t[0], u.c[1] - t[1], u.c[2] - t[2]); if (d < bd) { bd = d; best = j; } });
        if (bd > 1e-4) throw new Error("move " + name + " không khớp " + bd);
        return best;
      });
      this.perms.set(name, p);
      this.orders.set(name, m.order ?? 3);
      this.specs.set(name, m);
    }
  }
  solved(): number[] { return this.stickers.map((_, i) => i); }
  colorOf(id: number) { return this.stickers[id].face; }
  apply1(s: number[], name: string): number[] {
    const p = this.perms.get(name);
    if (!p) return s;
    const n = new Array(s.length);
    for (let i = 0; i < s.length; i++) n[p[i]] = s[i];
    return n;
  }
  // "R U' L2" ...; ' = ngược chiều (2 lần với 120°)
  applyAlg(s: number[], alg: string): number[] {
    // [ ... ] *2 → lặp lại; bỏ ngoặc
    alg = alg.replace(/\[([^\]]*)\]\s*\*\s*(\d)/g, (_, a, n) => Array(+n).fill(a).join(' ')).replace(/[()\[\]]/g, ' ').replace(/[’‘]/g, "'");
    for (const tok of alg.split(/\s+/).filter(Boolean)) {
      const m = /^([A-Za-z]+)(\d?)('?)$/.exec(tok);
      if (!m) continue;
      const k = (m[2] ? parseInt(m[2]) : 1) * (m[3] ? (this.order(m[1]) - 1) : 1);
      for (let i = 0; i < k; i++) s = this.apply1(s, m[1]);
    }
    return s;
  }
  // tách công thức thành các nước cơ bản (tên, số lần quay theo chiều kim đồng hồ)
  tokens(alg: string): { name: string; k: number }[] {
    alg = alg.replace(/\[([^\]]*)\]\s*\*\s*(\d)/g, (_, a, n) => Array(+n).fill(a).join(' ')).replace(/[()\[\]]/g, ' ').replace(/[’‘]/g, "'").replace(/\{[^}]*\}/g, ' ');
    const out: { name: string; k: number }[] = [];
    for (const tok of alg.split(/\s+/).filter(Boolean)) {
      const m = /^([A-Za-z]+)(\d?)('?)$/.exec(tok);
      if (!m || !this.perms.has(m[1])) continue;
      const o = this.order(m[1]);
      const k = (((m[2] ? parseInt(m[2]) : 1) * (m[3] ? -1 : 1)) % o + o) % o;
      if (k) out.push({ name: m[1], k });
    }
    return out;
  }
  order(name: string) { return this.orders.get(name) ?? 3; }
  isSolved(s: number[]): boolean {
    const byFace = new Map<string, string>();
    for (let i = 0; i < s.length; i++) {
      const f = this.stickers[i].face, c = this.colorOf(s[i]);
      if (byFace.has(f) && byFace.get(f) !== c) return false;
      byFace.set(f, c);
    }
    return true;
  }
}

// ===== Pyraminx =====
// Đỉnh: U trên, L trước-trái, R trước-phải, B sau. Mặt: F(U,L,R) L(U,B,L) R(U,R,B) D(L,R,B) — mỗi mặt liệt kê theo chiều ngược kim đồng hồ khi nhìn từ ngoài.
const PV: Record<string, V3> = (() => {
  const U: V3 = [0, 1, 0];
  const h = -1 / 3, r = Math.sqrt(8) / 3;
  const ang = (a: number): V3 => [r * Math.sin(a), h, r * Math.cos(a)];
  return { U, L: ang(-Math.PI / 3), R: ang(Math.PI / 3), B: ang(Math.PI) };
})();
// toạ độ 2D các đỉnh của từng mặt trên mặt bằng
const S3 = Math.sqrt(3);
const P_NET: Record<string, { v: string[]; xy: [number, number][] }> = {
  F: { v: ['U', 'L', 'R'], xy: [[3, 0], [2, S3], [4, S3]] },
  L: { v: ['U', 'B', 'L'], xy: [[3, 0], [1, 0], [2, S3]] },
  R: { v: ['U', 'R', 'B'], xy: [[3, 0], [4, S3], [5, 0]] },
  D: { v: ['L', 'B', 'R'], xy: [[2, S3], [3, 2 * S3], [4, S3]] },
};
function pyraStickers(): Sticker[] {
  const out: Sticker[] = [];
  for (const [face, { v, xy }] of Object.entries(P_NET)) {
    const P = v.map((k) => PV[k]);
    const at = (b: number[]): V3 => add(add(mul(P[0], b[0]), mul(P[1], b[1])), mul(P[2], b[2]));
    // tách các mặt ra một chút cho dễ nhìn
    const fc = [(xy[0][0] + xy[1][0] + xy[2][0]) / 3, (xy[0][1] + xy[1][1] + xy[2][1]) / 3];
    const gc = [3, S3 * 0.85];
    const sh = [(fc[0] - gc[0]) * 0.12, (fc[1] - gc[1]) * 0.12];
    const at2 = (b: number[]): [number, number] => [b[0] * xy[0][0] + b[1] * xy[1][0] + b[2] * xy[2][0] + sh[0], b[0] * xy[0][1] + b[1] * xy[1][1] + b[2] * xy[2][1] + sh[1]];
    const tris: number[][][] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) {
      const k = 2 - i - j;
      tris.push([[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]]);
      if (k > 0) tris.push([[i + 1, j + 1, k - 1], [i + 1, j, k], [i, j + 1, k]].map((x) => x) as any);
    }
    for (const t of tris) {
      const bs = t.map((b) => b.map((x) => x / 3));
      const c = avg(bs.map(at));
      const top = Math.max(...bs.map((b) => Math.max(...b)));
      out.push({ face, c, poly: bs.map(at2), poly3: bs.map(at), kind: top === 1 ? 'tip' : 'other' });
    }
  }
  return out;
}
function pyraMoves(st: Sticker[]): Record<string, MoveSpec> {
  const m: Record<string, MoveSpec> = {};
  for (const [k, v] of Object.entries(PV)) {
    const d0 = dot(v, v);
    // lớp: điểm có hình chiếu lên trục đỉnh > 1/3 đường từ mặt đối diện
    const proj = (s: Sticker) => (dot(s.c, v) - -d0 / 3) / (d0 + d0 / 3);
    m[k] = { axis: v, angle: (-2 * Math.PI) / 3, sel: (s) => proj(s) > 1 / 3 + 1e-6 };
    m[k.toLowerCase()] = { axis: v, angle: (-2 * Math.PI) / 3, sel: (s) => proj(s) > 2 / 3 + 1e-6 };
  }
  m['y'] = { axis: PV.U, angle: (-2 * Math.PI) / 3, sel: () => true };
  void st;
  return m;
}
let PYRA: Twisty | null = null;
export function pyraminx(): Twisty {
  if (!PYRA) { const st = pyraStickers(); PYRA = new Twisty(st, ['F', 'L', 'R', 'D'], pyraMoves(st)); }
  return PYRA;
}

// ===== Skewb =====
// Mặt như cube: U R F D L B; mỗi mặt 1 tâm + 4 tam giác góc. Trục: U=ULB, R=DRB, L=DFL, B=DBL (chuẩn WCA)
const SK_FRAME: Record<string, { n: V3; r: V3; d: V3; off: [number, number] }> = {
  U: { n: [0, 1, 0], r: [1, 0, 0], d: [0, 0, 1], off: [1, 0] },
  L: { n: [-1, 0, 0], r: [0, 0, 1], d: [0, -1, 0], off: [0, 1] },
  F: { n: [0, 0, 1], r: [1, 0, 0], d: [0, -1, 0], off: [1, 1] },
  R: { n: [1, 0, 0], r: [0, 0, -1], d: [0, -1, 0], off: [2, 1] },
  B: { n: [0, 0, -1], r: [-1, 0, 0], d: [0, -1, 0], off: [3, 1] },
  D: { n: [0, -1, 0], r: [1, 0, 0], d: [0, 0, -1], off: [1, 2] },
};
function skewbStickers(): Sticker[] {
  const out: Sticker[] = [];
  for (const [face, f] of Object.entries(SK_FRAME)) {
    const p3 = (a: number, b: number): V3 => add(add(f.n, mul(f.r, a)), mul(f.d, b));
    const p2 = (a: number, b: number): [number, number] => [f.off[0] * 2.1 + 1 + a, f.off[1] * 2.1 + 1 + b];
    // tâm: hình thoi
    const dia: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    out.push({ face, c: p3(0, 0), poly: dia.map(([a, b]) => p2(a, b)), poly3: dia.map(([a, b]) => p3(a, b)), kind: 'center' });
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const tri: [number, number][] = [[a, b], [0, b], [a, 0]];
      out.push({ face, c: avg(tri.map(([x, y]) => p3(x, y))), poly: tri.map(([x, y]) => p2(x, y)), poly3: tri.map(([x, y]) => p3(x, y)), kind: 'corner' });
    }
  }
  return out;
}
const SK_AXES: Record<string, V3> = { U: [-1, 1, -1], R: [1, -1, -1], L: [-1, -1, 1], B: [-1, -1, -1] };
let SKEWB: Twisty | null = null;
export function skewb(): Twisty {
  if (!SKEWB) {
    const moves: Record<string, MoveSpec> = {};
    for (const [k, a] of Object.entries(SK_AXES)) moves[k] = { axis: a, angle: (-2 * Math.PI) / 3, sel: (s) => dot(s.c, a) > 1e-6 };
    for (const [k, a] of Object.entries({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } as Record<string, V3>)) moves[k] = { axis: a, angle: -Math.PI / 2, order: 4, sel: () => true };
    SKEWB = new Twisty(skewbStickers(), ['U', 'R', 'F', 'D', 'L', 'B'], moves);
  }
  return SKEWB;
}

// ===== Bộ giải tối ưu (IDA* + bảng khoảng cách trên từng nhóm sticker) =====
export class TwistySolver {
  t: Twisty;
  moves: { name: string; perm: number[]; base: string }[] = [];
  groups: { pos: number[]; idx: Int16Array; table: Map<string, number> }[] = [];
  constructor(t: Twisty, bases: string[], groups: number[][]) {
    this.t = t;
    for (const b of bases) {
      const p1 = t.perms.get(b)!;
      const p2 = p1.map((x) => p1[x]);
      this.moves.push({ name: b, perm: p1, base: b }, { name: b + "'", perm: p2, base: b });
    }
    for (const pos of groups) {
      const idx = new Int16Array(t.stickers.length).fill(-1);
      pos.forEach((p, i) => (idx[p] = i));
      const key0 = pos.map((p) => t.colorOf(p)).join('');
      const table = new Map<string, number>([[key0, 0]]);
      let frontier = [key0];
      for (let d = 0; frontier.length; d++) {
        const next: string[] = [];
        for (const k of frontier)
          for (const m of this.moves) {
            const arr = new Array(pos.length);
            pos.forEach((p, i) => (arr[idx[m.perm[p]]] = k[i]));
            const nk = arr.join('');
            if (!table.has(nk)) { table.set(nk, d + 1); next.push(nk); }
          }
        frontier = next;
      }
      this.groups.push({ pos, idx, table });
    }
  }
  private h(s: number[]): number {
    let m = 0;
    for (const g of this.groups) m = Math.max(m, g.table.get(g.pos.map((p) => this.t.colorOf(s[p])).join('')) ?? 99);
    return m;
  }
  distance(s: number[]): number {
    const sol = this.solve(s);
    return sol ? sol.length : -1;
  }
  solve(s: number[], maxDepth = 14): string[] | null {
    const path: string[] = [];
    const apply = (st: number[], perm: number[]) => { const n = new Array(st.length); for (let i = 0; i < st.length; i++) n[perm[i]] = st[i]; return n; };
    const dfs = (st: number[], g: number, bound: number, last: string): boolean => {
      const h = this.h(st);
      if (h === 0) return true;
      if (g + h > bound) return false;
      for (const m of this.moves) {
        if (m.base === last) continue;
        path.push(m.name);
        if (dfs(apply(st, m.perm), g + 1, bound, m.base)) return true;
        path.pop();
      }
      return false;
    };
    for (let b = this.h(s); b <= maxDepth; b++) if (dfs(s, 0, b, '')) return path.slice();
    return null;
  }
}

const rndI = (n: number) => Math.floor(Math.random() * n);
const invTok = (m: string) => (m.endsWith("'") ? m.slice(0, -1) : m + "'");

let pyraSolver: TwistySolver | null = null;
export function pyraSolverInst(): TwistySolver {
  if (!pyraSolver) {
    const P = pyraminx();
    const layers = ['U', 'L', 'R', 'B'];
    const cnt = P.stickers.map((_, i) => layers.filter((m) => P.perms.get(m)![i] !== i).length);
    const edges = P.stickers.map((_, i) => i).filter((i) => P.stickers[i].kind !== 'tip' && cnt[i] === 2);
    const centers = P.stickers.map((_, i) => i).filter((i) => P.stickers[i].kind !== 'tip' && cnt[i] === 1);
    pyraSolver = new TwistySolver(P, layers, [edges, centers]);
  }
  return pyraSolver;
}
let skewbSolver: TwistySolver | null = null;
export function skewbSolverInst(): TwistySolver {
  if (!skewbSolver) {
    const S = skewb();
    const by = (k: string) => S.stickers.map((_, i) => i).filter((i) => S.stickers[i].kind === k);
    skewbSolver = new TwistySolver(S, ['U', 'R', 'L', 'B'], [by('center'), by('corner')]);
  }
  return skewbSolver;
}

function randomStateScramble(t: Twisty, sv: TwistySolver, minLen: number): { scramble: string[]; state: number[] } {
  for (;;) {
    let s = t.solved();
    const names = sv.moves.map((m) => m.base);
    for (let i = 0; i < 400; i++) s = t.apply1(s, names[rndI(names.length)]);
    const sol = sv.solve(s);
    if (sol && sol.length >= minLen) return { scramble: sol.reverse().map(invTok), state: s };
  }
}

export function pyraScramble(): string {
  const P = pyraminx();
  const { scramble } = randomStateScramble(P, pyraSolverInst(), 6);
  for (const tip of ['u', 'l', 'r', 'b']) { const k = rndI(3); if (k) scramble.push(tip + (k === 2 ? "'" : '')); }
  return scramble.join(' ');
}
export function skewbScramble(): string {
  return randomStateScramble(skewb(), skewbSolverInst(), 7).scramble.join(' ');
}

// ===== Mặt bằng SVG =====
export const PYRA_COLORS: Record<string, string> = { F: '#14a33a', L: '#e8112d', R: '#1d5fe0', D: '#ffd500' };
export const SKEWB_COLORS: Record<string, string> = { U: '#ffffff', R: '#e8112d', F: '#14a33a', D: '#ffd500', L: '#ff8a00', B: '#1d5fe0' };
export function twistyNetSVG(t: Twisty, s: number[], colors: Record<string, string>, width = 220): string {
  const xs = t.stickers.flatMap((st) => st.poly.map((p) => p[0])), ys = t.stickers.flatMap((st) => st.poly.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = 0.15;
  const polys = t.stickers.map((st, i) => {
    // co nhỏ đa giác quanh tâm để có khe
    const cx = st.poly.reduce((a, p) => a + p[0], 0) / st.poly.length, cy = st.poly.reduce((a, p) => a + p[1], 0) / st.poly.length;
    const pts = st.poly.map(([x, y]) => `${(cx + (x - cx) * 0.86).toFixed(3)},${(cy + (y - cy) * 0.86).toFixed(3)}`).join(' ');
    return `<polygon points="${pts}" fill="${colors[t.colorOf(s[i])]}" stroke="#111" stroke-width="0.04" stroke-linejoin="round"/>`;
  }).join('');
  const w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0 - pad} ${y0 - pad} ${w} ${h}" width="${width}" height="${(width * h) / w}" class="net">${polys}</svg>`;
}

// Lời giải tối ưu cho một scramble (Pyraminx: lớp tối ưu + chỉnh tip)
export function pyraSolve(scramble: string): string {
  const P = pyraminx();
  const s = P.applyAlg(P.solved(), scramble);
  const sol = pyraSolverInst().solve(s) ?? [];
  let t = P.applyAlg(s, sol.join(' '));
  const tips: string[] = [];
  for (const tip of ['u', 'l', 'r', 'b']) {
    const idx = P.perms.get(tip)!.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; k < 3; k++) {
      if (idx.every((i) => P.colorOf(t[i]) === P.stickers[i].face)) { if (k) tips.push(tip + (k === 2 ? "'" : '')); break; }
      t = P.apply1(t, tip);
    }
  }
  return [...sol, ...tips].join(' ');
}
export function skewbSolve(scramble: string): string {
  const S = skewb();
  return (skewbSolverInst().solve(S.applyAlg(S.solved(), scramble)) ?? []).join(' ');
}

// ===== Megaminx =====
const PHI = (1 + Math.sqrt(5)) / 2;
function megaGeometry() {
  const iv = 1 / PHI;
  let verts: V3[] = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) verts.push([a, b, c]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { verts.push([0, a * iv, b * PHI]); verts.push([a * iv, b * PHI, 0]); verts.push([a * PHI, 0, b * iv]); }
  let normals: V3[] = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) { normals.push(norm([0, a * PHI, b])); normals.push(norm([a, 0, b * PHI])); normals.push(norm([a * PHI, b, 0])); }
  // xoay để mặt U hướng lên (+y), mặt F ở phía trước (+z)
  const U = normals.reduce((a, b) => (b[1] > a[1] ? b : a));
  const ax = cross(U, [0, 1, 0]);
  const ang = Math.acos(Math.max(-1, Math.min(1, U[1])));
  const rot1 = (v: V3) => (Math.hypot(...ax) < 1e-9 ? v : rotate(v, ax, ang));
  verts = verts.map(rot1); normals = normals.map(rot1);
  const nb = normals.filter((n) => n[1] > 0.1 && n[1] < 0.99);
  const f0 = nb.reduce((a, b) => (b[2] > a[2] ? b : a));
  const a2 = -Math.atan2(f0[0], f0[2]);
  const rot2 = (v: V3) => rotate(v, [0, 1, 0], a2);
  verts = verts.map(rot2); normals = normals.map(rot2);
  // đặt tên mặt
  const az = (n: V3) => (Math.atan2(n[0], n[2]) * 180) / Math.PI;
  const names: string[] = normals.map((n) => {
    if (n[1] > 0.99) return 'U';
    if (n[1] < -0.99) return 'D';
    const a = Math.round(az(n) / 36) * 36;
    if (n[1] > 0) return ({ 0: 'F', 72: 'R', 144: 'BR', [-144]: 'BL', [-72]: 'L' } as Record<number, string>)[a] ?? '?';
    return ({ 36: 'DR', 108: 'DBR', 180: 'DB', [-180]: 'DB', [-108]: 'DBL', [-36]: 'DL' } as Record<number, string>)[a] ?? '?';
  });
  return { verts, normals, names };
}
export const MEGA_FACES = ['U', 'F', 'R', 'BR', 'BL', 'L', 'D', 'DR', 'DBR', 'DB', 'DBL', 'DL'];
let MEGA: Twisty | null = null;
let MEGA_N: Record<string, V3> = {};
export function megaminx(): Twisty {
  if (MEGA) return MEGA;
  const { verts, normals, names } = megaGeometry();
  const st: Sticker[] = [];
  const faceVerts: Record<string, number[]> = {};
  normals.forEach((n, fi) => {
    const face = names[fi];
    MEGA_N[face] = n;
    const vs = verts.map((v, i) => [dot(v, n), i] as [number, number]).sort((a, b) => b[0] - a[0]).slice(0, 5).map((x) => x[1]);
    const c = avg(vs.map((i) => verts[i]));
    // sắp xếp ngược kim đồng hồ khi nhìn từ ngoài
    const e1 = norm(add(verts[vs[0]], mul(c, -1))), e2 = cross(n, e1);
    vs.sort((a, b) => { const pa = add(verts[a], mul(c, -1)), pb = add(verts[b], mul(c, -1)); return Math.atan2(dot(pa, e2), dot(pa, e1)) - Math.atan2(dot(pb, e2), dot(pb, e1)); });
    faceVerts[face] = vs;
    const P = vs.map((i) => verts[i]);
    const lerp = (a: V3, b: V3, t: number) => add(a, mul(add(b, mul(a, -1)), t));
    const k = 0.36;
    const Q = P.map((p) => lerp(c, p, 0.5));
    const proj = (v: V3): [number, number] => [v[0], v[2]];
    st.push({ face, c, poly: Q.map(proj), poly3: Q, kind: 'center', verts: [] });
    for (let i = 0; i < 5; i++) {
      const p = P[i], nx = P[(i + 1) % 5], pv = P[(i + 4) % 5];
      const corner = [p, lerp(p, nx, k), Q[i], lerp(p, pv, k)];
      st.push({ face, c: avg(corner), poly: corner.map(proj), poly3: corner, kind: 'corner', verts: [vs[i]] });
      const edge = [lerp(p, nx, k), lerp(nx, p, k), Q[(i + 1) % 5], Q[i]];
      st.push({ face, c: avg(edge), poly: edge.map(proj), poly3: edge, kind: 'edge', verts: [vs[i], vs[(i + 1) % 5]] });
    }
  });
  const moves: Record<string, MoveSpec> = {};
  for (const f of MEGA_FACES) {
    const set = new Set(faceVerts[f]);
    moves[f] = { axis: MEGA_N[f], angle: (-2 * Math.PI) / 5, order: 5, sel: (s) => s.face === f || (s.verts!.length > 0 && s.verts!.every((v) => set.has(v))) };
  }
  moves['y'] = { axis: MEGA_N['U'], angle: (-2 * Math.PI) / 5, order: 5, sel: () => true };
  MEGA = new Twisty(st, MEGA_FACES, moves);
  return MEGA;
}
export const MEGA_COLORS: Record<string, string> = {
  U: '#ffd500', F: '#14a33a', R: '#e8112d', BR: '#1d5fe0', BL: '#a855f7', L: '#ff8a00',
  D: '#f5f5f5', DR: '#ff66c4', DBR: '#a3e635', DB: '#f2c38a', DBL: '#38bdf8', DL: '#9ca3af',
};
