/* fvck-city: server realtime FVCKTHERULES CITY (Cloudflare Worker + Durable Object, WebSocket hibernasi).
   Protokol = online.js (client city):
     client -> hello {name,gid,district,avatar} · move {x,z,district} · room {room} · chat {text} · report {user,text,id} · ping
     server -> welcome {id,room,online,history} · room_joined {room,online,history} · presence {action:'join'|'update'|'leave',player}
               player_move {player} · chat {message} · pong
   Satu Durable Object "kota" menampung semua distrik (room = distrik). Tidak menyentuh toko, pesanan, maupun dompet.
   Deploy: akun Cloudflare bolasepak, nama Worker "fvck-city", binding Durable Object CITY -> kelas CityRoom (SQLite). */
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://city.fucktherules.my.id', 'https://game.fucktherules.my.id', 'https://fucktherules.my.id', 'http://localhost:8000', 'http://127.0.0.1:8000'];
const MAX_ROOM = 150, HIST = 40;
export const cleanName = s => String(s || '').replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Warga';
export const cleanText = s => String(s || '').replace(/[<>\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, 280);
export const cleanRoom = s => (String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40)) || 'central';
const HEX = /^#[0-9a-f]{6}$/i;
export const cleanAvatar = a => { if (!a || typeof a !== 'object') return null; const o = {}; for (const k of ['shirt', 'skin', 'hair', 'pants']) if (HEX.test(a[k] || '')) o[k] = a[k].toLowerCase(); return Object.keys(o).length ? o : null; };
const num = (v, lim = 5000) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, Math.round(n * 100) / 100)) : 0; };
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
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (url.pathname === '/health') return new Response(JSON.stringify({ ok: true, service: 'fvck-city' }), { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Butuh WebSocket', { status: 426 });
      if (origin && !ORIGINS.includes(origin)) return new Response('Asal tidak diizinkan', { status: 403 });
      return env.CITY.get(env.CITY.idFromName('kota')).fetch(req);
    }
    return new Response('fvck-city', { status: 404 });
  }
};
