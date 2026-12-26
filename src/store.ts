// Lưu dữ liệu trên trình duyệt (localStorage) + xuất/nhập JSON.
import { CFOP } from './data/cfop';
import { ROUX } from './data/roux';
import { YAU4 } from './data/yau';
import { ORTEGA, CLL2 } from './data/cube2';
import { MINX4 } from './data/minx';
import { PYRA, SKEWB_INT } from './data/twisty';
import { cubeN, NxN } from './cube/nxn';
import type { CaseDef, MethodDef, StepDef } from './data/types';

export const METHODS: MethodDef[] = [CFOP, ROUX, ORTEGA, CLL2, YAU4, MINX4, PYRA, SKEWB_INT];
export const methodsFor = (pid: string) => METHODS.filter((m) => (m.puzzle ?? '333') === pid);

export type Status = 'new' | 'learning' | 'known';

export interface CaseProgress {
  status: Status;
  box: number; // hộp Leitner 0..5
  due: number; // timestamp
  reps: number;
  lapses: number;
  times: number[]; // thời gian thực hiện gần nhất (ms)
  recogN: number;
  recogOk: number;
  recogTimes: number[]; // ms, chỉ lần đúng
  confusions: Record<string, number>; // trả lời nhầm thành ca nào
}

export interface Solve {
  t: number;
  ms: number;
  scramble: string;
  penalty: 0 | 2 | -1; // -1 = DNF
}

export interface Settings {
  scheme: string;
  animSpeed: number; // nước/giây
  recogAutoNext: boolean;
  trainerShowCase: boolean;
  crossLen: number; // 0 = ngẫu nhiên
  spaceBg: boolean;
  crossInspect: boolean;
  realScramble: boolean;
  inspection: boolean;
  puzzle: string;
  f2lSlots: string[]; // ô luyện F2L: FR FL BR BL
}

export interface Data {
  version: 1;
  settings: Settings;
  algs: Record<string, string[]>; // công thức người dùng (ghi đè)
  mainAlg: Record<string, number>;
  progress: Record<string, CaseProgress>;
  solvesBy: Record<string, Solve[]>; // theo loại cube
  selections: Record<string, string[]>; // ca được chọn để luyện theo bước
}

export const DATA_KEY = 'rubik-trainer-v1';

const DEFAULT: Data = {
  version: 1,
  settings: {
    scheme: 'yellow-blue',
    animSpeed: 4,
    recogAutoNext: true,
    trainerShowCase: false,
    crossLen: 0,
    spaceBg: true,
    crossInspect: true,
    realScramble: true,
    inspection: true,
    puzzle: '333',
    f2lSlots: ['FR'],
  },
  algs: {},
  mainAlg: {},
  progress: {},
  solvesBy: {},
  selections: {},
};

// Gộp với mặc định + chuyển dữ liệu cũ (solves → solvesBy['333'])
export function normalizeData(d: any): Data {
  const out: Data = { ...structuredClone(DEFAULT), ...d, settings: { ...DEFAULT.settings, ...(d.settings || {}) } };
  out.solvesBy = { ...(d.solvesBy || {}) };
  if (Array.isArray(d.solves) && d.solves.length) out.solvesBy['333'] = [...d.solves, ...(out.solvesBy['333'] || [])];
  delete (out as any).solves;
  return out;
}

export function solvesOf(pid: string): Solve[] {
  return (data.solvesBy[pid] ??= []);
}

function load(): Data {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (raw) {
      return normalizeData(JSON.parse(raw));
    }
  } catch {
    /* bỏ qua */
  }
  return structuredClone(DEFAULT);
}

export const data: Data = load();

let saveTimer: number | undefined;
export const saveHooks: (() => void)[] = [];
export function save() {
  saveHooks.forEach((f) => f());
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 100);
}
export function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    /* bộ nhớ không khả dụng */
  }
}
// Nhận dữ liệu do tab khác của app vừa lưu. Trả về true nếu có thay đổi.
export function adoptStored(raw: string): boolean {
  if (raw === JSON.stringify(data)) return false;
  try {
    const { puzzle } = data.settings;
    Object.assign(data, normalizeData(JSON.parse(raw)));
    data.settings.puzzle = puzzle;
    clearTimeout(saveTimer);
    return true;
  } catch {
    return false;
  }
}

export function exportJSON(): string {
  return JSON.stringify(data, null, 1);
}
export function importJSON(text: string) {
  const d = JSON.parse(text);
  if (d.version !== 1) throw new Error('Sai định dạng');
  for (const k of Object.keys(data)) delete (data as any)[k];
  Object.assign(data, normalizeData(d));
  save();
}
export function resetAll() {
  Object.assign(data, structuredClone(DEFAULT));
  save();
}

// ===== Truy cập ca =====
const CASES = new Map<string, { c: CaseDef; step: StepDef; method: MethodDef }>();
for (const m of METHODS) for (const s of m.steps) for (const c of s.cases) CASES.set(c.id, { c, step: s, method: m });

export function getCase(id: string) {
  return CASES.get(id)!;
}
// Cube NxN của ca
export function cubeOfCase(id: string): NxN {
  return cubeN(getCase(id).method.cube ?? 3); // Megaminx không dùng
}

export function getStep(id: string): StepDef {
  for (const m of METHODS) for (const s of m.steps) if (s.id === id) return s;
  throw new Error('step ' + id);
}

export function algsOf(id: string): string[] {
  return data.algs[id] ?? getCase(id).c.algs;
}
export function setAlgs(id: string, algs: string[]) {
  data.algs[id] = algs;
  if ((data.mainAlg[id] ?? 0) >= algs.length) data.mainAlg[id] = 0;
  save();
}
export function resetAlgs(id: string) {
  delete data.algs[id];
  delete data.mainAlg[id];
  save();
}
export function mainAlgIndex(id: string) {
  return data.mainAlg[id] ?? 0;
}
export function mainAlg(id: string): string {
  const a = algsOf(id);
  return a[mainAlgIndex(id)] ?? a[0] ?? '';
}
export function isCustomized(id: string) {
  return id in data.algs;
}

export function progress(id: string): CaseProgress {
  let p = data.progress[id];
  if (!p) {
    p = data.progress[id] = {
      status: 'new', box: 0, due: 0, reps: 0, lapses: 0, times: [],
      recogN: 0, recogOk: 0, recogTimes: [], confusions: {},
    };
  }
  p.confusions ??= {};
  p.recogTimes ??= [];
  return p;
}
export function setStatus(id: string, s: Status) {
  progress(id).status = s;
  save();
}

// ===== Ôn tập ngắt quãng (Leitner) =====
const MIN = 60_000;
export const REVIEW_INTERVALS = [0, 10 * MIN, 24 * 60 * MIN, 3 * 24 * 60 * MIN, 7 * 24 * 60 * MIN, 21 * 24 * 60 * MIN];

export type Grade = 'again' | 'hard' | 'good';
export function grade(id: string, g: Grade, ms?: number) {
  const p = progress(id);
  p.reps++;
  if (ms) {
    p.times.push(Math.round(ms));
    if (p.times.length > 20) p.times.shift();
  }
  if (g === 'again') {
    p.box = 0;
    p.lapses++;
  } else if (g === 'good') p.box = Math.min(5, p.box + 1);
  if (p.status === 'new') p.status = 'learning';
  if (p.box >= 4 && p.status === 'learning') p.status = 'known';
  p.due = Date.now() + REVIEW_INTERVALS[p.box];
  save();
}

export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

// Chọn ca tiếp theo: ưu tiên ca đến hạn, sau đó chọn ngẫu nhiên có trọng số (ca yếu hiện nhiều hơn)
export function pickNext(ids: string[], last: string | null, weight: (id: string) => number): string {
  const pool = ids.length > 1 ? ids.filter((i) => i !== last) : ids;
  const now = Date.now();
  const due = pool.filter((i) => (data.progress[i]?.reps ?? 0) > 0 && progress(i).due <= now);
  if (due.length && Math.random() < 0.7) {
    due.sort((a, b) => progress(a).due - progress(b).due);
    return due[Math.floor(Math.random() * Math.min(3, due.length))];
  }
  const w = pool.map(weight);
  const total = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= w[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function trainWeight(id: string): number {
  const p = progress(id);
  if (p.reps === 0) return 3;
  return 1 + (5 - p.box) * 0.6 + Math.min(3, p.lapses * 0.3);
}

export function recogWeight(id: string): number {
  const p = progress(id);
  if (p.recogN === 0) return 3;
  const err = 1 - p.recogOk / p.recogN;
  const t = avg(p.recogTimes.slice(-10));
  const slow = isNaN(t) ? 1 : Math.min(3, t / 1500);
  return 0.5 + err * 6 + slow;
}

export function recordRecog(id: string, answer: string, ms: number) {
  const p = progress(id);
  p.recogN++;
  if (answer === id) {
    p.recogOk++;
    p.recogTimes.push(Math.round(ms));
    if (p.recogTimes.length > 30) p.recogTimes.shift();
  } else {
    p.confusions[answer] = (p.confusions[answer] ?? 0) + 1;
  }
  save();
}
