// Natural voices: voice choice, SSML, Azure Speech calls and caching, and the runtime's tts capability.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createTts, voiceFor, ssml, VOICES } from "../lib/tts.js";
import { startHost, appSession, portalSession, loadRuntime, fakeAudioClass, waitFor } from "./harness.js";

const plain = (v) => JSON.parse(JSON.stringify(v));

test("voices: female defaults per language, Wandtafel's styles, the user's choice first", () => {
  assert.equal(voiceFor({ language: "de" }).voice.id, "de-DE-SeraphinaMultilingualNeural");
  assert.equal(voiceFor({ language: "de-CH", style: "buttery" }).voice.id, "de-DE-SeraphinaMultilingualNeural");
  assert.equal(voiceFor({ language: "en" }).voice.id, "en-US-AvaMultilingualNeural");
  assert.equal(voiceFor({ language: "de", style: "airy" }).voice.id, "de-CH-LeniNeural");
  assert.equal(voiceFor({ language: "de", style: "nonsense" }).voice.id, "de-DE-SeraphinaMultilingualNeural");
  assert.equal(voiceFor({ language: "de", choice: { de: "de-CH-LeniNeural" } }).voice.id, "de-CH-LeniNeural");
  assert.equal(voiceFor({ language: "de", style: "airy", choice: { de: "de-CH-LeniNeural" } }).voice.id, "de-CH-LeniNeural", "a chosen voice wins over the style");
  assert.equal(voiceFor({ language: "de", choice: { de: "de-DE-BerndNeural" } }).voice.id, "de-DE-SeraphinaMultilingualNeural", "unknown choices are ignored");
  const fr = voiceFor({ language: "fr" });
  assert.equal(fr.voice.multilingual, true);
  assert.equal(fr.locale, "fr-FR");
  for (const list of Object.values(VOICES)) {
    assert.equal(list[0].gender, "female", "female default");
    assert.deepEqual([...new Set(list.map((v) => v.gender))], ["female", "male"], "female voices first, then male");
    assert.equal(list.filter((v) => v.gender === "male").length, 4);
  }
  assert.equal(voiceFor({ language: "de", choice: { de: "de-DE-FlorianMultilingualNeural" } }).voice.id, "de-DE-FlorianMultilingualNeural", "a male voice can be chosen");
  assert.equal(voiceFor({ language: "de", style: "airy", choice: { de: "de-DE-FlorianMultilingualNeural" } }).voice.id, "de-DE-FlorianMultilingualNeural", "the chosen voice, whatever style the app still sends");
  assert.equal(voiceFor({ language: "de", style: "airy", choice: { de: "de-CH-JanNeural" } }).voice.id, "de-CH-JanNeural");
  assert.equal(voiceFor({ language: "en", style: "rounded" }).voice.gender, "female");
  assert.equal(voiceFor({ language: "fr", choice: { de: "de-DE-FlorianMultilingualNeural" } }).voice.id, "de-DE-FlorianMultilingualNeural", "other languages: the chosen multilingual voice");
});

test("SSML: text is escaped; only multilingual voices get a lang element", () => {
  const a = ssml(`Tom & "Jerry" <b>`, voiceFor({ language: "de" }));
  assert.match(a, /<voice name="de-DE-SeraphinaMultilingualNeural"><lang xml:lang="de-DE">Tom &amp; &quot;Jerry&quot; &lt;b&gt;<\/lang><\/voice>/);
  const b = ssml("Grüezi", voiceFor({ language: "de", choice: { de: "de-CH-LeniNeural" } }));
  assert.match(b, /xml:lang="de-CH"><voice name="de-CH-LeniNeural">Grüezi<\/voice>/);
});

test("Azure Speech: request shape, cache per user, error codes", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "wt-tts-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const calls = []; let status = 200;
  const fetchImpl = async (url, o) => { calls.push({ url, o }); return status === 200 ? new Response(new Uint8Array([1, 2, 3]), { status: 200 }) : new Response("no", { status, headers: status === 429 ? { "retry-after": "7" } : {} }); };
  const tts = createTts({ region: "switzerlandnorth", key: async () => "K".repeat(32), cacheDir: dir, fetchImpl });
  const r = await tts.synth("u1", { text: "Hallo Welt", language: "de" });
  assert.deepEqual([...r.bytes], [1, 2, 3]);
  assert.equal(calls[0].url, "https://switzerlandnorth.tts.speech.microsoft.com/cognitiveservices/v1");
  assert.equal(calls[0].o.headers["x-microsoft-outputformat"], "audio-24khz-48kbitrate-mono-mp3");
  assert.match(calls[0].o.body, /SeraphinaMultilingual.*Hallo Welt/);
  assert.equal((await tts.synth("u1", { text: "Hallo Welt", language: "de" })).cached, true);
  assert.equal(calls.length, 1, "second time from the cache");
  await tts.synth("u2", { text: "Hallo Welt", language: "de" });
  assert.equal(calls.length, 2, "caches are per user");
  for (const [s, code] of [[401, "upstream_error"], [429, "rate_limited"], [400, "invalid_argument"], [500, "upstream_error"]]) {
    status = s;
    await assert.rejects(tts.synth("u1", { text: `neu ${s}`, language: "de" }), (e) => e.code === code && (s !== 429 || e.retryAfterMs === 7000), String(s));
  }
  await assert.rejects(tts.synth("u1", { text: "x".repeat(3001), language: "de" }), (e) => e.code === "invalid_argument");
  await assert.rejects(createTts({ cacheDir: dir }).synth("u1", { text: "a" }), (e) => e.code === "unavailable");
});

test("Azure Speech keyless: Entra token on the custom domain, one refresh after 401", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "wt-tts-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const calls = [], tokens = [];
  let first = true;
  const fetchImpl = async (url, o) => { calls.push({ url, auth: o.headers.authorization, key: o.headers["ocp-apim-subscription-key"] }); if (first) { first = false; return new Response("", { status: 401 }); } return new Response(new Uint8Array([9]), { status: 200 }); };
  const token = async ({ refresh }) => { tokens.push(refresh); return refresh ? "fresh" : "old"; };
  const tts = createTts({ endpoint: "https://my-speech.cognitiveservices.azure.com/", token, cacheDir: dir, fetchImpl });
  assert.equal(tts.enabled(), true);
  await tts.synth("u", { text: "Hallo", language: "de" });
  assert.deepEqual(tokens, [false, true]);
  assert.deepEqual(calls.map((c) => [c.url, c.auth, c.key]), [
    ["https://my-speech.cognitiveservices.azure.com/tts/cognitiveservices/v1", "Bearer old", undefined],
    ["https://my-speech.cognitiveservices.azure.com/tts/cognitiveservices/v1", "Bearer fresh", undefined],
  ]);
  assert.equal(createTts({ endpoint: "https://x", cacheDir: dir }).enabled(), false, "an endpoint without a token source is off");
});

// Fake speech service for the HTTP and runtime tests: returns the text as "audio".
const echoTts = (opts = {}) => ({
  calls: [],
  enabled: () => true,
  voices: () => VOICES,
  async synth(user, req) { this.calls.push({ user, ...req }); if (opts.fail?.(req)) throw Object.assign(new Error("limit"), opts.fail(req)); return { bytes: Buffer.from(req.text), voice: voiceFor(req).voice.id }; },
  async deleteUser() {},
});

test("runtime tts: lines play in order with the voice chosen per language; the next line is fetched ahead", async (t) => {
  const tts = echoTts();
  const h = await startHost({ profile: { provider: "anthropic", models: { default: "m" } }, tts });
  t.after(() => h.close());
  const log = [];
  const rt = await loadRuntime(h.appUrl, await appSession(h), { Audio: fakeAudioClass({ ms: 40, log }) });
  t.after(() => rt.close());
  const voice = await rt.claude.use("tts");
  assert.deepEqual(plain(voice.voices.de.map((v) => v.id)), VOICES.de.map((v) => v.id), "the platform lists its voices for Einstellungen");
  assert.equal(voice.voices.en[0].name, "Ava (weiblich, USA, mehrsprachig)");
  assert.equal(voice.voices.de.find((v) => v.id === "de-CH-JanNeural").gender, "male");
  const seen = [];
  voice.onLine(({ line, id }) => seen.push([line, id]));
  await voice.speak([{ text: "Erster Satz.", language: "de", id: "0" }, { text: "Second line.", language: "en", id: "1" }, { text: "Dritter.", language: "de", id: "2" }], { rate: 1.2, language: "de", voice: "airy", voices: { de: "de-CH-LeniNeural", en: "en-GB-SoniaNeural" } });
  assert.deepEqual(plain(seen), [[0, "0"], [1, "1"], [2, "2"]]);
  const both = '{"de":"de-CH-LeniNeural","en":"en-GB-SoniaNeural"}';
  assert.deepEqual(tts.calls.map((c) => [c.text, c.language, c.style, JSON.stringify(c.choice)]), [["Erster Satz.", "de", undefined, both], ["Second line.", "en", undefined, both], ["Dritter.", "de", undefined, both]], "with the platform's voices the app's old style is not sent");
  assert.ok(log.filter((l) => l[0] === "play").every((l) => l[2] === 1.2), "rate goes to playbackRate");
  await voice.speak([{ text: "Ohne Wahl.", language: "de", id: "0" }], { language: "de", voice: "buttery" });
  assert.equal(JSON.stringify(tts.calls.at(-1).choice), "{}", "no choice: the platform default");
  assert.equal(tts.calls.at(-1).style, "buttery", "an app without the platform's voices keeps its styles");
  await voice.speak([{ text: "Bonjour.", language: "fr", id: "0" }], { language: "de", voices: { de: "de-DE-FlorianMultilingualNeural", en: "" } });
  assert.equal(voiceFor(tts.calls.at(-1)).voice.id, "de-DE-FlorianMultilingualNeural", "a French line: the chosen multilingual German voice");
});
test("runtime tts: stop ends speak at once; pause holds the next line; errors carry Wandtafel's codes", async (t) => {
  const tts = echoTts({ fail: (r) => (r.text === "Zu viel." ? { code: "rate_limited", retryAfterMs: 9000 } : null) });
  const h = await startHost({ profile: { provider: "anthropic", models: { default: "m" } }, tts });
  t.after(() => h.close());
  const log = [];
  const rt = await loadRuntime(h.appUrl, await appSession(h), { Audio: fakeAudioClass({ ms: 300, log }) });
  t.after(() => rt.close());
  const voice = await rt.claude.use("tts");
  const lines = [{ text: "Eins.", id: "0", language: "de" }, { text: "Zwei.", id: "1", language: "de" }];
  let ended = false;
  const p = voice.speak(lines, { language: "de" }).then(() => { ended = true; });
  await waitFor(() => log.some((l) => l[0] === "play"));
  voice.stop();
  await waitFor(() => ended, 500);
  assert.equal(log.filter((l) => l[0] === "play").length, 1, "the second line never starts");
  await p;

  const seen = [];
  voice.onLine(({ id }) => seen.push(id));
  const q = voice.speak(lines, { language: "de" });
  await waitFor(() => seen.length === 1);
  voice.pause();
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual(plain(seen), ["0"], "paused: the next line waits");
  voice.resume();
  await q;
  assert.deepEqual(plain(seen), ["0", "1"]);

  await assert.rejects(voice.speak([{ text: "Zu viel.", id: "0", language: "de" }], { language: "de" }), (e) => e.code === "rate_limited" && e.retryAfterMs === 9000);
  const blocked = await loadRuntime(h.appUrl, await appSession(h), { Audio: fakeAudioClass({ failPlay: "NotAllowedError" }) });
  t.after(() => blocked.close());
  await assert.rejects((await blocked.claude.use("tts")).speak(lines, {}), (e) => e.code === "no_gesture");
});

test("runtime tts: not offered when the platform has no speech service", async (t) => {
  const h = await startHost({ profile: { provider: "anthropic", models: { default: "m" } } });
  t.after(() => h.close());
  const rt = await loadRuntime(h.appUrl, await appSession(h));
  t.after(() => rt.close());
  await assert.rejects(rt.claude.use("tts"), (e) => e.code === "not_available");
  const c = await appSession(h);
  const r = await fetch(h.appUrl + "/api/tts", { method: "POST", headers: { cookie: c, "x-wt": "1", "content-type": "application/json" }, body: '{"text":"a"}' });
  assert.equal(r.status, 503);
});

test("voices: an unknown voice id falls back to the default; the portal only reports whether speech is on", async (t) => {
  const tts = echoTts();
  const h = await startHost({ profile: { provider: "anthropic", models: { default: "m" } }, tts });
  t.after(() => h.close());
  const c = await appSession(h);
  const r = await fetch(h.appUrl + "/api/tts", { method: "POST", headers: { cookie: c, "x-wt": "1", "content-type": "application/json" }, body: JSON.stringify({ text: "Hallo", language: "de", voiceId: "de-DE-BerndNeural" }) });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("x-tts-voice"), "de-DE-SeraphinaMultilingualNeural");
  const pc = await portalSession(h);
  const st = await (await fetch(h.portalUrl + "/api/portal/state", { headers: { cookie: pc } })).json();
  assert.deepEqual(st.speech, { enabled: true });
  assert.equal((await fetch(h.portalUrl + "/api/portal/voices", { method: "PUT", headers: { cookie: pc, "x-wt": "1" }, body: "{}" })).status, 404);
});