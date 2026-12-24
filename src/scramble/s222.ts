// Scramble 2x2 trạng thái ngẫu nhiên (chuẩn WCA): bảng khoảng cách đầy đủ 3.674.160 trạng thái, giải tối ưu bằng R U F.
// Góc: URF UFL ULB UBR DFR DLF DBL DRB (DBL cố định).
const MV = {
  U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0] },
  R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2] },
  F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0] },
};
const NAMES = ['U', 'R', 'F'] as const;
const IDX = [0, 1, 2, 3, 4, 5, 7]; // các góc trừ DBL
const NP = 5040, NO = 729;

function mul(cp: number[], co: number[], m: { cp: number[]; co: number[] }) {
  const ncp = new Array(8), nco = new Array(8);
  for (let i = 0; i < 8; i++) {
    ncp[i] = cp[m.cp[i]];
    nco[i] = (co[m.cp[i]] + m.co[i]) % 3;
  }
  return [ncp, nco];
}
// hoán vị 7 phần tử (giá trị trong IDX) <-> số
function permToIdx(cp: number[]): number {
  const a = IDX.map((i) => IDX.indexOf(cp[i]));
  let r = 0;
  for (let i = 0; i < 7; i++) {
    let c = 0;
    for (let j = i + 1; j < 7; j++) if (a[j] < a[i]) c++;
    r = r * (7 - i) + c;
  }
  return r;
}
function idxToPerm(r: number): number[] {
  const digits: number[] = [];
  for (let i = 0; i < 7; i++) { digits.unshift(r % (i + 1)); r = Math.floor(r / (i + 1)); }
  const pool = [0, 1, 2, 3, 4, 5, 6];
  const a = digits.map((d) => pool.splice(d, 1)[0]);
  const cp = [0, 1, 2, 3, 4, 5, 6, 7];
  IDX.forEach((pos, k) => (cp[pos] = IDX[a[k]]));
  return cp;
}
function oriToIdx(co: number[]): number {
  let r = 0;
  for (let k = 0; k < 6; k++) r = r * 3 + co[IDX[k]];
  return r;
}
function idxToOri(r: number): number[] {
  const co = [0, 0, 0, 0, 0, 0, 0, 0];
  let s = 0;
  for (let k = 5; k >= 0; k--) { co[IDX[k]] = r % 3; s += r % 3; r = Math.floor(r / 3); }
  co[IDX[6]] = (3 - (s % 3)) % 3;
  return co;
}

let pMove: Int32Array, oMove: Int32Array, dist: Uint8Array | null = null;
function init() {
  if (dist) return;
  pMove = new Int32Array(NP * 3);
  oMove = new Int32Array(NO * 3);
  const zero = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let p = 0; p < NP; p++) { const cp = idxToPerm(p); NAMES.forEach((n, m) => (pMove[p * 3 + m] = permToIdx(mul(cp, zero, MV[n])[0]))); }
  const id = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let o = 0; o < NO; o++) { const co = idxToOri(o); NAMES.forEach((n, m) => (oMove[o * 3 + m] = oriToIdx(mul(id, co, MV[n])[1]))); }
  dist = new Uint8Array(NP * NO).fill(255);
  dist[0] = 0; // solved: perm 0, ori 0
  let frontier = [0], d = 0;
  while (frontier.length) {
    const next: number[] = [];
    for (const s of frontier) {
      const p = Math.floor(s / NO), o = s % NO;
      for (let m = 0; m < 3; m++) {
        let pp = p, oo = o;
        for (let k = 0; k < 3; k++) {
          pp = pMove[pp * 3 + m]; oo = oMove[oo * 3 + m];
          const t = pp * NO + oo;
          if (dist[t] === 255) { dist[t] = d + 1; next.push(t); }
        }
      }
    }
    frontier = next; d++;
  }
}

export function scramble222(): string {
  init();
  let s: number;
  do s = Math.floor(Math.random() * NP * NO); while (dist![s] < 4);
  // giải tham lam theo bảng khoảng cách (tối ưu)
  const sol: string[] = [];
  while (dist![s] > 0) {
    const p = Math.floor(s / NO), o = s % NO;
    let done = false;
    for (let m = 0; m < 3 && !done; m++) {
      let pp = p, oo = o;
      for (let k = 1; k <= 3; k++) {
        pp = pMove[pp * 3 + m]; oo = oMove[oo * 3 + m];
        const t = pp * NO + oo;
        if (dist![t] === dist![s] - 1) { sol.push(NAMES[m] + (k === 1 ? '' : k === 2 ? '2' : "'")); s = t; done = true; break; }
      }
    }
  }
  // scramble = nghịch đảo lời giải
  return sol.reverse().map((x) => (x.endsWith("'") ? x[0] : x.endsWith('2') ? x : x + "'")).join(' ');
}
