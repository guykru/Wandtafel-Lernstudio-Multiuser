// Gateway (WT_MODE=gateway): the only entry point of the platform. It signs users in with Entra ID, runs the portal,
// starts one isolated container per user and forwards that user's app requests to it.
//   portal.<domain>  sign-in, AI provider and models (credentials go to Key Vault), launch
//   app.<domain>     Wandtafel's files (served here), /api/session and /api/tts (answered here), everything else
//                    proxied to the user's container with the per-user token. AI calls run here, so a key only ever goes
//                    to its provider; only GitHub Copilot, whose runtime is a process of its own, runs in the container.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { send, fail, sendError, readBody, readJson, cookies, cookie, SECURITY_HEADERS } from "../http.js";
import { TIERS, PROVIDERS, foundryEndpoint } from "../broker/index.js";
import { short, BrokerError } from "../broker/common.js";
import { createAppApi } from "../app-api.js";
import { unavailable } from "./shared-ai.js";
import { ACCESS, hasAccess } from "./users.js";
import { TYPES, createStatic } from "../static.js";
import { HEADER_TOKEN, HEADER_PROFILE, HEADER_CREDENTIAL, encodeHeader } from "../user-server.js";

// AI calls held in memory here: image size, the size of one person's calls, of all calls together (the pod has 1 GiB),
// and calls per person.
const MAX_IMAGE_BYTES = 3_750_000, MAX_AI_BODY = 28 * 1024 * 1024, MAX_AI_BODIES = 112 * 1024 * 1024, MAX_AI_CALLS = 4;
const SMALL_AI_BODY = 1024 * 1024; // up to this size a call always fits
const token = () => randomBytes(32).toString("base64url");
const MODEL_ID = /^[\w.:@/+-]{1,200}$/;
const PROXIED = /^\/(api\/(db\/(doc|acquire|collection|events)|sample(\/limits)?|assets(\/[\w-]+)?)|_blob\/[\w-]+)$/;
const DROP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host", "cookie", "origin", "referer"]);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Response headers a user's container may set; everything else (set-cookie, location, …) is dropped.
const PASS_HEADERS = new Set(["content-type", "content-length", "cache-control", "etag", "last-modified", "retry-after", "x-accel-buffering"]);
// Only a path on this host: browsers read "\" as "/" and drop tabs and newlines, so "/\evil" would leave the portal.
export function localPath(value, origin) {
  const s = String(value ?? "/");
  if (!s.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(s)) return "/";
  try { const u = new URL(s, origin); return u.origin === new URL(origin).origin ? u.pathname + u.search + u.hash : "/"; } catch { return "/"; }
}
const PAGE_CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const page = (title, body, script = "", head = "") => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head}<title>${esc(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1f2a22;color:#f1efe8;font:16px/1.5 system-ui,"Segoe UI",sans-serif}main{max-width:520px;padding:32px;text-align:center}h1{font-size:22px}a{color:#e9c46a}.dot{display:inline-block;width:10px;height:10px;margin:0 3px;border-radius:50%;background:#e9c46a;animation:b 1.2s infinite}.dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}@keyframes b{0%,80%,100%{opacity:.2}40%{opacity:1}}</style>
${script ? `<script src="${script}" defer></script>` : ""}</head><body><main>${body}</main></body></html>`;

export function createGateway({ portalHost, appHost, scheme = "https", appDir, publicDir, oidc, signUp = null, users, provisioner, broker, speech, sharedAi = null, aiUploadIdleMs = 30_000, costs = null, version = null, idleMinutes = 30, adminRole = "Wandtafel.Admin", now = () => Date.now(), sessionHours = 12, allowHost, podPort = 8080, log = () => {} }) {
  const portalOrigin = `${scheme}://${portalHost}`, appOrigin = `${scheme}://${appHost}`;
  const secure = scheme === "https";
  const portalSessions = new Map(), appSessions = new Map(), tickets = new Map(), lastModels = new Map();
  const ready = new Map(); // user id -> { ip, until }: a container known to be ready (short cache)
  const serveStatic = createStatic({ appDir, publicDir, portalOrigin });
  const maxAge = sessionHours * 3600;
  const stats = { startedAt: now(), requests: 0, errors: 0, signIns: 0 };
  const pendingUsage = new Map(); // user id -> { minutes, aiCalls, aiErrors } not yet written to the user record
  const rejected = new Set(); // user ids whose own key the provider refused at the last AI call
  const aiCalls = new Map(); let aiBytes = 0; // AI calls in progress: { n, bytes } per user, and the size of all
  const lastActive = new Map(); // user id -> ms of the last app request
  const monthOf = (t) => new Date(t).toISOString().slice(0, 7);
  const bump = (id, key, n = 1) => { const d = pendingUsage.get(id) ?? { minutes: 0, aiCalls: 0, aiErrors: 0 }; d[key] += n; pendingUsage.set(id, d); };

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
  const open = (map, userId, extra = {}) => { const sid = token(); map.set(sid, { userId, until: now() + maxAge * 1000, ...extra }); return sid; };
  // Someone still waiting, or declined later, has no app: every app request asks for the current decision.
  const appUser = async (req) => { const s = sessionOf(appSessions, req, "wt_app"), u = s ? await users.get(s.userId) : null; return u && hasAccess(u) ? u : null; };
  // Starts the container if needed. Kubernetes takes a moment: whoever was blocked or deleted meanwhile gets none.
  async function start(u) {
    const s = await provisioner.ensure(u.id, u.podToken), latest = await users.get(u.id);
    if (latest && hasAccess(latest)) return s;
    await provisioner.stop(u.id);
    throw Object.assign(new Error("This account has no access."), { code: "forbidden" });
  }
  const endSessions = (id, maps) => { for (const map of maps) for (const [k, s] of map) if (s.userId === id) map.delete(k); };

  // A small request to a user's container (only the gateway knows its token), e.g. its disk use.
  const askContainer = (ip, podToken, p) => new Promise((resolve) => {
    const r = http.request({ host: ip, port: podPort, path: p, method: "GET", headers: { [HEADER_TOKEN]: podToken }, timeout: 2000 }, (res) => {
      let d = ""; res.setEncoding("utf8"); res.on("data", (c) => { if (d.length < 10000) d += c; });
      res.on("end", () => { try { resolve(res.statusCode === 200 ? JSON.parse(d) : null); } catch { resolve(null); } });
    });
    r.on("timeout", () => r.destroy()); r.on("error", () => resolve(null)); r.end();
  });

  const monthUsage = (u) => {
    const m = monthOf(now()), saved = u.usage?.[m] ?? {}, unsaved = pendingUsage.get(u.id) ?? {};
    return { month: m, minutes: (saved.minutes ?? 0) + (unsaved.minutes ?? 0), aiCalls: (saved.aiCalls ?? 0) + (unsaved.aiCalls ?? 0), aiErrors: (saved.aiErrors ?? 0) + (unsaved.aiErrors ?? 0) };
  };
  const lastActiveOf = (u) => Math.max(lastActive.get(u.id) ?? 0, Date.parse(u.lastActive ?? "") || 0) || null;

  // Who pays: a provider the person connected always wins, also when its key no longer works (never a silent switch to the
  // operator's cost); without one, the platform's AI if the operator offers it.
  async function aiOf(u) {
    if (u.provider) return { source: "own", provider: u.provider, models: u.models ?? {} };
    if (sharedAi && await sharedAi.available()) return { source: "platform", provider: "platform", models: sharedAi.models };
    return { source: null, provider: null, models: {} };
  }

  // The user's environment: new (no disk yet), resting (disk, no container), starting or running.
  async function environment(u) {
    let e;
    try { e = await provisioner.info(u.id); } catch { return { phase: "unknown", idleMinutes }; }
    const out = { phase: e.phase, startedAt: e.startedAt, disk: e.disk, idleMinutes };
    if (e.phase === "ready" && e.ip) {
      const usage = await askContainer(e.ip, u.podToken, "/__usage");
      if (usage && out.disk) out.disk = { ...out.disk, used: usage.used, total: usage.total };
    }
    return out;
  }

  // ---------------- portal ----------------
  async function state(u, s) {
    if (!hasAccess(u)) return { user: u.email || u.name || "", userName: u.name ?? "", access: u.access, note: u.accessNote ?? "", signOut: "/auth/logout" };
    const connected = {};
    for (const p of PROVIDERS) connected[p] = !!(await users.getCredential(u.id, p).catch(() => null));
    const ai = await aiOf(u);
    const platformAi = sharedAi && await sharedAi.available() ? { models: sharedAi.models, ...(await sharedAi.usage(u.id).catch(() => ({ today: null }))) } : null;
    return { user: u.email || u.name || "", userName: u.name ?? "", provider: ai.provider, models: ai.models, platformAi, keyRejected: !!u.provider && rejected.has(u.id), foundry: u.foundry ?? null, connected,
      available: lastModels.get(u.id) ?? null, githubDevice: false, app: appOrigin, speech: { enabled: speech.enabled() }, signOut: "/auth/logout",
      admin: !!s?.admin, requests: s?.admin && signUp ? (await users.list().catch(() => [])).filter((x) => x.access === "pending").length : 0, createdAt: u.createdAt ?? null, previousLogin: u.previousLogin ?? null, usage: monthUsage(u), environment: await environment(u) };
  }

  // ---------------- admin ----------------
  async function overview(adminId) {
    const [list, k] = await Promise.all([users.list().then((l) => ({ l })).catch((e) => ({ l: [], error: String(e?.message ?? e).slice(0, 200) })), provisioner.overview()]);
    const sessionsByUser = new Set([...portalSessions.values(), ...appSessions.values()].filter((x) => x.until > now()).map((x) => x.userId));
    const request = (u) => ({ // whoever was blocked later still has a disk
      disk: k.disks.find((d) => d.id === u.id)?.capacity ?? null, id: u.id, name: u.name ?? "", email: u.email ?? "", note: u.accessNote ?? "", createdAt: u.createdAt ?? null });
    const waiting = (access) => list.l.filter((u) => u.access === access).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(request);
    const all = await Promise.all(list.l.filter((u) => u.access !== "pending").map(async (u) => {
      const ai = await aiOf(u);
      const c = k.containers.find((x) => x.id === u.id), d = k.disks.find((x) => x.id === u.id);
      const usage = c?.phase === "ready" && c.ip ? await askContainer(c.ip, u.podToken, "/__usage") : null;
      return {
        id: u.id, self: u.id === adminId, name: u.name ?? "", email: u.email ?? "", provider: ai.provider, model: ai.models.default ?? null,
        createdAt: u.createdAt ?? null, lastLogin: u.lastLogin ?? null, lastActive: lastActiveOf(u), signedIn: sessionsByUser.has(u.id),
        environment: c ? c.phase : d ? "resting" : "new", startedAt: c?.startedAt ?? null, restarts: c?.restarts ?? 0,
        cpu: c?.cpu ?? null, memory: c?.memory ?? null, memoryLimit: c?.memoryLimit ?? null,
        disk: d ? { capacity: d.capacity, used: usage?.used ?? null, total: usage?.total ?? null, createdAt: d.createdAt } : null,
        month: monthUsage(u),
      };
    }));
    const blocked = new Set(list.l.filter((u) => !hasAccess(u)).map((u) => u.id)), people = all.filter((p) => !blocked.has(p.id));
    const running = k.containers.filter((c) => c.phase === "ready" || c.phase === "starting");
    const warnings = [];
    if (list.error) warnings.push({ level: "bad", code: "users_unavailable", detail: list.error });
    if (!k.nodes) warnings.push({ level: "bad", code: "nodes_unavailable" });
    for (const n of k.nodes ?? []) {
      if (!n.ready) warnings.push({ level: "bad", code: "node_not_ready", detail: n.name });
      if (n.cpu.used !== null && n.cpu.used / n.cpu.allocatable > 0.85) warnings.push({ level: "warn", code: "node_cpu_high", detail: n.name });
      if (n.memory.used !== null && n.memory.used / n.memory.allocatable > 0.85) warnings.push({ level: "warn", code: "node_memory_high", detail: n.name });
    }
    if (k.places && k.places.used >= k.places.max) warnings.push({ level: "warn", code: "places_full" });
    else if (k.places && k.places.used >= k.places.max - 1) warnings.push({ level: "info", code: "places_almost_full" });
    if (!k.metrics) warnings.push({ level: "info", code: "metrics_unavailable" });
    for (const c of k.containers) {
      if (c.phase === "failed") warnings.push({ level: "bad", code: "container_failed", detail: c.id });
      else if (c.restarts > 3) warnings.push({ level: "warn", code: "container_restarts", detail: c.id });
    }
    for (const p of people) if (p.disk?.used && p.disk.total && p.disk.used / p.disk.total > 0.8) warnings.push({ level: "warn", code: "disk_almost_full", detail: p.id });
    if (!speech.enabled()) warnings.push({ level: "info", code: "speech_off" });
    const m = monthOf(now());
    const platformAi = sharedAi ? { available: await sharedAi.available(), ...(await sharedAi.totals().catch(() => ({ monthUsd: null }))) } : null;
    if (platformAi && !platformAi.available) warnings.push({ level: "bad", code: "platform_ai_no_key" });
    else if (platformAi?.monthUsd >= platformAi?.monthLimit) warnings.push({ level: "bad", code: "platform_ai_paused" });
    else if (platformAi?.monthUsd >= platformAi?.monthLimit * 0.8) warnings.push({ level: "warn", code: "platform_ai_high" });
    return {
      platformAi, signUp: !!signUp, requests: waiting("pending"), declined: waiting("declined"),
      asOf: new Date(now()).toISOString(),
      gateway: { version, startedAt: new Date(stats.startedAt).toISOString(), requests: stats.requests, errors: stats.errors, signIns: stats.signIns, memory: process.memoryUsage().rss, speech: speech.enabled(), idleMinutes },
      places: k.places ?? { used: running.length, max: null }, nodes: k.nodes, metrics: k.metrics,
      totals: {
        people: people.length, signedIn: people.filter((p) => p.signedIn).length, running: running.length, disks: k.disks.length,
        activeThisMonth: people.filter((p) => p.month.minutes > 0 || (p.lastLogin ?? "").startsWith(m)).length,
        minutes: all.reduce((n, p) => n + p.month.minutes, 0), aiCalls: all.reduce((n, p) => n + p.month.aiCalls, 0), aiErrors: all.reduce((n, p) => n + p.month.aiErrors, 0),
      },
      people: people.sort((a, b) => (b.lastActive ?? 0) - (a.lastActive ?? 0) || String(b.lastLogin).localeCompare(String(a.lastLogin))),
      warnings,
    };
  }

  async function adminApi(req, res, url, admin) {
    if (url.pathname === "/api/admin/access" && req.method === "POST") {
      const b = (await readJson(req, 2_000)) ?? {};
      if (typeof b.id !== "string" || !/^[0-9a-f]{32}$/.test(b.id) || !["approved", "declined"].includes(b.access) || !ACCESS.includes(b.from)) return fail(res, 400, "invalid_argument");
      if (b.id === admin.id) return fail(res, 400, "invalid_argument", "You cannot change your own access.");
      if (!await users.setAccess(b.id, b.access, b.from)) return fail(res, 404, "not_found", "This account no longer exists.");
      log(`user ${b.id} ${b.access} by ${admin.id}`);
      if (b.access === "declined") {
        endSessions(b.id, [appSessions, tickets]);
        ready.delete(b.id);
        await provisioner.stop(b.id); // ends what is still running, live updates included; the data stays
      }
      return send(res, 200, await overview(admin.id));
    }
    if (url.pathname === "/api/admin/overview" && req.method === "GET") return send(res, 200, await overview(admin.id));
    if (url.pathname === "/api/admin/costs" && req.method === "GET") {
      if (!costs) return send(res, 200, { available: false, reason: "not_configured" });
      return send(res, 200, await costs.get({ refresh: url.searchParams.get("refresh") === "1" }));
    }
    return fail(res, 404, "not_found");
  }

  // Writes the usage counters to the user records (every few minutes and on shutdown). Only one run at a time: a run
  // takes each user's counters out of the map just before writing them, so nothing is written twice or lost.
  let flushing = null;
  function flushUsage() {
    flushing ??= (async () => {
      const m = monthOf(now());
      for (const id of [...pendingUsage.keys()]) {
        const d = pendingUsage.get(id);
        pendingUsage.delete(id);
        if (!d) continue;
        try { await users.addUsage(id, m, d, lastActive.get(id)); }
        catch { const back = pendingUsage.get(id) ?? { minutes: 0, aiCalls: 0, aiErrors: 0 }; for (const k of Object.keys(back)) back[k] += d[k]; pendingUsage.set(id, back); }
      }
    })().finally(() => { flushing = null; });
    return flushing;
  }
  // Called once a minute: every running container counts one minute for its user; expired tickets and sessions go.
  const tick = (minutes = 1) => {
    for (const id of provisioner.running?.() ?? []) bump(id, "minutes", minutes);
    const t = now();
    users.sweepCredentials?.();
    for (const map of [tickets, portalSessions, appSessions]) for (const [k, v] of map) if (v.until < t) map.delete(k);
  };

  async function portalApi(req, res, url, u, sess) {
    const p = url.pathname, m = req.method;
    if (p === "/api/portal/state" && m === "GET") return send(res, 200, await state(u, sess));
    if (p === "/api/portal/request" && m === "POST") {
      const b = (await readJson(req, 5_000)) ?? {};
      return send(res, 200, await state(await users.setNote(u.id, String(b.note ?? "").trim().slice(0, 500)) ?? u, sess));
    }
    // Until an admin approved the account there is only the request itself and deleting the account.
    if (!hasAccess(u) && p !== "/api/portal/account") return fail(res, 403, "forbidden", "This account is not approved yet.");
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
      rejected.delete(u.id);
      const vision = Object.fromEntries(models.filter((x) => x.vision !== null && x.vision !== undefined).map((x) => [x.id, !!x.vision]));
      const same = u.provider === b.provider;
      const next = await users.save({ ...u, provider: b.provider, ...(foundry ? { foundry } : {}), vision: { ...(same ? u.vision : {}), ...vision }, models: same ? u.models ?? {} : u.own?.provider === b.provider ? u.own.models ?? {} : {} });
      lastModels.set(u.id, models.map(({ id, name, vision: v }) => ({ id, name, vision: v })));
      log(`user ${u.id} connected ${b.provider}`);
      return send(res, 200, await state(next, sess));
    }
    // Back to the platform's AI by the person's own choice; their own key and model choice stay saved.
    if (p === "/api/portal/platform-ai" && m === "POST") {
      if (!sharedAi || !await sharedAi.available()) return fail(res, 400, "invalid_argument", "The platform offers no AI.");
      rejected.delete(u.id);
      return send(res, 200, await state(await users.save({ ...u, provider: null, models: {}, ...(u.provider ? { own: { provider: u.provider, models: u.models ?? {} } } : {}) }), sess));
    }
    if (p === "/api/portal/profile" && m === "PUT") {
      const b = (await readJson(req, 20_000)) ?? {};
      if (!u.provider) return fail(res, 400, "invalid_argument", "Connect a provider first.");
      const models = {};
      for (const t of TIERS) { const v = String(b.models?.[t] ?? "").trim(); if (v && !MODEL_ID.test(v)) return fail(res, 400, "invalid_argument", `invalid model for ${t}`); if (v) models[t] = v; }
      if (!models.default) return fail(res, 400, "invalid_argument", "Choose at least the default model.");
      const vision = { ...(u.vision ?? {}) };
      if (u.provider === "foundry") for (const v of Object.values(models)) vision[v] ??= u.foundry?.images !== false;
      return send(res, 200, await state(await users.save({ ...u, models, vision }), sess));
    }
    if (p === "/api/portal/disconnect" && m === "POST") {
      const b = (await readJson(req, 2_000)) ?? {};
      if (!PROVIDERS.includes(b.provider)) return fail(res, 400, "invalid_argument", "unknown provider");
      await users.deleteCredential(u.id, b.provider);
      lastModels.delete(u.id);
      if (u.provider === b.provider) rejected.delete(u.id);
      return send(res, 200, await state(u.provider === b.provider ? await users.save({ ...u, provider: null, models: {} }) : u, sess));
    }
    if (p === "/api/portal/environment" && m === "GET") return send(res, 200, await environment(u));
    if (p === "/api/portal/launch" && m === "POST") {
      if (!(await aiOf(u)).models.default) return fail(res, 400, "invalid_argument", "Connect a provider and choose models first.");
      await start(u); // starts the container while the browser switches to the app
      const t = token();
      tickets.set(t, { userId: u.id, until: now() + 60_000 });
      return send(res, 200, { url: `${appOrigin}/__launch?ticket=${t}` });
    }
    if (p === "/api/portal/account" && m === "DELETE") {
      await provisioner.remove(u.id);
      for (const pr of PROVIDERS) await users.deleteCredential(u.id, pr).catch(() => {});
      await speech.deleteUser(u.id);
      await users.remove(u.id);
      endSessions(u.id, [portalSessions, appSessions]);
      ready.delete(u.id); lastModels.delete(u.id); pendingUsage.delete(u.id); lastActive.delete(u.id); rejected.delete(u.id);
      log(`user ${u.id} deleted`);
      return send(res, 200, { deleted: true }, { "set-cookie": cookie("wt_portal", "", { maxAge: 0, secure }) });
    }
    return fail(res, 404, "not_found");
  }

  async function portal(req, res, url) {
    const p = url.pathname;
    // Two ways in: the platform's own tenant (/auth/login), and accounts people create themselves (/auth/account to
    // sign in, /auth/signup to register), in a tenant of their own that can never hand out the admin role.
    const own = signUp && ["/auth/account", "/auth/signup"].includes(p);
    if ((p === "/auth/login" || own) && req.method === "GET") {
      const s = (own ? signUp : oidc).start({ create: p === "/auth/signup", returnTo: localPath(url.searchParams.get("returnTo"), portalOrigin) });
      return send(res, 302, "", { location: s.url, "set-cookie": cookie("wt_auth", s.state, { maxAge: 600, secure, sameSite: "Lax", path: "/auth" }) });
    }
    const ownBack = signUp && p === "/auth/account/callback";
    if ((p === "/auth/callback" || ownBack) && req.method === "GET") {
      try {
        const claims = await (ownBack ? signUp : oidc).finish(Object.fromEntries(url.searchParams), cookies(req).wt_auth);
        const u = await users.fromLogin(claims, ownBack ? { access: "pending" } : {});
        const admin = !ownBack && (claims.roles ?? []).includes(adminRole);
        stats.signIns++;
        log(`user ${u.id} signed in${admin ? " (admin)" : ""}`);
        // Entra sends the browser here cross-site, and browsers withhold SameSite=Strict cookies for the rest of that
        // redirect chain, so a redirect would land on the portal without the new session. This page continues as a
        // navigation of its own, started by the portal (same-site), which carries the cookie.
        const to = esc(localPath(claims.returnTo, portalOrigin));
        return send(res, 200, page("Anmeldung", `<p>Angemeldet. <a href="${to}">Weiter zur Wandtafel</a></p>`, "", `<meta http-equiv="refresh" content="0;url=${to}">`), {
          "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP,
          "set-cookie": [cookie("wt_portal", open(portalSessions, u.id, { admin, own: !!ownBack }), { maxAge, secure }), cookie("wt_auth", "", { maxAge: 0, secure, sameSite: "Lax", path: "/auth" })],
        });
      } catch (e) {
        return send(res, 401, page("Anmeldung", `<h1>Die Anmeldung hat nicht geklappt</h1><p>${esc(e?.message)}</p><p><a href="${ownBack ? "/auth/account" : "/auth/login"}">Nochmals anmelden</a></p>`), { "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP });
      }
    }
    if (p === "/auth/logout" && req.method === "GET") {
      const s = sessionOf(portalSessions, req, "wt_portal");
      if (s) endSessions(s.userId, [portalSessions, appSessions]);
      return send(res, 302, "", { location: (s?.own && signUp ? signUp : oidc).logoutUrl(`${portalOrigin}/`), "set-cookie": cookie("wt_portal", "", { maxAge: 0, secure }) });
    }
    if (!p.startsWith("/api/")) {
      // The page also greets signed-out visitors (sign-in view); the session decides what portal.js shows.
      const files = { "/": ["portal.html", TYPES[".html"]], "/portal.js": ["portal.js", TYPES[".js"]], "/portal.css": ["portal.css", TYPES[".css"]] };
      const f = files[p];
      if (!f || req.method !== "GET") return fail(res, 404, "not_found");
      const headers = { "content-type": f[1] };
      if (p === "/") headers["content-security-policy"] = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
      const file = await readFile(path.join(publicDir, f[0]));
      return send(res, 200, p === "/" && signUp ? file.toString("utf8").replace('<body class="booting">', '<body class="booting" data-sign-up>') : file, headers);
    }
    if (!csrfOk(req, portalOrigin)) return fail(res, 403, "forbidden", "cross-site request");
    const sess = sessionOf(portalSessions, req, "wt_portal");
    const u = sess ? await users.get(sess.userId) : null;
    if (!u) return send(res, 401, { error: { code: "unauthenticated", message: "Please sign in.", login: "/auth/login" } });
    if (p.startsWith("/api/admin/")) return sess.admin && hasAccess(u) ? adminApi(req, res, url, u) : fail(res, 403, "forbidden", "Admins only.");
    return portalApi(req, res, url, u, sess);
  }

  // ---------------- app ----------------
  const starting = (res) => send(res, 503, { error: { code: "starting", message: "Deine Wandtafel startet …" } }, { "retry-after": "2" });

  // AI calls with a key: answered here, so no key ever reaches a user's container.
  async function sampleHere(req, res, url, u, ai) {
    const shared = ai.source === "platform";
    const profile = shared ? sharedAi.profile : { provider: u.provider, models: u.models ?? {}, vision: u.vision ?? {}, foundry: u.foundry ?? null };
    const call = {
      limits: () => { const l = broker.limits(u.id, profile); return l.images ? { ...l, images: { ...l.images, maxImageBytes: Math.min(l.images.maxImageBytes, MAX_IMAGE_BYTES) } } : l; },
      async sample(user, request, opts) {
        try {
          if (!ai.source && sharedAi) throw unavailable(); // the operator's key cannot be read right now
          if (shared) return await sharedAi.run(user, request, opts.signal, (extra) => broker.sample(user, request, { ...opts, ...extra, profile }));
          const secret = u.provider ? await users.getCredential(user, u.provider) : null;
          const r = await broker.sample(user, request, { ...opts, profile, secret: secret ?? undefined });
          rejected.delete(user);
          return r;
        } catch (e) {
          bump(user, "aiErrors");
          // Refused by the provider itself, not a missing model or provider here.
          if (shared || e?.code !== "not_granted" || ![401, 403].includes(e.status)) throw e;
          rejected.add(user);
          throw Object.assign(new BrokerError("not_granted", "Your own key was refused by the provider."), { notice: "own_key_refused" });
        }
      },
    };
    const api = createAppApi({ store: null, assets: null, broker: call });
    if (url.pathname !== "/api/sample") return api.handle(req, res, url, u.id, { profile });
    const size = Number(req.headers["content-length"]);
    if (!Number.isFinite(size) || size < 0) return fail(res, 411, "invalid_argument", "content-length is required");
    if (size > MAX_AI_BODY) return fail(res, 413, "too_large", "request too large");
    const mine = aiCalls.get(u.id) ?? { n: 0, bytes: 0 };
    if (mine.n >= MAX_AI_CALLS || (size > SMALL_AI_BODY && (mine.bytes + size > 2 * MAX_AI_BODY || aiBytes + size > MAX_AI_BODIES))) return fail(res, 429, "rate_limited", "Too many requests at once.");
    let held = 0; // what has arrived, not what was announced: nobody blocks others with an empty promise
    const take = (n) => { held += n; mine.bytes += n; aiBytes += n; };
    let idle = null;
    const wait = () => { clearTimeout(idle); idle = setTimeout(() => req.destroy(), aiUploadIdleMs); };
    const arrived = (n) => {
      take(n); wait();
      if (size > SMALL_AI_BODY && (mine.bytes > 2 * MAX_AI_BODY || aiBytes > MAX_AI_BODIES)) throw new BrokerError("rate_limited", "Too many requests at once.");
    };
    mine.n++; aiCalls.set(u.id, mine);
    wait();
    provisioner.touch(u.id); lastActive.set(u.id, now()); bump(u.id, "aiCalls");
    try {
      const raw = await readBody(req, MAX_AI_BODY, arrived);
      clearTimeout(idle);
      let body; try { body = JSON.parse(raw.toString("utf8") || "null"); } catch { return fail(res, 400, "invalid_argument", "invalid JSON"); }
      return await api.handle(req, res, url, u.id, { profile, body });
    } finally { clearTimeout(idle); take(-held); mine.n--; if (!mine.n) aiCalls.delete(u.id); }
  }

  async function proxy(req, res, url, u) {
    const events = url.pathname === "/api/db/events";
    const isSample = url.pathname === "/api/sample" && req.method === "POST";
    // An AI call carries the key: ask Kubernetes for the pod's current address instead of trusting the short cache.
    let ip = !isSample && ready.get(u.id)?.until > now() ? ready.get(u.id).ip : null;
    if (!ip) {
      // A live-update connection never wakes a stopped container; the app reconnects after its next request.
      const s = events ? await provisioner.state(u.id) : await start(u);
      if (s.phase !== "ready") return starting(res);
      ip = s.ip;
      ready.set(u.id, { ip, until: now() + 15000 });
    }
    if (!events) { provisioner.touch(u.id); lastActive.set(u.id, now()); }
    if (isSample) bump(u.id, "aiCalls");
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!DROP.has(k) && !k.startsWith("x-wt") && !k.startsWith("sec-")) headers[k] = v;
    headers[HEADER_TOKEN] = u.podToken;
    if (url.pathname.startsWith("/api/sample")) {
      headers[HEADER_PROFILE] = encodeHeader({ provider: u.provider ?? null, models: u.models ?? {}, vision: u.vision ?? {}, foundry: u.foundry ?? null });
      if (isSample && u.provider === "github") {
        const c = await users.getCredential(u.id, u.provider);
        if (c) headers[HEADER_CREDENTIAL] = encodeHeader(c);
      }
    }
    await new Promise((resolve) => {
      const up = http.request({ host: ip, port: podPort, method: req.method, path: url.pathname + url.search, headers }, (r) => {
        const status = r.statusCode ?? 502;
        // Only plain response headers pass; the platform's own security headers and a sandbox CSP always apply.
        const h = { ...SECURITY_HEADERS, "content-security-policy": "default-src 'none'; sandbox" };
        for (const [k, v] of Object.entries(r.headers)) if (PASS_HEADERS.has(k)) h[k] = v;
        res.writeHead(status, h);
        r.pipe(res);
        // AI errors arrive inside the 200 NDJSON stream: the last line says whether the call failed.
        let tail = "";
        if (isSample) r.on("data", (c) => { tail = (tail + c).slice(-4096); });
        r.on("end", () => {
          if (isSample && /"code"\s*:\s*"not_granted"/.test(tail.trim().split("\n").pop() ?? "") && !/No model is chosen|not connected/.test(tail)) rejected.add(u.id);
          if (isSample && status < 400 && /^\{"done"/.test(tail.trim().split("\n").pop() ?? "")) rejected.delete(u.id);
          if (isSample && (status >= 400 || /"error"\s*:/.test(tail.trim().split("\n").pop() ?? ""))) bump(u.id, "aiErrors");
          resolve();
        });
        // The container went away mid-response (idle stop, restart): end the browser's response too, so the app
        // notices (EventSource reconnects, the AI call fails) instead of waiting forever.
        r.on("close", () => { if (!r.complete) { ready.delete(u.id); if (isSample) bump(u.id, "aiErrors"); res.destroy(); } resolve(); });
        r.on("error", () => {});
      });
      up.on("socket", (s) => {
        s.setKeepAlive(true, 30000);
        if (s.connecting) { const t = setTimeout(() => up.destroy(new Error("connect timeout")), 5000); s.once("connect", () => clearTimeout(t)); }
      });
      up.on("error", () => { ready.delete(u.id); if (!res.headersSent) starting(res); else res.destroy(); resolve(); });
      res.on("close", () => { if (!res.writableFinished) up.destroy(); resolve(); });
      req.pipe(up);
    });
  }

  async function app(req, res, url) {
    const p = url.pathname;
    if (p === "/__launch" && req.method === "GET") {
      const id = url.searchParams.get("ticket") ?? "", t = tickets.get(id);
      tickets.delete(id);
      // Only a navigation started by the portal (same site) may open a session: a ticket link sent to someone else
      // (cross-site, typed, bookmarked) would put that person into the sender's Wandtafel.
      const fromPortal = req.headers["sec-fetch-site"] === "same-site" && req.headers["sec-fetch-mode"] === "navigate";
      if (!t || t.until < now() || !fromPortal) return send(res, 302, "", { location: `${portalOrigin}/?expired=1` });
      return send(res, 302, "", { location: "/", "set-cookie": cookie("wt_app", open(appSessions, t.userId), { maxAge, secure }) });
    }
    if (p === "/__platform/preparing.js") return send(res, 200, await readFile(path.join(publicDir, "preparing.js")), { "content-type": TYPES[".js"] });
    if (p === "/" || p === "/index.html") {
      const u = await appUser(req);
      if (!u) return send(res, 302, "", { location: `${portalOrigin}/` });
      const s = await start(u);
      if (s.phase !== "ready") {
        return send(res, 200, page("Wandtafel wird vorbereitet", `<h1>Deine Wandtafel wird vorbereitet …</h1><p><span class="dot"></span><span class="dot"></span><span class="dot"></span></p><p>Beim ersten Mal dauert das etwa eine halbe Minute.</p>`, "/__platform/preparing.js"),
          { "content-type": TYPES[".html"], "content-security-policy": PAGE_CSP });
      }
      return serveStatic(req, res, p);
    }
    const api = p.startsWith("/api/") || p.startsWith("/_blob/") || p === "/__status";
    if (!api) return (req.method === "GET" || req.method === "HEAD") ? serveStatic(req, res, p) : fail(res, 405, "forbidden");
    if (!csrfOk(req, appOrigin)) return fail(res, 403, "forbidden", "cross-site request");
    const u = await appUser(req);
    if (!u) return fail(res, 401, "unauthenticated", "Open Wandtafel from the portal.");
    if (p === "/__status" && req.method === "GET") return send(res, 200, { phase: (await start(u)).phase });
    if (p === "/api/session" && req.method === "GET") {
      const ai = await aiOf(u);
      return send(res, 200, { user: u.email || u.name || "", provider: ai.provider, models: ai.models, portal: portalOrigin, tts: speech.enabled(), voices: speech.voices() });
    }
    if (p === "/api/tts" && req.method === "POST") return speech.handle(req, res, u.id);
    if (p === "/api/sample" || p === "/api/sample/limits") {
      if (req.method !== (p === "/api/sample" ? "POST" : "GET")) return fail(res, 405, "forbidden");
      const ai = await aiOf(u);
      if (ai.provider !== "github") return sampleHere(req, res, url, u, ai);
    }
    if (PROXIED.test(p)) return proxy(req, res, url, u);
    return fail(res, 404, "not_found");
  }

  async function handler(req, res) {
    stats.requests++;
    try {
      const url = new URL(req.url, "https://gateway");
      if (url.pathname === "/healthz") return send(res, 200, { ok: true });
      if (hostOk(req, portalHost)) return await portal(req, res, url);
      if (hostOk(req, appHost)) return await app(req, res, url);
      return fail(res, 421, "forbidden", "wrong host");
    } catch (e) { stats.errors++; log(`error: ${e?.code ?? ""} ${short(e?.message ?? e)}`); sendError(res, e); }
  }

  return { handler, forget: (id) => ready.delete(id), tick, flushUsage };
}
