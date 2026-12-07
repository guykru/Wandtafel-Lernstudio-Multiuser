// Provider adapters against local mock servers that speak the providers' streaming formats.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { anthropicAdapter } from "../lib/broker/anthropic.js";
import { openaiAdapter } from "../lib/broker/openai.js";
import { foundryEndpoint } from "../lib/broker/index.js";

async function mock(t, handler) {
  const seen = [];
  const s = http.createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c;
    seen.push({ url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
    handler(req, res, seen.at(-1));
  });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  t.after(() => { s.closeAllConnections(); s.close(); });
  return { base: `http://127.0.0.1:${s.address().port}`, seen };
}
const sse = (res, events) => { res.writeHead(200, { "content-type": "text/event-stream" }); for (const e of events) res.write(e); res.end(); };
const aev = (type, data) => `event: ${type}\r\ndata: ${JSON.stringify({ type, ...data })}\r\n\r\n`;

test("anthropic: streams text deltas, sends images and auth headers", async (t) => {
  const m = await mock(t, (req, res) => sse(res, [
    aev("message_start", { message: { id: "m1" } }), ": ping\n\n",
    aev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    aev("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Hal" } }),
    aev("content_block_delta", { index: 0, delta: { type: "text_delta", text: "lo" } }),
    aev("message_delta", { delta: { stop_reason: "end_turn" } }),
    aev("message_stop", {}),
  ]));
  const deltas = [];
  const r = await anthropicAdapter().complete({ baseUrl: m.base, auth: { apiKey: "k1" }, model: "claude-x", prompt: "Hi", images: [{ mediaType: "image/png", data: "AAAA" }], maxTokens: 123, onDelta: (d) => deltas.push(d) });
  assert.deepEqual(r, { text: "Hallo", truncated: false, stopReason: "end_turn" });
  assert.deepEqual(deltas, ["Hal", "lo"]);
  const req = m.seen[0];
  assert.equal(req.url, "/v1/messages");
  assert.equal(req.headers["x-api-key"], "k1");
  assert.equal(req.headers["anthropic-version"], "2023-06-01");
  assert.deepEqual(req.body.messages[0].content, [{ type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } }, { type: "text", text: "Hi" }]);
  assert.equal(req.body.max_tokens, 123);
  assert.equal(req.body.stream, true);
});

test("anthropic: max_tokens means truncated; stream errors and HTTP errors map to codes", async (t) => {
  let mode = "trunc";
  const m = await mock(t, (req, res) => {
    if (mode === "trunc") return sse(res, [aev("content_block_delta", { delta: { type: "text_delta", text: "{\"a\":" } }), aev("message_delta", { delta: { stop_reason: "max_tokens" } }), aev("message_stop", {})]);
    if (mode === "overloaded") return sse(res, [aev("error", { error: { type: "overloaded_error", message: "Overloaded" } })]);
    if (mode === "cut") return sse(res, [aev("content_block_delta", { delta: { type: "text_delta", text: "x" } })]);
    const status = { auth: 401, rate: 429, image: 400, other: 500 }[mode];
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify({ type: "error", error: { type: "x", message: mode === "image" ? "messages.0.content.0.image.source: image exceeds 5 MB maximum" : `problem ${mode}` } }));
  });
  const run = () => anthropicAdapter().complete({ baseUrl: m.base, auth: { apiKey: "k" }, model: "x", prompt: "p", maxTokens: 10 });
  assert.deepEqual(await run(), { text: "{\"a\":", truncated: true, stopReason: "max_tokens" });
  for (const [mo, code] of [["overloaded", "rate_limited"], ["cut", "failed"], ["auth", "not_granted"], ["rate", "rate_limited"], ["image", "image_rejected"], ["other", "failed"]]) {
    mode = mo;
    await assert.rejects(run(), (e) => e.code === code, mo);
  }
});

test("anthropic on Foundry: bearer auth goes into Authorization", async (t) => {
  const m = await mock(t, (req, res) => sse(res, [aev("message_delta", { delta: { stop_reason: "end_turn" } }), aev("message_stop", {})]));
  await anthropicAdapter().complete({ baseUrl: m.base + "/anthropic", auth: { bearer: "tok" }, model: "claude", prompt: "p", maxTokens: 5 });
  assert.equal(m.seen[0].url, "/anthropic/v1/messages");
  assert.equal(m.seen[0].headers.authorization, "Bearer tok");
  assert.equal(m.seen[0].headers["x-api-key"], undefined);
});

test("openai/Foundry: streams deltas, finish_reason length means truncated, images as data URLs", async (t) => {
  let finish = "stop";
  const m = await mock(t, (req, res) => sse(res, [
    `data: ${JSON.stringify({ choices: [{ delta: { role: "assistant" } }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [{ delta: { content: "Gu" } }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [{ delta: { content: "ten Tag" }, finish_reason: finish }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [], usage: { completion_tokens: 3 } })}\n\n`,
    "data: [DONE]\n\n",
  ]));
  const run = (images = []) => openaiAdapter().complete({ baseUrl: m.base + "/openai/v1", auth: { apiKey: "az" }, model: "gpt-dep", prompt: "Hallo", images, maxTokens: 50, onDelta: () => {} });
  assert.deepEqual(await run(), { text: "Guten Tag", truncated: false, stopReason: "stop" });
  assert.equal(m.seen[0].url, "/openai/v1/chat/completions");
  assert.equal(m.seen[0].headers["api-key"], "az");
  assert.equal(m.seen[0].body.max_completion_tokens, 50);
  assert.equal(m.seen[0].body.messages[0].content, "Hallo");
  finish = "length";
  assert.equal((await run([{ mediaType: "image/jpeg", data: "QUJD" }])).truncated, true);
  assert.deepEqual(m.seen[1].body.messages[0].content[1], { type: "image_url", image_url: { url: "data:image/jpeg;base64,QUJD" } });
  finish = "content_filter";
  await assert.rejects(run(), (e) => e.code === "failed");
});

test("openai/Foundry: HTTP errors map to codes", async (t) => {
  let status = 401;
  const m = await mock(t, (req, res) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { code: "x", message: status === 400 ? "Invalid image data" : "nope" } })); });
  const run = () => openaiAdapter().complete({ baseUrl: m.base, auth: { apiKey: "k" }, model: "d", prompt: "p", maxTokens: 5 });
  for (const [s, code] of [[401, "not_granted"], [403, "not_granted"], [429, "rate_limited"], [400, "image_rejected"], [404, "failed"]]) { status = s; await assert.rejects(run(), (e) => e.code === code, String(s)); }
});

test("Foundry endpoint: only Azure AI hosts over https", () => {
  assert.equal(foundryEndpoint("https://my-res.services.ai.azure.com/"), "https://my-res.services.ai.azure.com");
  assert.equal(foundryEndpoint("https://my-res.openai.azure.com/openai/v1"), "https://my-res.openai.azure.com");
  for (const bad of ["http://my-res.openai.azure.com", "https://evil.example.com", "https://openai.azure.com.evil.io", "file:///etc/passwd", "https://169.254.169.254", "not a url"]) {
    assert.throws(() => foundryEndpoint(bad), /Foundry/, bad);
  }
});
