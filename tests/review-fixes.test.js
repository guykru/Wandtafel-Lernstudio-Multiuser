// Fixes from the security and bug review: user record writes, key redaction, no redirects with keys, the Cost
// Management follow-up link, Copilot cancellation, the local portal's login key.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createUsers } from "../lib/gateway/users.js";
import { short } from "../lib/broker/common.js";
import { openaiAdapter } from "../lib/broker/openai.js";
import { anthropicAdapter } from "../lib/broker/anthropic.js";
import { copilotAdapter } from "../lib/broker/copilot.js";
import { costManagement } from "../lib/gateway/azure.js";
import { startHost } from "./harness.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const listen = (handler) => new Promise((resolve) => { const s = http.createServer(handler); s.listen(0, "127.0.0.1", () => resolve(s)); });

function slowUsers() {
  const blobs = new Map();
  const blob = {
    get: async (n) => { await sleep(5); return blobs.has(n) ? structuredClone(blobs.get(n)) : null; },
    put: async (n, v) => { await sleep(20); blobs.set(n, structuredClone(v)); },
    delete: async (n) => { await sleep(20); blobs.delete(n); },
    list: async (p) => [...blobs.keys()].filter((k) => k.startsWith(p)),
  };
  return { blobs, users: createUsers({ blob, vault: { get: async () => null, set: async () => {}, delete: async () => {} } }) };
}

test("users: concurrent writes keep the portal change and the usage; a deleted account stays deleted", async () => {
  const { blobs, users } = slowUsers();
  const u = await users.fromLogin({ oid: "o", tid: "t", name: "A", email: "a@x" });
  const doc = `users/${u.id}.json`;
  // Portal save and background usage at the same time.
  await Promise.all([users.save({ ...u, provider: "github" }), users.addUsage(u.id, "2026-12", { minutes: 5, aiCalls: 2, aiErrors: 0 })]);
  assert.equal(blobs.get(doc).provider, "github", "the portal change is kept");
  assert.equal(blobs.get(doc).usage["2026-12"].minutes, 5, "the usage is kept");
  await Promise.all([users.addUsage(u.id, "2026-12", { minutes: 1, aiCalls: 0, aiErrors: 0 }), users.save({ ...(await users.get(u.id)), models: { default: "m" } })]);
  assert.equal(blobs.get(doc).usage["2026-12"].minutes, 6);
  assert.equal(blobs.get(doc).models.default, "m");
  // Deletion while usage is being written: the record does not come back.
  await Promise.all([users.remove(u.id), users.addUsage(u.id, "2026-12", { minutes: 1, aiCalls: 0, aiErrors: 0 })]);
  assert.equal(blobs.has(doc), false, "deleted");
  assert.equal(await users.addUsage(u.id, "2026-12", { minutes: 1, aiCalls: 0, aiErrors: 0 }), null);
  await assert.rejects(users.save({ ...u, provider: "anthropic" }), { code: "unauthenticated" });
  assert.equal(blobs.has(doc), false, "a late portal save does not bring it back either");
  // Signing in again starts a new record.
  const again = await users.fromLogin({ oid: "o", tid: "t", name: "A", email: "a@x" });
  assert.notEqual(again.podToken, u.podToken);
  assert.ok(blobs.has(doc));
});

test("redaction: provider key formats, bearer tokens, key headers and long key-like strings", () => {
  const cases = [
    "sk-ant-api03-abcdefghijklmnop", "github_pat_11ABCDEFGHIJKLMNOPQRSTUV", "ghr_abcdefghijklmnopqrstuvwx",
    "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig", "api-key: 0123456789abcdef0123456789abcdef",
    `"x-api-key":"secretvalue123"`, "key " + "A".repeat(84), "0123456789ABCDEF0123456789ABCDEF",
  ];
  for (const c of cases) {
    const out = short(`Request failed: ${c} rest`);
    assert.match(out, /\[redacted\]/, c);
    assert.ok(!/abcdefghijklmnop|eyJhbGci|0123456789abcdef0123|secretvalue123|A{84}|0123456789ABCDEF0123/.test(out), `${c} -> ${out}`);
  }
  assert.equal(short("model gpt-5 not found"), "model gpt-5 not found");
});

test("providers: a redirect never carries the key to another host", async (t) => {
  let leaked = 0;
  const other = await listen((req, res) => { leaked++; res.end("{}"); });
  const first = await listen((req, res) => { res.writeHead(307, { location: `http://127.0.0.1:${other.address().port}${req.url}` }); res.end(); });
  t.after(() => { other.close(); first.close(); });
  const base = `http://127.0.0.1:${first.address().port}`;
  await assert.rejects(openaiAdapter().listModels({ baseUrl: base, auth: { apiKey: "k" } }), { code: "failed" });
  await assert.rejects(anthropicAdapter().listModels({ baseUrl: base, auth: { apiKey: "sk-ant-x" } }), { code: "failed" });
  await assert.rejects(openaiAdapter().complete({ baseUrl: base, auth: { apiKey: "k" }, model: "m", prompt: "p", maxTokens: 10 }), { code: "failed" });
  await assert.rejects(anthropicAdapter().complete({ baseUrl: base, auth: { apiKey: "k" }, model: "m", prompt: "p", maxTokens: 10 }), { code: "failed" });
  assert.equal(leaked, 0);
});

test("Cost Management: follow-up pages only from management.azure.com", async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    return new Response(JSON.stringify({ properties: { nextLink: "https://evil.example/steal", columns: [{ name: "Cost" }, { name: "UsageDate" }, { name: "ServiceName" }, { name: "Currency" }], rows: [[1, 20261201, "X", "CHF"]] } }));
  };
  const rows = await costManagement({ token: async () => "t", fetchImpl }).monthToDate("/s");
  assert.equal(rows.length, 1);
  assert.equal(urls.length, 1, "the foreign link is not followed");
});

// A fake Copilot client: start, session creation and the answer take a while.
function fakeCopilot({ startMs = 0, createMs = 0, answerMs = 50 } = {}) {
  const log = [];
  const createClient = async () => {
    await sleep(startMs);
    return {
      async createSession(opts) {
        log.push("create");
        await sleep(createMs);
        log.push("created");
        return {
          async send() { log.push("send"); setTimeout(() => { opts.events.onEvent({ type: "assistant.message_delta", data: { deltaContent: "Hi" } }); opts.events.onEvent({ type: "session.idle" }); }, answerMs); },
          async abort() { log.push("abort"); }, async disconnect() { log.push("disconnect"); },
        };
      },
      async deleteSession() { log.push("delete"); }, async stop() {},
    };
  };
  return { log, adapter: copilotAdapter({ dataDir: "unused", createClient }) };
}

test("Copilot: a call cancelled before its session exists sends nothing and leaves no session behind", async () => {
  // Cancelled while the runtime starts.
  const a = fakeCopilot({ startMs: 150 });
  const ac1 = new AbortController();
  setTimeout(() => ac1.abort(), 30);
  await assert.rejects(a.adapter.complete({ auth: { token: "t" }, model: "m", prompt: "p", signal: ac1.signal }), /aborted/);
  assert.deepEqual(a.log, [], "no session, nothing sent");

  // Cancelled while the session is being created.
  const b = fakeCopilot({ createMs: 150 });
  await b.adapter.complete({ auth: { token: "t" }, model: "m", prompt: "warm-up" });
  b.log.length = 0;
  const ac2 = new AbortController();
  setTimeout(() => ac2.abort(), 30);
  await assert.rejects(b.adapter.complete({ auth: { token: "t" }, model: "m", prompt: "p", signal: ac2.signal }), /aborted/);
  await sleep(250);
  assert.ok(!b.log.includes("send"), `never sent: ${b.log}`);
  assert.ok(b.log.includes("abort") && b.log.includes("disconnect"), `the late session is discarded: ${b.log}`);

  // A normal call still works.
  const c = fakeCopilot();
  assert.equal((await c.adapter.complete({ auth: { token: "t" }, model: "m", prompt: "p" })).text, "Hi");
});

test("local portal: only the start link (with its key) opens it; other programs on the PC get nothing", async (t) => {
  const h = await startHost({});
  t.after(() => h.close());
  const plain = await fetch(h.portalUrl + "/", { redirect: "manual" });
  assert.equal(plain.status, 401);
  assert.equal(plain.headers.get("set-cookie"), null);
  const wrong = await fetch(h.portalUrl + "/?k=guess", { redirect: "manual" });
  assert.equal(wrong.status, 401);
  assert.equal((await fetch(h.portalUrl + "/api/portal/state", { headers: { "x-wt": "1" } })).status, 401);
  const ok = await fetch(h.loginUrl, { redirect: "manual" });
  assert.equal(ok.status, 302);
  assert.equal(ok.headers.get("location"), "/");
  const c = ok.headers.getSetCookie()[0].split(";")[0];
  assert.equal((await fetch(h.portalUrl + "/", { headers: { cookie: c } })).status, 200);
  assert.equal((await fetch(h.portalUrl + "/api/portal/state", { headers: { cookie: c, "x-wt": "1" } })).status, 200);
});
