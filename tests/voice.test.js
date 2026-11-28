import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { fakeTts, fakeSynth, FakeUtterance, noWait } from "./fakes.js";

const lines = [{ text: "Erste Zeile.", language: "de" }, { text: "Second line.", language: "en" }];
const mk = (o) => createVoice({ Utterance: FakeUtterance, wait: noWait, ...o });

test("claude: übergibt Zeilen mit language und meldet onLine in Reihenfolge", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  const seen = [];
  const r = await v.speak(lines, { onLine: (i) => seen.push(i) });
  assert.equal(r, "done");
  assert.deepEqual(seen, [0, 1]);
  assert.equal(tts.calls[0][0].text, "Erste Zeile.");
  assert.equal(tts.calls[0][1].language, "en");
});
test("tts null und mode claude → fällt auf system", async () => {
  const synth = fakeSynth(); const v = mk({ tts: null, synth, mode: "claude" });
  assert.deepEqual(v.available(), ["system", "off"]);
  await v.speak(lines, { onLine() {} });
  assert.equal(synth.spoken.length, 2);
});
test("system: eine Utterance pro Zeile, lang de-CH bei 'de', en-US bei 'en'", async () => {
  const synth = fakeSynth(); const v = mk({ tts: fakeTts(), synth, mode: "system" });
  const seen = [];
  await v.speak(lines, { onLine: (i) => seen.push(i) });
  assert.deepEqual(synth.spoken.map((u) => u.lang), ["de-CH", "en-US"]);
  assert.deepEqual(seen, [0, 1]);
});
test("rate_limited → einmal auf system ausweichen, kein Wiederholen", async () => {
  const tts = fakeTts({ fail: "rate_limited" }); const synth = fakeSynth();
  const v = mk({ tts, synth, mode: "claude" });
  const r = await v.speak(lines, { onLine() {} });
  assert.equal(r, "done"); assert.equal(tts.calls.length, 1); assert.equal(synth.spoken.length, 2);
  assert.deepEqual(v.available(), ["claude", "system", "off"]);
});
test("not_granted entfernt claude aus available", async () => {
  const v = mk({ tts: fakeTts({ fail: "not_granted" }), synth: fakeSynth(), mode: "claude" });
  await v.speak(lines, { onLine() {} });
  assert.deepEqual(v.available(), ["system", "off"]);
});
test("über 2000 Zeichen wird in mehrere tts-Aufrufe geteilt, keiner über 2000", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  const long = "Ein Satz mit Inhalt. ".repeat(150);
  const seen = [];
  await v.speak([{ text: long, language: "de" }, { text: "Ende.", language: "de" }], { onLine: (i) => seen.push(i) });
  assert.ok(tts.calls.length >= 2);
  for (const c of tts.calls) assert.ok(c.reduce((n, l) => n + l.text.length, 0) <= 2000);
  assert.deepEqual(seen, [0, 1]);
});
test("off oder keine Stimme: onLine für jede Zeile, dann done", async () => {
  const v = mk({ tts: null, synth: null, mode: "claude" });
  assert.deepEqual(v.available(), ["off"]);
  const seen = [];
  assert.equal(await v.speak(lines, { onLine: (i) => seen.push(i) }), "done");
  assert.deepEqual(seen, [0, 1]);
});
test("stop() löst speak mit 'stopped' auf", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  const p = v.speak(lines, { onLine() {} });
  await Promise.resolve();
  v.stop();
  assert.equal(await p, "stopped");
  assert.equal(synth.cancelled, 1);
});
test("neues speak() beendet das laufende mit 'stopped'", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  const p1 = v.speak(lines, { onLine() {} });
  await Promise.resolve();
  synth.auto = true;
  const p2 = v.speak(lines, { onLine() {} });
  assert.equal(await p1, "stopped"); assert.equal(await p2, "done");
  assert.equal(synth.cancelled, 1);
});
test("leere Zeilenliste → done", async () => {
  assert.equal(await mk({ tts: fakeTts(), synth: null, mode: "claude" }).speak([], { onLine() {} }), "done");
});
test("nach Ausweichen auf die Systemstimme stoppt stop() die Systemstimme", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: fakeTts({ fail: "rate_limited" }), synth, mode: "claude" });
  const p = v.speak(lines, { onLine() {} });
  await new Promise((r) => setTimeout(r, 2));
  assert.equal(synth.spoken.length, 1);
  v.stop();
  assert.equal(await p, "stopped");
  assert.equal(synth.cancelled, 1);
});
test("speak() nach pause() hebt die Pause der Systemstimme auf", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  v.speak(lines, { onLine() {} }); await Promise.resolve();
  v.pause(); synth.auto = true;
  const r = await v.speak(lines, { onLine() {} });
  assert.equal(r, "done"); assert.ok(synth.resumed >= 1);
});
test("neues speak() stoppt eine laufende Claude-Stimme ausdrücklich", async () => {
  const tts = fakeTts(); let release; tts.speak = (l) => { tts.calls.push(l); return new Promise((r) => { release = r; }); };
  const v = mk({ tts, synth: null, mode: "claude" });
  const p1 = v.speak(lines, { onLine() {} }); await Promise.resolve();
  tts.speak = async (l) => { tts.calls.push(l); };
  await v.speak(lines, { onLine() {} });
  assert.equal(tts.stopped, 1); assert.equal(await p1, "stopped"); release();
});
