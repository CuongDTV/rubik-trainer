// Megaminx 4LLL (Feliks Zemdegs & Andy Klise, CubeSkills) theo D:\Rubik\intermediate-megaminx-techniques.pdf
import type { MethodDef } from './types';
const EO = ["F (R U R' U') F'", "F (U R U' R') F'", "F R U2 (R2' F R F') U2' F'"];
const CO = [
  "(R U R' U) (R U R' U2') (R U' R')", "F (R U2 R' U' R U' R') F'", "(R U2 R') U (R U2 R')", "(R U R' U') (R' F R U) (R U' R' F')",
  "R U R' U R U2' R'", "R' U' R U' R' U2 R", "R U2 R' U' R U' R'", "R U R' U2 R U2 R'",
  "(R U2 R' U') (R U R' U') (R U' R')", "(R U R' U) (R U' R' U) (R U2' R')", "(R U R' U) (R U R' U') (R U2' R')", "(R U2 R' U' R U' R2') (U' R U' R' U2 R)",
  "R U2 R2' U' R2 U' R2' U2 R", "R' U2' R2 U R2' U R2 U2' R'", "(R U R' U2) (R U2' R') (U R U2' R')", "(R U2 R' U') (R U2 R' U2') (R U' R')",
];
const EP = [
  "R2 U2' R2' U' R2 U2' R2'", "R2 U2 R2' U R2 U2 R2'", "(R U R' F') (R U R' U') (R' F R2 U' R')",
  "(R U R' U) (R' U' R2 U') (R' U R' U) R U2'", "(L R U2) (L' U R') (L U' R U2) (L' U2 R')",
];
const CP = [
  "(R' BR' R BR) (R' F' R BR') (R' BR F R)", "(R' F' BR' R) (BR R' F R) (BR' R' BR R)", "BR' (R' U L U') (R' U L' U') R2 BR", "BR' R2' (U L U' R) (U L' U' R) BR",
  "y L' (R U2 R' U') (R U R' U') (R U R' U') R U' R' L", "(R U R' U) (R' U' R F') (R U R' U') (R' F R2 U') (R2' U R U')", "R2 U R' U' y (R U R' U') (R U R' U') (R U R') y' R U' R2'",
  "F (R U2 R' U' R U' R') F' y' (R' U' R U' R' U2 R BR) U'", "[(R U R' U) (R' U' R2 U') (R' U R' U R) U] *2", "R2 U2 R2' U' R2 U' R2' y' R2' U' R2 U' R2' U2 R2 U'", "R2' U2' R2 U R2' U R2 y R2 U R2' U R2 U2' R2' U",
  "R2 U2' R2' U' R2 U2' (R' U R' U') (R' F R2 U') (R' U' R U) R' F'", "(R' U2 R U') (R' U2 R U2') (R' U' R U2') (R' U R U2') (R' U R)", "(R2 U2 R2' U') (R2 U R2' U') (R2 U R2' U') (R2 U2' R2')", "(R2 U2' R2' U) (R2 U' R2' U) (R2 U' R2' U) (R2 U2 R2')",
];
const mk = (pre: string, list: string[], group: string) => list.map((a, i) => ({ id: `minx-${pre}-${i + 1}`, name: `${pre.toUpperCase()} ${i + 1}`, group, algs: [a] }));
export const MINX4: MethodDef = {
  id: 'minx4', name: '4LLL', puzzle: 'minx',
  steps: [
    { id: 'minx-eo', name: 'Định hướng cạnh', view: 'meo', cases: mk('eo', EO, 'Cạnh') },
    { id: 'minx-co', name: 'Định hướng góc', view: 'mco', cases: mk('co', CO, 'Góc') },
    { id: 'minx-ep', name: 'Hoán vị cạnh', view: 'mep', cases: mk('ep', EP, 'Đổi cạnh') },
    { id: 'minx-cp', name: 'Hoán vị góc', view: 'mcp', cases: mk('cp', CP, 'Đổi góc') },
  ],
};
