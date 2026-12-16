// Fable-Prüfung PR 268, B-2: Mit Strom (onText) gilt das Zeitlimit als Ruhezeit: jeder neue Text setzt die Frist neu.
// Eine lange Lektion, die stetig weiterschreibt, bricht so nicht nach 10 Minuten ab; ein Strom, der stockt, schon.
import test from "node:test";
import assert from "node:assert/strict";
import * as busy from "../src/claude-busy.js";

function handClock(t) {
  const real = { ...busy.aiClock }, timers = [];
  busy.aiClock.set = (fn, ms) => { const x = { fn, ms, live: true }; timers.push(x); return x; };
  busy.aiClock.clear = (x) => { if (x) x.live = false; };
  t.after(() => Object.assign(busy.aiClock, real));
  return { live: () => timers.filter((x) => x.live), fire: () => { for (const x of timers.filter((y) => y.live)) { x.live = false; x.fn(); } } };
}

test("B-2: jeder Text im Strom setzt die Frist neu; ohne Text gilt sie ab dem Start", async (t) => {
  const clock = handClock(t);
  let push, done;
  const raw = (prompt, opts) => { push = opts.onText; return new Promise((r) => { done = r; }); };
  const seen = [];
  const p = busy.limitSample(raw)("x", { onText: ({ text }) => seen.push(text) });
  assert.equal(clock.live().length, 1);
  const first = clock.live()[0];
  push({ text: "a" });
  assert.equal(first.live, false, "die alte Frist ist weg");
  assert.equal(clock.live().length, 1, "eine neue Frist läuft");
  assert.deepEqual(seen, ["a"], "der Text kommt weiter an");
  done({ text: "fertig" });
  assert.equal((await p).text, "fertig");
  assert.equal(clock.live().length, 0, "nach der Antwort läuft keine Frist mehr");
  push({ text: "spät" });
  assert.equal(clock.live().length, 0, "ein später Text startet keine neue Frist");
});

test("B-2: stockt der Strom, endet der Aufruf mit ai_timeout", async (t) => {
  const clock = handClock(t);
  let push;
  const p = busy.limitSample((prompt, opts) => { push = opts.onText; return new Promise(() => {}); })("x", { onText: () => {} });
  push({ text: "a" });
  clock.fire();
  await assert.rejects(p, (e) => e.code === "ai_timeout");
});
