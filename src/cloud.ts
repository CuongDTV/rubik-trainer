// Đồng bộ qua máy chủ Cloudflare của người dùng (server/index.js).
// Mỗi máy giữ `base` = bản đồng bộ gần nhất. Mỗi lượt: tải bản mới, gộp vào dữ liệu trên máy, rồi gửi lên
// kèm số phiên bản; nếu máy khác vừa ghi trước thì máy chủ từ chối và lượt chạy lại từ đầu.
import { data, saveHooks, saveNow, adoptStored, DATA_KEY } from './store';
import { applyDoc, canon, mergeDocs, SyncDoc, toDoc } from './merge';
import { onRemoteChange, setSyncStatus } from './sync';

const KEY = 'rubik-trainer-cloud';
const CLAIM_KEY = 'rubik-trainer-cloud-claim';
const POLL = 30_000;

interface State {
  url: string;
  code: string;
  dev: string;
  v: number;
  base: SyncDoc | null;
  pending?: { id: string; doc: SyncDoc }; // bản đang gửi, chưa biết máy chủ đã nhận chưa
}
let lastOk = 0;
let lastError = '';

const read = (): State | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
let st: State | null = read(); // đọc ngay khi nạp, trước lần vẽ màn hình đầu tiên
const persist = () => localStorage.setItem(KEY, JSON.stringify(st)); // lỗi (đầy bộ nhớ) thì dừng lượt đồng bộ
const randomId = (bytes: number) => {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => abc[b % 32]).join('');
};

export const cloudOn = () => !!st;
export const cloudInfo = () => ({
  pairCode: st ? `${st.url.replace(/^https:\/\//, '')}/${st.code}` : '', lastOk, lastError,
});

class HttpError extends Error { constructor(public status: number) { super('HTTP ' + status); } }
async function call(s: Pick<State, 'url' | 'code'>, method: string, path: string, body?: string): Promise<any> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 20_000);
  try {
    const r = await fetch(s.url + path, { method, body, signal: ac.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + s.code } });
    if (!r.ok) throw new HttpError(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// ===== Một lượt đồng bộ =====
async function round(cur: State) {
  const q = () => `/data?v=${cur.v}&dev=${cur.dev}`;
  for (let tries = 0; tries < 8; tries++) {
    const r = await call(cur, 'GET', q());
    if (st !== cur) return;
    if (cur.pending) {
      // lần gửi trước mất phản hồi nhưng máy chủ đã nhận: coi như đã đồng bộ, để không cộng trùng
      if (r.push === cur.pending.id) cur.base = cur.pending.doc;
      delete cur.pending;
    }
    if (r.v !== cur.v) {
      const local = toDoc(data);
      const merged = r.doc ? mergeDocs(cur.base, local, r.doc) : local;
      cur.base = r.doc;
      cur.v = r.v;
      const changed = canon(merged) !== canon(local);
      if (changed) applyDoc(data, merged);
      saveNow();
      persist();
      if (changed) onRemoteChange([]);
    }
    const doc = toDoc(data);
    if (cur.base && canon(doc) === canon(cur.base)) return;
    const id = randomId(12);
    setSyncStatus('saving');
    cur.pending = { id, doc };
    saveNow();
    persist();
    try {
      const p = await call(cur, 'PUT', `${q()}&push=${id}`, JSON.stringify(doc));
      if (st !== cur) return;
      cur.base = doc;
      cur.v = p.v;
      delete cur.pending;
      persist();
      return;
    } catch (e) {
      if (st !== cur) return;
      if (!(e instanceof HttpError && e.status === 409)) throw e;
    }
  }
  throw new Error('conflict');
}

let running = false;
let again = false;
let timer = 0;
export function schedule(ms = 2000) {
  clearTimeout(timer);
  timer = window.setTimeout(syncNow, ms);
}

export async function syncNow(): Promise<void> {
  if (!st) return;
  if (running) { again = true; return; }
  running = true;
  clearTimeout(timer);
  const cur = st;
  if (!lastOk) setSyncStatus('connecting');
  try {
    // nhiều tab cùng mở: mỗi lúc chỉ một tab đồng bộ
    const locks = navigator.locks;
    const ran = locks
      ? await locks.request(KEY, { ifAvailable: true }, async (lock) => { if (lock) await round(cur); return !!lock; })
      : (await round(cur), true);
    if (st === cur) {
      if (ran) { lastOk = Date.now(); lastError = ''; } else schedule(5000);
      setSyncStatus('ok');
    }
  } catch (e) {
    if (st === cur) {
      const code = e instanceof HttpError ? e.status : 0;
      const net = e instanceof TypeError || (e as Error)?.name === 'AbortError';
      lastError = code === 401 ? 'Máy chủ không nhận mã đồng bộ của máy này.' : net ? 'Chưa kết nối được máy chủ.' : 'Lỗi đồng bộ: ' + ((e as Error)?.message ?? e);
      setSyncStatus(net ? 'offline' : 'error');
    }
  } finally {
    running = false;
    if (!st) setSyncStatus('off');
    else if (again || st !== cur) schedule(500);
    again = false;
  }
}

// ===== Bật / ghép máy / tắt =====
// Dán địa chỉ máy chủ (máy đầu tiên) hoặc mã đầy đủ "địa chỉ/mã" lấy từ máy đã bật
export async function connect(input: string): Promise<void> {
  const m = input.trim().toLowerCase().match(/^(https?:\/\/)?([a-z0-9.-]+(?::\d+)?)(?:\/([a-z0-9]*))?\/?$/);
  if (!m || !/[.:]/.test(m[2])) throw new Error('Địa chỉ hoặc mã chưa đúng.');
  const url = (m[1] ?? 'https://') + m[2];
  let code = m[3];
  try {
    if (code) await call({ url, code }, 'GET', '/data?v=0');
    else {
      // nhớ mã trước khi đăng ký: nếu mất phản hồi thì bấm lại vẫn dùng đúng mã đó
      code = localStorage.getItem(CLAIM_KEY) || randomId(26);
      localStorage.setItem(CLAIM_KEY, code);
      await call({ url, code }, 'POST', '/claim');
    }
  } catch (e) {
    const s = e instanceof HttpError ? e.status : 0;
    throw new Error(s === 409 ? 'Địa chỉ này đã bật đồng bộ ở máy khác. Hãy chép mã đầy đủ trong Cài đặt của máy đó.'
      : s === 401 ? 'Mã không đúng. Hãy chép lại mã từ máy đã bật đồng bộ.'
      : s ? 'Địa chỉ này không phải máy chủ đồng bộ Rubik.' : 'Không kết nối được. Kiểm tra mạng và địa chỉ.');
  }
  st = { url, code, dev: randomId(12), v: 0, base: null };
  persist();
  localStorage.removeItem(CLAIM_KEY);
  await syncNow();
}

export function disconnect() {
  st = null;
  lastOk = 0;
  lastError = '';
  localStorage.removeItem(KEY);
  setSyncStatus('off');
}

export function initCloud() {
  saveHooks.push(() => { if (st) schedule(); });
  document.addEventListener('visibilitychange', () => { if (st) syncNow(); }); // ẩn app: gửi nốt; mở lại: lấy bản mới
  window.addEventListener('online', () => syncNow());
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, POLL);
  // tab khác vừa lưu: dùng ngay bản đó, để hai tab không ghi đè nhau
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      const was = !!st;
      st = read();
      if (was !== !!st) setSyncStatus(st ? 'ok' : 'off');
    } else if (e.key === DATA_KEY && e.newValue && adoptStored(e.newValue)) onRemoteChange([]);
  });
  syncNow();
}
