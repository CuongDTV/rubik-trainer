// Danh sách loại cube/puzzle: scramble, hình xem trước, phương pháp.
import { cubeN } from '../cube/nxn';
import { netStateSVG } from '../cube/render2d';
import { randomStateScramble } from '../solver';
import { netSVG } from '../wca';
import { scramble222 } from '../scramble/s222';
import { scrambleNxN, scrambleMegaminx } from '../scramble/random';
import { pyraminx, skewb, pyraScramble, skewbScramble, pyraSolve, skewbSolve, twistyNetSVG, PYRA_COLORS, SKEWB_COLORS } from './twisty';

export interface PuzzleDef {
  id: string;
  name: string;
  scramble: () => Promise<string>;
  preview?: (scramble: string, width?: number) => string;
  nxn?: number;
  hint: string;
  optimal?: (scramble: string) => string; // lời giải tối ưu
}

const later = (f: () => string) => () => new Promise<string>((r) => setTimeout(() => r(f()), 0));
const nxnPreview = (n: number) => (scr: string, w = 220) => {
  const g = cubeN(n);
  return netStateSVG(g.applyAlg(g.solved(), scr), g, w, 'wca');
};
const WCA = 'Cầm trắng trên, xanh lá trước (chuẩn WCA)';

export const PUZZLES: PuzzleDef[] = [
  { id: '333', name: '3x3', nxn: 3, scramble: randomStateScramble, preview: (s, w) => netSVG(s, w), hint: WCA },
  { id: '222', name: '2x2', nxn: 2, scramble: later(scramble222), preview: nxnPreview(2), hint: WCA },
  ...[4, 5, 6, 7].map((n) => ({ id: `${n}${n}${n}`, name: `${n}x${n}`, nxn: n, scramble: later(() => scrambleNxN(n)), preview: nxnPreview(n), hint: WCA })),
  { id: 'pyram', name: 'Pyraminx', scramble: later(pyraScramble), preview: (s, w = 220) => twistyNetSVG(pyraminx(), pyraminx().applyAlg(pyraminx().solved(), s), PYRA_COLORS, w), hint: 'Cầm xanh lá trước, vàng dưới (chuẩn WCA)', optimal: pyraSolve },
  { id: 'skewb', name: 'Skewb', scramble: later(skewbScramble), preview: (s, w = 220) => twistyNetSVG(skewb(), skewb().applyAlg(skewb().solved(), s), SKEWB_COLORS, w), hint: 'Cầm trắng trên, xanh lá ở trước-trái (chuẩn WCA)', optimal: skewbSolve },
  { id: 'minx', name: 'Megaminx', scramble: later(scrambleMegaminx), hint: 'Cầm trắng trên, xanh lá trước' },
];

export function puzzle(id: string): PuzzleDef {
  return PUZZLES.find((p) => p.id === id) ?? PUZZLES[0];
}
