// Mô hình cube NxN tổng quát (2x2 đến 7x7) dạng sticker, thứ tự mặt U R F D L B.
// Toạ độ cubie: col - (n-1)/2, ví dụ 3x3: -1,0,1; 2x2: -0.5,0.5; 4x4: -1.5..1.5.
// state[i] = id sticker gốc đang nằm ở vị trí i; màu = mặt gốc = Math.floor(id / n²).

export type Vec = [number, number, number];
export type State = number[];
export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
export type Face = (typeof FACES)[number];

export const FACE_FRAME: Record<Face, { n: Vec; r: Vec; d: Vec }> = {
  U: { n: [0, 1, 0], r: [1, 0, 0], d: [0, 0, 1] },
  R: { n: [1, 0, 0], r: [0, 0, -1], d: [0, -1, 0] },
  F: { n: [0, 0, 1], r: [1, 0, 0], d: [0, -1, 0] },
  D: { n: [0, -1, 0], r: [1, 0, 0], d: [0, 0, -1] },
  L: { n: [-1, 0, 0], r: [0, 0, 1], d: [0, -1, 0] },
  B: { n: [0, 0, -1], r: [-1, 0, 0], d: [0, -1, 0] },
};

export interface Facelet {
  pos: Vec;
  normal: Vec;
  face: Face;
  row: number;
  col: number;
}

export interface Move {
  base: string; // khoá nước đi: R, r (=Rw), 3r (=3Rw), 2R (lớp thứ 2), M, x...
  amount: number; // 1, 2, 3
}

export interface MoveDef {
  axis: 0 | 1 | 2;
  dir: 1 | -1; // chiều kim đồng hồ = dir * (-90°)
  layers: number[]; // toạ độ các lớp bị quay
}

type Axis = 0 | 1 | 2;
function rot(v: Vec, axis: Axis, quarter: number): Vec {
  let [x, y, z] = v;
  const q = ((quarter % 4) + 4) % 4;
  for (let i = 0; i < q; i++) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x + 0, y + 0, z + 0];
}

const FACE_AXIS: Record<string, { axis: Axis; sign: 1 | -1 }> = {
  R: { axis: 0, sign: 1 }, L: { axis: 0, sign: -1 },
  U: { axis: 1, sign: 1 }, D: { axis: 1, sign: -1 },
  F: { axis: 2, sign: 1 }, B: { axis: 2, sign: -1 },
};
const SLICE_OF: Record<string, string> = { M: 'L', E: 'D', S: 'F' };
const ROT_OF: Record<string, string> = { x: 'R', y: 'U', z: 'F' };

export class NxN {
  n: number;
  size: number; // sticker mỗi mặt
  facelets: Facelet[] = [];
  private index = new Map<string, number>();
  private perms = new Map<string, number[]>();
  private defs = new Map<string, MoveDef | null>();

  constructor(n: number) {
    this.n = n;
    this.size = n * n;
    const h = (n - 1) / 2;
    for (const f of FACES) {
      const { n: nv, r, d } = FACE_FRAME[f];
      for (let row = 0; row < n; row++)
        for (let col = 0; col < n; col++) {
          const pos = [0, 1, 2].map((k) => nv[k] * h + (col - h) * r[k] + (row - h) * d[k]) as Vec;
          this.facelets.push({ pos, normal: nv, face: f, row, col });
        }
    }
    this.facelets.forEach((f, i) => this.index.set(this.key(f.pos, f.normal), i));
  }

  private key(p: Vec, nv: Vec) {
    return `${p.map((v) => v + 0).join(',')}|${nv.join(',')}`;
  }

  // Định nghĩa nước đi từ khoá
  moveDef(base: string): MoveDef | null {
    if (this.defs.has(base)) return this.defs.get(base)!;
    const n = this.n;
    const h = (n - 1) / 2;
    let def: MoveDef | null = null;
    const m = /^(\d*)([RLUDFBMESxyzrludfb])$/.exec(base);
    if (m) {
      const k = m[1] ? parseInt(m[1], 10) : 0;
      const ch = m[2];
      const coord = (sign: number, i: number) => sign * (h - i);
      if (ch in ROT_OF) {
        const fa = FACE_AXIS[ROT_OF[ch]];
        const layers = Array.from({ length: n }, (_, i) => i - h);
        def = { axis: fa.axis, dir: 1, layers };
      } else if (ch in SLICE_OF) {
        if (n % 2 === 1) {
          const fa = FACE_AXIS[SLICE_OF[ch]];
          def = { axis: fa.axis, dir: fa.sign, layers: [0] };
        }
      } else {
        const upper = ch.toUpperCase();
        const fa = FACE_AXIS[upper];
        let idx: number[];
        if (ch !== upper) {
          // r = Rw (2 lớp); 3r = 3Rw (3 lớp). Riêng 3x3: r = 2 lớp như cũ
          const w = k || 2;
          idx = Array.from({ length: Math.min(w, n) }, (_, i) => i);
        } else if (k) idx = [k - 1]; // 2R = chỉ lớp thứ 2
        else idx = [0];
        if (idx.every((i) => i < n)) def = { axis: fa.axis, dir: fa.sign, layers: idx.map((i) => coord(fa.sign, i)) };
      }
    }
    this.defs.set(base, def);
    return def;
  }

  private perm(base: string): number[] | null {
    let p = this.perms.get(base);
    if (p) return p;
    const def = this.moveDef(base);
    if (!def) return null;
    p = this.facelets.map((f, i) => {
      if (!def.layers.includes(f.pos[def.axis])) return i;
      const np = rot(f.pos, def.axis, -def.dir);
      const nn = rot(f.normal, def.axis, -def.dir);
      return this.index.get(this.key(np, nn))!;
    });
    this.perms.set(base, p);
    return p;
  }

  solved(): State {
    return Array.from({ length: 6 * this.size }, (_, i) => i);
  }

  applyMove(s: State, m: Move): State {
    const perm = this.perm(m.base);
    if (!perm) return s;
    let cur = s;
    const amt = ((m.amount % 4) + 4) % 4;
    for (let k = 0; k < amt; k++) {
      const next = new Array(cur.length);
      for (let i = 0; i < cur.length; i++) next[perm[i]] = cur[i];
      cur = next;
    }
    return cur;
  }

  applyAlg(s: State, alg: string | Move[]): State {
    const moves = typeof alg === 'string' ? parseAlg(alg) : alg;
    return moves.reduce((acc, m) => this.applyMove(acc, m), s);
  }

  colorOf(id: number): Face {
    return FACES[Math.floor(id / this.size)];
  }

  isSolved(s: State): boolean {
    // mỗi mặt cùng một màu (không quan tâm hướng)
    for (let f = 0; f < 6; f++) {
      const c = this.colorOf(s[f * this.size]);
      for (let i = 1; i < this.size; i++) if (this.colorOf(s[f * this.size + i]) !== c) return false;
    }
    return true;
  }
}

// ===== Phân tích công thức (dùng chung mọi NxN) =====
// Hỗ trợ: R R' R2 R2' R3, Rw 3Rw r 3r 2R, M E S, x y z, ngoặc, mũi tên regrip, {fingertrick}
export function parseAlg(alg: string): Move[] {
  const clean = alg
    .replace(/[’‘`´]/g, "'")
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/[⭣⭡↓↑]/g, ' ')
    .replace(/\/\/.*$/gm, '');
  const re = /(\d*)([RLUDFBMESxyzrludfb])(w?)(\d*)('?)/g;
  const out: Move[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    let ch = m[2];
    let prefix = m[1];
    if (m[3] === 'w') ch = ch.toLowerCase();
    if (prefix && (ch === ch.toLowerCase()) && prefix === '2') prefix = ''; // 2Rw = Rw
    if (/[MESxyz]/.test(ch)) prefix = '';
    const base = prefix + ch;
    let amt = m[4] ? parseInt(m[4], 10) : 1;
    if (m[5]) amt = -amt;
    const amount = ((amt % 4) + 4) % 4;
    if (amount === 0) continue;
    out.push({ base, amount });
  }
  return out;
}

export function moveToString(m: Move, wca = false): string {
  let b = m.base;
  if (wca) {
    const mm = /^(\d*)([rludfb])$/.exec(b);
    if (mm) b = (mm[1] || '') + mm[2].toUpperCase() + 'w';
  }
  return b + (m.amount === 1 ? '' : m.amount === 2 ? '2' : "'");
}
export function algToString(moves: Move[], wca = false): string {
  return moves.map((m) => moveToString(m, wca)).join(' ');
}
export function invertMoves(moves: Move[]): Move[] {
  return moves.slice().reverse().map((m) => ({ base: m.base, amount: (4 - m.amount) % 4 }));
}
export function invertAlg(alg: string): string {
  return algToString(invertMoves(parseAlg(alg)));
}
export function simplify(moves: Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.base === m.base) {
      last.amount = (last.amount + m.amount) % 4;
      if (last.amount === 0) out.pop();
    } else out.push({ ...m });
  }
  return out;
}

const CACHE = new Map<number, NxN>();
export function cubeN(n: number): NxN {
  let c = CACHE.get(n);
  if (!c) {
    c = new NxN(n);
    CACHE.set(n, c);
  }
  return c;
}
