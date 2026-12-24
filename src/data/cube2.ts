// 2x2: Ortega và CLL theo file 2x2.xlsx của Cường (D:\Rubik\2x2.xlsx).
import type { MethodDef } from './types';

const ORTEGA_OLL: [string, string[]][] = [
  ['Sune', ["(R U R' U) (R U2 R')"]],
  ['Anti Sune', ["(R U2 R' U') (R U' R')"]],
  ['Pi', ["F (R U R' U') (R U R' U') F'", "R U2 R2 U' R2 U' R2 U2 R"]],
  ['P', ["F (R U R' U') F'"]],
  ['L', ["(F R' F' R) (U R U' R')"]],
  ['T', ["(R U R' U') (R' F R F')"]],
  ['H', ["R2 U2 R' U2 R2"]],
];

const PBL: [string, string[]][] = [
  ['Adj U', ["R U R' U' R' F R2 U' R' U' R U R' F'", "R U R' F' R U R' U' R' F R2 U' R'", "R' F R F' R U2 R' U R U2 R'"]],
  ['Adj D', ["(R' U R' U' R' F R2 U' R' U' R U R' F') R2", "y' R2 U R2 U' R2 U R2 U' F2 R2"]],
  ['Diag U', ["F R U' R' U' R U R' F' R U R' U' R' F R F'", "R U' R' U' F2 U' R U R' U F2"]],
  ['Diag D', ["R U' R' U' F2 U' R U R' U R2 B2"]],
  ['Adj/Adj - Back', ["R2 U' B2 U2 R2 U' R2"]],
  ['Adj/Adj - Front', ["R2 U' R2 U2 F2 U' R2"]],
  ['Adj/Diag - Back', ["R' F R' F2 R U' R", "U2 R' U R' F2 R F' R"]],
  ['Adj/Diag - Front', ["R' U R' F2 R F' R"]],
  ['Diag/Adj - Back', ["R U' R' U' R' F2 U' R U R"]],
  ['Diag/Adj - Left', ["R2 U R2 U' R2 U R2 U' R2"]],
  ['Diag/Diag (B2)', ['R2 B2 R2']],
  ['Diag/Diag (F2)', ['R2 F2 R2']],
];

const CLL: [string, string, string][] = [
  ['Sune', 'S1', "R U R' U R U2 R'"], ['Sune', 'S2', "L F' L' F L' U' L"], ['Sune', 'S3', "U2 (R U R' U) (R' F R F') R U2 R'"],
  ['Sune', 'S4', "(F R' F' R) (U2 R U2 R')"], ['Sune', 'S5', "(R U R' U') (R' F R F') (R U R' U R U2 R')"], ['Sune', 'S6', "L' U2 L U2 L F' L' F"],
  ['Anti Sune', 'AS1', "L' U' L U' L' U2 L"], ['Anti Sune', 'AS2', "R' F R F' R U R'"], ['Anti Sune', 'AS3', "(U2) R U2 R' (F R' F' R) U' R U' R'"],
  ['Anti Sune', 'AS4', "(F' L F L') (U2 L' U2 L)"], ['Anti Sune', 'AS5', "(L' U' L U) (L F' L' F) (L' U' L U' L' U2 L)"], ['Anti Sune', 'AS6', "R U2 R' U2 R' F R F'"],
  ['Pi', 'Pi1', "F (R U R' U') (R U R' U') F'"], ['Pi', 'Pi2', "(R U' R' U2) (R' F R F') U2 (R U R')"], ['Pi', 'Pi3', "(R U' R' F) (L' U L U L' U L)"],
  ['Pi', 'Pi4', "(U') F R' F' R U' (R U R' U) (R' F R F')"], ['Pi', 'Pi5', "R U2 R' U' R U R' U2 (R' F R F')"], ['Pi', 'Pi6', "(U) (F R' F' R) U2 R U' R' U R U2 R'"],
  ['P', 'P1', "y R' U R' F R F' R U2 R' U R"], ['P', 'P2', "y R U' R2 F R F' R U R' U' R U R'"], ['P', 'P3', "F R' F' R U' R U' R' U2 R U' R'"],
  ['P', 'P4', "R U2 R U' R' F R' F2 U' F"], ['P', 'P5', "R2 F2 R U R' F R2 U2 R' U' R"], ['P', 'P6', "F R U R' U' F'"],
  ['L', 'L1', "y R' U R' U2 R U' R' U R U' R2"], ['L', 'L2', "R U2 R2 F R F' R U2 R'"], ['L', 'L3', "F R U' R' U' R U R' F'"],
  ['L', 'L4', "R U2 R' F' R U2 R' U R' F2 R"], ['L', 'L5', "y R U2 R2 F2 R U R' F2 R F'"], ['L', 'L6', "F R' F' R U R U' R'"],
  ['T', 'T1', "y' F R U R' U' R U' R' U' R U R' F'"], ['T', 'T2', "y R' U R U2 R2 F R F' R"], ['T', 'T3', "y R' U R U2 R2 F' R U' R' F2 R2"],
  ['T', 'T4', "y F U' R U2 R' U' F2 R U R'"], ['T', 'T5', "y2 L' U' L U L F' L' F"], ['T', 'T6', "R U R' U' R' F R F'"],
  ['H', 'H1', "R2 U2 R' U2 R2"], ['H', 'H2', "x U2 R' F2 R2 U2 R' U2 x'"], ['H', 'H3', "(U') R U R' U R U R' F R' F' R"], ['H', 'H4', "(U) F R2 U' R2 U' R2 U R2 F'"],
];

export const ORTEGA: MethodDef = {
  id: 'ortega', name: 'Ortega', puzzle: '222', cube: 2,
  steps: [
    { id: 'ortega-oll', name: 'Ortega OLL', view: 'oll', cases: ORTEGA_OLL.map(([name, algs]) => ({ id: `ortega-oll-${name.toLowerCase().replace(/\W+/g, '-')}`, name, group: name, algs })) },
    { id: 'ortega-pbl', name: 'PBL', view: 'full', cases: PBL.map(([name, algs], i) => ({ id: `ortega-pbl-${i + 1}`, name, group: name.startsWith('Adj U') || name.startsWith('Diag U') ? 'Lớp trên' : name.startsWith('Adj D') || name.startsWith('Diag D') ? 'Lớp dưới' : 'Hai lớp', algs })) },
  ],
};

export const CLL2: MethodDef = {
  id: 'cll2', name: 'CLL', puzzle: '222', cube: 2,
  steps: [{ id: 'cll2', name: 'CLL', view: 'cll', cases: CLL.map(([group, name, alg]) => ({ id: `cll2-${name.toLowerCase()}`, name, group, algs: [alg] })) }],
};
