// HTTP boundary: sessions, CSRF checks, host checks, static allow-list, CSP, assets and blobs.
import test from "node:test";
import assert from "node:assert/strict";
import { startHost, appSession, portalSession } from "./harness.js";

const PROFILE = { provider: "anthropic", models: { default: "m" } };
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");

test("app: static allow-list, injected runtime and CSP", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const r = await fetch(h.appUrl + "/");
  assert.equal(r.status, 200);
  const html = await r.text(), csp = r.headers.get("content-security-policy");
  assert.match(html, /<script src="\/__platform\/runtime\.js" data-portal="http:\/\/127\.0\.0\.1:\d+"><\/script>/);
  assert.ok(html.indexOf("/__platform/runtime.js") < html.indexOf('import { startApp }'), "runtime loads before the app");
  assert.match(csp, /script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/);
  assert.match(csp, /connect-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await fetch(h.appUrl + "/src/app.js")).status, 200);
  assert.equal((await fetch(h.appUrl + "/vendor/pdfjs/pdf.min.js")).status, 200);
  assert.equal((await fetch(h.appUrl + "/__platform/runtime.js")).status, 200);
  for (const p of ["/tests/fakes.js", "/package.json", "/src/../package.json", "/%2e%2e/package.json", "/.git/config", "/CLAUDE.md", "/task/queue-prompt.md", "/src/sub/x.js"]) {
    assert.equal((await fetch(h.appUrl + p)).status, 404, p);
  }
});

test("app: the API needs a session from the portal, our header and the right host", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const doc = h.appUrl + "/api/db/doc?path=lessons/a";
  assert.equal((await fetch(doc)).status, 401, "no session");
  const c = await appSession(h);
  assert.equal((await fetch(doc, { headers: { cookie: c } })).status, 200);
  const put = (headers) => fetch(doc, { method: "PUT", headers: { cookie: c, "content-type": "application/json", ...headers }, body: "{}" });
  assert.equal((await put({})).status, 403, "missing x-wt header");
  assert.equal((await put({ "x-wt": "1", origin: "https://evil.example" })).status, 403, "foreign origin");
  assert.equal((await put({ "x-wt": "1", origin: h.portalUrl })).status, 403, "the portal origin is foreign too");
  assert.equal((await put({ "x-wt": "1", origin: h.appUrl })).status, 200);
  assert.equal((await fetch(doc, { headers: { cookie: c, "sec-fetch-site": "cross-site" } })).status, 403, "cross-site read");
  const wrongHost = await fetch(h.appUrl.replace("localhost", "127.0.0.1") + "/api/db/doc?path=lessons/a", { headers: { cookie: c } });
  assert.equal(wrongHost.status, 421, "DNS rebinding / wrong host");
  assert.equal((await fetch(doc, { headers: { cookie: "wt_app=forged" } })).status, 401);
});

test("portal: launch tickets are single-use and the portal cookie does not open the app API", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const pc = await portalSession(h);
  assert.equal((await fetch(h.portalUrl + "/api/portal/state")).status, 401);
  const st = await (await fetch(h.portalUrl + "/api/portal/state", { headers: { cookie: pc } })).json();
  assert.equal(st.provider, "anthropic");
  assert.equal(JSON.stringify(st).includes("test-secret"), false, "secrets never leave the server");
  const { url } = await (await fetch(h.portalUrl + "/api/portal/launch", { method: "POST", headers: { cookie: pc, "x-wt": "1" } })).json();
  const first = await fetch(url, { redirect: "manual" });
  assert.equal(first.status, 302);
  assert.match(first.headers.get("set-cookie"), /wt_app=.*HttpOnly; SameSite=Strict/);
  const again = await fetch(url, { redirect: "manual" });
  assert.match(again.headers.get("location"), /expired=1/);
  assert.equal((await fetch(h.appUrl + "/api/db/doc?path=a/b", { headers: { cookie: pc } })).status, 401);
});

test("assets: only real images, served with a sandbox CSP, per user", async (t) => {
  const h = await startHost({ profile: PROFILE, users: ["alice", "bob"] });
  t.after(() => h.close());
  const [a, b] = h.hosts;
  const ca = await appSession(a), cb = await appSession(b);
  const up = (host, c, body, type) => fetch(host.appUrl + "/api/assets", { method: "POST", headers: { cookie: c, "x-wt": "1", "content-type": type }, body });
  const bad = await up(a, ca, Buffer.from("<svg onload=alert(1)>"), "image/png");
  assert.equal(bad.status, 400);
  const ok = await (await up(a, ca, PNG, "image/png")).json();
  assert.match(ok.id, /^a[0-9a-f]{24}$/);
  assert.equal(ok.url, `/_blob/${ok.id}`);
  const blob = await fetch(a.appUrl + ok.url, { headers: { cookie: ca } });
  assert.equal(blob.status, 200);
  assert.equal(blob.headers.get("content-type"), "image/png");
  assert.match(blob.headers.get("content-security-policy"), /sandbox/);
  assert.deepEqual(Buffer.from(await blob.arrayBuffer()), PNG);
  assert.equal((await fetch(b.appUrl + ok.url, { headers: { cookie: cb } })).status, 404, "bob cannot read alice's image");
  const list = await (await fetch(a.appUrl + "/api/assets", { headers: { cookie: ca } })).json();
  assert.deepEqual(list.assets.map((x) => x.id), [ok.id]);
  assert.equal((await fetch(a.appUrl + "/api/assets/" + ok.id, { method: "DELETE", headers: { cookie: ca, "x-wt": "1" } })).status, 200);
  assert.equal((await fetch(a.appUrl + ok.url, { headers: { cookie: ca } })).status, 404);
});

test("portal: deleting the account removes data, images and keys", async (t) => {
  const h = await startHost({ profile: PROFILE });
  t.after(() => h.close());
  const c = await appSession(h);
  await fetch(h.appUrl + "/api/db/doc?path=lessons/a", { method: "PUT", headers: { cookie: c, "x-wt": "1", "content-type": "application/json" }, body: '{"x":1}' });
  const pc = await portalSession(h);
  const r = await fetch(h.portalUrl + "/api/portal/account", { method: "DELETE", headers: { cookie: pc, "x-wt": "1" } });
  const st = await r.json();
  assert.equal(st.provider, null);
  assert.equal(st.connected.anthropic, false);
  assert.equal(h.store.get("local", "lessons/a").exists, false);
  assert.equal(await h.secrets.get("local", "anthropic"), null);
  assert.equal((await fetch(h.appUrl + "/api/db/doc?path=lessons/a", { headers: { cookie: c } })).status, 401, "app sessions end too");
});
