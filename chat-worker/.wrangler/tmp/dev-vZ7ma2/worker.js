var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-8kDL73/strip-cf-connecting-ip-header.js
function stripCfConnectingIPHeader(input, init) {
  const request = new Request(input, init);
  request.headers.delete("CF-Connecting-IP");
  return request;
}
__name(stripCfConnectingIPHeader, "stripCfConnectingIPHeader");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    return Reflect.apply(target, thisArg, [
      stripCfConnectingIPHeader.apply(null, argArray)
    ]);
  }
});

// worker.js
import { DurableObject } from "cloudflare:workers";

// core.js
var MAX_TEXT = 200;
var MAX_NAME = 24;
var KEEP = 120;
var HIST = 60;
var MAX_CONN = 300;
var SOURCES = ["game", "city"];
function cleanName(v) {
  if (typeof v !== "string")
    return null;
  const s = v.normalize("NFKC").replace(/[^\p{L}\p{N} ._\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  return s.length >= 2 ? s : null;
}
__name(cleanName, "cleanName");
function cleanText(v) {
  if (typeof v !== "string")
    return null;
  const s = v.normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  return s.length ? s : null;
}
__name(cleanText, "cleanText");
function parseIn(raw) {
  if (typeof raw !== "string" || raw.length > 2048)
    return null;
  let m;
  try {
    m = JSON.parse(raw);
  } catch (e) {
    return null;
  }
  if (!m || m.t !== "msg")
    return null;
  const n = cleanName(m.n), x = cleanText(m.x);
  return n && x ? { n, x } : null;
}
__name(parseIn, "parseIn");
function rateCheck(r, now) {
  if (now - r.last < 1500)
    return "Pelan-pelan, tunggu sebentar.";
  if (now - r.win > 6e4) {
    r.win = now;
    r.n = 0;
  }
  if (r.n >= 8)
    return "Terlalu banyak pesan, tunggu satu menit.";
  r.last = now;
  r.n++;
  return "";
}
__name(rateCheck, "rateCheck");
var isRepeat = /* @__PURE__ */ __name((prev, x) => !!prev && prev.toLowerCase() === x.toLowerCase(), "isRepeat");

// worker.js
var ChatRoom = class extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rate = /* @__PURE__ */ new Map();
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS msg (id TEXT PRIMARY KEY, at INTEGER, n TEXT, x TEXT, s TEXT)");
    });
  }
  list(limit = HIST) {
    return this.ctx.storage.sql.exec("SELECT id, at, n, x, s FROM msg ORDER BY at DESC LIMIT ?", limit).toArray().reverse();
  }
  cast(m, except) {
    const s = JSON.stringify(m);
    for (const w of this.ctx.getWebSockets())
      if (w !== except) {
        try {
          w.send(s);
        } catch (e) {
        }
      }
  }
  online() {
    return this.ctx.getWebSockets().length;
  }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    if (p === "/hist")
      return Response.json({ list: this.list(), online: this.online() });
    if (p === "/admin/del") {
      const b = await req.json().catch(() => ({}));
      if (typeof b.id !== "string")
        return Response.json({ ok: false }, { status: 400 });
      this.ctx.storage.sql.exec("DELETE FROM msg WHERE id = ?", b.id);
      this.cast({ t: "del", id: b.id });
      return Response.json({ ok: true });
    }
    if (p === "/admin/clear") {
      this.ctx.storage.sql.exec("DELETE FROM msg");
      this.cast({ t: "clear" });
      return Response.json({ ok: true });
    }
    if (this.online() >= MAX_CONN)
      return new Response("penuh", { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const src = SOURCES.includes(url.searchParams.get("src")) ? url.searchParams.get("src") : "game";
    server.serializeAttachment({ src, last: 0, win: 0, n: 0, prev: "" });
    server.send(JSON.stringify({ t: "hist", list: this.list(), online: this.online() }));
    this.cast({ t: "on", online: this.online() }, server);
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, raw) {
    if (raw === "ping") {
      try {
        ws.send("pong");
      } catch (e) {
      }
      return;
    }
    const a = ws.deserializeAttachment() || { src: "game", last: 0, win: 0, n: 0, prev: "" };
    const m = parseIn(typeof raw === "string" ? raw : "");
    if (!m) {
      ws.send(JSON.stringify({ t: "err", e: "Pesan tidak valid." }));
      return;
    }
    if (isRepeat(a.prev, m.x)) {
      ws.send(JSON.stringify({ t: "err", e: "Pesan yang sama sudah terkirim." }));
      return;
    }
    const why = rateCheck(a, Date.now());
    if (why) {
      ws.serializeAttachment(a);
      ws.send(JSON.stringify({ t: "err", e: why }));
      return;
    }
    a.prev = m.x;
    ws.serializeAttachment(a);
    const msg = { id: crypto.randomUUID().replace(/-/g, "").slice(0, 16), at: Date.now(), n: m.n, x: m.x, s: a.src };
    this.ctx.storage.sql.exec("INSERT INTO msg (id, at, n, x, s) VALUES (?, ?, ?, ?, ?)", msg.id, msg.at, msg.n, msg.x, msg.s);
    this.ctx.storage.sql.exec("DELETE FROM msg WHERE id NOT IN (SELECT id FROM msg ORDER BY at DESC LIMIT ?)", KEEP);
    this.cast({ t: "msg", ...msg });
  }
  webSocketClose(ws) {
    try {
      ws.close(1e3);
    } catch (e) {
    }
    this.cast({ t: "on", online: this.online() - 1 }, ws);
  }
  webSocketError(ws) {
    this.cast({ t: "on", online: this.online() - 1 }, ws);
  }
};
__name(ChatRoom, "ChatRoom");
var worker_default = {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, room = /* @__PURE__ */ __name(() => env.CHAT.get(env.CHAT.idFromName("global")), "room");
    const ok = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean), origin = req.headers.get("Origin") || "";
    const cors = { "access-control-allow-origin": ok.includes(origin) ? origin : ok[0] || "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "authorization,content-type", "cache-control": "no-store", vary: "Origin" };
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors });
    if (p === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket")
        return new Response("butuh websocket", { status: 426 });
      return ok.includes(origin) ? room().fetch(req) : new Response("asal ditolak", { status: 403 });
    }
    if (p === "/hist") {
      const r = await room().fetch(new Request(url.origin + "/hist"));
      return new Response(r.body, { status: r.status, headers: { ...cors, "content-type": "application/json" } });
    }
    if (p.startsWith("/admin/")) {
      if (req.method !== "POST" || !env.ADMIN_KEY || req.headers.get("Authorization") !== "Bearer " + env.ADMIN_KEY)
        return new Response("{}", { status: 401, headers: cors });
      const r = await room().fetch(new Request(url.origin + p, { method: "POST", body: await req.text() }));
      return new Response(r.body, { status: r.status, headers: { ...cors, "content-type": "application/json" } });
    }
    return new Response("fvck chat", { headers: cors });
  }
};

// ../../../../tmp/claude-0/s/212654169495/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/claude-0/s/212654169495/scratchpad/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-8kDL73/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../../tmp/claude-0/s/212654169495/scratchpad/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-8kDL73/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof __Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
__name(__Facade_ScheduledController__, "__Facade_ScheduledController__");
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = (request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    };
    #dispatcher = (type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    };
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  ChatRoom,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
