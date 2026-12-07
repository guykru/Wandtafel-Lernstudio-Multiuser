// Gateway (WT_MODE=gateway): the only entry point of the platform. It signs users in with Entra ID, runs the portal,
// starts one isolated container per user and forwards that user's app requests to it.
//   portal.<domain>  sign-in, AI provider and models (credentials go to Key Vault), launch
//   app.<domain>     Wandtafel's files (served here), /api/session and /api/tts (answered here), everything else
//                    proxied to the user's container with the per-user token, profile and, for AI calls, credential.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { send, fail, sendError, readJson, cookies, cookie } from "../http.js";
import { TIERS, PROVIDERS, foundryEndpoint } from "../broker/index.js";
import { TYPES, createStatic } from "../static.js";
import { HEADER_TOKEN, HEADER_PROFILE, HEADER_CREDENTIAL, encodeHeader } from "../user-server.js";

const token = () => randomBytes(32).toString("base64url");
const MODEL_ID = /^[\w.:@/+-]{1,200}$/;
const PROXIED = /^\/(api\/(db\/(doc|acquire|collection|events)|sample(\/limits)?|assets(\/[\w-]+)?)|_blob\/[\w-]+)$/;
const DROP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host", "cookie", "origin", "referer"]);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const PAGE_CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const page = (title, body, script = "", head = "") => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head}<title>${esc(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1f2a22;color:#f1efe8;font:16px/1.5 system-ui,"Segoe UI",sans-serif}main{max-width:520px;padding:32px;text-align:center}h1{font-size:22px}a{color:#e9c46a}.dot{display:inline-block;width:10px;height:10px;margin:0 3px;border-radius:50%;background:#e9c46a;animation:b 1.2s infinite}.dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}@keyframes b{0%,80%,100%{opacity:.2}40%{opacity:1}}</style>
${script ? `<script src="${script}" defer></script>` : ""}</head><body><main>${body}</main></body></html>`;

export function createGateway({ portalHost, appHost, scheme = "https", appDir, publicDir, oidc, users, provisioner, broker, speech, now = () => Date.now(), sessionHours = 12, allowHost, podPort = 8080, log = () => {} }) {
  const portalOrigin = `${scheme}://${portalHost}`, appOrigin = `${scheme}://${appHost}`;
  const secure = scheme === "https";
  const portalSessions = new Map(), appSessions = new Map(), tickets = new Map(), lastModels = new Map();
  const ready = new Map(); // user id -> { ip, until }: a container known to be ready (short cache)
  const serveStatic = createStatic({ appDir, publicDir, portalOrigin });
  const maxAge = sessionHours * 3600;

  const hostOk = (req, host) => String(req.headers.host ?? "").toLowerCase() === host;
  const csrfOk = (req, origin) => {
    if (req.method === "GET" || req.method === "HEAD") return !["cross-site", "same-site"].includes(String(req.headers["sec-fetch-site"] ?? ""));
    if (req.headers["x-wt"] !== "1") return false;
    const o = req.headers.origin;
    return !o || o === origin;
  };
  const sessionOf = (map, req, name) => {
    const sid = cookies(req)[name], s = sid && map.get(sid);
    if (!s) return null;
    if (s.until < now()) { map.delete(sid); return null; }
    return s;
  };
  const open = (map, userId) => { const sid = token(); map.set(sid, { userId, until: now() + maxAge * 1000 }); return sid; };
  const userOf = async (map, req, name) => { const s = sessionOf(map, req, name); return s ? users.get(s.userId) : null; };

  // ---------------- portal ----------------
  async function state(u) {
    const connected = {};
    for (const p of PROVIDERS) connected[p] = !!(await users.getCredential(u.id, p).catch(() => null));
    return { user: u.email || u.name || "", userName: u.name ?? "", provider: u.provider ?? null, models: u.models ?? {}, foundry: u.foundry ?? null, connected,
      available: lastModels.get(u.id) ?? null, githubDevice: false, app: appOrigin, speech: { enabled: speech.enabled() }, signOut: "/auth/logout" };
  }

  async function portalApi(req, res, url, u) {
    const p = url.pathname, m = req.method;
    if (p === "/api/portal/state" && m === "GET") return send(res, 200, await state(u));
    if (p === "/api/portal/connect" && m === "POST") {
      const b = (await readJson(req, 20_000)) ?? {};
      if (!PROVIDERS.includes(b.provider)) return fail(res, 400, "invalid_argument", "unknown provider");
      const fresh = typeof b.secret === "string" && b.secret.trim() ? b.secret.trim() : null;
      if (b.provider === "github" && fresh && !/^(gho_|ghu_|github_pat_)[A-Za-z0-9_]{20,}$/.test(fresh)) return fail(res, 400, "invalid_argument", "Use a fine-grained token (github_pat_…).");
      let foundry;
      if (b.provider === "foundry") { const src = b.foundry ?? u.foundry ?? {}; foundry = { endpoint: foundryEndpoint(src.endpoint, { allowHost }), flavor: src.flavor === "anthropic" ? "anthropic" : "openai", images: src.images !== false }; }
      const secret = fresh ?? await users.getCredential(u.id, b.provider);
      if (!secret) return fail(res, 400, "invalid_argument", "Enter a key or token first.");
      let models = [];
      try { models = await broker.listModels(u.id, b.provider, { secret, foundry, profile: u }); }
      catch (e) { if (!(b.provider === "foundry" && e?.status === 404)) throw e; }
      if (fresh) await users.setCredential(u.id, b.provider, fresh);
      const vision = Object.fromEntries(models.filter((x) => x.vision !== null && x.vision !== undefined).map((x) => [x.id, !!x.vision]));
      const same = u.provider === b.provider;
      const next = await users.save({ ...u, provider: b.provider, ...(foundry ? { foundry } : {}), vision: { ...(same ? u.vision : {}), ...vision }, models: same ? u.models ?? {} : {} });
      lastModels.set(u.id, models.map(({ id, name, vision: v }) => ({ id, name, vision: v })));
      log(`user ${u.id} connected ${b.provider}`);
      return send(res, 200, await state(next));
    }
    if (p === "/api/portal/profile" && m === "PUT") {
      const b = (await readJson(req, 20_000)) ?? {};
      if (!u.provider) return fail(res, 400, "invalid_argument", "Connect a provider first.");
      const models = {};
      for (const t of TIERS) { const v = String(b.models?.[t] ?? "").trim(); if (v && !MODEL_ID.test(v)) return fail(res, 400, "invalid_argument", `invalid model for ${t}`); if (v) models[t] = v; }
      if (!models.default) return fail(res, 400, "invalid_argument", "Choose at least the default model.");
      const vision = { ...(u.vision ?? {}) };
      if (u.provider === "foundry") for (const v of Object.values(models)) vision[v] ??= u.foundry?.images !== false;
      return send(res, 200, await state(await users.save({ ...u, models, vision })));
    }
    if (p === "/api/portal/disconnect" && m === "POST") {
      const b = (await readJson(req, 2_000)) ?? {};
      if (!PROVIDERS.includes(b.provider)) return fail(res, 400, "invalid_argument", "unknown provider");
      await users.deleteCredential(u.id, b.provider);
      lastModels.delete(u.id);
      return send(res, 200, await state(u.provider === b.provider ? await users.save({ ...u, provider: null, models: {} }) : u));
    }
    if (p === "/api/portal/launch" && m === "POST") {
      if (!u.provider || !u.models?.default) return fail(res, 400, "invalid_argument", "Connect a provider and choose models first.");
      await provisioner.ensure(u.id, u.podToken); // starts the container while the browser switches to the app
      const t = token();
      tickets.set(t, { userId: u.id, until: now() + 60_000 });
      return send(res, 200, { url: `${appOrigin}/__launch?ticket=${t}` });
    }
    if (p === "/api/portal/account" && m === "DELETE") {
      await provisioner.remove(u.id);
      for (const pr of PROVIDERS) await users.deleteCredential(u.id, pr).catch(() => {});
      await speech.deleteUser(u.id);
      await users.remove(u.id);
      for (const map of [portalSessions, appSessions]) for (const [k, s] of map) if (s.userId === u.id) map.delete(k);
      ready.delete(u.id); lastModels.delete(u.id);
      log(`user ${u.id} deleted`);
      return send(res, 200, { deleted: true }, { "set-cookie": cookie("wt_portal", "", { maxAge: 0, secure }) });
    }
    return fail(res, 404, "not_found");
  }

  async function portal(req, res, url) {
    const p = url.pathname;
    if (p === "/auth/login" && req.method === "GET") {
      const s = oidc.start({ returnTo: url.searchParams.get("returnTo") ?? "/" });
      return send(res, 302, "", { location: s.url, "set-cookie": cookie("wt_auth", s.state, { maxAge: 600, secure, sameSite: "Lax", path: "/auth" }) });
    }
    if (p === "/auth/callback" && req.method === "GET") {
      try {
        const claims = await oidc.finish(Object.fromEntries(url.searchParams), cookies(req).wt_auth);
        const u = await users.fromLogin(claims);
        log(`user ${u.id} signed in`);
        // Entra sends the browser here cross-site, and browsers withhold SameSite=Strict cookies for the rest of that
        // redirect chain, so a redirect would land on the portal without the new session. This page continues as a
        // navigation of its own, started by the portal (same-site), which carries the cookie.
        const to = esc(claims.returnTo);
        return send(res, 200, page("Anmeldung", `<p>Angemeldet. <a href="${to}">Weiter zur Wandtafel</a></p>`, "", `<meta http-equiv="refresh" content="0;url=${to}">`), {
          "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP,
          "set-cookie": [cookie("wt_portal", open(portalSessions, u.id), { maxAge, secure }), cookie("wt_auth", "", { maxAge: 0, secure, sameSite: "Lax", path: "/auth" })],
        });
      } catch (e) {
        return send(res, 401, page("Anmeldung", `<h1>Die Anmeldung hat nicht geklappt</h1><p>${esc(e?.message)}</p><p><a href="/auth/login">Nochmals anmelden</a></p>`), { "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP });
      }
    }
    if (p === "/auth/logout" && req.method === "GET") {
      const s = sessionOf(portalSessions, req, "wt_portal");
      if (s) for (const map of [portalSessions, appSessions]) for (const [k, v] of map) if (v.userId === s.userId) map.delete(k);
      return send(res, 302, "", { location: oidc.logoutUrl(`${portalOrigin}/`), "set-cookie": cookie("wt_portal", "", { maxAge: 0, secure }) });
    }
    if (!p.startsWith("/api/")) {
      const files = { "/": ["portal.html", TYPES[".html"]], "/portal.js": ["portal.js", TYPES[".js"]], "/portal.css": ["portal.css", TYPES[".css"]] };
      const f = files[p];
      if (!f || req.method !== "GET") return fail(res, 404, "not_found");
      if (p === "/" && !sessionOf(portalSessions, req, "wt_portal")) return send(res, 302, "", { location: "/auth/login" });
      const headers = { "content-type": f[1] };
      if (p === "/") headers["content-security-policy"] = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
      return send(res, 200, await readFile(path.join(publicDir, f[0])), headers);
    }
    if (!csrfOk(req, portalOrigin)) return fail(res, 403, "forbidden", "cross-site request");
    const u = await userOf(portalSessions, req, "wt_portal");
    if (!u) return send(res, 401, { error: { code: "unauthenticated", message: "Please sign in.", login: "/auth/login" } });
    return portalApi(req, res, url, u);
  }

  // ---------------- app ----------------
  const starting = (res) => send(res, 503, { error: { code: "starting", message: "Deine Wandtafel startet …" } }, { "retry-after": "2" });

  async function proxy(req, res, url, u) {
    const events = url.pathname === "/api/db/events";
    let ip = ready.get(u.id)?.until > now() ? ready.get(u.id).ip : null;
    if (!ip) {
      // A live-update connection never wakes a stopped container; the app reconnects after its next request.
      const s = events ? await provisioner.state(u.id) : await provisioner.ensure(u.id, u.podToken);
      if (s.phase !== "ready") return starting(res);
      ip = s.ip;
      ready.set(u.id, { ip, until: now() + 15000 });
    }
    if (!events) provisioner.touch(u.id);
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!DROP.has(k) && !k.startsWith("x-wt") && !k.startsWith("sec-")) headers[k] = v;
    headers[HEADER_TOKEN] = u.podToken;
    if (url.pathname.startsWith("/api/sample")) {
      headers[HEADER_PROFILE] = encodeHeader({ provider: u.provider ?? null, models: u.models ?? {}, vision: u.vision ?? {}, foundry: u.foundry ?? null });
      if (url.pathname === "/api/sample" && u.provider) {
        const c = await users.getCredential(u.id, u.provider);
        if (c) headers[HEADER_CREDENTIAL] = encodeHeader(c);
      }
    }
    await new Promise((resolve) => {
      const up = http.request({ host: ip, port: podPort, method: req.method, path: url.pathname + url.search, headers }, (r) => {
        const h = {};
        for (const [k, v] of Object.entries(r.headers)) if (!DROP.has(k)) h[k] = v;
        res.writeHead(r.statusCode ?? 502, h);
        r.pipe(res);
        r.on("end", resolve); r.on("error", resolve);
      });
      up.on("socket", (s) => { if (s.connecting) { const t = setTimeout(() => up.destroy(new Error("connect timeout")), 5000); s.once("connect", () => clearTimeout(t)); } });
      up.on("error", () => { ready.delete(u.id); if (!res.headersSent) starting(res); else res.destroy(); resolve(); });
      res.on("close", () => { if (!res.writableFinished) up.destroy(); resolve(); });
      req.pipe(up);
    });
  }

  async function app(req, res, url) {
    const p = url.pathname;
    if (p === "/__launch" && req.method === "GET") {
      const t = tickets.get(url.searchParams.get("ticket") ?? "");
      tickets.delete(url.searchParams.get("ticket") ?? "");
      if (!t || t.until < now()) return send(res, 302, "", { location: `${portalOrigin}/?expired=1` });
      return send(res, 302, "", { location: "/", "set-cookie": cookie("wt_app", open(appSessions, t.userId), { maxAge, secure }) });
    }
    if (p === "/__platform/preparing.js") return send(res, 200, await readFile(path.join(publicDir, "preparing.js")), { "content-type": TYPES[".js"] });
    if (p === "/" || p === "/index.html") {
      const u = await userOf(appSessions, req, "wt_app");
      if (!u) return send(res, 302, "", { location: `${portalOrigin}/` });
      const s = await provisioner.ensure(u.id, u.podToken);
      if (s.phase !== "ready") {
        return send(res, 200, page("Wandtafel wird vorbereitet", `<h1>Deine Wandtafel wird vorbereitet …</h1><p><span class="dot"></span><span class="dot"></span><span class="dot"></span></p><p>Beim ersten Mal dauert das etwa eine halbe Minute.</p>`, "/__platform/preparing.js"),
          { "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP });
      }
      return serveStatic(req, res, p);
    }
    const api = p.startsWith("/api/") || p.startsWith("/_blob/") || p === "/__status";
    if (!api) return (req.method === "GET" || req.method === "HEAD") ? serveStatic(req, res, p) : fail(res, 405, "forbidden");
    if (!csrfOk(req, appOrigin)) return fail(res, 403, "forbidden", "cross-site request");
    const u = await userOf(appSessions, req, "wt_app");
    if (!u) return fail(res, 401, "unauthenticated", "Open Wandtafel from the portal.");
    if (p === "/__status" && req.method === "GET") return send(res, 200, { phase: (await provisioner.ensure(u.id, u.podToken)).phase });
    if (p === "/api/session" && req.method === "GET") return send(res, 200, { user: u.email || u.name || "", provider: u.provider ?? null, models: u.models ?? {}, portal: portalOrigin, tts: speech.enabled(), voices: speech.voices() });
    if (p === "/api/tts" && req.method === "POST") return speech.handle(req, res, u.id);
    if (PROXIED.test(p)) return proxy(req, res, url, u);
    return fail(res, 404, "not_found");
  }

  async function handler(req, res) {
    try {
      const url = new URL(req.url, "https://gateway");
      if (url.pathname === "/healthz") return send(res, 200, { ok: true });
      if (hostOk(req, portalHost)) return await portal(req, res, url);
      if (hostOk(req, appHost)) return await app(req, res, url);
      return fail(res, 421, "forbidden", "wrong host");
    } catch (e) { log(`error: ${e?.code ?? ""} ${String(e?.message ?? e).slice(0, 200)}`); sendError(res, e); }
  }

  return { handler, forget: (id) => ready.delete(id) };
}
