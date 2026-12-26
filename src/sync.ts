// Đồng bộ dữ liệu giữa các thiết bị qua kho dữ liệu của Artifact (claude.ai).
// Mỗi người một vùng riêng: data/users/<id>/{main, solves-<loại cube>}.
// Mỗi phần có dấu thời gian, phần mới hơn thắng. Chạy file cục bộ thì không có kho → chỉ lưu trên máy.
import { data, saveHooks, Solve } from './store';

export type SyncStatus = 'off' | 'connecting' | 'ok' | 'saving' | 'offline' | 'error';
let status: SyncStatus = 'off';
const listeners: ((s: SyncStatus) => void)[] = [];
export const onSyncStatus = (f: (s: SyncStatus) => void) => {
  listeners.push(f);
  f(status);
  return () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); };
};
const setStatus = (s: SyncStatus) => { status = s; listeners.forEach((f) => f(s)); };
export { setStatus as setSyncStatus };
export let onRemoteChange: (parts: string[]) => void = () => {};
export const setOnRemoteChange = (f: (parts: string[]) => void) => { onRemoteChange = f; };

const META_KEY = 'rubik-trainer-sync';
const MAX_BYTES = 200_000;
interface Meta { ts: Record<string, number> }
let meta: Meta = { ts: {} };
try { meta = JSON.parse(localStorage.getItem(META_KEY) || '') || meta; } catch { /* trống */ }
meta.ts ??= {};
const saveMeta = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* bỏ qua */ } };

// ===== Các phần dữ liệu =====
function mainPart() {
  const { puzzle: _p, ...settings } = data.settings;
  return { settings, algs: data.algs, mainAlg: data.mainAlg, progress: data.progress, selections: data.selections };
}
function partNames(): string[] {
  return ['main', ...Object.keys(data.solvesBy).map((p) => 'solves-' + p)];
}
function partJSON(name: string): string {
  if (name === 'main') return JSON.stringify(mainPart());
  return JSON.stringify(data.solvesBy[name.slice(7)] ?? []);
}
// Danh sách lần giải gửi lên: giữ phần mới nhất trong giới hạn dung lượng
function trimSolves(list: Solve[]): { list: Solve[]; trimmed: boolean } {
  let bytes = 0, i = list.length;
  while (i > 0) {
    const b = JSON.stringify(list[i - 1]).length + 1;
    if (bytes + b > MAX_BYTES) break;
    bytes += b; i--;
  }
  return { list: list.slice(i), trimmed: i > 0 };
}
function applyRemote(name: string, v: any, trimmed: boolean) {
  if (name === 'main') {
    const puzzle = data.settings.puzzle;
    Object.assign(data.settings, v.settings || {}, { puzzle });
    data.algs = v.algs || {};
    data.mainAlg = v.mainAlg || {};
    data.progress = v.progress || {};
    data.selections = v.selections || {};
  } else {
    const pid = name.slice(7);
    const remote: Solve[] = Array.isArray(v) ? v : [];
    const local = data.solvesBy[pid] ?? [];
    // bản trên mạng bị cắt bớt: giữ các lần giải cũ hơn từ máy này
    const older = trimmed && remote.length ? local.filter((s) => s.t < remote[0].t) : [];
    data.solvesBy[pid] = [...older, ...remote];
  }
}

// ===== Kết nối =====
let db: any = null;
let col: any = null;
const lastJSON: Record<string, string> = {};
const dirty = new Set<string>();
let writing = false;
let applying = false;

export async function initSync() {
  const claude = (window as any).claude;
  if (!claude?.use) return; // file cục bộ
  setStatus('connecting');
  let uid: string | null = null;
  try {
    db = await claude.use('db');
    const user = db ? await claude.use('user') : null;
    uid = user ? await user.id() : null;
  } catch { db = null; }
  if (!db || !uid) { setStatus('off'); return; }
  col = db.collection('data/users/' + uid);
  for (const n of partNames()) {
    lastJSON[n] = partJSON(n);
    // dữ liệu có từ trước khi bật đồng bộ: dấu thời gian 1 (bản trên mạng thắng nếu có)
    if (meta.ts[n] == null) meta.ts[n] = n === 'main' ? (lastJSON[n] === JSON.stringify(emptyMain()) ? 0 : 1) : (lastJSON[n] === '[]' ? 0 : 1);
  }
  saveMeta();
  saveHooks.push(() => { if (!applying) scheduleCheck(); });
  let first = true;
  const loading = setTimeout(() => { if (first) setStatus('offline'); }, 10_000);
  col.onSnapshot((snap: any) => {
    if (snap.metadata?.fromCache && first) return;
    clearTimeout(loading);
    const isFirst = first;
    first = false;
    const changed: string[] = [];
    const seen = new Set<string>();
    applying = true;
    for (const d of snap.docs) {
      const name = d.id as string;
      seen.add(name);
      const body = d.data() || {};
      const u = Number(body.u) || 0;
      const v = body.v === undefined ? null : JSON.parse(String(body.v));
      if (u > (meta.ts[name] ?? 0)) {
        const json = JSON.stringify(v);
        // lần đầu gặp: gộp lần giải hai bên để không mất
        if (isFirst && name.startsWith('solves-') && meta.ts[name] === 1) {
          const pid = name.slice(7);
          const all = new Map<number, Solve>();
          for (const s of [...(data.solvesBy[pid] ?? []), ...(v || [])]) all.set(s.t, s);
          data.solvesBy[pid] = [...all.values()].sort((a, b) => a.t - b.t);
          meta.ts[name] = u;
          lastJSON[name] = partJSON(name);
          if (lastJSON[name] !== json) { meta.ts[name] = Date.now(); dirty.add(name); }
          changed.push(name);
          continue;
        }
        if (json !== lastJSON[name]) {
          applyRemote(name, v, !!body.trimmed);
          changed.push(name);
        }
        meta.ts[name] = u;
        lastJSON[name] = partJSON(name);
      } else if ((meta.ts[name] ?? 0) > u) dirty.add(name);
    }
    for (const n of partNames()) if (!seen.has(n) && (meta.ts[n] ?? 0) > 0) dirty.add(n);
    applying = false;
    saveMeta();
    if (changed.length) {
      localSaveOnly();
      onRemoteChange(changed);
    }
    if (dirty.size) flush(); else if (!writing) setStatus('ok');
  }, () => setStatus('error'));
}

function emptyMain() {
  return { settings: (() => { const { puzzle: _p, ...s } = data.settings; return s; })(), algs: {}, mainAlg: {}, progress: {}, selections: {} };
}

function localSaveOnly() {
  try { localStorage.setItem('rubik-trainer-v1', JSON.stringify(data)); } catch { /* bỏ qua */ }
}

let checkTimer = 0;
function scheduleCheck() {
  clearTimeout(checkTimer);
  checkTimer = window.setTimeout(() => {
    for (const n of partNames()) {
      const j = partJSON(n);
      if (j !== lastJSON[n]) {
        lastJSON[n] = j;
        meta.ts[n] = Date.now();
        dirty.add(n);
      }
    }
    saveMeta();
    if (dirty.size) flush();
  }, 1500);
}

async function flush() {
  if (writing || !col) return;
  writing = true;
  setStatus('saving');
  try {
    while (dirty.size) {
      const name = dirty.values().next().value as string;
      dirty.delete(name);
      const body: Record<string, unknown> = { u: meta.ts[name] ?? Date.now() };
      if (name === 'main') body.v = lastJSON[name] = partJSON(name);
      else {
        const { list, trimmed } = trimSolves(data.solvesBy[name.slice(7)] ?? []);
        body.v = JSON.stringify(list);
        body.trimmed = trimmed;
      }
      try {
        await col.doc(name).set(body);
      } catch (e: any) {
        if (e?.code === 'unavailable') {
          await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));
          await col.doc(name).set(body);
        } else throw e;
      }
    }
    setStatus('ok');
  } catch {
    setStatus('error');
  } finally {
    writing = false;
  }
}
