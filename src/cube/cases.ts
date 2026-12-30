import {
  State, solved, applyAlg, invertAlg, normalize, colorOf, FACES, FACELETS, applyMove, ROTATIONS, centerFaces,
} from './model';
import type { ViewKind } from '../data/types';
import { NxN } from './nxn';

// ===== NxN (khác 3x3): không có tâm cố định → chọn hướng có nhiều sticker đúng nhất =====
const ROT_ALL = ['', 'y', 'y2', "y'", 'x', 'x y', 'x y2', "x y'", 'x2', 'x2 y', 'x2 y2', "x2 y'", "x'", "x' y", "x' y2", "x' y'", 'z', 'z y', 'z y2', "z y'", "z'", "z' y", "z' y2", "z' y'"];
const correctCount = (g: NxN, s: State) => s.reduce((a, id, i) => a + (g.colorOf(id) === g.facelets[i].face ? 1 : 0), 0);
function caseStateN(alg: string, g: NxN): State {
  const inv = invertAlg(alg);
  let best: State = g.applyAlg(g.solved(), inv), bc = -1;
  for (const r of ROT_ALL) {
    const t = g.applyAlg(g.applyAlg(g.solved(), r), inv);
    const c = correctCount(g, t);
    if (c > bc) { bc = c; best = t; }
  }
  return best;
}
function centersSolvedN(g: NxN, s: State): boolean {
  const h = (g.n - 1) / 2;
  for (let f = 0; f < 6; f++) {
    let col: string | null = null;
    for (let i = f * g.size; i < (f + 1) * g.size; i++) {
      const p = g.facelets[i].pos;
      if (p.filter((v) => Math.abs(v) === h).length !== 1) continue;
      const c = g.colorOf(s[i]);
      if (col === null) col = c; else if (c !== col) return false;
    }
  }
  return true;
}
function faceUniform(g: NxN, s: State, f: number): boolean {
  const c = g.colorOf(s[f * g.size]);
  for (let i = 1; i < g.size; i++) if (g.colorOf(s[f * g.size + i]) !== c) return false;
  return true;
}
function goalN(view: ViewKind, s: State, g: NxN): boolean {
  if (view === 'centers') return centersSolvedN(g, s);
  if (view === 'oll') return faceUniform(g, s, 0) && faceUniform(g, s, 3); // Ortega OLL: mặt U và D một màu
  if (g.n === 2) return ['', 'D', 'D2', "D'"].some((d) => g.isSolved(g.applyAlg(s, d)));
  return g.isSolved(s);
}

// Trạng thái ca = áp nghịch đảo công thức lên cube đã giải, bắt đầu ở hướng sao cho
// sau khi làm xong (kể cả các phép xoay y, x...) tâm về đúng chuẩn.
export function caseStateFromAlg(alg: string, g?: NxN): State {
  if (g && g.n !== 3) return caseStateN(alg, g);
  const inv = invertAlg(alg);
  for (const m of ['', 'M', 'M2', "M'"])
    for (const r of ROTATIONS) {
      const t = applyAlg(applyAlg(applyAlg(solved(), r), inv), m);
      if (centerFaces(t) === 'URFDLB') return t;
    }
  return normalize(applyAlg(solved(), inv));
}

const correct = (s: State, i: number) => colorOf(s[i]) === FACES[Math.floor(i / 9)];

export function f2lDone(s: State): boolean {
  for (let i = 0; i < 54; i++) if (FACELETS[i].pos[1] <= 0 && !correct(s, i)) return false;
  return true;
}
// F2L trừ slot FR (cross + 3 slot còn lại)
export function f2lExceptFR(s: State): boolean {
  for (let i = 0; i < 54; i++) {
    const p = FACELETS[i].pos;
    if (p[1] > 0) continue;
    if (p[0] === 1 && p[2] === 1) continue;
    if (!correct(s, i)) return false;
  }
  return true;
}
// cross + các ô đã xong, trừ ô còn trống
export function f2lDoneBut(s: State, ...free: (string | undefined)[]): boolean {
  const slot = (p: number[]) => (p[0] && p[2] ? (p[2] < 0 ? 'B' : 'F') + (p[0] < 0 ? 'L' : 'R') : '');
  return FACELETS.every((f, i) => f.pos[1] > 0 || free.includes(slot(f.pos)) || correct(s, i));
}
export function ollDone(s: State): boolean {
  if (!f2lDone(s)) return false;
  for (let i = 0; i < 9; i++) if (colorOf(s[i]) !== 'U') return false;
  return true;
}
export function allDone(s: State): boolean {
  for (let i = 0; i < 54; i++) if (!correct(s, i)) return false;
  return true;
}

// Roux: 2 block 1x2x3 (lớp x = ±1, dưới lớp U) + 4 góc U đúng; bỏ qua lớp M và cạnh U
const BLOCKS = FACELETS.map((f, i) => i).filter((i) => Math.abs(FACELETS[i].pos[0]) === 1 && FACELETS[i].pos[1] < 1);
const UCORNERS = FACELETS.map((f, i) => i).filter((i) => FACELETS[i].pos[1] === 1 && Math.abs(FACELETS[i].pos[0]) === 1 && Math.abs(FACELETS[i].pos[2]) === 1);
export function blocksDone(s: State): boolean {
  return BLOCKS.every((i) => correct(s, i));
}
export function cmllDone(s: State): boolean {
  return blocksDone(s) && UCORNERS.every((i) => correct(s, i));
}
// xoay về hướng chuẩn, cho phép lớp M lệch
export function normalizeM(s: State): State {
  for (const m of ['', 'M', 'M2', "M'"]) {
    const t = normalize(applyAlg(s, m));
    if (centerFaces(t) === 'URFDLB') return t;
  }
  return normalize(s);
}

// Chữ ký 4 góc U: hướng + hoán vị tương đối (bất biến với AUF sau)
const CORNER_POS: [number, number, number][] = [[1, 1, 1], [1, 1, -1], [-1, 1, -1], [-1, 1, 1]];
function cornerSig(s: State): string {
  const out: string[] = [];
  let base = -1;
  CORNER_POS.forEach((p, k) => {
    const idx = FACELETS.map((f, i) => i).filter((i) => FACELETS[i].pos.every((v, j) => v === p[j]));
    const uIdx = idx.find((i) => FACELETS[i].face === 'U')!;
    const home = FACELETS[s[uIdx]].pos;
    const piece = CORNER_POS.findIndex((q) => q.every((v, j) => v === home[j]));
    const ori = idx.findIndex((i) => colorOf(s[i]) === 'U');
    const rel = (piece - k + 4) % 4;
    if (base < 0) base = rel;
    out.push(`${ori}:${(rel - base + 4) % 4}`);
  });
  return out.join(',');
}

export function goalReached(view: ViewKind, s: State): boolean {
  if (view === 'cmll') return cmllDone(normalizeM(s));
  s = normalize(s);
  if (view === 'f2l') return f2lDone(s);
  if (view === 'oll') return ollDone(s);
  return allDone(s);
}

const AUF = ['', 'U', 'U2', "U'"];

// alg có giải được trạng thái s (cho phép AUF trước/sau) không? trả về AUF trước nếu có
export function solvesWithAuf(view: ViewKind, s: State, alg: string, g?: NxN, free?: string): string | null {
  if (g && g.n !== 3) {
    for (const pre of [...AUF, 'y', 'y2', "y'", "U y'", "U' y"]) {
      const t = g.applyAlg(g.applyAlg(s, pre), alg);
      for (const post of AUF) if (goalN(view, g.applyAlg(t, post), g)) return pre;
    }
    return null;
  }
  for (const pre of AUF) {
    let t = applyAlg(applyAlg(s, pre), alg);
    for (const post of AUF) {
      const e = applyAlg(t, post);
      if (free ? f2lDoneBut(normalize(e), free) : goalReached(view, e)) return pre;
    }
  }
  return null;
}

// Chữ ký ca (bất biến với AUF) để so sánh / nhận diện
export function signature(view: ViewKind, s: State): string {
  const sigs: string[] = [];
  for (const pre of AUF) {
    let t = normalize(applyAlg(s, pre));
    if (view === 'cmll') { sigs.push(cornerSig(normalizeM(applyAlg(s, pre)))); continue; }
    if (view === 'oll') sigs.push(t.map((id) => (colorOf(id) === 'U' ? '1' : '0')).join(''));
    else if (view === 'pll') {
      // chuẩn hoá thêm AUF sau: xoay U cho đến khi tâm cạnh... dùng mọi post
      for (const post of AUF) sigs.push(normalize(applyAlg(t, post)).map(colorOf).join(''));
    } else sigs.push(t.map(colorOf).join(''));
  }
  return sigs.sort()[0];
}

export { applyMove };
