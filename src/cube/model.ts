// Mô hình cube 3x3 (giữ API cũ), dựng trên mô hình NxN tổng quát.
// state[i] = id của sticker gốc đang nằm ở vị trí i. Màu = mặt gốc của id.
import { cubeN, FACES, FACE_FRAME, parseAlg, moveToString, algToString, invertMoves, invertAlg, simplify } from './nxn';
import type { Vec, State, Face, Move, MoveDef, Facelet } from './nxn';

export type { Vec, State, Face, Move, MoveDef, Facelet };
export { FACES, FACE_FRAME, parseAlg, moveToString, algToString, invertMoves, invertAlg, simplify };

export const CUBE3 = cubeN(3);
export const FACELETS = CUBE3.facelets;

export const solved = (): State => CUBE3.solved();
export const applyMove = (s: State, m: Move): State => CUBE3.applyMove(s, m);
export const applyAlg = (s: State, alg: string | Move[]): State => CUBE3.applyAlg(s, alg);
export const colorOf = (id: number): Face => FACES[Math.floor(id / 9)];

export function centerFaces(s: State): string {
  return [4, 13, 22, 31, 40, 49].map((i) => colorOf(s[i])).join('');
}

export const ROTATIONS: string[] = (() => {
  const res: string[] = [];
  const seen = new Set<string>();
  for (const a of ['', 'x', 'x2', "x'", 'z', "z'"])
    for (const b of ['', 'y', 'y2', "y'"]) {
      const alg = `${a} ${b}`.trim();
      const c = centerFaces(applyAlg(solved(), alg));
      if (!seen.has(c)) {
        seen.add(c);
        res.push(alg);
      }
    }
  return res;
})();

// Xoay cả khối để tâm về đúng vị trí chuẩn
export function normalize(s: State): State {
  for (const r of ROTATIONS) {
    const t = applyAlg(s, r);
    if (centerFaces(t) === 'URFDLB') return t;
  }
  return s;
}

export function isSolved(s: State): boolean {
  const t = normalize(s);
  for (let i = 0; i < 54; i++) if (colorOf(t[i]) !== FACES[Math.floor(i / 9)]) return false;
  return true;
}

export function toFaceletString(s: State): string {
  return s.map(colorOf).join('');
}

export function sameColors(a: State, b: State): boolean {
  for (let i = 0; i < 54; i++) if (colorOf(a[i]) !== colorOf(b[i])) return false;
  return true;
}
