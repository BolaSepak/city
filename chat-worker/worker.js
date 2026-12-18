// Worker "fvck-chat": chat bersama Game Store (game.fucktherules.my.id) dan FVCKTHERULES City (city.fucktherules.my.id).
// Satu ruang chat ("global") = satu Durable Object. Riwayat 120 pesan terakhir tersimpan di SQLite Durable Object.
//   GET  /ws?src=game|city        WebSocket. Server mengirim {t:'hist',list,online} lalu {t:'msg',...} / {t:'on',online} / {t:'err',e} / {t:'del',id}
//                                  Klien mengirim {t:'msg', n:nama, x:teks}
//   GET  /hist                    60 pesan terakhir (JSON) - cadangan bila WebSocket diblokir jaringan
//   POST /admin/del {id}          hapus satu pesan   (Authorization: Bearer ADMIN_KEY)
//   POST /admin/clear             kosongkan riwayat  (Authorization: Bearer ADMIN_KEY)
import { DurableObject } from 'cloudflare:workers';
import { parseIn, rateCheck, isRepeat, SOURCES, KEEP, HIST, MAX_CONN } from './core.js';

export class ChatRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.rate = new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS msg (id TEXT PRIMARY KEY, at INTEGER, n TEXT, x TEXT, s TEXT)');
    });
  }
  list(limit = HIST) { return this.ctx.storage.sql.exec('SELECT id, at, n, x, s FROM msg ORDER BY at DESC LIMIT ?', limit).toArray().reverse(); }
  cast(m, except) { const s = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w !== except) { try { w.send(s); } catch (e) { } } }
  online() { return this.ctx.getWebSockets().length; }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    if (p === '/hist') return Response.json({ list: this.list(), online: this.online() });
    if (p === '/admin/del') { const b = await req.json().catch(() => ({})); if (typeof b.id !== 'string') return Response.json({ ok: false }, { status: 400 });
      this.ctx.storage.sql.exec('DELETE FROM msg WHERE id = ?', b.id); this.cast({ t: 'del', id: b.id }); return Response.json({ ok: true }); }
    if (p === '/admin/clear') { this.ctx.storage.sql.exec('DELETE FROM msg'); this.cast({ t: 'clear' }); return Response.json({ ok: true }); }
    if (this.online() >= MAX_CONN) return new Response('penuh', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);                          // hibernasi: koneksi diam tidak memakan jatah
    const src = SOURCES.includes(url.searchParams.get('src')) ? url.searchParams.get('src') : 'game';
    server.serializeAttachment({ src, last: 0, win: 0, n: 0, prev: '' });
    server.send(JSON.stringify({ t: 'hist', list: this.list(), online: this.online() }));
    this.cast({ t: 'on', online: this.online() }, server);
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, raw) {
    if (raw === 'ping') { try { ws.send('pong'); } catch (e) { } return; }
    const a = ws.deserializeAttachment() || { src: 'game', last: 0, win: 0, n: 0, prev: '' };
    const m = parseIn(typeof raw === 'string' ? raw : '');
    if (!m) { ws.send(JSON.stringify({ t: 'err', e: 'Pesan tidak valid.' })); return; }
    if (isRepeat(a.prev, m.x)) { ws.send(JSON.stringify({ t: 'err', e: 'Pesan yang sama sudah terkirim.' })); return; }
    const why = rateCheck(a, Date.now()); if (why) { ws.serializeAttachment(a); ws.send(JSON.stringify({ t: 'err', e: why })); return; }
    a.prev = m.x; ws.serializeAttachment(a);
    const msg = { id: crypto.randomUUID().replace(/-/g, '').slice(0, 16), at: Date.now(), n: m.n, x: m.x, s: a.src };
    this.ctx.storage.sql.exec('INSERT INTO msg (id, at, n, x, s) VALUES (?, ?, ?, ?, ?)', msg.id, msg.at, msg.n, msg.x, msg.s);
    this.ctx.storage.sql.exec('DELETE FROM msg WHERE id NOT IN (SELECT id FROM msg ORDER BY at DESC LIMIT ?)', KEEP);
    this.cast({ t: 'msg', ...msg });                            // termasuk pengirim (konfirmasi terkirim)
  }
  webSocketClose(ws) { try { ws.close(1000); } catch (e) { } this.cast({ t: 'on', online: this.online() - 1 }, ws); }
  webSocketError(ws) { this.cast({ t: 'on', online: this.online() - 1 }, ws); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, room = () => env.CHAT.get(env.CHAT.idFromName('global'));
    const ok = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean), origin = req.headers.get('Origin') || '';
    const cors = { 'access-control-allow-origin': ok.includes(origin) ? origin : ok[0] || '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'authorization,content-type', 'cache-control': 'no-store', vary: 'Origin' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (p === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('butuh websocket', { status: 426 });
      return ok.includes(origin) ? room().fetch(req) : new Response('asal ditolak', { status: 403 });
    }
    if (p === '/hist') { const r = await room().fetch(new Request(url.origin + '/hist')); return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': 'application/json' } }); }
    if (p.startsWith('/admin/')) {
      if (req.method !== 'POST' || !env.ADMIN_KEY || req.headers.get('Authorization') !== 'Bearer ' + env.ADMIN_KEY) return new Response('{}', { status: 401, headers: cors });
      const r = await room().fetch(new Request(url.origin + p, { method: 'POST', body: await req.text() }));
      return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': 'application/json' } });
    }
    return new Response('fvck chat', { headers: cors });
  }
};
