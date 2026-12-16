// Fable-Prüfung PR 268, B-3: Das Zeitlimit liegt innen, der Zähler aussen. Ein abgelaufener Aufruf zählt sofort (als Fehler),
// nicht erst, wenn irgendwann doch noch eine Antwort kommt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as busy from "../src/claude-busy.js";
import { createUsage, meter } from "../src/usage.js";

test("B-3: app.js zählt um das Zeitlimit herum: meter(limitSample(rawSample), usage)", async () => {
  const src = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(src, /meter\(limitSample\(rawSample\), usage\)/);
});

test("B-3: nach dem Zeitlimit ist der Aufruf gezählt, eine späte Antwort zählt nicht doppelt", async (t) => {
  const real = { ...busy.aiClock }, timers = [];
  busy.aiClock.set = (fn) => { timers.push(fn); return fn; }; busy.aiClock.clear = () => {};
  t.after(() => Object.assign(busy.aiClock, real));
  const u = createUsage({ storage: null });
  let answer;
  const sample = meter(busy.limitSample(() => new Promise((r) => { answer = r; })), u);
  const p = sample("x".repeat(3500), { usage: "Frage", modelTier: "default" });
  timers[0]();
  await assert.rejects(p, (e) => e.code === "ai_timeout");
  assert.equal(u.summary(7).total.calls, 1, "sofort gezählt");
  answer({ text: "y".repeat(3500) }); await new Promise((r) => setImmediate(r));
  assert.equal(u.summary(7).total.calls, 1, "nicht doppelt");
});
