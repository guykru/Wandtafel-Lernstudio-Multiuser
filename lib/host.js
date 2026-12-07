// The two origins of the local prototype, mirroring portal.<domain> and app.<domain>:
//   portal  (http://127.0.0.1:8787): connect a provider, choose models, open Wandtafel
//   app     (http://localhost:8788): Wandtafel's static files + the window.claude runtime API
// Separate host names give separate cookies, and every API checks Host, Origin and a custom header.
import { readFile, stat } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import { send, fail, sendError, readBody, readJson, cookies, cookie, SECURITY_HEADERS } from "./http.js";
import { BrokerError } from "./broker/common.js";
import { TIERS, PROVIDERS, foundryEndpoint } from "./broker/index.js";

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".map": "application/json; charset=utf-8" };
const STATIC_ALLOW = [/^\/index\.html$/, /^\/styles\.css$/, /^\/src\/[\w.-]+\.js$/, /^\/vendor\/[\w./-]+$/];
const MODEL_ID = /^[\w.:@/+-]{1,200}$/;
const sha256 = (s) => createHash("sha256").update(s).digest("base64");
const token = () => randomBytes(32).toString("base64url");

export function appCsp(inlineHashes = []) {
  return [
    "default-src 'none'",
    `script-src 'self' ${inlineHashes.map((h) => `'sha256-${h}'`).join(" ")}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob: data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
  ].join("; ");
}

// Adds the runtime before any app script and collects hashes of the page's inline scripts for the CSP.
export function injectRuntime(html, { portal = "" } = {}) {
  const attr = portal ? ` data-portal="${portal.replace(/[^\w:/.-]/g, "")}"` : "";
  const tag = `<script src="/__platform/runtime.js"${attr}></script>`;
  const out = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}\n${tag}`) : tag + html;
  const hashes = [];
  for (const m of out.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const type = /\btype\s*=\s*"?([^"\s>]+)/i.exec(m[1])?.[1]?.toLowerCase();
    if (!type || type === "module" || type === "text/javascript") hashes.push(sha256(m[2]));
  }
  return { html: out, hashes };
}

export function createHost({ appDir, publicDir, store, assets, secrets, broker, github, tts = null, user: localUser = "local", portalHost, appHost, allowHost, now = () => Date.now() }) {
  const portalToken = token();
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

  async function serveStatic(req, res, urlPath) {
    if (urlPath === "/__platform/runtime.js") {
      const js = await readFile(path.join(publicDir, "runtime.js"));
      return send(res, 200, js, { "content-type": TYPES[".js"] });
    }
    const p = urlPath === "/" ? "/index.html" : urlPath;
    if (!STATIC_ALLOW.some((r) => r.test(p)) || p.includes("..") || p.includes("\\") || p.includes("\0")) return fail(res, 404, "not_found");
    const file = path.resolve(appDir, "." + p);
    if (!file.startsWith(path.resolve(appDir) + path.sep)) return fail(res, 404, "not_found");
    let s; try { s = await stat(file); } catch { return fail(res, 404, "not_found"); }
    if (!s.isFile()) return fail(res, 404, "not_found");
    const ext = path.extname(file).toLowerCase();
    if (p === "/index.html") {
      const { html, hashes } = injectRuntime(await readFile(file, "utf8"), { portal: portalOrigin });
      return send(res, 200, html, { "content-type": TYPES[".html"], "content-security-policy": appCsp(hashes), "permissions-policy": "microphone=(self), camera=(), geolocation=()" });
    }
    const extra = ext === ".svg" ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {};
    return send(res, 200, await readFile(file), { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": "no-cache", ...extra });
  }

  // One line of speech as MP3, in the user's voice for that language (Wandtafel's style picks among the female voices).
  async function speak(req, res, user, fixed) {
    const b = fixed ?? (await readJson(req, 20_000)) ?? {};
    if (!tts?.enabled()) return fail(res, 503, "unavailable", "Speech is not configured.");
    try {
      const r = await tts.synth(user, { text: b.text, language: b.language, style: b.voice, choice: b.choice ?? store.getProfile(user)?.voices ?? {} });
      return send(res, 200, r.bytes, { "content-type": "audio/mpeg", "x-tts-voice": r.voice, "cache-control": "private, no-store" });
    } catch (e) {
      const status = { invalid_argument: 400, rate_limited: 429, unavailable: 503 }[e?.code] ?? 502;
      return send(res, status, { error: { code: e?.code ?? "upstream_error", message: String(e?.message ?? "").slice(0, 200), ...(e?.retryAfterMs ? { retryAfterMs: e.retryAfterMs } : {}) } });
    }
  }

  async function appApi(req, res, url, user) {
    const p = url.pathname, m = req.method, q = url.searchParams;
    if (p === "/api/session" && m === "GET") {
      const prof = store.getProfile(user) ?? {};
      return send(res, 200, { user, provider: prof.provider ?? null, models: prof.models ?? {}, portal: portalOrigin, tts: !!tts?.enabled() });
    }
    if (p === "/api/tts" && m === "POST") return speak(req, res, user);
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
    if (p === "/api/sample/limits" && m === "GET") return send(res, 200, broker.limits(user));
    if (p === "/api/sample" && m === "POST") {
      const body = await readJson(req, 110 * 1024 * 1024);
      const ac = new AbortController();
      res.on("close", () => { if (!res.writableEnded) ac.abort(); });
      res.writeHead(200, { ...SECURITY_HEADERS, "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
      try {
        let streamed = "";
        const r = await broker.sample(user, { prompt: body?.prompt, modelTier: body?.modelTier, images: Array.isArray(body?.images) ? body.images.slice(0, 8) : [] }, { signal: ac.signal, onDelta: (d) => { streamed += d; res.write(JSON.stringify({ d }) + "\n"); } });
        // Adapters stream everything they return; if one did not, the final text still reaches the app.
        const text = typeof r.text === "string" ? r.text : streamed;
        res.end(JSON.stringify({ done: true, truncated: !!r.truncated, ...(text !== streamed ? { text } : {}) }) + "\n");
      } catch (e) {
        const code = e instanceof BrokerError ? e.code : "failed";
        res.end(JSON.stringify({ error: { code, message: e instanceof BrokerError ? e.message : "" } }) + "\n");
      }
      return;
    }
    if (p === "/api/assets" && m === "POST") return send(res, 200, await assets.upload(user, await readBody(req, 21 * 1024 * 1024)));
    if (p === "/api/assets" && m === "GET") return send(res, 200, await assets.list(user));
    const am = /^\/api\/assets\/([\w-]+)$/.exec(p);
    if (am && m === "DELETE") { await assets.delete(user, am[1]); return send(res, 200, { ok: true }); }
    return fail(res, 404, "not_found");
  }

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
      const bm = /^\/_blob\/([\w-]+)$/.exec(url.pathname);
      if (bm && req.method === "GET") {
        const a = await assets.read(user, bm[1]);
        if (!a) return fail(res, 404, "not_found");
        return send(res, 200, a.bytes, { "content-type": a.contentType, "cache-control": "private, max-age=3600", "content-security-policy": "default-src 'none'; sandbox" });
      }
      return await appApi(req, res, url, user);
    } catch (e) { sendError(res, e); }
  }

  // ---------------- portal origin ----------------
  const portalOk = (req) => cookies(req).wt_portal === portalToken;

  async function portalApi(req, res, url, user) {
    const p = url.pathname, m = req.method;
    const state = async () => {
      const prof = store.getProfile(user) ?? {};
      const connected = {};
      for (const pr of PROVIDERS) connected[pr] = !!(await secrets.get(user, pr));
      return { user, provider: prof.provider ?? null, models: prof.models ?? {}, foundry: prof.foundry ?? null, connected, available: lastModels.get(user) ?? null, githubDevice: !!github?.enabled, app: appOrigin,
        speech: { enabled: !!tts?.enabled(), voices: prof.voices ?? {}, options: tts ? Object.fromEntries(Object.entries(tts.voices()).map(([k, l]) => [k, l.map(({ id, name }) => ({ id, name }))])) : {} } };
    };
    if (p === "/api/portal/state" && m === "GET") return send(res, 200, await state());
    if (p === "/api/portal/voices" && m === "PUT") {
      const b = (await readJson(req, 5_000)) ?? {};
      const voices = {};
      for (const [lang, list] of Object.entries(tts?.voices() ?? {})) { const v = String(b[lang] ?? ""); if (v && !list.some((x) => x.id === v)) return fail(res, 400, "invalid_argument", `unknown voice for ${lang}`); if (v) voices[lang] = v; }
      store.putProfile(user, { ...(store.getProfile(user) ?? {}), voices });
      return send(res, 200, await state());
    }
    if (p === "/api/portal/voice-sample" && m === "POST") {
      const b = (await readJson(req, 5_000)) ?? {};
      const lang = b.language === "en" ? "en" : "de";
      const text = lang === "en" ? "Hello! I will read your lessons aloud. Let's look at how a heat pump moves warmth from outside into the house." : "Hallo! Ich lese dir deine Lektionen vor. Schauen wir uns an, wie eine Wärmepumpe die Wärme von draussen ins Haus bringt.";
      return speak(req, res, user, { text, language: lang, voice: "buttery", choice: { [lang]: String(b.voice ?? "") } });
    }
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
      store.deleteUser(user); await assets.deleteUser(user); await tts?.deleteUser?.(user);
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
          headers["content-security-policy"] = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
          if (!portalOk(req)) headers["set-cookie"] = cookie("wt_portal", portalToken);
        }
        return send(res, 200, await readFile(path.join(publicDir, f[0])), headers);
      }
      if (!csrfOk(req, portalOrigin)) return fail(res, 403, "forbidden", "cross-site request");
      if (!portalOk(req)) return fail(res, 401, "unauthenticated", "Reload the portal.");
      return await portalApi(req, res, url, localUser);
    } catch (e) { sendError(res, e); }
  }

  return { app, portal };
}
