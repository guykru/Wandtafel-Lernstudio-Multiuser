// sample() through the runtime and broker, with a fake provider adapter.
import test from "node:test";
import assert from "node:assert/strict";
import { startHost, appSession, loadRuntime } from "./harness.js";
import { BrokerError } from "../lib/broker/common.js";

const PROFILE = { provider: "anthropic", models: { quick: "m-quick", default: "m-default", complex: "m-complex" } };
const plain = (v) => JSON.parse(JSON.stringify(v));
const fake = (fn) => { const a = { calls: [], async complete(req) { a.calls.push(req); return fn(req); }, async listModels() { return []; } }; return a; };

async function setup(t, adapter, profile = PROFILE) {
  const h = await startHost({ profile, adapters: { anthropic: adapter, openai: adapter, github: adapter } });
  t.after(() => h.close());
  const rt = await loadRuntime(h.appUrl, await appSession(h));
  t.after(() => rt.close());
  return { h, sample: await rt.claude.use("sample"), claude: rt.claude };
}

test("sample: streams cumulative text to onText and returns { text, truncated }", async (t) => {
  const a = fake(async ({ onDelta }) => { for (const p of ['{"title":', '"Hallo', ' Welt"}']) { onDelta(p); await new Promise((r) => setTimeout(r, 5)); } return { text: '{"title":"Hallo Welt"}', truncated: false }; });
  const { sample } = await setup(t, a);
  const seen = [];
  const r = await sample("Erzeuge eine Lektion", { modelTier: "complex", cache: false, onText: ({ text }) => seen.push(text) });
  assert.deepEqual(plain(r), { text: '{"title":"Hallo Welt"}', truncated: false });
  assert.deepEqual(plain(seen), ['{"title":', '{"title":"Hallo', '{"title":"Hallo Welt"}']);
  assert.equal(a.calls[0].model, "m-complex");
  assert.equal(a.calls[0].maxTokens, 32000);
  assert.equal(a.calls[0].prompt, "Erzeuge eine Lektion");
});

test("sample: tiers map to the user's models; unknown tiers use default", async (t) => {
  const a = fake(async () => ({ text: "ok", truncated: false }));
  const { sample } = await setup(t, a);
  await sample("a", { modelTier: "quick" });
  await sample("b", {});
  await sample("c", { modelTier: "weird" });
  assert.deepEqual(a.calls.map((c) => c.model), ["m-quick", "m-default", "m-default"]);
});

test("sample: truncated answers keep their text", async (t) => {
  const a = fake(async ({ onDelta }) => { onDelta("{\"steps\":[{"); return { text: "{\"steps\":[{", truncated: true }; });
  const { sample } = await setup(t, a);
  assert.deepEqual(plain(await sample("x")), { text: "{\"steps\":[{", truncated: true });
});

test("sample: provider errors arrive as Wandtafel's error codes", async (t) => {
  for (const code of ["rate_limited", "not_granted", "image_rejected", "failed"]) {
    const a = fake(async () => { throw new BrokerError(code, "provider said no"); });
    const { sample } = await setup(t, a);
    await assert.rejects(sample("x"), (e) => e.code === code, code);
  }
  const boom = fake(async () => { throw new Error("socket hang up sk-ant-api03-SECRETSECRETSECRET"); });
  const { sample } = await setup(t, boom);
  await assert.rejects(sample("x"), (e) => e.code === "failed" && !e.message.includes("SECRET"));
});

test("sample: no provider connected -> not_granted; prompt too long -> failed", async (t) => {
  const a = fake(async () => ({ text: "", truncated: false }));
  const { h, sample } = await setup(t, a);
  await assert.rejects(sample("x".repeat(262145)), (e) => e.code === "failed");
  h.store.putProfile("local", { provider: null, models: {} });
  await assert.rejects(sample("x"), (e) => e.code === "not_granted");
  assert.equal(a.calls.length, 0);
});

test("sample.limits and images: allowed only when every level's model can read images", async (t) => {
  const a = fake(async ({ images }) => ({ text: `${images.length}:${images[0]?.mediaType}`, truncated: false }));
  const { sample } = await setup(t, a);
  const lim = await sample.limits();
  assert.deepEqual(plain(lim), { maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20971520, mediaTypes: ["image/png", "image/jpeg", "image/webp"] } });
  const png = new Blob([Buffer.from("89504e470d0a1a0a", "hex")], { type: "image/png" });
  assert.equal((await sample("Bild", { modelTier: "default", images: [png] })).text, "1:image/png");
  assert.equal(a.calls[0].images[0].data, Buffer.from("89504e470d0a1a0a", "hex").toString("base64"));

  const g = fake(async () => ({ text: "x", truncated: false }));
  const gh = await setup(t, g, { provider: "github", models: { default: "gpt-text", complex: "vision-model" }, vision: { "gpt-text": false, "vision-model": true } });
  assert.equal((await gh.sample.limits()).images, null);
  await assert.rejects(gh.sample("Bild", { images: [png] }), (e) => e.code === "images_unavailable");
});

test("sample: too many parallel requests for one user -> rate_limited", async (t) => {
  let release; const gate = new Promise((r) => { release = r; });
  const a = fake(async () => { await gate; return { text: "ok", truncated: false }; });
  const { sample } = await setup(t, a);
  const running = Array.from({ length: 4 }, () => sample("x"));
  await new Promise((r) => setTimeout(r, 100));
  await assert.rejects(sample("y"), (e) => e.code === "rate_limited");
  release();
  assert.equal((await Promise.all(running)).length, 4);
});

test("use(): unknown capabilities are refused so the app falls back (tts, dictation, mcp, desktop)", async (t) => {
  const { claude } = await setup(t, fake(async () => ({ text: "", truncated: false })));
  for (const name of ["tts", "dictation", "mcp", "desktop", "user"]) await assert.rejects(claude.use(name), (e) => e.code === "not_available", name);
  for (const name of ["db", "sample", "assets", "downloads"]) assert.ok(await claude.use(name), name);
});
