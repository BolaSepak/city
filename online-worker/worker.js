/* fvck-city: server realtime GLORIAM CITY (Cloudflare Worker + Durable Object, WebSocket hibernasi).
   Protokol = online.js (client city):
     client -> hello {name,gid,district,avatar} · move {x,z,district} · room {room} · chat {text} · report {user,text,id} · ping
     server -> welcome {id,room,online,history} · room_joined {room,online,history} · presence {action:'join'|'update'|'leave',player}
               player_move {player} · chat {message} · pong
   Satu Durable Object "kota" menampung semua distrik (room = distrik). Tidak menyentuh toko, pesanan, maupun dompet.
   v3: DJ SET area VIP game -> GET /dj (antrean), POST /dj/add (khusus pembeli: token Firebase + pesanan dp/lunas), POST /dj/dur, POST /dj/skip.
       Tiap lagu diputar SEKALI lalu hilang dari antrean; saat antrean kosong, area VIP kembali mengikuti musik biasa.
   Deploy: akun Cloudflare bolasepak, nama Worker "fvck-city", binding Durable Object CITY -> kelas CityRoom (SQLite). */
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://city.fucktherules.my.id', 'https://game.fucktherules.my.id', 'https://fucktherules.my.id', 'https://city.gloriam.id', 'https://game.gloriam.id', 'https://gloriam.id', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const MAX_ROOM = 150, HIST = 40;
export const cleanName = s => String(s || '').replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Warga';
export const cleanText = s => String(s || '').replace(/[<>\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, 280);
export const cleanRoom = s => (String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40)) || 'central';
const HEX = /^#[0-9a-f]{6}$/i;
export const cleanAvatar = a => { if (!a || typeof a !== 'object') return null; const o = {}; for (const k of ['shirt', 'skin', 'hair', 'pants']) if (HEX.test(a[k] || '')) o[k] = a[k].toLowerCase(); return Object.keys(o).length ? o : null; };
const num = (v, lim = 5000) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, Math.round(n * 100) / 100)) : 0; };
const YT_ID = /^[A-Za-z0-9_-]{11}$/, DJ_MAXQ = 30, DJ_PER = 3, DJ_MAXDUR = 900, DJ_FALLBACK = 600;
export const ytId = s => { s = String(s || '').trim(); if (YT_ID.test(s)) return s;
  const m = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([A-Za-z0-9_-]{11})/.exec(s); return m ? m[1] : ''; };
const rid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');

export class CityRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.hist = new Map(); this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}')); }
  meta(ws) { try { return ws.deserializeAttachment() || null; } catch { return null; } }
  save(ws, m) { try { ws.serializeAttachment(m); } catch { } }
  pub(m) { return { id: m.id, name: m.name, x: m.x, z: m.z, district: m.district, avatar: m.avatar || null }; }
  socks(room, all = false) { return this.ctx.getWebSockets().filter(w => { const m = this.meta(w); return m && (all || m.hi) && m.room === room; }); }
  online(room) { return this.socks(room).map(w => this.pub(this.meta(w))); }
  cast(room, o, except) { const raw = JSON.stringify(o); for (const w of this.socks(room, true)) if (w !== except) { try { w.send(raw); } catch { } } }   // juga ke soket yang belum 'hello' (baru tersambung)
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch { } }
  async history(room) { if (!this.hist.has(room)) this.hist.set(room, (await this.ctx.storage.get('h:' + room)) || []); return this.hist.get(room); }

  async fetch(req) {
    if (this.ctx.getWebSockets().length > MAX_ROOM * 4) return new Response('Kota penuh', { status: 503 });
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const m = { id: rid(), name: 'Warga', room: 'central', x: 0, z: 0, district: 'Central City', avatar: null, hi: false, mv: 0, ch: [] };
    this.save(server, m);
    this.send(server, { type: 'welcome', id: m.id, room: m.room, online: this.online(m.room), history: await this.history(m.room) });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 8000) return;
    let d; try { d = JSON.parse(data); } catch { return; }
    const m = this.meta(ws); if (!m || !d || typeof d.type !== 'string') return;
    const now = Date.now();
    if (d.type === 'hello') {
      const first = !m.hi; m.name = cleanName(d.name); m.district = cleanText(d.district).slice(0, 40) || m.district; m.avatar = cleanAvatar(d.avatar) || m.avatar;
      if (first && this.socks(m.room).length >= MAX_ROOM) { this.send(ws, { type: 'chat', message: { id: 'full', user: 'KOTA', text: 'Distrik ini sedang penuh, coba distrik lain.', at: now } }); return; }
      m.hi = true; this.save(ws, m); this.cast(m.room, { type: 'presence', action: first ? 'join' : 'update', player: this.pub(m) }, ws); return;
    }
    if (!m.hi) return;
    if (d.type === 'move') {
      if (now - m.mv < 90) return; m.mv = now; m.x = num(d.x); m.z = num(d.z); if (d.district) m.district = cleanText(d.district).slice(0, 40) || m.district;
      this.save(ws, m); this.cast(m.room, { type: 'player_move', player: this.pub(m) }, ws); return;
    }
    if (d.type === 'room') {
      const next = cleanRoom(d.room); if (next === m.room) return;
      this.cast(m.room, { type: 'presence', action: 'leave', player: this.pub(m) }, ws);
      m.room = next; this.save(ws, m);
      this.send(ws, { type: 'room_joined', room: next, online: this.online(next).filter(p => p.id !== m.id), history: await this.history(next) });
      this.cast(next, { type: 'presence', action: 'join', player: this.pub(m) }, ws); return;
    }
    if (d.type === 'chat') {
      const text = cleanText(d.text); if (!text) return;
      m.ch = (m.ch || []).filter(t => now - t < 10000); if (m.ch.length >= 5) return; m.ch.push(now); this.save(ws, m);
      const message = { id: rid(), user: m.name, text, at: now }, h = await this.history(m.room);
      h.push(message); while (h.length > HIST) h.shift(); this.ctx.storage.put('h:' + m.room, h);
      this.cast(m.room, { type: 'chat', message }); return;
    }
    if (d.type === 'stroke') {                                       // v2: goresan grafiti live (diteruskan apa adanya ke distrik yang sama, maks ~12/dtk)
      if (now - (m.sk || 0) < 80) return; m.sk = now; this.save(ws, m);
      const k = Number(d.k); if (!Number.isFinite(k)) return;
      if (d.del) { this.cast(m.room, { type: 'stroke', from: m.id, k, del: 1, keep: d.keep ? 1 : 0 }, ws); return; }
      const w = String(d.w || '').slice(0, 64), st = d.st && typeof d.st === 'object' ? d.st : null, pts = Array.isArray(d.pts) ? d.pts.slice(0, 120) : null;
      if (!w || !pts || !pts.every(p => Array.isArray(p) && p.length <= 6 && p.every(Number.isFinite))) return;
      const o = {}; if (st) for (const [kk, v] of Object.entries(st).slice(0, 12)) if (typeof v === 'number' || (typeof v === 'string' && v.length <= 24)) o[kk] = v;
      this.cast(m.room, { type: 'stroke', from: m.id, k, w, st: st ? o : null, pts }, ws); return;
    }
    if (d.type === 'report') {
      const list = (await this.ctx.storage.get('reports')) || []; list.push({ by: m.id, user: cleanName(d.user), text: cleanText(d.text), id: String(d.id || '').slice(0, 20), room: m.room, at: now });
      while (list.length > 200) list.shift(); await this.ctx.storage.put('reports', list); return;
    }
    if (d.type === 'ping') this.send(ws, { type: 'pong' });
  }
  bye(ws) { const m = this.meta(ws); if (m && m.hi) this.cast(m.room, { type: 'presence', action: 'leave', player: this.pub(m) }, ws); }
  async webSocketClose(ws, code) { this.bye(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch { } }
  async webSocketError(ws) { this.bye(ws); }

  /* ---------- DJ SET (RPC dari Worker; satu objek bernama "dj") ---------- */
  async djLoad() { if (!this.dj) this.dj = (await this.ctx.storage.get('dj')) || { cur: null, q: [] }; return this.dj; }
  djTick(d, now) {                                                  // lagu habis -> lanjut ke antrean berikutnya (diputar sekali saja)
    let ch = false;
    while (d.cur && now > d.cur.at + ((d.cur.dur || DJ_FALLBACK) * 1000) + 2500) { const end = d.cur.at + (d.cur.dur || DJ_FALLBACK) * 1000 + 2500; d.cur = null; ch = true; this.djStart(d, end); }
    if (!d.cur && d.q.length) { this.djStart(d, now); ch = true; }
    return ch; }
  djStart(d, at) { const n = d.q.shift(); if (n) d.cur = { ...n, at: Math.max(at, Date.now() - 1000) }; }
  async djSave(d) { await this.ctx.storage.put('dj', d); }
  pubDJ(d, now) { return { now, cur: d.cur ? { id: d.cur.id, v: d.cur.v, title: d.cur.title, by: d.cur.by, at: d.cur.at, dur: d.cur.dur || 0 } : null, q: d.q.map(x => ({ id: x.id, v: x.v, title: x.title, by: x.by })) }; }
  async djState() { const d = await this.djLoad(), now = Date.now(); if (this.djTick(d, now)) await this.djSave(d); return this.pubDJ(d, now); }
  async djAdd(uid, by, v, title) {
    const d = await this.djLoad(), now = Date.now(); this.djTick(d, now);
    if (d.q.length >= DJ_MAXQ) return { error: 'Antrean DJ penuh, tunggu beberapa lagu dulu ya.' };
    const mine = d.q.filter(x => x.uid === uid).length + (d.cur && d.cur.uid === uid ? 1 : 0);
    if (mine >= DJ_PER) return { error: `Maksimal ${DJ_PER} lagu per pembeli di antrean.` };
    if ((d.cur && d.cur.v === v) || d.q.some(x => x.v === v)) return { error: 'Lagu itu sudah ada di antrean.' };
    d.q.push({ id: rid(), v, title, by, uid }); this.djTick(d, now); await this.djSave(d); return { ok: true, state: this.pubDJ(d, now) }; }
  async djDur(id, dur) { const d = await this.djLoad(); dur = Math.round(Number(dur)); if (!d.cur || d.cur.id !== id || d.cur.dur || !(dur >= 10)) return this.pubDJ(d, Date.now());
    d.cur.dur = Math.min(DJ_MAXDUR, dur); this.djTick(d, Date.now()); await this.djSave(d); return this.pubDJ(d, Date.now()); }
  async djSkip(id) { const d = await this.djLoad(), now = Date.now();                  // video tak bisa diputar (dilarang embed / dihapus): hanya di 30 dtk pertama
    if (d.cur && d.cur.id === id && now - d.cur.at < 30000) { d.cur = null; this.djTick(d, now); await this.djSave(d); } return this.pubDJ(d, now); }
}

async function buyer(req, env) {                                    // token Firebase -> akun -> pesanan dp/lunas (dibaca sebagai pengguna itu sendiri)
  const m = /^Bearer (.+)$/.exec(req.headers.get('Authorization') || ''); if (!m) return null;
  try {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_API_KEY || FB_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: m[1] }) });
    if (!r.ok) return null;
    const u = ((await r.json()).users || [])[0]; if (!u || !u.localId) return null;
    const hit = BUYERS.get(u.localId); if (hit && hit > Date.now()) return u;
    const url = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT || 'fvcktherules-store'}/databases/(default)/documents:runQuery`;
    const q = (field, v) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + m[1] },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'orders' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: v } } }, limit: 100 } }) })
      .then(x => x.ok ? x.json() : []).catch(() => []);
    const lists = await Promise.all([q('customerUid', u.localId), ...(u.email && u.emailVerified ? [q('email', u.email)] : [])]);
    const paid = lists.flat().some(x => x && x.document && x.document.fields && /^(dp|lunas)$/i.test((x.document.fields.status || {}).stringValue || ''));
    if (!paid) return null; if (BUYERS.size > 500) BUYERS.clear(); BUYERS.set(u.localId, Date.now() + 10 * 60e3); return u;
  } catch { return null; }
}
const FB_KEY = 'AIzaSyCVL_C4opQiKC6fNG_Rw4l-519rQZICH58', BUYERS = new Map();

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[1], vary: 'Origin', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type,authorization', 'access-control-max-age': '86400' };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors } });
    if (url.pathname.startsWith('/dj')) {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (origin && !ORIGINS.includes(origin)) return json({ error: 'Asal tidak diizinkan' }, 403);
      const dj = env.CITY.get(env.CITY.idFromName('dj'));
      if (req.method === 'GET' && url.pathname === '/dj') return json(await dj.djState());
      if (req.method !== 'POST') return json({ error: 'Tidak dikenal' }, 404);
      let b = {}; try { b = await req.json(); } catch { }
      if (url.pathname === '/dj/dur') return json(await dj.djDur(String(b.id || ''), b.dur));
      if (url.pathname === '/dj/skip') return json(await dj.djSkip(String(b.id || '')));
      if (url.pathname === '/dj/add') {
        const v = ytId(b.url); if (!v) return json({ error: 'Link YouTube tidak valid.' }, 400);
        const u = await buyer(req, env); if (!u) return json({ error: 'Area interaksi khusus pembeli. Login menggunakan email yang dipakai saat membeli.' }, 403);
        let title = '';
        try { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`); if (!r.ok) return json({ error: 'Video tidak ditemukan atau pemiliknya melarang diputar di luar YouTube.' }, 400); title = cleanText((await r.json()).title).slice(0, 90); } catch { }
        const r = await dj.djAdd(u.localId, cleanName(b.name || u.displayName || 'Pembeli'), v, title || 'Lagu YouTube');
        return json(r, r.error ? 409 : 201);
      }
      return json({ error: 'Tidak dikenal' }, 404);
    }
    if (url.pathname === '/health') return new Response(JSON.stringify({ ok: true, service: 'fvck-city' }), { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Butuh WebSocket', { status: 426 });
      if (origin && !ORIGINS.includes(origin)) return new Response('Asal tidak diizinkan', { status: 403 });
      return env.CITY.get(env.CITY.idFromName('kota')).fetch(req);
    }
    return new Response('fvck-city', { status: 404 });
  }
};
