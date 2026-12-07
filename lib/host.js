// The two origins of the local prototype, mirroring portal.<domain> and app.<domain>:
//   portal  (http://127.0.0.1:8787): connect a provider, choose models, open Wandtafel
//   app     (http://localhost:8788): Wandtafel's static files + the window.claude runtime API
// Separate host names give separate cookies, and every API checks Host, Origin and a custom header.
import { readFile } from "node:fs/promises";
import { randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { send, fail, sendError, readJson, cookies, cookie } from "./http.js";
import { TIERS, PROVIDERS, foundryEndpoint } from "./broker/index.js";
import { TYPES, createStatic } from "./static.js";
import { createAppApi } from "./app-api.js";
import { createSpeech } from "./speech.js";
export { appCsp, injectRuntime } from "./static.js";

const MODEL_ID = /^[\w.:@/+-]{1,200}$/;
const token = () => randomBytes(32).toString("base64url");

export function createHost({ appDir, publicDir, store, assets, secrets, broker, github, tts = null, user: localUser = "local", portalHost, appHost, allowHost, now = () => Date.now() }) {
  const portalToken = token();
  // Opening the portal needs this key (printed at start): other accounts and processes on the PC also reach 127.0.0.1.
  const loginKey = token();
  const sessions = new Map(); // app session id -> { user, until }
  const tickets = new Map(); // one-time launch ticket -> { user, until }
  const lastModels = new Map(); // user -> models of the last successful check
  const appOrigin = `http://${appHost}`, portalOrigin = `http://${portalHost}`;

  const hostOk = (req, host) => String(req.headers.host ?? "").toLowerCase() === host;
  // Non-GET calls need our header (forces a CORS preflight that we never answer) and a matching Origin.
  const csrfOk = (req, origin) => {
    if (req.method === "GET" || req.method === "HEAD") return !["cross-site", "same-site"].includes(String(req.headers["sec-fetch-site"] ?? ""));
    if (req.headers["x-wt"] !== "1") return false;
    const o = req.headers.origin;
    return !o || o === origin;
  };

  // ---------------- app origin ----------------
  const appUser = (req) => {
    const s = sessions.get(cookies(req).wt_app);
    if (!s || s.until < now()) return null;
    return s.user;
  };

  const serveStatic = createStatic({ appDir, publicDir, portalOrigin });
  const api = createAppApi({ store, assets, broker });
  const speech = createSpeech(tts);

  async function app(req, res) {
    try {
      if (!hostOk(req, appHost)) return fail(res, 421, "forbidden", "wrong host");
      const url = new URL(req.url, appOrigin);
      if (url.pathname === "/__launch" && req.method === "GET") {
        const t = tickets.get(url.searchParams.get("ticket") ?? "");
        tickets.delete(url.searchParams.get("ticket") ?? "");
        if (!t || t.until < now()) return send(res, 302, "", { location: portalOrigin + "/?expired=1" });
        const sid = token();
        sessions.set(sid, { user: t.user, until: now() + 12 * 3600 * 1000 });
        return send(res, 302, "", { location: "/", "set-cookie": cookie("wt_app", sid, { maxAge: 12 * 3600 }) });
      }
      const isApi = url.pathname.startsWith("/api/") || url.pathname.startsWith("/_blob/");
      if (!isApi) return (req.method === "GET" || req.method === "HEAD") ? await serveStatic(req, res, url.pathname) : fail(res, 405, "forbidden");
      if (!csrfOk(req, appOrigin)) return fail(res, 403, "forbidden", "cross-site request");
      const user = appUser(req);
      if (!user) return fail(res, 401, "unauthenticated", "Open Wandtafel from the portal.");
      if (url.pathname === "/api/session" && req.method === "GET") {
        const prof = store.getProfile(user) ?? {};
        return send(res, 200, { user, provider: prof.provider ?? null, models: prof.models ?? {}, portal: portalOrigin, tts: speech.enabled(), voices: speech.voices() });
      }
      if (url.pathname === "/api/tts" && req.method === "POST") return await speech.handle(req, res, user);
      return await api.handle(req, res, url, user);
    } catch (e) { sendError(res, e); }
  }

  // ---------------- portal origin ----------------
  const sameSecret = (a, b) => { const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? "")); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
  const portalOk = (req) => sameSecret(cookies(req).wt_portal, portalToken);
  const LOGIN_PAGE = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Wandtafel</title></head><body style="font:16px system-ui;background:#1d2923;color:#f3f1ea;display:grid;place-items:center;min-height:90vh"><main style="max-width:520px"><h1>Wandtafel (lokal)</h1><p>Öffne das Portal mit dem Link, den <code>npm start</code> im Konsolenfenster anzeigt.</p><p lang="en">Open the portal with the link that <code>npm start</code> shows in its console window.</p></main></body></html>`;

  async function portalApi(req, res, url, user) {
    const p = url.pathname, m = req.method;
    const state = async () => {
      const prof = store.getProfile(user) ?? {};
      const connected = {};
      for (const pr of PROVIDERS) connected[pr] = !!(await secrets.get(user, pr));
      return { user, provider: prof.provider ?? null, models: prof.models ?? {}, foundry: prof.foundry ?? null, connected, available: lastModels.get(user) ?? null, githubDevice: !!github?.enabled, app: appOrigin,
        speech: { enabled: speech.enabled() }, admin: false, environment: { phase: "local" } };
    };
    if (p === "/api/portal/state" && m === "GET") return send(res, 200, await state());
    if (p === "/api/portal/connect" && m === "POST") {
      const b = (await readJson(req, 20_000)) ?? {};
      if (!PROVIDERS.includes(b.provider)) return fail(res, 400, "invalid_argument", "unknown provider");
      const secret = typeof b.secret === "string" && b.secret.trim() ? b.secret.trim() : null;
      if (b.provider === "github" && secret && !/^(gho_|ghu_|github_pat_)[A-Za-z0-9_]{20,}$/.test(secret)) return fail(res, 400, "invalid_argument", "Use a fine-grained token (github_pat_…) or sign in with GitHub.");
      let foundry;
      if (b.provider === "foundry") { const src = b.foundry ?? store.getProfile(user)?.foundry ?? {}; foundry = { endpoint: foundryEndpoint(src.endpoint, { allowHost }), flavor: src.flavor === "anthropic" ? "anthropic" : "openai", images: src.images !== false }; }
      let models = [];
      try { models = await broker.listModels(user, b.provider, { secret: secret ?? undefined, foundry }); }
      catch (e) { if (!(b.provider === "foundry" && e?.status === 404)) throw e; } // Foundry may not list models; deployments are typed in
      if (secret) await secrets.put(user, b.provider, secret);
      const prof = store.getProfile(user) ?? {};
      const vision = Object.fromEntries(models.filter((x) => x.vision !== null && x.vision !== undefined).map((x) => [x.id, !!x.vision]));
      store.putProfile(user, { ...prof, provider: b.provider, ...(foundry ? { foundry } : {}), vision: { ...(prof.provider === b.provider ? prof.vision : {}), ...vision }, models: prof.provider === b.provider ? prof.models ?? {} : {} });
      lastModels.set(user, models.map(({ id, name, vision: v }) => ({ id, name, vision: v })));
      return send(res, 200, await state());
    }
    if (p === "/api/portal/profile" && m === "PUT") {
      const b = (await readJson(req, 20_000)) ?? {};
      const prof = store.getProfile(user);
      if (!prof?.provider) return fail(res, 400, "invalid_argument", "Connect a provider first.");
      const models = {};
      for (const t of TIERS) { const v = String(b.models?.[t] ?? "").trim(); if (v && !MODEL_ID.test(v)) return fail(res, 400, "invalid_argument", `invalid model for ${t}`); if (v) models[t] = v; }
      if (!models.default) return fail(res, 400, "invalid_argument", "Choose at least the default model.");
      const vision = { ...(prof.vision ?? {}) };
      if (prof.provider === "foundry") for (const v of Object.values(models)) vision[v] ??= prof.foundry?.images !== false;
      store.putProfile(user, { ...prof, models, vision });
      return send(res, 200, await state());
    }
    if (p === "/api/portal/disconnect" && m === "POST") {
      const b = (await readJson(req, 2_000)) ?? {};
      if (!PROVIDERS.includes(b.provider)) return fail(res, 400, "invalid_argument", "unknown provider");
      await secrets.delete(user, b.provider);
      const prof = store.getProfile(user) ?? {};
      if (prof.provider === b.provider) store.putProfile(user, { ...prof, provider: null, models: {} });
      lastModels.delete(user);
      return send(res, 200, await state());
    }
    if (p === "/api/portal/github/device" && m === "POST") {
      if (!github?.enabled) return fail(res, 400, "invalid_argument", "GitHub sign-in is not configured (GITHUB_CLIENT_ID).");
      return send(res, 200, await github.start(user, async (tok) => { await secrets.put(user, "github", tok); }));
    }
    if (p === "/api/portal/github/device" && m === "GET") return send(res, 200, github?.status(user) ?? { state: "idle" });
    if (p === "/api/portal/launch" && m === "POST") {
      const prof = store.getProfile(user);
      if (!prof?.provider || !prof.models?.default) return fail(res, 400, "invalid_argument", "Connect a provider and choose models first.");
      const t = token();
      tickets.set(t, { user, until: now() + 60_000 });
      return send(res, 200, { url: `${appOrigin}/__launch?ticket=${t}` });
    }
    if (p === "/api/portal/account" && m === "DELETE") {
      for (const pr of PROVIDERS) await secrets.delete(user, pr);
      store.deleteUser(user); await assets.deleteUser(user); await speech.deleteUser(user);
      for (const [k, s] of sessions) if (s.user === user) sessions.delete(k);
      lastModels.delete(user);
      return send(res, 200, await state());
    }
    return fail(res, 404, "not_found");
  }

  async function portal(req, res) {
    try {
      if (!hostOk(req, portalHost)) return fail(res, 421, "forbidden", "wrong host");
      const url = new URL(req.url, portalOrigin);
      if (!url.pathname.startsWith("/api/")) {
        const files = { "/": ["portal.html", TYPES[".html"]], "/portal.js": ["portal.js", TYPES[".js"]], "/portal.css": ["portal.css", TYPES[".css"]] };
        const f = files[url.pathname];
        if (!f || req.method !== "GET") return fail(res, 404, "not_found");
        const headers = { "content-type": f[1] };
        if (url.pathname === "/") {
          headers["content-security-policy"] = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
          if (!portalOk(req)) {
            if (!sameSecret(url.searchParams.get("k"), loginKey)) return send(res, 401, LOGIN_PAGE, { "content-type": TYPES[".html"], "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" });
            return send(res, 302, "", { location: "/", "set-cookie": cookie("wt_portal", portalToken) });
          }
        }
        return send(res, 200, await readFile(path.join(publicDir, f[0])), headers);
      }
      if (!csrfOk(req, portalOrigin)) return fail(res, 403, "forbidden", "cross-site request");
      if (!portalOk(req)) return fail(res, 401, "unauthenticated", "Reload the portal.");
      return await portalApi(req, res, url, localUser);
    } catch (e) { sendError(res, e); }
  }

  return { app, portal, loginUrl: `${portalOrigin}/?k=${loginKey}` };
}
