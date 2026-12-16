// Vorschlag 1 (16.12.2026): Das KI-Zeitlimit liegt zentral um sample (limitSample), nicht nur an vier Aufrufstellen.
import test from "node:test";
import assert from "node:assert/strict";
import * as busy from "../src/claude-busy.js";
import { MESSAGES, messageOf } from "../src/messages.js";

function handClock(t) {
  const real = { ...busy.aiClock }, timers = [];
  busy.aiClock.set = (fn, ms) => { const x = { fn, ms, live: true }; timers.push(x); return x; };
  busy.aiClock.clear = (x) => { if (x) x.live = false; };
  t.after(() => Object.assign(busy.aiClock, real));
  return { live: () => timers.filter((x) => x.live), fire: () => { for (const x of timers.filter((y) => y.live)) { x.live = false; x.fn(); } } };
}
const hang = () => new Promise(() => {});

test("limitSample: ein Aufruf, der nie zurückkommt, endet mit ai_timeout, egal von welcher Stelle er kommt", async (t) => {
  const clock = handClock(t);
  const sample = busy.limitSample(hang);
  const p = sample("Frage", { modelTier: "quick" });
  assert.deepEqual(clock.live().map((x) => x.ms), [busy.AI_LIMIT_MS]);
  clock.fire();
  await assert.rejects(p, (e) => e.code === "ai_timeout");
});
test("limitSample: Antwort und Fehler kommen unverändert durch, Argumente und Eigenschaften (limits) bleiben", async (t) => {
  handClock(t);
  const seen = [];
  const raw = async (...a) => { seen.push(a); return { text: "ok" }; };
  raw.limits = async () => ({ images: 3 });
  const sample = busy.limitSample(raw);
  assert.deepEqual(await sample("p", { x: 1 }), { text: "ok" });
  assert.deepEqual(seen[0], ["p", { x: 1 }]);
  assert.deepEqual(await sample.limits(), { images: 3 });
  await assert.rejects(busy.limitSample(async () => { throw { code: "rate_limited" }; })("p"), (e) => e.code === "rate_limited");
  assert.equal(busy.limitSample(null), null);
});
test("ai_timeout hat in jeder Ansicht den verständlichen Satz (messageOf)", () => {
  assert.equal(MESSAGES.ai_timeout, busy.LATE);
  assert.equal(messageOf({ code: "ai_timeout", message: "x" }), busy.LATE);
});
test("die Fehlerumwandlung der Funktionen gibt ai_timeout weiter (sonst käme nur «Das hat nicht geklappt»)", async () => {
  const { askQuestion } = await import("../src/ask.js");
  const { sampleLesson } = await import("./helpers.js");
  await assert.rejects(askQuestion({ sample: async () => { throw { code: "ai_timeout", message: "x" }; }, question: "Warum?", lesson: sampleLesson(), stepIndex: 0, profile: "", language: "de" }), (e) => e.code === "ai_timeout");
});
