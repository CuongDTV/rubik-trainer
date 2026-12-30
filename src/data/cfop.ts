// Bộ công thức CFOP mặc định.
// OLL & PLL: theo Wang Yiheng (bản tổng hợp của Bằng SpeedCuber).
// F2L: "41 Basic F2L Algs & FT" (Bằng SpeedCuber); công thức thứ hai ở 7 ca và bước F2L nâng cao chọn từ CubeSkills, Cuboss, J Perm (scripts/verify.ts kiểm tra).
// Fingertrick: {p} pinch, {u} push, {m} middle, {t} thumb; ↓ regrip xuống, ↑ regrip lên. Tất cả đã được kiểm tra bằng mô phỏng (scripts/verify.ts).
import type { MethodDef } from './types';

const OLL: [number, string, string[]][] = [
  [1, 'Dot', ["R U2' R2' F R F'{p} U2 (R' F R F'{p})"]],
  [2, 'Dot', ["↓ F (R U R' U') S (R U R' U') f'{t}"]],
  [3, 'Dot', ["↓ f (R U R' U') f'{t} U' ↓ F (R U R' U') F'{t}"]],
  [4, 'Dot', ["↓ f (R U R' U') f'{t} U{u} ↓ F (R U R' U') F'{t}"]],
  [5, 'Square', ["r' U2' R U R' U{u} r"]],
  [6, 'Square', ["r U2' R' U' R U'{m} r'"]],
  [7, 'Lightning', ["r U{p} R' U{m} R U2' r'"]],
  [8, 'Lightning', ["l' U'{p} L U'{m} L' U2 l", "y2 r' U' R U' R' U2' r"]],
  [9, 'Fish', ["(R U{p} R' U') R' F R2 U{p} R' U'{m} F'{p}"]],
  [10, 'Fish', ["R U{p} R' U{m} (R' F R F'{p}) R U2' R'"]],
  [11, 'Lightning', ["r' R2 U{p} R' U{m} R U2' R' U M'"]],
  [12, 'Lightning', ["r R2' U' ↑ R U' R' U2 R U' r' R"]],
  [13, 'Knight', ["L F' L' U' L F{p} L' F'{p} U{m} F{p}", "r U' r' U' r U{p} r' F'{p} U{m} F{p}"]],
  [14, 'Knight', ["R' F R U R' F'{p} R F{p} U'{m} F'{p}"]],
  [15, 'Knight', ["r' U' r R' U' R U r' U{u} r"]],
  [16, 'Knight', ["r U{p} r' (R U{p} R' U') r U'{m} r'"]],
  [17, 'Dot', ["R U{p} R' U{m} (R' F R F'{p}) U2 (R' F R F'{p})"]],
  [18, 'Dot', ["r U{p} R' U{m} R U2' r2' U' R U' R' U2' r"]],
  [19, 'Dot', ["r' R U (R U{p} R' U') r R2' F R F'{p}"]],
  [20, 'Dot', ["(r U{p} R' U') M2' U R U' R' U' M'"]],
  [21, 'OCLL', ["R U2' R' U' (R U{p} R' U') R U'{m} R'"]],
  [22, 'OCLL', ["R U2' R2' U' R2 U' R2' U2' R", "(R U{p} R' U{m} R U2' R') U (R U{p} R' U{m} R U2' R')"]],
  [23, 'OCLL', ["R2 D R' U2 R D'{u} R' U2 R'", "y2 ↑ R2' D'{u} R U2 R' D R U2 R"]],
  [24, 'OCLL', ["(r U{p} R' U') (r' F R F'{p})"]],
  [25, 'OCLL', ["F'{p} (r U{p} R' U') r' F R"]],
  [26, 'OCLL', ["L' U'{p} L U'{m} L' U2 L", "y2 R' U' R U' R' U2' R"]],
  [27, 'OCLL', ["R U{p} R' U{m} R U2' R'", "y' R' U2' R U R' U{u} R"]],
  [28, 'CO', ["(r U{p} R' U') r' R U R U' R'"]],
  [29, 'Awkward', ["(R U{p} R' U') R U'{m} ↓ R' F'{p} U'{m} F R U R'", "(R U{p} R' U') (R' F R F'{p}) (R U{p} R' U') M' U R U' r'"]],
  [30, 'Awkward', ["↓ F U{u} R U2 R' U'{m} R U2 R' U'{m} F'{p}"]],
  [31, 'P', ["R' U' F U{u} R U'{m} R' F'{p} R"]],
  [32, 'P', ["S{p} (R U{p} R' U') R' F R f'{p}"]],
  [33, 'T', ["(R U{p} R' U') (R' F R F'{p})"]],
  [34, 'C', ["(R U{p} R' U') (R' F R F'{p}) R' U2' R U R' U{u} R"]],
  [35, 'Fish', ["R U2' R2' F R F'{p} R U2' R'"]],
  [36, 'W', ["L' U'{p} L U'{m} L' U L U L F' L' F{p}"]],
  [37, 'Fish', ["(F{p} R' F'{p} R) (U R U' R')"]],
  [38, 'W', ["R U{p} R' U{m} R U' R' U'{m} (R' F R F'{p})"]],
  [39, 'Lightning', ["L F' L' U' L U{m} ↑ F{p} U' L'"]],
  [40, 'Lightning', ["R' F (R U R' U') F'{t} U{u} R"]],
  [41, 'Awkward', ["R U{p} R' U{m} R U2' ↓ R' F (R U R' U'{m}) F'{p}"]],
  [42, 'Awkward', ["R' U' R U' R' U2' R ↓ F (R U R' U'{m}) F'{p}", "R' U' R U' R' U2' R U R' F'{t} U' F U{u} R"]],
  [43, 'P', ["R' U' F'{t} U{u} F R"]],
  [44, 'P', ["↓ f (R U R' U') f'{t}"]],
  [45, 'T', ["↓ F (R U R' U'{m}) F'{p}", "y R' F'{t} U' F U{u} R"]],
  [46, 'C', ["R' U' ↑ (R' F R F'{p}) U R"]],
  [47, 'L', ["R' U' ↑ (R' F R F'{p}) (R' F R F'{p}) U R"]],
  [48, 'L', ["↓ F (R U R' U'{m}) (R U R' U'{m}) F'{p}"]],
  [49, 'L', ["R B'{u} R2' F R2 B R2' F'{p} R"]],
  [50, 'L', ["r' U{u} r2 U' r2' U' r2 U{p} r'"]],
  [51, 'Line', ["↓ f (R U R' U') (R U R' U') f'{t}", "y' R' U' ↑ (R' F R F'{p}) R U'{m} R' U2 R"]],
  [52, 'Line', ["R' F'{t} U' F U' R U R' U{u} R"]],
  [53, 'L', ["r' U2' (R U R' U') R U R' U{u} r"]],
  [54, 'L', ["r U2' R' U' (R U{p} R' U') R U'{m} r'"]],
  [55, 'Line', ["r U2' R' U' r' R2 U{p} R' U' r U'{m} r'"]],
  [56, 'Line', ["r U{p} r' U{m} R U' R' U R U' R' r U'{m} r'"]],
  [57, 'CO', ["(R U{p} R' U') M' U R U' r'"]],
];

const PLL: [string, string, string[]][] = [
  ['Aa', 'Chỉ đổi góc', ["x' ↓ R2 D2 (R' U' R) D2 (R' U R') x", "y' x ↑ (R' U R') D2 (R U' R') D2 R2 x'", "x' R' D R' U2 R D' R' U2 R2 x", "y' R U R' F' r U R' U' r' F R2 U' R'"]],
  ['Ab', 'Chỉ đổi góc', ["x ↑ R2' D2 (R U R') D2 (R U' R) x'", "x' R2 U2 R D R' U2 R D' R x", "y' R U R2 F' r U R U' r' F R U' R'"]],
  ['E', 'Chỉ đổi góc', ["x' ↓ (R U' R' D) (R U R' D'{u}) (R U R' D) (R U' R' D'{u}) x"]],
  ['F', 'Đổi 2 góc kề', ["R' U'{m} F'{p} (R U R' U' ↑) R' F R2 U' R' U'{m} (R U{p} R' U{m}) R"]],
  ['Ga', 'G perm', ["D' R2 U{u} (R' U R' U') R U' (R2 D U') R' U R"]],
  ['Gb', 'G perm', ["(R' U' R U D') R2 U{u} R' U (R U' ↓ R U') R2' D", "y ↓ (F'{t} U' F) R2 ↓ u R' U{u} (R U' R u'{m}) R2'"]],
  ['Gc', 'G perm', ["↑ R2' F2 (R U2 R U2' ↓) R' F (R U R' U' ↑) R' F R2"]],
  ['Gd', 'G perm', ["D' (R U{p} R' U' D ↓) R2 U' ↓ R U' (R' U R' U{u}) R2"]],
  ['H', 'Chỉ đổi cạnh', ["M2' U M2' U2 M2' U M2'"]],
  ['Ja', 'Đổi 2 góc kề', ["L' U'{p} L F{p} (L' U'{p} L U) L F' L2 U L"]],
  ['Jb', 'Đổi 2 góc kề', ["R U{p} R' F'{p} (R U{p} R' U') R' F R2 U' R'"]],
  ['Na', 'Đổi 2 góc chéo', ["(R U{p} R' U{m}) R U{p} R' F'{p} (R U{p} R' U') R' F R2 U' R' (U2 R U' R')"]],
  ['Nb', 'Đổi 2 góc chéo', ["(R' U{u} R U'{m} R') F'{p} U'{m} F (R U R' U') R U'{m} ↓ f R f'{p}"]],
  ['Ra', 'Đổi 2 góc kề', ["↓ (R U' R' U') R U R D (R' U' R D'{u}) R' U2 R'"]],
  ['Rb', 'Đổi 2 góc kề', ["(R' U2' R U2') R' F (R U R' U'{m} ↓) R' F'{p} R2"]],
  ['T', 'Đổi 2 góc kề', ["(R U{p} R' U') R' F R2 U' R' U'{m} R U{p} R' F'{p}", "(R U{p} R' U') R' F R2 U' R' U F'{p} L' U L"]],
  ['Ua', 'Chỉ đổi cạnh', ["(R U{p} R' U{m}) R' U' R2 U' R' U R' U{u} R"]],
  ['Ub', 'Chỉ đổi cạnh', ["↑ R2' U{u} (R U R' U') R3 U' R' U R'", "y2 ↑ R' U R' U' R3 U' R' U{m} R U{p} R2'"]],
  ['V', 'Đổi 2 góc chéo', ["R U' ↓ (R U R' D) R D' (R U' D) R2' U{u} R2 D'{u} R2'", "y' ↑ (R' U R' U') R D' R' D ↑ (R' U{u} D'{u}) R2 U' R2' D R2"]],
  ['Y', 'Đổi 2 góc chéo', ["F{p} (R U' R' U'{m}) R U{p} R' F'{p} (R U{p} R' U'{m}) (R' F R F'{p})"]],
  ['Z', 'Chỉ đổi cạnh', ["M' U (M2' U) (M2' U) M' U2 M2'"]],
];

const F2L: string[][] = [
  ["(U R U' R')"],
  ["y' (U' R' U{u} R)"],
  ["y' (R' U' R)"],
  ["(R U{p} R')"],
  ["U' (R U{u} R') (U2 R U' R')"],
  ["(y' U)(R' U' R)(U R' U2' R)", "U' (r U' R' U)(R U r')"],
  ["U' (R U2' R')(U2 R U' R')"],
  ["(y' U)(R' U2' R)(U R' U2' R)"],
  ["U' (R U' R')(y' U)(R' U' R)"],
  ["U2 (R U' R')(U'{m} R U{p} R')"],
  ["U' (R U2' R')(y' U)(R' U' R)"],
  ["(R U' R')(U R U' R')(U2 R U' R')", "R' U2 R2' U R2 U R"],
  ["(y' U)(R' U{u} R U')(R' U'{m} R)"],
  ["U' (R U' R') U (R U{p} R')"],
  ["(R U{p} R' U2')(R U' R')(U R U' R')", "M (U r U' r') U' M'"],
  ["(R U' R')(U2 y')(R' U' R)"],
  ["(R U2' R' U')(R U{p} R')"],
  ["y' (R' U2' R)(U R' U' R)"],
  ["U (R U2' R')(U R U' R')"],
  ["U' (R U' R')(R' F R F'{p})(R U'{m} R')"],
  ["U2' (R U{p} R')(U{m} R U' R')"],
  ["(y' U2)(R' U' R)(U' R' U{u} R)", "(F' L' U2 L F)"],
  ["(U R U' R')(U' R U' R')(U R U'{m} R')", "U (F R' F' R)(U R U R')"],
  ["F{t} (U R U' R') F'{t} (R U' R')"],
  ["U' (R' F R F'{p})(R U{p} R')"],
  ["U (R U' R')(F{p} R' F'{p} R)"],
  ["(R U' R')(U R U' R')"],
  ["y' (R' U{u} R)(U' R' U{u} R)"],
  ["(R' F R F'{p})(U R U' R')"],
  ["(R U{p} R' U')(R U{p} R')"],
  ["U' (R' F R F'{p})(R U'{m} R')"],
  ["(U R U' R')(U R U' R')(U R U' R')"],
  ["U' R U' R' U2 R U' R'"],
  ["U (R U{p} R') U2' (R U{p} R')"],
  ["U2' (R U{p} R')(F{p} R' F'{p} R)"],
  ["U (↓ F'{t} U' F U')(R U R')"],
  ["(R U' R')(U y')(R' U2' R)(U R' U2' R)"],
  ["(R U' R' U')(R U{u} R')(U2 R U' R')"],
  ["(R U' R' U)(R U2' R')(U R U' R')"],
  ["(R U' R')(U y')(R' U' R U')(R' U'{m} R)", "(r U' r' U2)(r U r')(R U R')"],
  ["(R U' R')(U2 y')(R' U' R U')(R' U{u} R)", "(R U' R')(r U' r' U2)(r U r')"],
];

// F2L nâng cao (chọn lọc 2026-12-30): cần thêm một ô còn trống. [ô cần ghép, ô còn trống, công thức]
type Adv = [string, 'FL' | 'BR' | 'BL', string];
const KEYHOLE: Adv[] = [
  ['FR', 'FL', "D (R U' R') D'"],
  ['FR', 'FL', "D (R U2 R') D'"],
  ['FR', 'BR', "D' (R U R') D"],
  ['FR', 'BR', "D' (F' U F) D"],
  ['FR', 'FL', "D' (L' U L) D"],
  ['FR', 'FL', "D' (L' U' L) D"],
];
const STUCK: Adv[] = [
  ['FR', 'FL', "U L' (R U' R') L"],
  ['FR', 'BL', "U' F' (L U2 L') F"],
  ['FL', 'BL', "U2 L U L2 U2 L"],
  ['FR', 'BR', "R2 U' R2 U R2"],
  ['FR', 'FL', "R U (L' U' L) R'"],
  ['FR', 'FL', "R U (L' U2 L) R'"],
  ['FR', 'FL', "R (F U' F') R'"],
  ['FR', 'FL', "L' (R U L U' R')"],
  ['FR', 'BL', "R U (L U' L') U' R'"],
];
const advCases = (list: Adv[], id: string, name: string, group: string) =>
  list.map(([slot, free, alg], i) => ({ id: `${id}-${i + 1}`, name: `${name} ${i + 1}`, group, slot, free, algs: [alg] }));

// Nhóm F2L theo vị trí góc/cạnh
function f2lGroup(i: number): string {
  if (i < 4) return 'Cơ bản';
  if (i < 24) return 'Góc trên, cạnh trên';
  if (i < 30) return 'Góc trên, cạnh trong slot';
  if (i < 36) return 'Góc trong slot, cạnh trên';
  return 'Cả hai trong slot';
}

export const CFOP: MethodDef = {
  id: 'cfop',
  name: 'CFOP',
  steps: [
    {
      id: 'f2l',
      name: 'F2L',
      view: 'f2l',
      cases: F2L.map((algs, i) => ({
        id: `f2l-${i + 1}`,
        name: `F2L ${i + 1}`,
        group: f2lGroup(i),
        algs,
      })),
    },
    {
      id: 'f2la',
      name: 'F2L nâng cao',
      view: 'f2l',
      cases: [...advCases(KEYHOLE, 'f2lk', 'Keyhole', 'Keyhole'), ...advCases(STUCK, 'f2ls', 'Viên kẹt', 'Viên kẹt ở ô khác')],
    },
    {
      id: 'oll',
      name: 'OLL',
      view: 'oll',
      cases: OLL.map(([n, group, algs]) => ({
        id: `oll-${n}`,
        name: `OLL ${n}`,
        group,
        algs,
      })),
    },
    {
      id: 'pll',
      name: 'PLL',
      view: 'pll',
      cases: PLL.map(([n, group, algs]) => ({
        id: `pll-${n}`,
        name: n,
        group,
        algs,
      })),
    },
  ],
};
