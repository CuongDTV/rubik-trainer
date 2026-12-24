// Yau 4x4: theo các PDF trong D:\Rubik\...\Yau 4x4 (CubeRoot L2C, CubeSkills L2E, Tymon's Yau 4x4).
// Trên 4x4: r = Rw (2 lớp), 3r = 3 lớp, 2L = chỉ lớp thứ 2 bên trái.
import type { MethodDef } from './types';

// L2C (CubeRoot) học trực giác; chưa đưa vào vì ký hiệu trong bảng không khớp mô phỏng.
export const L2C: [string, string][] = [
  ['Cơ bản', "r U' r'"], ['Cơ bản', "r U r'"], ['Cơ bản', "2L' U r"], ['Cơ bản', "2L' U' r"],
  ['Cơ bản', "r U2' r'"], ['Cơ bản', "(r U' r' U) r U2' r'"], ['Cơ bản', "3r r' U2 r"], ['Cơ bản', "(r U' r' U) 2L' U2 r"],
  ['Nâng cao', "r U' r2' 3r U r"], ['Nâng cao', "(r U' r' U) 2L' U r"], ['Nâng cao', "r U r2' 3r U' r"], ['Nâng cao', "(r U r' U') 2L' U' r"],
  ['Nâng cao', "(r U' r' U') 2L' U' r"], ['Nâng cao', "(r U' r2') 3r U' r"], ['Nâng cao', "r U r2' 3r U r"], ['Nâng cao', "(r U r' U) 2L' U r"],
  ['Nâng cao', "r U2' r2' 3r U r"], ['Nâng cao', "r U' r2' 3r U2 r"], ['Nâng cao', "r U2' r2' 3r U2 r"],
];

const L2E: [string, string[]][] = [
  ['Ghép cạnh (Tymon)', ["Uw' (R' F R F' R U' R') Uw"]],
  ['L2E 1', ["Lw' U2 Rw' D2 Rw U2 Rw' D2 Rw2 x'"]],
  ['L2E 1b', ["U x' Uw' (R U R' F R' F' R) Uw U' x"]],
  ['L2E 1c', ["Lw U' R' U x R' U R U' Rw' R"]],
  ['L2E 2', ["x' Rw2 D2 Rw' U2 Rw D2 Rw' U2 Lw'"]],
  ['L2E 3', ["Rw U2 Rw D Rw' U2 Rw D' Rw2'"]],
  ['L2E 4', ["Rw2 D Rw' U2 Rw D' Rw' U2 Rw'"]],
  ['L2E 5', ["R' (Uw' R U R' F R' F' R Uw) R"]],
];

export const YAU4: MethodDef = {
  id: 'yau4',
  name: 'Yau',
  puzzle: '444',
  cube: 4,
  steps: [
    { id: 'yau4-l2e', name: 'Ghép cạnh cuối', view: 'full', cases: L2E.map(([name, algs], i) => ({ id: `yau4-l2e-${i + 1}`, name, group: i ? 'L2E' : 'Ghép cạnh', algs })) },
    {
      id: 'yau4-parity', name: 'Parity', view: 'full', cases: [
        { id: 'yau4-oll-parity', name: 'OLL parity', group: 'Parity', algs: ["Rw U2 x Rw U2' Rw U2' Rw' U2 Lw U2 Rw' U2' Rw U2 Rw' U2' Rw'"] },
        { id: 'yau4-pll-parity', name: 'PLL parity', group: 'Parity', algs: ["Rw2' F2 U2' Rw2 R2' U2' F2 Rw2"] },
      ],
    },
  ],
};
