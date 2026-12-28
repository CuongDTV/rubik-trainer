// Tra F2L theo vị trí: cho biết sticker trắng của góc và 1 sticker của cạnh đang nằm ở đâu → công thức ghép cặp.
// Vị trí = chỉ số facelet (0..53), nên một số cho biết cả chỗ lẫn hướng của viên.
import { State, solved, applyAlg, parseAlg, algToString, simplify, FACELETS } from './cube/model';
import { caseStateFromAlg, solvesWithAuf } from './cube/cases';
import { getStep, algsOf, mainAlg } from './store';
import { easyVariants } from './optimize';
import { fingerCost } from './fingers';
import { F2L_SLOTS } from './training';

const AUF = ['', 'U', 'U2', "U'"];
const at = (x: number, y: number, z: number, face: string) =>
  FACELETS.findIndex((f) => f.face === face && f.pos[0] === x && f.pos[1] === y && f.pos[2] === z);
const CORNER_HOME = at(1, -1, 1, 'D');
const EDGE_HOME = at(1, 0, 1, 'F');

// sticker ở vị trí i sẽ sang vị trí map[i] sau alg
function moveMap(alg: string): number[] {
  const map: number[] = [];
  applyAlg(solved(), alg).forEach((id, i) => { map[id] = i; });
  return map;
}
const invMap = (m: number[]) => { const r: number[] = []; m.forEach((v, i) => { r[v] = i; }); return r; };
const TO_FR: Record<string, number[]> = Object.fromEntries(Object.entries(F2L_SLOTS).map(([k, v]) => [k, moveMap(v.rot)]));
const FROM_FR: Record<string, number[]> = Object.fromEntries(Object.entries(TO_FR).map(([k, m]) => [k, invMap(m)]));

// hai sticker dùng để chỉ vị trí: mặt trắng của góc, và mặt "trước" của cạnh khi ô đó ở trước-phải
export const trackedStickers = (slot: string) => ({ corner: FROM_FR[slot][CORNER_HOME], edge: FROM_FR[slot][EDGE_HOME] });
// ô F2L chứa vị trí i, null nếu ở lớp U
export function slotAt(i: number): string | null {
  const [x, y, z] = FACELETS[i].pos;
  return y === 1 ? null : `${z === 1 ? 'F' : 'B'}${x === 1 ? 'R' : 'L'}`;
}

// 41 ca × AUF: "góc,cạnh" (khi ô cần ghép ở trước-phải) → ca + AUF cần làm trước
interface Basic { id: string; name: string; pre: string }
let table: Map<string, Basic> | null = null;
const base = new Map<string, State>();
function basics(): Map<string, Basic> {
  if (table) return table;
  table = new Map();
  for (const pre of AUF) {
    const back = invMap(moveMap(pre));
    for (const c of getStep('f2l').cases) {
      let s = base.get(c.id);
      if (!s) base.set(c.id, (s = caseStateFromAlg(c.algs[0])));
      const key = `${back[s.indexOf(CORNER_HOME)]},${back[s.indexOf(EDGE_HOME)]}`;
      if (!table.has(key)) table.set(key, { id: c.id, name: c.name, pre });
    }
  }
  return table;
}

// lấy viên ra khỏi ô khác: [AUF +] nước 3 bước; mỗi nước chỉ đụng tới đúng một ô
const TRIGGERS = ["R U R'", "R U' R'", "R U2 R'", "F' U' F", "F' U F", "F' U2 F", "L' U' L", "L' U L", "L' U2 L", "F U F'", "F U' F'", "F U2 F'",
  "R' U' R", "R' U R", "R' U2 R", "B U B'", "B U' B'", "B U2 B'", "L U L'", "L U' L'", "L U2 L'", "B' U' B", "B' U B", "B' U2 B"];
interface Ext { alg: string; map: number[]; slot: string }
let exts: Ext[] | null = null;
const extracts = () => (exts ??= TRIGGERS.flatMap((t) => AUF.map((u) => {
  const map = moveMap(`${u} ${t}`);
  const hit = map.findIndex((v, i) => v !== i && FACELETS[i].pos[1] < 1);
  return { alg: `${u} ${t}`.trim(), map, slot: slotAt(hit)! };
})));

// nối các đoạn; chỉ viết lại (mất ghi chú ngón) khi gộp được nước
function joinAlg(pre: string, alg: string): string {
  if (!pre) return alg;
  const a = parseAlg(alg), p = parseAlg(pre);
  // U đứng trước y thì đổi chỗ được: U y' U = y' U2
  const parts = a[0]?.base === 'y' && p.length && p.every((m) => m.base === 'U') ? [a[0], ...p, ...a.slice(1)] : [...p, ...a];
  const merged = simplify(parts);
  return merged.length < p.length + a.length ? algToString(merged) : `${pre} ${alg}`;
}

export interface LookupAlg { alg: string; note: string; cost: number }
export interface Lookup {
  solved: boolean;
  caseId?: string;
  caseName?: string;
  extract?: string; // nước lấy viên ra khỏi ô khác (đã gồm trong công thức)
  freeSlots: string[]; // các ô khác đang giữ viên của cặp này, nên chưa giải
  algs: LookupAlg[]; // cái đầu là công thức chính
  state: State;
}

export function lookupF2L(slot: string, corner: number, edge: number): Lookup {
  const c = TO_FR[slot][corner], e = TO_FR[slot][edge];
  const freeSlots = [...new Set([slotAt(corner), slotAt(edge)])].filter((k): k is string => !!k && k !== slot);
  if (c === CORNER_HOME && e === EDGE_HOME) return { solved: true, freeSlots, algs: [], state: solved() };

  // công thức của một ca, kèm AUF trước; mainAlg đứng đầu, bỏ công thức tự sửa không giải đúng ca
  const algsFor = (b: Basic, ext: string): string[] => {
    const out: string[] = [];
    for (const a of new Set([mainAlg(b.id), ...algsOf(b.id), getStep('f2l').cases.find((x) => x.id === b.id)!.algs[0]])) {
      const own = a ? solvesWithAuf('f2l', base.get(b.id)!, a) : null;
      if (own === null) continue;
      out.push(joinAlg(algToString(simplify(parseAlg(`${ext} ${b.pre} ${own}`))), a));
    }
    return out;
  };

  const T = basics();
  let hit = T.get(`${c},${e}`), extract: string | undefined;
  if (!hit) {
    const allowed = new Set(['FR', slotAt(c), slotAt(e)]);
    const usable = extracts().filter((x) => allowed.has(x.slot));
    let best = Infinity;
    const consider = (alg: string, c2: number, e2: number) => {
      const b = T.get(`${c2},${e2}`);
      if (!b) return;
      const cost = fingerCost(algsFor(b, alg)[0]);
      if (cost < best) { best = cost; hit = b; extract = alg; }
    };
    for (const x of usable) consider(x.alg, x.map[c], x.map[e]);
    if (!hit) for (const x of usable) for (const y of usable) consider(`${x.alg} ${y.alg}`, y.map[x.map[c]], y.map[x.map[e]]);
  }
  if (!hit) throw new Error('F2L: không có công thức cho vị trí này');

  const rot = F2L_SLOTS[slot].rot;
  const full = algsFor(hit, extract ?? '');
  const algs: LookupAlg[] = [];
  const plain = (a: string) => algToString(parseAlg(a));
  const add = (x: LookupAlg) => { if (!algs.some((y) => plain(y.alg) === plain(x.alg))) algs.push(x); };
  if (!rot) full.forEach((a, i) => add({ alg: a, cost: fingerCost(a), note: i ? 'công thức khác của ca này' : 'công thức chính' }));
  const vars = full.map((a) => easyVariants(a, rot));
  if (rot) add(vars[0][0]);
  vars.flat().sort((a, b) => a.cost - b.cost).slice(0, 3).forEach(add);
  return { solved: false, caseId: hit.id, caseName: hit.name, extract, freeSlots, algs, state: caseStateFromAlg(algs[0].alg) };
}

// sticker không cần quan tâm: viên lạ của các ô chưa giải (tô xám khi vẽ)
export function hiddenIds(slot: string, freeSlots: string[]): (id: number) => boolean {
  return (id) => isSlotPiece(id) && slotAt(id) !== slot && freeSlots.includes(slotAt(id) ?? '');
}
const zeros = (i: number) => FACELETS[i].pos.filter((v) => v === 0).length;
const isSlotPiece = (i: number) => FACELETS[i].pos[0] !== 0 && FACELETS[i].pos[2] !== 0;
export const cornerSpots = FACELETS.map((_, i) => i).filter((i) => zeros(i) === 0);
export const edgeSpots = FACELETS.map((_, i) => i).filter((i) => zeros(i) === 1 && (FACELETS[i].pos[1] === 1 || isSlotPiece(i)));
