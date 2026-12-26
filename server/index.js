// Máy chủ đồng bộ cho một người dùng.
//   POST /claim           máy đầu tiên đăng ký mã; sau đó mọi mã khác bị từ chối
//   GET  /data?v=&dev=    { v, push, doc? }  (doc chỉ có khi khác phiên bản v)
//   PUT  /data?v=&dev=&push=   ghi nếu phiên bản hiện tại đúng là v, nếu không trả 409
// Mã gửi trong header Authorization; máy chủ chỉ lưu bản băm của mã.
import { DurableObject } from 'cloudflare:workers';

const MAX_BODY = 10_000_000;
const CHUNK = 500_000; // ký tự mỗi dòng, dưới giới hạn kích thước dòng của SQLite
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};
const json = (body, status = 200) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (pathname === '/')
      return new Response('Máy chủ đồng bộ Rubik Trainer đang chạy.\nChép địa chỉ trang này, mở app Rubik, vào Cài đặt, dán vào mục "Đồng bộ giữa các máy".\n',
        { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (pathname !== '/claim' && pathname !== '/data') return json({ error: 'not-found' }, 404);
    const code = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (code.length < 20 || code.length > 100) return json({ error: 'bad-code' }, 401);
    if (Number(req.headers.get('Content-Length')) > MAX_BODY) return json({ error: 'too-big' }, 413);
    return env.STORE.get(env.STORE.idFromName(env.SPACE)).fetch(req);
  },
};

export class SyncStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS doc (i INTEGER PRIMARY KEY, s TEXT)');
  }
  get(k) { return this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0]?.v ?? null; }
  set(k, v) { this.sql.exec('INSERT OR REPLACE INTO meta VALUES (?, ?)', k, String(v)); }

  async fetch(req) {
    const url = new URL(req.url);
    const hash = await sha256(req.headers.get('Authorization').replace(/^Bearer /, ''));
    // đọc hết body trước, để phần kiểm tra phiên bản + ghi bên dưới chạy liền một mạch
    const body = req.method === 'PUT' ? await req.text() : '';
    const owner = this.get('owner');

    if (url.pathname === '/claim') {
      if (req.method !== 'POST') return json({ error: 'method' }, 405);
      if (owner && owner !== hash) return json({ error: 'claimed' }, 409);
      if (!owner) this.set('owner', hash);
      return json({ ok: true });
    }

    if (owner !== hash) return json({ error: 'bad-code' }, 401);
    const v = Number(this.get('v') ?? 0);
    const dev = url.searchParams.get('dev') || '';
    const asked = Number(url.searchParams.get('v'));

    if (req.method === 'GET') {
      const push = this.get('push:' + dev);
      if (asked === v) return json({ v, push });
      const doc = this.sql.exec('SELECT s FROM doc ORDER BY i').toArray().map((r) => r.s).join('');
      return json(`{"v":${v},"push":${JSON.stringify(push)},"doc":${doc || 'null'}}`);
    }
    if (req.method === 'PUT') {
      if (body.length > MAX_BODY) return json({ error: 'too-big' }, 413);
      try { if (typeof JSON.parse(body)?.solves !== 'object') throw 0; } catch { return json({ error: 'bad-body' }, 400); }
      if (asked !== v) return json({ error: 'conflict', v }, 409);
      this.ctx.storage.transactionSync(() => {
        this.sql.exec('DELETE FROM doc');
        for (let i = 0; i * CHUNK < body.length; i++) this.sql.exec('INSERT INTO doc VALUES (?, ?)', i, body.slice(i * CHUNK, (i + 1) * CHUNK));
        this.set('v', v + 1);
        this.set('push:' + dev, url.searchParams.get('push') || '');
      });
      return json({ v: v + 1 });
    }
    return json({ error: 'method' }, 405);
  }
}
