// The window.claude runtime API for one user: db, sample, assets and image blobs.
// Used by the local prototype (one process for everything) and by each per-user container.
// ctx (optional, per request): { profile, secret, body (already read) } from the platform gateway; without it the broker reads the store.
import { send, fail, readBody, readJson, SECURITY_HEADERS } from "./http.js";
import { BrokerError } from "./broker/common.js";

export function createAppApi({ store, assets, broker }) {
  async function handle(req, res, url, user, ctx = {}) {
    const p = url.pathname, m = req.method, q = url.searchParams;
    const bm = /^\/_blob\/([\w-]+)$/.exec(p);
    if (bm && m === "GET") {
      const a = await assets.read(user, bm[1]);
      if (!a) return fail(res, 404, "not_found");
      return send(res, 200, a.bytes, { "content-type": a.contentType, "cache-control": "private, max-age=3600", "content-security-policy": "default-src 'none'; sandbox" });
    }
    if (p === "/api/db/doc") {
      const dp = q.get("path");
      if (m === "GET") { const d = store.get(user, dp); return send(res, 200, { exists: d.exists, data: d.data ?? null }); }
      if (m === "PUT") { const v = await readJson(req, 2_000_000); return send(res, 200, store.set(user, dp, v)); }
      if (m === "PATCH") { const v = await readJson(req, 2_000_000); return send(res, 200, store.update(user, dp, v)); }
      if (m === "DELETE") { store.delete(user, dp); return send(res, 200, { ok: true }); }
    }
    if (p === "/api/db/acquire" && m === "POST") return send(res, 200, store.acquire(user, q.get("path"), (await readJson(req, 10_000)) ?? {}));
    if (p === "/api/db/collection" && m === "GET") return send(res, 200, { docs: store.list(user, q.get("path")) });
    if (p === "/api/db/events" && m === "GET") {
      res.writeHead(200, { ...SECURITY_HEADERS, "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store", connection: "keep-alive" });
      res.write(": ok\n\n");
      const on = (ev) => { if (ev.user === user) res.write(`data: ${JSON.stringify({ coll: ev.coll })}\n\n`); };
      store.events.on("change", on);
      const beat = setInterval(() => res.write(": beat\n\n"), 25000);
      req.on("close", () => { clearInterval(beat); store.events.off("change", on); });
      return;
    }
    if (p === "/api/sample/limits" && m === "GET") return send(res, 200, broker.limits(user, ctx.profile));
    if (p === "/api/sample" && m === "POST") {
      const body = ctx.body !== undefined ? ctx.body : await readJson(req, 110 * 1024 * 1024);
      const ac = new AbortController();
      res.on("close", () => { if (!res.writableEnded) ac.abort(); });
      res.writeHead(200, { ...SECURITY_HEADERS, "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
      try {
        let streamed = "";
        const r = await broker.sample(user, { prompt: body?.prompt, modelTier: body?.modelTier, images: Array.isArray(body?.images) ? body.images.slice(0, 8) : [] },
          { signal: ac.signal, onDelta: (d) => { streamed += d; res.write(JSON.stringify({ d }) + "\n"); }, profile: ctx.profile, secret: ctx.secret });
        // Adapters stream everything they return; if one did not, the final text still reaches the app.
        const text = typeof r.text === "string" ? r.text : streamed;
        res.end(JSON.stringify({ done: true, truncated: !!r.truncated, ...(text !== streamed ? { text } : {}) }) + "\n");
      } catch (e) {
        const code = e instanceof BrokerError ? e.code : "failed";
        res.end(JSON.stringify({ error: { code, message: e instanceof BrokerError ? e.message : "", ...(e?.notice ? { notice: e.notice } : {}) } }) + "\n");
      }
      return;
    }
    if (p === "/api/assets" && m === "POST") return send(res, 200, await assets.upload(user, await readBody(req, 21 * 1024 * 1024)));
    if (p === "/api/assets" && m === "GET") return send(res, 200, await assets.list(user));
    const am = /^\/api\/assets\/([\w-]+)$/.exec(p);
    if (am && m === "DELETE") { await assets.delete(user, am[1]); return send(res, 200, { ok: true }); }
    return fail(res, 404, "not_found");
  }
  return { handle };
}
