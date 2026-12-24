// Bộ công thức Roux. CMLL: theo scheopner.com/cube/cmll.php (đã kiểm tra bằng mô phỏng).
// Mỗi alg có thể có U/U2 ở đầu để khớp hướng ca như hình.
import type { MethodDef } from './types';

const CMLL: [string, string, string[]][] = [
  ['O', 'Đổi kề (J)', ["R U R' U' R' F R2 U' R' U' R U R' F'", "R U R' F' R U R' U' R' F R2 U' R'"]],
  ['O', 'Đổi chéo (Y)', ["F R U' R' U' R U R' F' (R U R' U') (R' F R F')"]],
  ['H', 'Columns', ["(R U2 R') U' (R U R' U') (R U' R')"]],
  ['H', 'Single Column', ["U F (R U' R' U) (R U2 R') U' (R U R' U') F'"]],
  ['H', 'Single Row', ["r U' r2 D' (r U' r') D r2 U r'"]],
  ['H', 'Rows', ["F (R U R' U') (R U R' U') (R U R' U') F'"]],
  ['Pi', 'Back Row', ["U F (R U R' U') (R U R' U') F'"]],
  ['Pi', 'Rows', ["r U' r2 D' (r U r') D r2 U r'"]],
  ['Pi', '/ Up Slash', ["U2 (F R' F' R) U2 (R U' R') U (R U2 R')"]],
  ['Pi', 'X Checkerboard', ["R' F R U F U' (R U R' U') F'"]],
  ['Pi', '\\ Down Slash', ["U R U2 R' U' R U R' U2 R' F R F'"]],
  ['Pi', 'Front Row', ["R' U' R' F R F' R U' R' U2 R"]],
  ['L', 'Adj Row', ["U2 (R U2 R') U' (R U R' U') (R U R' U') (R U' R')"]],
  ['L', 'Opp Row', ["F (R U' R') U' (R U R') F'"]],
  ['L', 'Opp / Slash', ["U' R' U2 R' D' (R U2 R') D R2"]],
  ['L', 'Adj / Slash', ["R U2 R D (R' U2 R) D' R2"]],
  ['L', 'Opp Column', ["(F R' F' R) (U R U' R')"]],
  ['L', 'Adj Column', ["R U2 R2 F R F' R U2 R'"]],
  ['U', 'Columns', ["R2 F U' F U F2 R2 U' R' F R"]],
  ['U', 'Front Row', ["U2 (r U' r') U r' D' (r U' r') D r"]],
  ['U', 'Right Column', ["R2 D' (R U2 R') D R U2 R"]],
  ['U', 'Back Row', ["U' F R2 D R' U R D' R2 U' F'"]],
  ['U', 'Left Column', ["U2 R2 D (R' U2 R) D' R' U2 R'"]],
  ['U', 'Rows', ["U' F (R U R' U') F'"]],
  ['T', 'Back Row', ["F R' F R2 U' R' U' (R U R') F2"]],
  ['T', 'Rows', ["(r' D' r) U (r' D r) U' (r U r')"]],
  ['T', '/ Up Slash', ["U' (R U R' U') (R' F R F')"]],
  ['T', 'X Checkerboard', ["(r' U r) U2 R2 F R F' R"]],
  ['T', '\\ Down Slash', ["U (L' U' L U) (L F' L' F)"]],
  ['T', 'Front Row', ["U2 r2 D' (r U r') D r2 U' (r' U' r)"]],
  ['S', 'Left Column', ["(R U R') U (R U2 R')"]],
  ['S', '\\ Down Slash', ["(R U R' U') (R' F R F') (R U R') U (R U2 R')"]],
  ['S', 'X Checkerboard', ["R U' L' U R' U' L"]],
  ['S', '/ Up Slash', ["(L' U2 L U2) (L F' L' F)"]],
  ['S', 'Columns', ["(F R' F' R) (U2 R U2 R')"]],
  ['S', 'Right Column', ["U2 (R U R') U (R' F R F') (R U2 R')"]],
  ['AS', 'Right Column', ["U2 (R' U' R) U' (R' U2 R)"]],
  ['AS', '/ Up Slash', ["R2 D (R' U R) D' R' U R' U' (R U' R')"]],
  ['AS', 'Columns', ["(F' L F L') (U2 L' U2 L)"]],
  ['AS', '\\ Down Slash', ["(R U2 R' U2) (R' F R F')"]],
  ['AS', 'X Checkerboard', ["L' U R U' L U R'"]],
  ['AS', 'Left Column', ["U (R' U' R) U' R' U (R' F R F') U R"]],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

export const ROUX: MethodDef = {
  id: 'roux',
  name: 'Roux',
  steps: [
    {
      id: 'cmll',
      name: 'CMLL',
      view: 'cmll',
      cases: CMLL.map(([group, name, algs], i) => ({ id: `cmll-${slug(group)}-${slug(name)}-${i}`, name: `${group} ${name}`, group, algs })),
    },
  ],
};
