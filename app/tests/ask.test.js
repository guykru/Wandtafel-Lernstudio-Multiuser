import test from "node:test";
import assert from "node:assert/strict";
import { askQuestion, createDictation } from "../src/ask.js";
import { fakeSample } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const base = { lesson: sampleLesson(), stepIndex: 0, profile: "" };
test("askQuestion liefert Text; eine reine Textantwort hat kein Bild", async () => {
  const sample = fakeSample(["  Ein Host Pool ist eine Gruppe.  "]);
  const r = await askQuestion({ sample, question: "Was ist das?", ...base });
  assert.deepEqual(r, { text: "Ein Host Pool ist eine Gruppe.", scene: null });
  assert.ok(sample.calls[0].input.includes("Was ist das?"));
});
test("askQuestion liefert zur Antwort ein geprüftes kleines Tafelbild", async () => {
  const reply = JSON.stringify({ answer: "Der Host Pool gruppiert Session Hosts.", scene: { elements: [
    { type: "box", id: "hp", col: 0, row: 0, label: "Host Pool" }, { type: "box", id: "sh", col: 2, row: 0, label: "Session Host", icon: "server" },
    { type: "arrow", id: "x", from: "hp", to: "sh" }, { type: "box", id: "weg", col: 9, row: 9, label: "ausserhalb" }, { type: "arrow", id: "y", from: "hp", to: "fehlt" } ] } });
  const r = await askQuestion({ sample: fakeSample([reply]), question: "Was ist ein Host Pool?", ...base });
  assert.equal(r.text, "Der Host Pool gruppiert Session Hosts.");
  assert.deepEqual(r.scene.elements.map((e) => e.id), ["hp", "sh", "x"]);
});
test("askQuestion: JSON ohne brauchbares Bild ergibt nur Text; JSON ohne Antwort ist 'failed'", async () => {
  const r = await askQuestion({ sample: fakeSample([JSON.stringify({ answer: "Nur Text.", scene: { elements: [] } })]), question: "x", ...base });
  assert.deepEqual(r, { text: "Nur Text.", scene: null });
  await assert.rejects(askQuestion({ sample: fakeSample([JSON.stringify({ scene: {} })]), question: "x", ...base }), { code: "failed" });
  const withJson = 'Eine Policy sieht so aus: {"Enabled": true}. Das schaltet es ein.';
  assert.deepEqual(await askQuestion({ sample: fakeSample([withJson]), question: "x", ...base }), { text: withJson, scene: null });
  await assert.rejects(askQuestion({ sample: fakeSample(['{ "answer": "Abgeschn']), question: "x", ...base }), { code: "failed" });
});
test("askQuestion mit leerer Frage → Fehler 'empty', kein Aufruf", async () => {
  const sample = fakeSample(["x"]);
  await assert.rejects(askQuestion({ sample, question: "   ", ...base }), { code: "empty" });
  assert.equal(sample.calls.length, 0);
});
test("askQuestion ohne sample → 'no_sample'; rate_limited wird durchgereicht", async () => {
  await assert.rejects(askQuestion({ sample: null, question: "x", ...base }), { code: "no_sample" });
  await assert.rejects(askQuestion({ sample: fakeSample([{ throw: "rate_limited" }]), question: "x", ...base }), { code: "rate_limited" });
});
test("dictation null → available false; start wirft nicht", () => {
  const d = createDictation(null, {});
  assert.equal(d.available, false);
  d.start(); d.stop();
});
function fakeDictation(reject) {
  const f = { started: 0, cbs: {}, onPartial(c) { f.cbs.partial = c; }, onFinal(c) { f.cbs.final = c; }, onState(c) { f.cbs.state = c; },
    start() { f.started++; return reject ? Promise.reject({ code: reject }) : Promise.resolve(); }, stop: async () => {} };
  return f;
}
test("dictation reicht Teil- und Endtext weiter", () => {
  const f = fakeDictation(); const got = [];
  const d = createDictation(f, { onPartial: (t) => got.push("p:" + t), onFinal: (t) => got.push("f:" + t), onState: (s) => got.push("s:" + s) });
  assert.equal(d.available, true);
  d.start(); assert.equal(f.started, 1);
  f.cbs.partial({ text: "was ist" }); f.cbs.final({ text: "was ist das" }); f.cbs.state({ state: "idle", reason: "stopped" });
  assert.deepEqual(got, ["p:was ist", "f:was ist das", "s:idle"]);
});
test("dictation.start rejected 'not_granted' → available wird false; 'dismissed' bleibt true", async () => {
  const a = createDictation(fakeDictation("not_granted"), {}); a.start(); await new Promise((r) => setTimeout(r, 1));
  assert.equal(a.available, false);
  const b = createDictation(fakeDictation("dismissed"), {}); b.start(); await new Promise((r) => setTimeout(r, 1));
  assert.equal(b.available, true);
});
