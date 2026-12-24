// The operator's AI budget: reservations, settlement, limits and failing closed.
import test from "node:test";
import assert from "node:assert/strict";
import { createSharedAi } from "../lib/gateway/shared-ai.js";
import { anthropicAdapter } from "../lib/broker/anthropic.js";
import { BrokerError } from "../lib/broker/common.js";

const memory = () => { const m = new Map(); return { m, get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : null), put: async (k, v) => { m.set(k, structuredClone(v)); } }; };
const make = (o = {}) => createSharedAi({ blob: memory(), getKey: async () => "k", dayLimit: 1, monthLimit: 10, ...o });
const used = (input, output) => async ({ onUsage }) => { onUsage({ input }); onUsage({ output, final: true }); return "ok"; };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test("shared AI: charges real usage, survives a restart", async () => {
  const blob = memory();
  await make({ blob }).run("a", { prompt: "x", modelTier: "complex" }, undefined, used(1000, 10_000));
  near((await make({ blob }).totals()).monthUsd, 0.204);
});

const LONG = { prompt: "x", modelTier: "complex" }; // reserves 0.64

test("shared AI: parallel calls cannot slip past the limit together, small ones still fit beside a long one", async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const s = make({ dayLimit: 1 });
  await s.run("a", LONG, undefined, used(95_000, 0)); // 0.38 spent
  const slow = (o) => gate.then(() => used(10, 10)(o));
  const first = s.run("a", LONG, undefined, slow);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(await s.run("a", { prompt: "x" }, undefined, used(10, 10)), "ok");
  await assert.rejects(s.run("a", LONG, undefined, slow), (e) => e.code === "rate_limited" && !e.notice, "busy, not used up");
  release(); await first;
  assert.equal(await s.run("a", LONG, undefined, used(10, 10)), "ok");
});

test("shared AI: dense text reserves enough that two large calls do not run at once near the limit", async () => {
  const s = make({ dayLimit: 1 }), never = new Promise(() => {});
  s.run("a", { prompt: "1".repeat(250_000), modelTier: "complex" }, undefined, () => never);
  await new Promise((r) => setTimeout(r, 10));
  await assert.rejects(s.run("a", { prompt: "1".repeat(250_000), modelTier: "complex" }, undefined, () => never), { code: "rate_limited" });
});

test("shared AI: a normal stop settles calls, a crash counts them in full", async () => {
  const blob = memory(), stop = new AbortController(), s = make({ blob });
  const p = s.run("a", LONG, stop.signal, ({ signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(new BrokerError("failed", "aborted")))));
  p.catch(() => {});
  await new Promise((r) => setTimeout(r, 10));
  const crashed = { m: new Map(structuredClone([...blob.m])), get: async (k) => crashed.m.get(k), put: async () => {} };
  assert.ok((await make({ blob: crashed }).usage("a")).today > 0.6);
  stop.abort(); await s.idle();
  assert.ok((await make({ blob }).usage("a")).today < 0.01);
});

test("shared AI: a call over midnight counts on the new day; a clock that jumps back clears nothing", async () => {
  let clock = Date.parse("2026-12-24T23:59:00Z");
  const s = make({ now: () => clock });
  await s.run("a", LONG, undefined, async (o) => { clock += 120_000; return used(1000, 10_000)(o); });
  near((await s.usage("a")).today, 0.204);
  clock -= 3 * 3600_000;
  near((await s.usage("a")).today, 0.204);
});

test("shared AI: the platform's monthly limit stops everybody until the next month", async () => {
  let clock = Date.parse("2026-12-24T10:00:00Z");
  const s = make({ dayLimit: 100, monthLimit: 0.2, now: () => clock });
  await s.run("a", { prompt: "x", modelTier: "complex" }, undefined, used(1000, 10_000));
  await assert.rejects(s.run("b", { prompt: "x" }, undefined, used(1, 1)), (e) => e.notice === "platform_paused");
  clock = Date.parse("2027-01-01T00:00:01Z");
  assert.equal(await s.run("b", { prompt: "x" }, undefined, used(1, 1)), "ok");
});

test("shared AI: a cancelled call is charged, a refused one is free", async () => {
  const s = make(), stop = new AbortController();
  await assert.rejects(s.run("a", { prompt: "x" }, stop.signal, async ({ onUsage }) => { onUsage({ input: 1000 }); stop.abort(); throw new BrokerError("failed", "aborted"); }));
  const after = (await s.totals()).monthUsd;
  assert.ok(after > 0.002, "input and an estimate of the output");
  await assert.rejects(s.run("a", { prompt: "x" }, undefined, async () => { throw new BrokerError("rate_limited", "429"); }));
  near((await s.totals()).monthUsd, after);
});

test("shared AI: without a readable or writable ledger nothing is spent", async () => {
  const broken = async () => { throw new Error("storage down"); };
  let calls = 0; const call = async () => { calls++; };
  await assert.rejects(make({ blob: { get: broken, put: broken } }).run("a", { prompt: "x" }, undefined, call), { notice: "platform_unavailable" });
  await assert.rejects(make({ blob: { get: async () => null, put: broken } }).run("a", { prompt: "x" }, undefined, call), { notice: "platform_unavailable" });
  await assert.rejects(make({ getKey: async () => null }).run("a", { prompt: "x" }, undefined, call), { notice: "platform_unavailable" });
  assert.equal(calls, 0);
});

test("shared AI: refuses to start with an unknown price or without limits", () => {
  assert.throws(() => make({ models: { quick: "x", default: "x", complex: "x" } }), /no price/);
  assert.throws(() => make({ dayLimit: NaN }), /dayLimit/);
  assert.throws(() => make({ monthLimit: 0 }), /monthLimit/);
});

test("anthropic adapter: reports input with cache tokens and the final output", async () => {
  const ev = (o) => `event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`;
  const body = ev({ type: "message_start", message: { usage: { input_tokens: 5, cache_read_input_tokens: 7, cache_creation_input_tokens: 1 } } }) + ev({ type: "content_block_delta", delta: { type: "text_delta", text: "Hi" } }) + ev({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 42 } }) + ev({ type: "message_stop" });
  const u = {};
  await anthropicAdapter({ fetchImpl: async () => new Response(body) }).complete({ baseUrl: "https://x", auth: { apiKey: "k" }, model: "m", prompt: "p", maxTokens: 9, onUsage: (x) => Object.assign(u, x) });
  assert.deepEqual(u, { input: 13, output: 42, final: true });
});
