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
import { createUserServer, HEADER_TOKEN } from "../lib/user-server.js";
import { createProvisioner } from "../lib/gateway/kube.js";
import { createOidc } from "../lib/gateway/oidc.js";
import { createUsers, userIdOf } from "../lib/gateway/users.js";
import { createGateway } from "../lib/gateway/gateway.js";
import { createSpeech } from "../lib/speech.js";
import { VOICES } from "../lib/tts.js";
import { ROOT, APP_DIR } from "./harness.js";

const TENANT = "11111111-2222-3333-4444-555555555555", CLIENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const listen = (handler, host = "127.0.0.1", port = 0) => new Promise((resolve, reject) => { const s = http.createServer(handler); s.once("error", reject); s.listen(port, host, () => resolve(s)); });
const jwt = (claims) => `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const setCookies = (r) => (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).filter((c) => !c.endsWith("="));

async function setup(t, { podReady = true } = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "wt-gw-"));
  const servers = [], closers = [];
  t.after(async () => { for (const s of servers) { s.closeAllConnections?.(); s.close(); } for (const c of closers) c(); await rm(dir, { recursive: true, force: true }); });

  // Fake Entra token endpoint: returns an ID token for the nonce of the pending sign-in.
  const idp = { nonce: null, claims: {}, calls: [] };
  const idpServer = await listen(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    const p = new URLSearchParams(body); idp.calls.push(Object.fromEntries(p));
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ id_token: jwt({ iss: `http://127.0.0.1:${idpServer.address().port}/${TENANT}/v2.0`, aud: CLIENT, tid: TENANT, oid: "oid-anna", name: "Anna Muster", email: "anna@example.com", nonce: idp.nonce, exp: Math.floor(Date.now() / 1000) + 3600, ...idp.claims }) }));
  });
  servers.push(idpServer);
  const authority = `http://127.0.0.1:${idpServer.address().port}`;

  // The user's container: a real user server with a fake AI provider.
  const ai = { calls: [] };
  const fakeAnthropic = { async complete(req) { ai.calls.push(req); req.onDelta?.("Hallo"); return { text: "Hallo", truncated: false }; }, async listModels({ auth }) { ai.listed = auth; return [{ id: "claude-test", name: "Claude Test", vision: true }]; } };
  const store = createStore({ file: path.join(dir, "store.db"), exclusive: true });
  closers.push(() => store.close());
  const id = userIdOf(TENANT, "oid-anna");
  const kubeState = { pods: new Map(), pvcs: new Map(), ready: podReady, created: [] };
  let podToken = null;
  const userServer = await listen((req, res) => createUserServer({ userId: id, podToken, store, assets: createAssets({ root: path.join(dir, "assets") }), broker: createBroker({ store, secrets: { get: async () => null }, dataDir: dir, adapters: { anthropic: fakeAnthropic } }) })(req, res));
  servers.push(userServer);

  // Fake Kubernetes API.
  const kube = async (method, p, body) => {
    const name = decodeURIComponent(p.split("?")[0].split("/").pop());
    if (method === "POST" && p.endsWith("/persistentvolumeclaims")) { if (kubeState.pvcs.has(body.metadata.name)) return { status: 409 }; kubeState.pvcs.set(body.metadata.name, body); return { status: 201, body }; }
    if (method === "POST" && p.endsWith("/pods")) { if (kubeState.pods.has(body.metadata.name)) return { status: 409 }; kubeState.pods.set(body.metadata.name, body); kubeState.created.push(body); podToken = body.spec.containers[0].env.find((e) => e.name === "WT_POD_TOKEN").value; return { status: 201, body }; }
    if (method === "GET" && p.includes("/pods?")) return { status: 200, body: { items: [...kubeState.pods.values()] } };
    if (method === "GET" && p.includes("/pods/")) {
      const pod = kubeState.pods.get(name);
      if (!pod) return { status: 404 };
      return { status: 200, body: { ...pod, status: { phase: "Running", podIP: "127.0.0.1", conditions: [{ type: "Ready", status: kubeState.ready ? "True" : "False" }] } } };
    }
    if (method === "DELETE" && p.includes("/pods/")) return { status: kubeState.pods.delete(name) ? 200 : 404 };
    if (method === "DELETE" && p.includes("/persistentvolumeclaims/")) return { status: kubeState.pvcs.delete(name) ? 200 : 404 };
    return { status: 400 };
  };
  let clock = Date.now();
  const provisioner = createProvisioner({ kube, namespace: "wandtafel-users", image: "acr.example/wandtafel-host:test", idleMs: 60_000, now: () => clock });

  const blobs = new Map(), vault = new Map();
  const users = createUsers({
    blob: { get: async (n) => (blobs.has(n) ? structuredClone(blobs.get(n)) : null), put: async (n, v) => { blobs.set(n, structuredClone(v)); }, delete: async (n) => { blobs.delete(n); } },
    vault: { get: async (n) => vault.get(n) ?? null, set: async (n, v) => { vault.set(n, v); }, delete: async (n) => { vault.delete(n); } },
  });
  const tts = { calls: [], enabled: () => true, voices: () => VOICES, async synth(user, req) { this.calls.push({ user, ...req }); return { bytes: Buffer.from("mp3"), voice: "v" }; } };

  // Gateway on 127.0.0.1 (portal) and localhost (app), same handler and port.
  let gw;
  const g4 = await listen((q, r) => gw.handler(q, r));
  const port = g4.address().port;
  const g6 = await listen((q, r) => gw.handler(q, r), "::1", port).catch(() => null);
  servers.push(g4, ...(g6 ? [g6] : []));
  const portalHost = `127.0.0.1:${port}`, appHost = `localhost:${port}`;
  const oidc = createOidc({ tenantId: TENANT, clientId: CLIENT, redirectUri: `http://${portalHost}/auth/callback`, assertion: async () => "sa-token", authority });
  gw = createGateway({ portalHost, appHost, scheme: "http", appDir: APP_DIR, publicDir: path.join(ROOT, "public"), oidc, users, provisioner, speech: createSpeech(tts),
    broker: createBroker({ store: { getProfile: () => null }, secrets: { get: async () => null }, dataDir: dir, adapters: { anthropic: fakeAnthropic } }), podPort: userServer.address().port });
  return { gw, portal: `http://${portalHost}`, app: `http://${appHost}`, idp, ai, kubeState, provisioner, blobs, vault, id, tts, userPort: userServer.address().port, tick: (ms) => { clock += ms; }, getPodToken: () => podToken };
}

async function signIn(s) {
  const r0 = await fetch(s.portal + "/", { redirect: "manual" });
  assert.equal(r0.status, 302);
  assert.equal(r0.headers.get("location"), "/auth/login");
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
const J = (cookie, method = "GET", body) => ({ method, headers: { cookie, "x-wt": "1", ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

test("gateway: Entra sign-in, portal, container per user, proxy with credential, idle stop, account deletion", async (t) => {
  const s = await setup(t);
  assert.equal((await fetch(s.portal + "/api/portal/state", { headers: { "x-wt": "1" } })).status, 401);
  const pc = await signIn(s);
  let st = await (await fetch(s.portal + "/api/portal/state", J(pc))).json();
  assert.equal(st.user, "anna@example.com");
  assert.equal(st.signOut, "/auth/logout");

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

  const l = await fetch(url, { redirect: "manual" });
  const ac = setCookies(l).join("; ");
  assert.match(l.headers.getSetCookie()[0], /wt_app=.*HttpOnly; SameSite=Strict/);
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

  // The container answers only with the gateway's token.
  const direct = await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`);
  assert.equal(direct.status, 403);
  const wrong = await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`, { headers: { [HEADER_TOKEN]: "x".repeat(43) } });
  assert.equal(wrong.status, 403);
  assert.equal((await fetch(`http://127.0.0.1:${s.userPort}/api/db/doc?path=lessons/a`, { headers: { [HEADER_TOKEN]: s.getPodToken() } })).status, 200);

  // Idle: stopped after the idle time; the disk stays.
  s.tick(30_000); assert.deepEqual(await s.provisioner.reap(), []);
  s.tick(61_000); assert.deepEqual(await s.provisioner.reap(), [s.id]);
  s.gw.forget(s.id); // as the gateway's reaper does
  assert.equal(s.kubeState.pods.size, 0);
  assert.ok(s.kubeState.pvcs.has(`wt-u-${s.id}-data`));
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
  const ac = setCookies(await fetch(url, { redirect: "manual" })).join("; ");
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
