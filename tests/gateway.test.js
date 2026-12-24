// Gateway end to end with fakes: Entra sign-in (fake identity provider), portal, per-user container (fake Kubernetes,
// real user-container server), proxy with token/profile/credential, idle stop and account deletion.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createStore } from "../lib/store.js";
import { createAssets } from "../lib/assets.js";
import { createBroker } from "../lib/broker/index.js";
import { BrokerError } from "../lib/broker/common.js";
import { createUserServer, HEADER_TOKEN } from "../lib/user-server.js";
import { createProvisioner } from "../lib/gateway/kube.js";
import { createOidc, externalIssuers } from "../lib/gateway/oidc.js";
import { createUsers, userIdOf } from "../lib/gateway/users.js";
import { createGateway } from "../lib/gateway/gateway.js";
import { createSharedAi, PLATFORM_ID } from "../lib/gateway/shared-ai.js";
import { createSpeech } from "../lib/speech.js";
import { VOICES } from "../lib/tts.js";
import { ROOT, APP_DIR } from "./harness.js";

const TENANT = "11111111-2222-3333-4444-555555555555", CLIENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const PUBLIC = "99999999-2222-3333-4444-555555555555", PUBLIC_CLIENT = "99999999-bbbb-cccc-dddd-eeeeeeeeeeee"; // accounts people create themselves
const listen = (handler, host = "127.0.0.1", port = 0) => new Promise((resolve, reject) => { const s = http.createServer(handler); s.once("error", reject); s.listen(port, host, () => resolve(s)); });
const jwt = (claims) => `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const setCookies = (r) => (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).filter((c) => !c.endsWith("="));

const PLATFORM_KEY = "sk-ant-the-operators-key";

async function setup(t, { podReady = true, costs = null, podHandler = null, sharedAi = null, complete = null, aiUploadIdleMs, signUp = false } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "wt-gw-"));
  const servers = [], closers = [];
  t.after(async () => { for (const s of servers) { s.closeAllConnections?.(); s.close(); } for (const c of closers) c(); await rm(dir, { recursive: true, force: true }); });

  // Fake Entra token endpoint: returns an ID token for the nonce of the pending sign-in.
  const idp = { nonce: null, claims: {}, calls: [] };
  const idpServer = await listen(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const p = new URLSearchParams(body); idp.calls.push(Object.fromEntries(p));
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ id_token: jwt({ iss: `http://127.0.0.1:${idpServer.address().port}/${TENANT}/v2.0`, aud: CLIENT, tid: TENANT, ...(req.url.startsWith(`/${PUBLIC}/`) ? { iss: `https://${PUBLIC}.ciamlogin.com/${PUBLIC}/v2.0`, aud: PUBLIC_CLIENT, tid: PUBLIC } : {}), oid: "oid-anna", name: "Anna Muster", email: "anna@example.com", nonce: idp.nonce, exp: Math.floor(Date.now() / 1000) + 3600, ...idp.claims }) }));
  });
  servers.push(idpServer);
  const authority = `http://127.0.0.1:${idpServer.address().port}`;

  // The user's container: a real user server with a fake AI provider.
  const ai = { calls: [] };
  const fakeAnthropic = { async complete(req) { ai.calls.push(req); if (complete) return complete(req); if (req.prompt === "fail") throw new Error("provider down"); req.onDelta?.("Hallo"); return { text: "Hallo", truncated: false }; }, async listModels({ auth }) { ai.listed = auth; return [{ id: "claude-test", name: "Claude Test", vision: true }]; } };
  const store = createStore({ file: path.join(dir, "store.db"), exclusive: true });
  closers.push(() => store.close());
  const id = userIdOf(TENANT, "oid-anna");
  const kubeState = { pods: new Map(), pvcs: new Map(), ready: podReady, created: [] };
  let podToken = null;
  const pod = { calls: [] };
  const userServer = await listen((req, res) => { pod.calls.push({ url: req.url, headers: { ...req.headers } }); return podHandler ? podHandler(req, res) : createUserServer({ userId: id, podToken, store, assets: createAssets({ root: path.join(dir, "assets") }), broker: createBroker({ store, secrets: { get: async () => null }, dataDir: dir, adapters: { anthropic: fakeAnthropic } }), dataDir: dir })(req, res); });
  servers.push(userServer);

  // Fake Kubernetes API.
  const kube = async (method, p, body) => {
    const name = decodeURIComponent(p.split("?")[0].split("/").pop());
    if (method === "POST" && p.endsWith("/persistentvolumeclaims")) { if (kubeState.pvcs.has(body.metadata.name)) return { status: 409 }; kubeState.pvcs.set(body.metadata.name, body); return { status: 201, body }; }
    if (method === "POST" && p.endsWith("/pods")) { if (kubeState.pods.has(body.metadata.name)) return { status: 409 }; kubeState.pods.set(body.metadata.name, body); kubeState.created.push(body); podToken = body.spec.containers[0].env.find((e) => e.name === "WT_POD_TOKEN").value; return { status: 201, body }; }
    const withStatus = (pod) => ({ ...pod, status: { phase: "Running", podIP: "127.0.0.1", startTime: "2026-12-07T17:00:00Z", conditions: [{ type: "Ready", status: kubeState.ready ? "True" : "False" }], containerStatuses: [{ restartCount: 0 }] } });
    if (method === "GET" && p.includes("/pods?")) return { status: 200, body: { items: [...kubeState.pods.values()].map(withStatus) } };
    if (method === "GET" && p.includes("/pods/")) {
      const pod = kubeState.pods.get(name);
      if (!pod) return { status: 404 };
      return { status: 200, body: withStatus(pod) };
    }
    if (method === "GET" && p.includes("/persistentvolumeclaims?")) return { status: 200, body: { items: [...kubeState.pvcs.values()].map((d) => ({ ...d, status: { phase: "Bound", capacity: { storage: "4Gi" } } })) } };
    if (method === "GET" && p.includes("/persistentvolumeclaims/")) { const d = kubeState.pvcs.get(name); return d ? { status: 200, body: { ...d, metadata: { ...d.metadata, creationTimestamp: "2026-12-07T16:59:00Z" }, status: { phase: "Bound", capacity: { storage: "4Gi" } } } } : { status: 404 }; }
    if (method === "GET" && p.endsWith("/resourcequotas/user-containers")) return { status: 200, body: { spec: { hard: { pods: "8" } }, status: { hard: { pods: "8" }, used: { pods: String(kubeState.pods.size) } } } };
    if (method === "GET" && p === "/api/v1/nodes") return { status: 200, body: { items: [{ metadata: { name: "node-1" }, status: { conditions: [{ type: "Ready", status: "True" }], allocatable: { cpu: "3860m", memory: "12Gi" }, nodeInfo: { kubeletVersion: "v1.35.9" } } }] } };
    if (method === "GET" && p === "/apis/metrics.k8s.io/v1beta1/nodes") return { status: 200, body: { items: [{ metadata: { name: "node-1" }, usage: { cpu: "386000000n", memory: "3Gi" } }] } };
    if (method === "GET" && p.startsWith("/apis/metrics.k8s.io/v1beta1/namespaces/")) return { status: 200, body: { items: [...kubeState.pods.values()].map((x) => ({ metadata: { name: x.metadata.name }, containers: [{ usage: { cpu: "12m", memory: "200Mi" } }] })) } };
    if (method === "DELETE" && p.includes("/pods/")) return { status: kubeState.pods.delete(name) ? 200 : 404 };
    if (method === "DELETE" && p.includes("/persistentvolumeclaims/")) return { status: kubeState.pvcs.delete(name) ? 200 : 404 };
    return { status: 400 };
  };
  let clock = Date.now();
  const provisioner = createProvisioner({ kube, namespace: "wandtafel-users", image: "acr.example/wandtafel-host:test", idleMs: 60_000, now: () => clock });

  const blobs = new Map(), vault = new Map();
  const blob = { get: async (n) => (blobs.has(n) ? structuredClone(blobs.get(n)) : null), put: async (n, v) => { blobs.set(n, structuredClone(v)); }, delete: async (n) => { blobs.delete(n); }, list: async (prefix) => [...blobs.keys()].filter((k) => k.startsWith(prefix)) };
  const users = createUsers({
    blob,
    vault: { get: async (n) => vault.get(n) ?? null, set: async (n, v) => { vault.set(n, v); }, delete: async (n) => { vault.delete(n); } },
  });
  const tts = { calls: [], enabled: () => true, voices: () => VOICES, async synth(user, req) { this.calls.push({ user, ...req }); return { bytes: Buffer.from("mp3"), voice: "v" }; } };

  const shared = sharedAi && createSharedAi({ blob, getKey: () => users.getCredential(PLATFORM_ID, "anthropic"), now: () => clock, ...sharedAi });
  if (sharedAi) vault.set("wt-platform-anthropic", PLATFORM_KEY);

  // Gateway on 127.0.0.1 (portal) and localhost (app), same handler and port.
  let gw;
  const g4 = await listen((q, r) => gw.handler(q, r));
  const port = g4.address().port;
  const g6 = await listen((q, r) => gw.handler(q, r), "::1", port).catch(() => null);
  servers.push(g4, ...(g6 ? [g6] : []));
  const portalHost = `127.0.0.1:${port}`, appHost = `localhost:${port}`;
  const oidc = createOidc({ tenantId: TENANT, clientId: CLIENT, redirectUri: `http://${portalHost}/auth/callback`, assertion: async () => "sa-token", authority });
  const own = signUp ? createOidc({ tenantId: PUBLIC, clientId: PUBLIC_CLIENT, redirectUri: `http://${portalHost}/auth/account/callback`, assertion: async () => "sa-token", authority, issuers: externalIssuers(PUBLIC) }) : null;
  gw = createGateway({ signUp: own, portalHost, appHost, scheme: "http", appDir: APP_DIR, publicDir: path.join(ROOT, "public"), oidc, users, provisioner, speech: createSpeech(tts), costs, sharedAi: shared, aiUploadIdleMs, version: "htest-atest", now: () => clock,
    broker: createBroker({ store: { getProfile: () => null }, secrets: { get: async () => null }, dataDir: dir, adapters: { anthropic: fakeAnthropic } }), podPort: userServer.address().port });
  return { gw, pod, blob, portal: `http://${portalHost}`, app: `http://${appHost}`, idp, ai, kubeState, provisioner, blobs, vault, id, tts, users, userPort: userServer.address().port, tick: (ms) => { clock += ms; }, getPodToken: () => podToken };
}

async function signIn(s) {
  const r0 = await fetch(s.portal + "/", { redirect: "manual" });
  assert.equal(r0.status, 200, "signed-out visitors get the portal page with its sign-in view");
  assert.match(await r0.text(), /href="\/auth\/login"/);
  const r1 = await fetch(s.portal + "/auth/login", { redirect: "manual" });
  const to = new URL(r1.headers.get("location"));
  assert.match(to.pathname, new RegExp(`/${TENANT}/oauth2/v2.0/authorize$`));
  assert.equal(to.searchParams.get("client_id"), CLIENT);
  assert.equal(to.searchParams.get("code_challenge_method"), "S256");
  s.idp.nonce = to.searchParams.get("nonce");
  const authCookie = setCookies(r1).join("; ");
  assert.match(r1.headers.getSetCookie()[0], /wt_auth=.*Path=\/auth; HttpOnly; SameSite=Lax/);
  const r2 = await fetch(`${s.portal}/auth/callback?code=abc&state=${to.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: authCookie } });
  // Not a redirect: browsers drop SameSite=Strict cookies on redirects that continue Entra's cross-site chain.
  assert.equal(r2.status, 200);
  assert.match(await r2.text(), /<meta http-equiv="refresh" content="0;url=\/">/);
  assert.match(r2.headers.getSetCookie().find((c) => c.startsWith("wt_portal=")), /HttpOnly; SameSite=Strict/);
  assert.equal(s.idp.calls.at(-1).client_assertion, "sa-token", "the gateway authenticates with its service account token");
  assert.equal(s.idp.calls.at(-1).client_secret, undefined);
  assert.ok(s.idp.calls.at(-1).code_verifier);
  return setCookies(r2).filter((c) => c.startsWith("wt_portal=")).join("; ");
}
// What a browser sends when the portal opens the app (same site, a navigation). Node's fetch replaces sec-fetch-mode,
// so launch links are opened with http.request.
const FROM_PORTAL = { "sec-fetch-site": "same-site", "sec-fetch-mode": "navigate" };
function openLink(url, headers = FROM_PORTAL) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { headers }, (res) => {
      res.resume();
      const raw = res.headers["set-cookie"] ?? [];
      resolve({ status: res.statusCode, location: res.headers.location, raw, cookie: raw.map((c) => c.split(";")[0]).filter((c) => !c.endsWith("=")).join("; ") });
    });
    req.on("error", reject); req.end();
  });
}
const J = (cookie, method = "GET", body) => ({ method, headers: { cookie, "x-wt": "1", ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

test("gateway: Entra sign-in, portal, container per user, proxy with credential, idle stop, account deletion", async (t) => {
  const s = await setup(t);
  assert.equal((await fetch(s.portal + "/api/portal/state", { headers: { "x-wt": "1" } })).status, 401);
  const pc = await signIn(s);
  let st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.user, "anna@example.com");
  assert.equal(st.signOut, "/auth/logout");
  assert.equal(st.admin, false);
  assert.equal(st.previousLogin, null, "first visit");
  assert.equal(st.environment.phase, "absent");
  assert.equal(st.environment.disk, null, "brand new: no environment yet");
  assert.equal((await fetch(s.portal + "/api/admin/overview", J(pc))).status, 403, "admins only");

  st = await (await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic", secret: "sk-ant-secret-value" }))).json();
  assert.equal(st.provider, "anthropic");
  assert.equal(s.ai.listed.apiKey, "sk-ant-secret-value");
  assert.equal(s.vault.get(`wt-${s.id}-anthropic`), "sk-ant-secret-value", "credential in Key Vault");
  assert.equal(JSON.stringify([...s.blobs.values()]).includes("sk-ant"), false, "never in the profile");
  st = await (await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test" } }))).json();
  assert.equal(st.models.default, "claude-test");

  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
  const pod = s.kubeState.created[0];
  assert.equal(pod.spec.runtimeClassName, "kata-vm-isolation");
  assert.equal(pod.spec.automountServiceAccountToken, false);
  assert.equal(pod.spec.containers[0].image, "acr.example/wandtafel-host:test");
  assert.equal(JSON.stringify(pod).includes("sk-ant"), false, "the container gets no credential");
  assert.ok(s.kubeState.pvcs.has(`wt-u-${s.id}-data`));

  const l = await openLink(url);
  const ac = l.cookie;
  assert.match(l.raw[0], /wt_app=.*HttpOnly; SameSite=Strict/);
  const home = await fetch(s.app + "/", { headers: { cookie: ac } });
  assert.match(await home.text(), /__platform\/runtime\.js/);
  const sess = await (await fetch(s.app + "/api/session", J(ac))).json();
  assert.equal(sess.provider, "anthropic");
  assert.equal(sess.tts, true);

  assert.equal((await fetch(s.app + "/api/db/doc?path=lessons/a", J(ac, "PUT", { t: "Hallo" }))).status, 200);
  assert.deepEqual((await (await fetch(s.app + "/api/db/doc?path=lessons/a", J(ac))).json()).data, { t: "Hallo" });
  const sample = await (await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "Erkläre", modelTier: "default" }))).text();
  assert.match(sample, /"done":true/);
  assert.equal(s.ai.calls[0].auth.apiKey, "sk-ant-secret-value", "the credential travels only with the AI call");
  assert.equal(s.ai.calls[0].model, "claude-test");
  assert.equal((await (await fetch(s.app + "/api/sample/limits", J(ac))).json()).images.maxCount, 5);
  assert.equal((await fetch(s.app + "/api/tts", J(ac, "POST", { text: "Hallo", language: "de" }))).status, 200);
  assert.equal(s.tts.calls[0].user, s.id);

  // The portal shows the environment: running, with its disk and how much of it is used.
  const env = await (await fetch(s.portal + "/api/portal/environment", J(pc))).json();
  assert.equal(env.phase, "ready");
  assert.equal(env.disk.capacity, 4 * 1024 ** 3);
  assert.equal(env.disk.createdAt, "2026-12-07T16:59:00Z");
  assert.ok(env.disk.total > 0 && env.disk.used >= 0, "disk use from the container");
  st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.usage.aiCalls, 1, "AI calls are counted");
  // Usage reaches the user record and survives a later profile save.
  await s.gw.flushUsage();
  const month = new Date().toISOString().slice(0, 7);
  assert.equal(s.blobs.get(`users/${s.id}.json`).usage[month].aiCalls, 1);
  await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test", quick: "claude-test" } }));
  assert.equal(s.blobs.get(`users/${s.id}.json`).usage[month].aiCalls, 1, "a portal save keeps the counters");
  assert.ok(s.blobs.get(`users/${s.id}.json`).lastActive, "last activity is kept");

  // The container answers only with the gateway's token.
  const direct = await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`);
  assert.equal(direct.status, 403);
  const wrong = await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`, { headers: { [HEADER_TOKEN]: "x".repeat(43) } });
  assert.equal(wrong.status, 403);
  assert.equal((await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`, { headers: { [HEADER_TOKEN]: s.getPodToken() } })).status, 200);

  // Idle: stopped after the idle time; the disk stays.
  s.tick(30_000); assert.deepEqual(await s.provisioner.reap(), []);
  assert.deepEqual(s.provisioner.running(), [s.id]);
  s.gw.tick(1); s.gw.tick(1);
  assert.equal((await (await fetch(s.portal + "/api/portal/state", J(pc))).json()).usage.minutes, 2, "running minutes are counted");
  s.tick(61_000); assert.deepEqual(await s.provisioner.reap(), [s.id]);
  s.gw.forget(s.id); // as the gateway's reaper does
  assert.equal(s.kubeState.pods.size, 0);
  assert.ok(s.kubeState.pvcs.has(`wt-u-${s.id}-data`));
  const resting = await (await fetch(s.portal + "/api/portal/environment", J(pc))).json();
  assert.equal(resting.phase, "absent");
  assert.ok(resting.disk, "resting: the disk is still there");
  // The live-update connection does not wake it; a normal request does.
  assert.equal((await fetch(s.app + "/api/db/events", J(ac))).status, 503);
  assert.equal(s.kubeState.pods.size, 0);
  assert.equal((await fetch(s.app + "/api/db/doc?path=lessons/a", J(ac))).status, 503, "starting again");
  assert.equal(s.kubeState.pods.size, 1);
  assert.deepEqual((await (await fetch(s.app + "/api/db/doc?path=lessons/a", J(ac))).json()).data, { t: "Hallo" }, "the data survived on the disk");

  // Deleting the account removes container, disk, credentials and profile.
  const del = await fetch(s.portal + "/api/portal/account", J(pc, "DELETE"));
  assert.equal(del.status, 200);
  assert.equal(s.kubeState.pods.size + s.kubeState.pvcs.size, 0);
  assert.equal(s.vault.size, 0);
  assert.equal(s.blobs.size, 0);
  assert.equal((await fetch(s.portal + "/api/portal/state", J(pc))).status, 401);
  assert.equal((await fetch(s.app + "/api/session", J(ac))).status, 401);
});

test("gateway: while the container starts, the app shows a waiting page and API calls answer 503 starting", async (t) => {
  const s = await setup(t, { podReady: false });
  const pc = await signIn(s);
  await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic", secret: "sk-ant-x" }));
  await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test" } }));
  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
  const ac = (await openLink(url)).cookie;
  const home = await fetch(s.app + "/", { headers: { cookie: ac } });
  assert.match(await home.text(), /wird vorbereitet/);
  assert.match(home.headers.get("content-security-policy"), /script-src 'self'/);
  const r = await fetch(s.app + "/api/db/doc?path=a/b", J(ac));
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error.code, "starting");
  assert.equal((await (await fetch(s.app + "/__status", J(ac))).json()).phase, "starting");
  s.kubeState.ready = true;
  assert.equal((await (await fetch(s.app + "/__status", J(ac))).json()).phase, "ready");
});

test("gateway: sign-in is refused for another tenant or audience, a wrong state and replayed callbacks", async (t) => {
  const s = await setup(t);
  for (const claims of [{ tid: "other-tenant" }, { aud: "someone-else" }, { exp: 1 }]) {
    s.idp.claims = claims;
    const r1 = await fetch(s.portal + "/auth/login", { redirect: "manual" });
    const to = new URL(r1.headers.get("location"));
    s.idp.nonce = to.searchParams.get("nonce");
    const r2 = await fetch(`${s.portal}/auth/callback?code=x&state=${to.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: setCookies(r1).join("; ") } });
    assert.equal(r2.status, 401, JSON.stringify(claims));
  }
  s.idp.claims = {};
  const r1 = await fetch(s.portal + "/auth/login", { redirect: "manual" });
  const state = new URL(r1.headers.get("location")).searchParams.get("state");
  assert.equal((await fetch(`${s.portal}/auth/callback?code=x&state=${state}`, { redirect: "manual" })).status, 401, "state not bound to this browser");
  assert.equal((await fetch(`${s.portal}/auth/callback?code=x&state=${state}`, { redirect: "manual", headers: { cookie: `wt_auth=${state}` } })).status, 401, "a state works only once");
  assert.equal((await fetch(s.portal + "/api/portal/state", { headers: { "x-wt": "1", cookie: "wt_portal=forged" } })).status, 401);
  const host = await fetch(s.portal.replace("127.0.0.1", "localhost") + "/api/portal/state", { headers: { "x-wt": "1" } });
  assert.equal(host.status, 401, "the app host has no portal API");
});

test("gateway: the admin role opens an overview of people, load and costs; nothing secret in it", async (t) => {
  const fakeCosts = { calls: 0, async get({ refresh } = {}) { this.calls++; this.refresh = refresh; return { available: true, currency: "CHF", monthToDate: 12.5, forecast: 40, budget: 100, byService: [{ service: "Virtual Machines", cost: 10 }], daily: [], dataThrough: "2026-12-06" }; } };
  const s = await setup(t, { costs: fakeCosts });
  s.idp.claims = { roles: ["Wandtafel.Admin"] };
  const pc = await signIn(s);
  const st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.admin, true);
  await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic", secret: "sk-ant-admin-secret" }));
  await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test" } }));
  await fetch(s.portal + "/api/portal/launch", J(pc, "POST"));

  const o = await (await fetch(s.portal + "/api/admin/overview", J(pc))).json();
  assert.equal(o.gateway.version, "htest-atest");
  assert.equal(o.totals.people, 1);
  assert.equal(o.totals.running, 1);
  assert.deepEqual(o.places, { used: 1, max: 8 });
  assert.equal(o.nodes[0].cpu.used, 386);
  assert.equal(o.nodes[0].cpu.allocatable, 3860);
  assert.equal(o.nodes[0].memory.used, 3 * 1024 ** 3);
  const p = o.people[0];
  assert.equal(p.email, "anna@example.com");
  assert.equal(p.environment, "ready");
  assert.equal(p.provider, "anthropic");
  assert.equal(p.cpu, 12);
  assert.equal(p.memory, 200 * 1024 ** 2);
  assert.ok(p.disk.total > 0, "disk use asked from the container");
  assert.equal(p.signedIn, true);
  // The container reports the real disk of the test machine (statfs); a nearly full CI runner must not fail this test.
  assert.equal(o.warnings.filter((w) => w.level !== "info" && w.code !== "disk_almost_full").length, 0, JSON.stringify(o.warnings));
  const raw = JSON.stringify(o);
  assert.equal(raw.includes("sk-ant"), false, "no AI key");
  assert.equal(raw.includes(s.getPodToken()), false, "no container token");

  const c = await (await fetch(s.portal + "/api/admin/costs?refresh=1", J(pc))).json();
  assert.equal(c.monthToDate, 12.5);
  assert.equal(fakeCosts.refresh, true);
  // An app session does not open the admin API, and the app host has none.
  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
  const ac = (await openLink(url)).cookie;
  assert.equal((await fetch(s.app + "/api/admin/overview", J(ac))).status, 404);
  assert.equal((await fetch(s.portal + "/api/admin/overview", J(ac))).status, 401);
});

test("gateway: a returning person sees the previous sign-in; without the role there is no admin view", async (t) => {
  const s = await setup(t);
  s.idp.claims = { roles: ["Wandtafel.User"] };
  await signIn(s);
  const pc = await signIn(s);
  const st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.ok(st.previousLogin, "second visit");
  assert.equal(st.admin, false);
  assert.equal((await fetch(s.portal + "/api/admin/costs", J(pc))).status, 403);
});

// A signed-in person with a provider, models and an app session.
async function ready(s) {
  const pc = await signIn(s);
  await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic", secret: "sk-ant-secret-value" }));
  await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test" } }));
  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
  return { pc, url, ac: (await openLink(url)).cookie };
}

test("gateway: after sign-in only paths on the portal itself (no way out with \\, tabs or //)", async (t) => {
  const s = await setup(t);
  for (const [returnTo, expected] of [["/%5Cevil.example/x", "/"], ["/%09/evil.example", "/"], ["/%5C%5Cevil.example", "/"], ["//evil.example", "/"], ["https://evil.example", "/"], ["/?expired=1", "/?expired=1"], ["/%23admin", "/#admin"]]) {
    const r1 = await fetch(`${s.portal}/auth/login?returnTo=${returnTo}`, { redirect: "manual" });
    const to = new URL(r1.headers.get("location"));
    s.idp.nonce = to.searchParams.get("nonce");
    const r2 = await fetch(`${s.portal}/auth/callback?code=x&state=${to.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: setCookies(r1).join("; ") } });
    const target = /content="0;url=([^"]*)"/.exec(await r2.text())[1].replace(/&amp;/g, "&");
    assert.equal(target, expected, returnTo);
    assert.equal(new URL(target, s.portal + "/auth/callback").origin, s.portal, returnTo);
  }
});

test("gateway: a launch link only works when the portal opens it (a forwarded link does not swap sessions)", async (t) => {
  const s = await setup(t);
  const pc = await signIn(s);
  await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic", secret: "sk-ant-x" }));
  await fetch(s.portal + "/api/portal/profile", J(pc, "PUT", { models: { default: "claude-test" } }));
  for (const headers of [{}, { "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" }, { "sec-fetch-site": "none", "sec-fetch-mode": "navigate" }, { "sec-fetch-site": "same-origin", "sec-fetch-mode": "navigate" }, { "sec-fetch-site": "same-site", "sec-fetch-mode": "cors" }]) {
    const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
    const r = await openLink(url, headers);
    assert.equal(r.status, 302, JSON.stringify(headers));
    assert.equal(r.location, `${s.portal}/?expired=1`);
    assert.equal(r.cookie, "", "no session");
    assert.equal((await openLink(url)).location, `${s.portal}/?expired=1`, "and the ticket is used up");
  }
});

test("gateway: when the container breaks off a response, the browser's response ends too", async (t) => {
  let mode = "events";
  const s = await setup(t, { podHandler: (req, res) => {
    if (req.url.startsWith("/api/db/events") || req.url.startsWith("/api/sample")) {
      res.writeHead(200, { "content-type": mode === "events" ? "text/event-stream" : "application/x-ndjson" });
      res.write(mode === "events" ? ": ok\n\n" : '{"d":"Hal"}\n');
      setTimeout(() => res.socket.destroy(), 50);
      return;
    }
    res.writeHead(404); res.end();
  } });
  const { ac } = await ready(s);
  const u = await s.users.get(s.id);
  await s.users.save({ ...u, provider: "github" }); // only GitHub Copilot's calls run in the container
  for (mode of ["events", "sample"]) {
    const r = await fetch(s.app + (mode === "events" ? "/api/db/events" : "/api/sample"), mode === "events" ? J(ac) : J(ac, "POST", { prompt: "x" }));
    assert.equal(r.status, 200);
    const outcome = await Promise.race([r.text().then(() => "ended", () => "ended"), new Promise((res) => setTimeout(() => res("still open"), 3000))]);
    assert.equal(outcome, "ended", mode);
  }
});

test("gateway: only plain response headers pass from a container; the platform's security headers always apply", async (t) => {
  const s = await setup(t, { podHandler: (req, res) => {
    res.writeHead(200, { "content-type": "text/html", "set-cookie": "wt_portal=fixed; Domain=example", location: "https://evil.example/", "content-security-policy": "default-src *", "x-custom": "1" });
    res.end("<script>alert(1)</script>");
  } });
  const { ac } = await ready(s);
  const r = await fetch(s.app + "/_blob/a0123456789abcdef01234567", J(ac));
  assert.equal(r.headers.get("set-cookie"), null);
  assert.equal(r.headers.get("location"), null);
  assert.equal(r.headers.get("x-custom"), null);
  assert.equal(r.headers.get("content-security-policy"), "default-src 'none'; sandbox");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
});

test("gateway: AI errors inside the answer stream are counted", async (t) => {
  const s = await setup(t);
  const { pc, ac } = await ready(s);
  await (await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "fail", modelTier: "default" }))).text();
  await (await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "ok", modelTier: "default" }))).text();
  const st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.usage.aiCalls, 2);
  assert.equal(st.usage.aiErrors, 1);
});

// ---------- AI at the operator's cost ----------
const answer = (usage = { input: 1000, output: 1000 }) => async (req) => { req.onUsage?.({ input: usage.input }); req.onDelta?.("Hallo"); req.onUsage?.({ output: usage.output, final: true }); return { text: "Hallo", truncated: false }; };
const ask = async (s, ac, body = { prompt: "Was ist Licht?" }) => (await (await fetch(s.app + "/api/sample", J(ac, "POST", body))).text()).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
async function guest(s) {
  const pc = await signIn(s);
  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(pc, "POST"))).json();
  return { pc, ac: (await openLink(url)).cookie, state: async () => (await fetch(s.portal + "/api/portal/state", J(pc))).json() };
}

test("platform AI: works without a key of one's own; the operator's key reaches neither browser nor container", async (t) => {
  const s = await setup(t, { sharedAi: {}, complete: answer() });
  s.idp.claims = { roles: ["Wandtafel.Admin"] };
  const { pc, ac, state } = await guest(s);
  assert.equal((await ask(s, ac)).done, true);
  assert.equal(s.ai.calls[0].auth.apiKey, PLATFORM_KEY);
  assert.equal(s.ai.calls[0].model, "claude-sonnet-5-6", "the operator chooses the model");
  await fetch(s.app + "/api/db/collection?path=lessons", J(ac));
  assert.ok(s.pod.calls.length > 0, "the container was used");
  assert.ok(!s.pod.calls.some((c) => c.url.startsWith("/api/sample")), "no AI call goes through the container");
  const st = await state();
  assert.equal(st.provider, "platform");
  assert.ok(st.platformAi.today > 0 && st.platformAi.today < 1);
  const seen = [JSON.stringify(st), JSON.stringify(s.pod.calls), JSON.stringify(s.kubeState.created), JSON.stringify([...s.blobs])];
  for (const p of ["/api/portal/state", "/api/portal/environment", "/api/admin/overview"]) seen.push(await (await fetch(s.portal + p, J(pc))).text());
  for (const p of ["/api/session", "/api/sample/limits"]) seen.push(await (await fetch(s.app + p, J(ac))).text());
  for (const x of seen) assert.ok(!x.includes("operators-key") && !x.includes(encodeURIComponent(PLATFORM_KEY)) && !x.includes(Buffer.from(PLATFORM_KEY).toString("base64").slice(0, 20)));
});

test("own keys: the call runs in the gateway, the key never reaches the container", async (t) => {
  const s = await setup(t);
  const { ac } = await ready(s);
  assert.equal((await ask(s, ac)).done, true);
  assert.equal(s.ai.calls.at(-1).auth.apiKey, "sk-ant-secret-value");
  await fetch(s.app + "/api/db/collection?path=lessons", J(ac));
  assert.ok(s.pod.calls.length > 0 && !s.pod.calls.some((c) => c.headers["x-wt-credential"]));
});

test("own key wins; a refused own key is reported and never replaced by the operator's; switching back is a choice", async (t) => {
  let refuse = false;
  const s = await setup(t, { sharedAi: {}, complete: (req) => { if (refuse && req.auth.apiKey !== PLATFORM_KEY) throw new BrokerError("not_granted", "invalid x-api-key", 401); return answer()(req); } });
  const { pc, ac } = await ready(s);
  await ask(s, ac);
  assert.equal(s.ai.calls.at(-1).auth.apiKey, "sk-ant-secret-value");
  refuse = true;
  const { error } = await ask(s, ac);
  assert.equal(error.code, "not_granted");
  assert.equal(error.notice, "own_key_refused");
  assert.equal((await ask(s, ac)).error.notice, "own_key_refused", "also the next time");
  assert.equal((await ask(s, ac)).error.notice, "own_key_refused", "also the next time");
  assert.ok(!s.ai.calls.some((c) => c.auth.apiKey === PLATFORM_KEY), "nothing was paid by the operator");
  let st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.keyRejected, true);
  st = await (await fetch(s.portal + "/api/portal/platform-ai", J(pc, "POST", {}))).json();
  assert.equal(st.provider, "platform");
  assert.equal(st.connected.anthropic, true, "the own key stays saved");
  assert.equal((await ask(s, ac)).done, true);
  assert.equal(s.ai.calls.at(-1).auth.apiKey, PLATFORM_KEY);
  st = await (await fetch(s.portal + "/api/portal/connect", J(pc, "POST", { provider: "anthropic" }))).json();
  assert.deepEqual([st.provider, st.models.default, st.keyRejected], ["anthropic", "claude-test", false], "the model choice comes back too");
});

test("platform AI: daily limit per person, a new day, and deleting the account does not reset it", async (t) => {
  // Sonnet: 1000 in + 1000 out = 0.012 USD per call.
  const s = await setup(t, { sharedAi: { dayLimit: 0.02 }, complete: answer() });
  const { pc, ac, state } = await guest(s);
  assert.equal((await ask(s, ac)).done, true);
  assert.equal((await ask(s, ac)).done, true);
  const { error } = await ask(s, ac);
  assert.deepEqual([error.code, error.notice], ["rate_limited", "platform_day_limit"]);
  assert.equal((await state()).platformAi.limitReached, true);
  assert.equal(s.ai.calls.length, 2);
  await fetch(s.portal + "/api/portal/account", J(pc, "DELETE", { confirm: "delete" }));
  const again = await guest(s);
  assert.equal((await ask(s, again.ac)).error?.notice, "platform_day_limit");
  s.tick(24 * 3600_000);
  const next = await guest(s);
  assert.equal((await ask(s, next.ac)).done, true);
});

test("platform AI: no provider details of the operator's account reach a person", async (t) => {
  const s = await setup(t, { sharedAi: {}, complete: () => { throw new BrokerError("not_granted", "org guy-secret-org: invalid x-api-key"); } });
  const { ac } = await guest(s);
  const { error } = await ask(s, ac);
  assert.equal(error.code, "failed");
  assert.ok(!JSON.stringify(error).includes("guy-secret-org"));
});

test("AI calls: oversized requests and requests without a length are refused before they are read", async (t) => {
  const s = await setup(t, { sharedAi: {}, complete: answer() });
  const { ac } = await guest(s);
  const send = (headers) => new Promise((resolve, reject) => { const r = http.request(s.app + "/api/sample", { method: "POST", headers: { cookie: ac, "x-wt": "1", "content-type": "application/json", ...headers } }, (res) => { res.resume(); resolve(res.statusCode); r.destroy(); }); r.on("error", reject); r.flushHeaders(); });
  assert.equal(await send({ "content-length": 40 * 1024 * 1024 }), 413);
  assert.equal(await send({ "transfer-encoding": "chunked" }), 411);
});

test("own keys: no method on the AI paths hands the key to the container", async (t) => {
  const s = await setup(t);
  const { ac } = await ready(s);
  await fetch(s.app + "/api/db/collection?path=lessons", J(ac));
  for (const p of ["/api/sample", "/api/sample/limits"]) for (const m of ["GET", "PUT", "PATCH", "DELETE", "HEAD", "POST"]) await (await fetch(s.app + p, J(ac, m, ["GET", "HEAD"].includes(m) ? undefined : { prompt: "x" }))).text();
  assert.ok(!s.pod.calls.some((c) => c.headers["x-wt-credential"] || c.url.startsWith("/api/sample")));
});

test("AI access: a missing model, provider or platform key is not called a refused key", async (t) => {
  const s = await setup(t, { sharedAi: {}, complete: answer() });
  const { pc, ac } = await ready(s);
  const u = await s.users.get(s.id);
  await s.users.save({ ...u, models: {} });
  let { error } = await ask(s, ac);
  assert.deepEqual([error.code, error.notice], ["not_granted", undefined]);
  await s.users.save({ ...u, provider: null, models: {} });
  s.vault.delete("wt-platform-anthropic"); s.users.sweepCredentials(); await s.users.deleteCredential("platform", "anthropic");
  ({ error } = await ask(s, ac));
  assert.deepEqual([error.code, error.notice], ["failed", "platform_unavailable"]);
  assert.equal((await (await fetch(s.portal + "/api/portal/state", J(pc))).json()).keyRejected, false);
});

test("credentials: a slow read cannot bring back a deleted key", async () => {
  let release; const vault = new Map([["wt-a-anthropic", "OLD"]]);
  const users = createUsers({ blob: {}, vault: { get: async (n) => { const v = vault.get(n) ?? null; if (release === undefined) await new Promise((r) => { release = r; }); return v; }, delete: async (n) => { vault.delete(n); } } });
  const slow = users.getCredential("a", "anthropic");
  await new Promise((r) => setTimeout(r, 5));
  await users.deleteCredential("a", "anthropic"); release(); await slow;
  assert.equal(await users.getCredential("a", "anthropic"), null);
});

test("AI calls: announced but unsent uploads block nobody", async (t) => {
  const s = await setup(t, { sharedAi: {}, complete: answer() });
  const { ac } = await guest(s);
  const open = [1, 2, 3].map(() => { const r = http.request(s.app + "/api/sample", { method: "POST", headers: { cookie: ac, "x-wt": "1", "content-type": "application/json", "content-length": 27 * 1024 * 1024 } }); r.on("error", () => {}); r.write("{"); return r; });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal((await ask(s, ac)).done, true);
  for (const r of open) r.destroy();
});

test("AI calls: a stalled upload ends and gives its place back; large ones together stay within the memory cap", async (t) => {
  let hold = true; const waiting = [];
  const s = await setup(t, { sharedAi: {}, aiUploadIdleMs: 200, complete: async (req) => { if (hold && req.images.length) await new Promise((r) => waiting.push(r)); return answer()(req); } });
  const { ac } = await guest(s);
  const stalled = [1, 2, 3, 4].map(() => { const r = http.request(s.app + "/api/sample", { method: "POST", headers: { cookie: ac, "x-wt": "1", "content-type": "application/json", "content-length": 5_000_000 } }); r.on("error", () => {}); r.write("{"); return r; });
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "x" }))).status, 429, "four calls are in progress");
  await new Promise((r) => setTimeout(r, 400));
  assert.equal((await ask(s, ac)).done, true, "the stalled ones are gone");
  for (const r of stalled) r.destroy();
  const big = { prompt: "x", modelTier: "quick", images: [{ mediaType: "image/png", data: "A".repeat(25_000_000) }] };
  const calls = [1, 2, 3].map(() => fetch(s.app + "/api/sample", J(ac, "POST", big)).then(async (r) => { const status = r.status; if (status === 200) await r.text(); return status; }, () => "cut"));
  await new Promise((r) => { const i = setInterval(() => { if (waiting.length >= 2) { clearInterval(i); r(); } }, 20); });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(waiting.length, 2, "two large calls of one person at a time");
  hold = false; for (const go of waiting) go();
  assert.equal((await Promise.all(calls)).filter((x) => x === 200).length, 2);
});

// ---------------- Accounts people create themselves ----------------
async function register(s, { oid = "oid-lea", name = "Lea Muster", email = "lea@example.org", claims = {}, path: p = "/auth/signup" } = {}) {
  const r1 = await fetch(s.portal + p, { redirect: "manual" });
  const to = new URL(r1.headers.get("location"));
  s.idp.nonce = to.searchParams.get("nonce"); s.idp.claims = { oid, name, email, ...claims };
  const r2 = await fetch(`${s.portal}/auth/account/callback?code=abc&state=${to.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: setCookies(r1).join("; ") } });
  s.idp.claims = {};
  return { to, status: r2.status, cookie: setCookies(r2).filter((c) => c.startsWith("wt_portal=")).join("; "), id: userIdOf(claims.tid ?? PUBLIC, oid) };
}
async function adminIn(s) { s.idp.claims = { roles: ["Wandtafel.Admin"] }; const c = await signIn(s); s.idp.claims = {}; return c; }
// `from`: what the admin saw; without it, the current state.
const decide = async (s, cookie, id, access, from) => fetch(s.portal + "/api/admin/access", J(cookie, "POST", { id, access, from: from ?? (await s.users.get(String(id)))?.access ?? "approved" }));
const stateOf = async (s, cookie) => (await fetch(s.portal + "/api/portal/state", J(cookie))).json();
const openApp = async (s, cookie) => { const { url } = await (await fetch(s.portal + "/api/portal/launch", J(cookie, "POST", {}))).json(); return (await openLink(url)).cookie; };

test("own accounts: registering waits for an admin; until then no container, no AI and no keys", async (t) => {
  const s = await setup(t, { signUp: true, sharedAi: { dayLimit: 1, monthLimit: 50 } });
  const lea = await register(s);
  assert.equal(lea.status, 200);
  assert.ok(lea.to.pathname.startsWith(`/${PUBLIC}/`)); assert.equal(lea.to.searchParams.get("prompt"), "create");
  const st = await stateOf(s, lea.cookie);
  assert.deepEqual(st, { user: "lea@example.org", userName: "Lea Muster", access: "pending", note: "", signOut: "/auth/logout" });
  for (const [p, m] of [["launch", "POST"], ["connect", "POST"], ["platform-ai", "POST"], ["disconnect", "POST"], ["profile", "PUT"]]) assert.equal((await fetch(`${s.portal}/api/portal/${p}`, J(lea.cookie, m, { provider: "anthropic", secret: "sk-ant-x" }))).status, 403, p);
  assert.equal((await fetch(s.portal + "/api/portal/environment", J(lea.cookie))).status, 403);
  assert.equal(s.kubeState.created.length, 0); assert.equal(s.ai.calls.length, 0); assert.equal(s.vault.size, 1, "only the operator's key");
  assert.equal((await (await fetch(s.portal + "/api/portal/request", J(lea.cookie, "POST", { note: "  Ich kenne Albrecht. " + "x".repeat(900) }))).json()).note.length, 500);

  const boss = await adminIn(s);
  assert.equal((await stateOf(s, boss)).requests, 1);
  const o = await (await fetch(s.portal + "/api/admin/overview", J(boss))).json();
  assert.equal(o.requests.length, 1); assert.equal(o.requests[0].email, "lea@example.org"); assert.match(o.requests[0].note, /^Ich kenne Albrecht/);
  assert.ok(!o.people.some((p) => p.id === lea.id)); assert.doesNotMatch(JSON.stringify(o), /podToken/);
  const after = await (await decide(s, boss, lea.id, "approved")).json();
  assert.equal(after.requests.length, 0); assert.ok(after.people.some((p) => p.id === lea.id));

  assert.equal((await stateOf(s, lea.cookie)).provider, "platform", "approved without signing in again");
  const ac = await openApp(s, lea.cookie);
  assert.equal((await ask(s, ac)).error, undefined); assert.equal(s.ai.calls.length, 1);
  assert.equal((await stateOf(s, (await register(s, { path: "/auth/account" })).cookie)).access, undefined, "a later sign-in keeps the approval");
});

test("own accounts: declining ends app sessions, open links and the container at once, and signing in again changes nothing", async (t) => {
  const s = await setup(t, { signUp: true, sharedAi: { dayLimit: 1, monthLimit: 50 } });
  const lea = await register(s), boss = await adminIn(s);
  await decide(s, boss, lea.id, "approved");
  const ac = await openApp(s, lea.cookie);
  const { url } = await (await fetch(s.portal + "/api/portal/launch", J(lea.cookie, "POST", {}))).json();
  assert.equal(s.kubeState.pods.size, 1);
  assert.equal((await decide(s, boss, lea.id, "declined")).status, 200);
  assert.equal(s.kubeState.pods.size, 0); assert.equal(s.kubeState.pvcs.size, 1, "the data stays");
  assert.equal((await fetch(s.app + "/api/session", J(ac))).status, 401);
  assert.equal((await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "x" }))).status, 401);
  assert.match((await openLink(url)).location, /expired=1/);
  assert.equal((await stateOf(s, lea.cookie)).access, "declined");
  assert.equal((await stateOf(s, (await register(s)).cookie)).access, "declined");
  await fetch(s.portal + "/api/portal/request", J(lea.cookie, "POST", { note: "bitte" }));
  assert.equal((await s.users.get(lea.id)).accessNote, undefined);
  assert.equal(s.kubeState.pods.size, 0);
  // Deleting the account does not lift the block; only the decision remains, without name, email or key.
  assert.equal((await fetch(s.portal + "/api/portal/account", J(lea.cookie, "DELETE"))).status, 200);
  assert.deepEqual(s.blobs.get(`users/${lea.id}.json`), { id: lea.id, access: "declined" });
  assert.deepEqual((await (await fetch(s.portal + "/api/admin/overview", J(boss))).json()).declined, []);
  const again = await register(s);
  assert.equal((await stateOf(s, again.cookie)).access, "declined");
  assert.equal((await decide(s, boss, lea.id, "approved")).status, 200);
  assert.equal((await ask(s, await openApp(s, again.cookie))).error, undefined, "a full account again");
});

test("own accounts: the app checks the decision on every request, not only the session", async (t) => {
  const s = await setup(t, { signUp: true, sharedAi: { dayLimit: 1, monthLimit: 50 } });
  const lea = await register(s), boss = await adminIn(s);
  await decide(s, boss, lea.id, "approved");
  const ac = await openApp(s, lea.cookie);
  await s.users.setAccess(lea.id, "declined"); // the session is still there
  assert.equal((await fetch(s.app + "/api/sample", J(ac, "POST", { prompt: "x" }))).status, 401);
  assert.equal((await fetch(s.app + "/", { redirect: "manual", headers: { cookie: ac } })).status, 302);
});

test("own accounts: never admins, only admins decide, nobody about themselves", async (t) => {
  const s = await setup(t, { signUp: true });
  const lea = await register(s, { claims: { roles: ["Wandtafel.Admin"] } }), boss = await adminIn(s);
  assert.equal((await decide(s, lea.cookie, lea.id, "approved")).status, 403);
  assert.equal((await fetch(s.portal + "/api/admin/access", { method: "POST", headers: { cookie: boss, "content-type": "application/json" }, body: JSON.stringify({ id: lea.id, from: "pending", access: "approved" }) })).status, 403, "cross-site form");
  assert.equal((await decide(s, boss, s.id, "declined")).status, 400);
  assert.equal((await decide(s, boss, lea.id, "admin")).status, 400);
  assert.equal((await decide(s, boss, "../x", "approved")).status, 400);
  assert.equal((await decide(s, boss, [s.id], "declined")).status, 400, "not around the check for oneself");
  assert.equal((await fetch(s.portal + "/api/admin/access", J(boss, "POST", { id: lea.id, access: "approved" }))).status, 400, "without the state the admin saw");
  assert.equal((await decide(s, boss, "0".repeat(32), "approved")).status, 404);
  assert.equal((await s.users.get(lea.id)).access, "pending");
  await decide(s, boss, lea.id, "approved");
  assert.equal((await stateOf(s, lea.cookie)).admin, false);
  assert.equal((await fetch(s.portal + "/api/admin/overview", J(lea.cookie))).status, 403);
  await s.users.setAccess(s.id, "declined"); // another admin blocked this one: the open session is no longer an admin's
  assert.equal((await fetch(s.portal + "/api/admin/overview", J(boss))).status, 403);
});

test("own accounts: both tenants stay apart, and without the setting nothing changes", async (t) => {
  const s = await setup(t, { signUp: true });
  for (const claims of [{ tid: TENANT }, { iss: `https://${TENANT}.ciamlogin.com/${TENANT}/v2.0` }, { aud: CLIENT }]) assert.equal((await register(s, { claims })).status, 401, JSON.stringify(claims));
  assert.equal((await register(s, { claims: { iss: `https://login.microsoftonline.com/${PUBLIC}/v2.0` } })).status, 200);
  // A sign-in started in one tenant cannot be finished in the other.
  const r1 = await fetch(s.portal + "/auth/signup", { redirect: "manual" });
  assert.equal((await fetch(`${s.portal}/auth/callback?code=abc&state=${new URL(r1.headers.get("location")).searchParams.get("state")}`, { headers: { cookie: setCookies(r1).join("; ") } })).status, 401);
  assert.match(await (await fetch(s.portal + "/")).text(), /<body class="booting" data-sign-up>/);
  assert.equal(new URL((await register(s, { path: "/auth/account" })).to).searchParams.get("prompt"), null, "only registering asks for a new account");
  const out = await fetch(s.portal + "/auth/logout", { redirect: "manual", headers: { cookie: (await register(s)).cookie } });
  assert.match(out.headers.get("location"), new RegExp(`/${PUBLIC}/oauth2/v2.0/logout`));

  const off = await setup(t);
  for (const p of ["/auth/signup", "/auth/account", "/auth/account/callback"]) assert.equal((await fetch(off.portal + p, { redirect: "manual" })).status, 404, p);
  assert.match(await (await fetch(off.portal + "/")).text(), /<body class="booting">/);
  assert.equal((await stateOf(off, await signIn(off))).access, undefined);
});

test("own accounts: a portal change that began earlier cannot undo the admin's decision", async (t) => {
  const s = await setup(t, { signUp: true });
  const lea = await register(s);
  await s.users.setAccess(lea.id, "approved");
  const old = await s.users.get(lea.id);
  await s.users.setAccess(lea.id, "declined");
  await s.users.save({ ...old, models: { default: "m" } });
  assert.equal((await s.users.get(lea.id)).access, "declined");
});

test("own accounts: an admin's click on an outdated list changes nothing", async (t) => {
  const s = await setup(t, { signUp: true });
  const lea = await register(s), boss = await adminIn(s);
  await s.users.setAccess(lea.id, "declined"); // by another admin
  const r = await decide(s, boss, lea.id, "approved", "pending");
  assert.equal(r.status, 409); assert.equal((await r.json()).error.code, "conflict");
  assert.equal((await s.users.get(lea.id)).access, "declined");
});

test("own accounts: someone of the platform's own tenant cannot lift a block by deleting the account", async (t) => {
  const s = await setup(t, { signUp: true });
  const anna = await signIn(s);
  await s.users.setAccess(s.id, "declined");
  assert.equal((await fetch(s.portal + "/api/portal/account", J(anna, "DELETE"))).status, 200);
  assert.equal((await stateOf(s, await signIn(s))).access, "declined");
});

test("own accounts: what the admin sees of blocked people, missing names and the totals", async (t) => {
  const s = await setup(t, { signUp: true, sharedAi: { dayLimit: 1, monthLimit: 50 } });
  const lea = await register(s), noa = await register(s, { oid: "oid-noa", name: "unknown", claims: { email: undefined } }), boss = await adminIn(s);
  await decide(s, boss, lea.id, "approved");
  await ask(s, await openApp(s, lea.cookie));
  assert.equal((await stateOf(s, lea.cookie)).requests, 0, "the number of requests is for admins");
  await s.users.addUsage(lea.id, new Date().toISOString().slice(0, 7), { minutes: 7 }, null);
  const o = await (await decide(s, boss, lea.id, "declined")).json();
  assert.equal(o.requests[0].id, noa.id); assert.equal(o.requests[0].name, ""); assert.equal(o.requests[0].email, "");
  assert.equal(o.declined[0].id, lea.id); assert.ok(o.declined[0].disk > 0);
  assert.deepEqual(o.people.map((p) => [p.id, p.self]), [[s.id, true]]);
  assert.equal(o.totals.people, 1); assert.equal(o.totals.signedIn, 1);
  assert.ok(o.totals.minutes >= 7, "a blocked person's usage stays in the totals");
});

test("own accounts: a request still running while the person is blocked leaves no container behind", async (t) => {
  const s = await setup(t, { signUp: true, sharedAi: { dayLimit: 1, monthLimit: 50 } });
  const lea = await register(s), boss = await adminIn(s);
  await decide(s, boss, lea.id, "approved");
  let block = null; const ensure = s.provisioner.ensure;
  s.provisioner.ensure = async (...a) => { await block?.(); return ensure(...a); };
  block = async () => { block = null; await decide(s, boss, lea.id, "declined"); };
  assert.equal((await fetch(s.portal + "/api/portal/launch", J(lea.cookie, "POST", {}))).status, 403);
  assert.equal(s.kubeState.pods.size, 0);
});

test("users: a slow first read does not bring back an older decision", async () => {
  const rec = { id: "a".repeat(32), podToken: "t", access: "approved" }; let release, reads = 0;
  const users = createUsers({ blob: { get: async () => { if (!reads++) await new Promise((r) => { release = r; }); return { ...rec }; }, put: async () => {}, delete: async () => {}, list: async () => [] }, vault: {} });
  const slow = users.get(rec.id);
  await new Promise((r) => setImmediate(r));
  await users.setAccess(rec.id, "declined");
  release();
  assert.equal((await slow).access, "declined");
  assert.equal((await users.get(rec.id)).access, "declined");
});

test("sign-in: started sign-ins are capped, the oldest go first, and a long return path is dropped", async () => {
  let nonce = "";
  const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
  const token = () => `${part({ alg: "none" })}.${part({ iss: `https://login.microsoftonline.com/${TENANT}/v2.0`, aud: CLIENT, tid: TENANT, oid: "o", nonce, exp: Date.now() / 1000 + 600 })}.x`;
  const o = createOidc({ tenantId: TENANT, clientId: CLIENT, redirectUri: "http://x/cb", assertion: async () => "a", maxPending: 3, fetchImpl: async () => Response.json({ id_token: token() }) });
  const finish = ({ state, url }) => { nonce = new URL(url).searchParams.get("nonce"); return o.finish({ code: "c", state }, state); };
  const started = ["/1", "/2", "/3", `/${"a".repeat(600)}`, "/5"].map((returnTo) => o.start({ returnTo }));
  await assert.rejects(finish(started[0]), /expired/); await assert.rejects(finish(started[1]), /expired/);
  assert.deepEqual([(await finish(started[2])).returnTo, (await finish(started[3])).returnTo, (await finish(started[4])).returnTo], ["/3", "/", "/5"]);
});

test("users: what remains of a blocked person's deleted account cannot be approved unseen", async () => {
  const id = "b".repeat(32), docs = new Map([[`users/${id}.json`, { id, access: "declined" }]]); // after a restart
  const users = createUsers({ blob: { get: async (n) => docs.get(n) ?? null, put: async (n, v) => { docs.set(n, v); }, delete: async () => {}, list: async () => [...docs.keys()] }, vault: {} });
  assert.equal(await users.setAccess(id, "approved", "declined"), null);
  assert.equal(docs.get(`users/${id}.json`).access, "declined");
  assert.deepEqual(await users.list(), []);
});
