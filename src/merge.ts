// Gộp dữ liệu hai máy (gộp 3 chiều): so với `base` = bản đồng bộ lần trước, bên nào đổi thì lấy bên đó.
// Cả hai cùng đổi một mục thì gộp theo từng loại dữ liệu bên dưới. base = null: lần đầu ghép máy, không xoá gì.
import { getCase, REVIEW_INTERVALS } from './store';
import type { CaseProgress, Data, Settings, Solve } from './store';

type AlgEntry = { a?: string[]; m?: number }; // công thức tự sửa + vị trí công thức chính
export interface SyncDoc {
  algs: Record<string, AlgEntry>;
  progress: Record<string, CaseProgress>;
  solves: Record<string, Solve[]>;
  selections: Record<string, string[]>;
  settings: Partial<Settings>;
}

// Cài đặt riêng từng máy, không đồng bộ
const LOCAL_SETTINGS: (keyof Settings)[] = ['puzzle', 'spaceBg'];

// JSON với khoá sắp xếp, để so sánh không phụ thuộc thứ tự khoá
export function canon(x: unknown): string {
  return JSON.stringify(x, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v) ?? '';
}
const eq = (a: unknown, b: unknown) => a === b || canon(a) === canon(b);
const isBlank = (p: CaseProgress) =>
  p.status === 'new' && !p.reps && !p.lapses && !p.recogN && !p.box && !p.times.length;

export function toDoc(d: Data): SyncDoc {
  const algs: SyncDoc['algs'] = {};
  for (const id of new Set([...Object.keys(d.algs), ...Object.keys(d.mainAlg)])) {
    const e: AlgEntry = {};
    if (d.algs[id]) e.a = d.algs[id];
    if (d.mainAlg[id]) e.m = d.mainAlg[id];
    if (e.a || e.m) algs[id] = e;
  }
  const settings: Partial<Settings> = { ...d.settings };
  for (const k of LOCAL_SETTINGS) delete settings[k];
  const doc: SyncDoc = {
    algs, settings, selections: d.selections,
    progress: Object.fromEntries(Object.entries(d.progress).filter(([, p]) => !isBlank(p))),
    solves: Object.fromEntries(Object.entries(d.solvesBy).filter(([, l]) => l.length)),
  };
  return JSON.parse(JSON.stringify(doc)); // bản sao tách khỏi dữ liệu đang dùng
}

// Ghi vào `d` tại chỗ: màn hình đang mở có thể giữ tham chiếu tới từng ca / từng danh sách
export function applyDoc(d: Data, src: SyncDoc) {
  const doc: SyncDoc = JSON.parse(JSON.stringify(src));
  d.algs = {};
  d.mainAlg = {};
  for (const [id, e] of Object.entries(doc.algs)) {
    if (e.a) d.algs[id] = e.a;
    if (e.m) d.mainAlg[id] = e.m;
  }
  for (const id of Object.keys(d.progress)) if (!doc.progress[id] && !isBlank(d.progress[id])) delete d.progress[id];
  for (const [id, p] of Object.entries(doc.progress)) d.progress[id] = Object.assign(d.progress[id] ?? {}, p);
  for (const pid of new Set([...Object.keys(d.solvesBy), ...Object.keys(doc.solves)])) {
    const list = (d.solvesBy[pid] ??= []);
    const old = new Map(list.map((s) => [s.t, s]));
    const next = (doc.solves[pid] ?? []).map((s) => Object.assign(old.get(s.t) ?? {}, s) as Solve);
    list.length = 0;
    for (const s of next) list.push(s);
  }
  d.selections = doc.selections;
  Object.assign(d.settings, doc.settings);
}

type Dict<T> = Record<string, T>;
function mergeDict<T>(b: Dict<T> | null, l: Dict<T>, r: Dict<T>, both: (l: T, r: T, b: T | undefined) => T): Dict<T> {
  const out: Dict<T> = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const L = l[k], R = r[k], B = b?.[k];
    let v: T | undefined;
    if (eq(L, R)) v = L;
    else if (b && eq(L, B)) v = R;
    else if (b && eq(R, B)) v = L;
    else v = L === undefined ? R : R === undefined ? L : both(L, R, B); // xoá ở một máy, sửa ở máy kia: giữ bản sửa
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// Cùng sửa một ca: giữ công thức của cả hai máy, công thức chính theo bản trên mạng
function mergeAlgs(id: string, l: AlgEntry, r: AlgEntry, b: AlgEntry | undefined): AlgEntry {
  if (!l.a && !r.a) return r;
  const def = getCase(id)?.c.algs ?? [];
  const L = l.a ?? def, R = r.a ?? def, B = b ? b.a ?? def : [];
  const removed = new Set(B.filter((x) => !L.includes(x) || !R.includes(x)));
  const a = [...new Set([...R, ...L])].filter((x) => !removed.has(x));
  if (!a.length) return r;
  const m = Math.max(0, a.indexOf(R[r.m ?? 0]));
  return m ? { a, m } : { a };
}

// Phần của `l` được thêm vào sau `b` (danh sách bị cắt bớt ở đầu khi đầy)
function appended(l: number[], b: number[]): number[] {
  for (let k = Math.min(l.length, b.length); k > 0; k--)
    if (b.slice(-k).every((x, i) => x === l[i])) return l.slice(k);
  return l;
}

function mergeProgress(l: CaseProgress, r: CaseProgress, b: CaseProgress | undefined, first: boolean): CaseProgress {
  // lần đầu ghép máy: hai bên có thể là bản sao của nhau (Xuất/Nhập) nên lấy số lớn hơn thay vì cộng
  const num = (x = 0, y = 0, z = 0) => (first ? Math.max(x, y) : Math.max(0, x + y - z));
  const list = (x: number[] = [], y: number[] = [], z: number[] = [], cap: number) =>
    first ? (x.length > y.length ? x : y) : [...y, ...appended(x, z)].slice(-cap);
  const reviewed = (p: CaseProgress) => p.due - (REVIEW_INTERVALS[p.box] ?? 0); // lúc chấm gần nhất
  const last = reviewed(l) > reviewed(r) ? l : r;
  const status = !first && b && l.status === b.status ? r.status : !first && b && r.status === b.status ? l.status : last.status;
  const confusions: Record<string, number> = {};
  for (const k of new Set([...Object.keys(l.confusions ?? {}), ...Object.keys(r.confusions ?? {})]))
    confusions[k] = num(l.confusions?.[k], r.confusions?.[k], b?.confusions?.[k]);
  return {
    status, box: last.box, due: last.due, confusions,
    reps: num(l.reps, r.reps, b?.reps), lapses: num(l.lapses, r.lapses, b?.lapses),
    recogN: num(l.recogN, r.recogN, b?.recogN), recogOk: num(l.recogOk, r.recogOk, b?.recogOk),
    times: list(l.times, r.times, b?.times, 20), recogTimes: list(l.recogTimes, r.recogTimes, b?.recogTimes, 30),
  };
}

const byTime = (a: Solve[] = []): Dict<Solve> => Object.fromEntries(a.map((s) => [s.t, s]));

export function mergeDocs(base: SyncDoc | null, local: SyncDoc, remote: SyncDoc): SyncDoc {
  const first = !base;
  const algs: SyncDoc['algs'] = {};
  for (const id of new Set([...Object.keys(local.algs), ...Object.keys(remote.algs)])) {
    const one = (d: SyncDoc): Dict<AlgEntry> => (d.algs[id] ? { [id]: d.algs[id] } : {});
    Object.assign(algs, mergeDict(base && one(base), one(local), one(remote), (l, r, b) => mergeAlgs(id, l, r, b)));
  }
  const solves: SyncDoc['solves'] = {};
  for (const pid of new Set([...Object.keys(local.solves), ...Object.keys(remote.solves)])) {
    const m = mergeDict(base && byTime(base.solves[pid]), byTime(local.solves[pid]), byTime(remote.solves[pid]), (l, r) => (first ? r : l));
    const list = Object.values(m).sort((a, b) => a.t - b.t);
    if (list.length) solves[pid] = list;
  }
  const pick = <T>(l: T, r: T) => (first ? r : l);
  return {
    algs, solves,
    progress: mergeDict(base && base.progress, local.progress, remote.progress, (l, r, b) => mergeProgress(l, r, b, first)),
    selections: mergeDict(base && base.selections, local.selections, remote.selections, pick),
    settings: mergeDict(base && (base.settings as Dict<any>), local.settings as Dict<any>, remote.settings as Dict<any>, pick),
  };
}
