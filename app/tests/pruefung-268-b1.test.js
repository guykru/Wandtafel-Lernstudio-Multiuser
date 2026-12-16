// Fable-Prüfung PR 268, B-1: nach dem Zeitlimit läuft der Aufruf weiter; ein später Strom (onText)
// darf weder Entwürfe noch Fortschritt melden, sonst speichert live-create einen Entwurf über die fertige Lektion.
import test from "node:test";
import assert from "node:assert/strict";
const busy = await import("../src/claude-busy.js");
const { generateQuick } = await import("../src/generate.js");
const { createLive } = await import("../src/live-create.js");

function handClock(t) {
  const real = { ...busy.aiClock }, timers = [];
  busy.aiClock.set = (fn, ms) => { const x = { fn, ms, live: true }; timers.push(x); return x; };
  busy.aiClock.clear = (x) => { if (x) x.live = false; };
  t.after(() => Object.assign(busy.aiClock, real));
  return { fire: () => { for (const x of timers.filter((y) => y.live)) { x.live = false; x.fn(); } } };
}
const step = (n) => ({ title: `Schritt ${n}`, lines: [{ text: `Das ist der Satz zu Schritt ${n}, er ist lang genug.` }], elements: [{ type: "box", id: `b${n}`, col: 0, row: 0, label: `K${n}` }], show: [`b${n}`] });
const partial = (n) => JSON.stringify({ title: "Thema", outline: ["Schritt 1", "Schritt 2", "Schritt 3"], steps: Array.from({ length: n }, (_, i) => step(i + 1)) });
const tick = () => new Promise((r) => setImmediate(r));

test("B-1: später Strom nach ai_timeout überschreibt die fertige Lektion mit einem Entwurf (building: true)", async (t) => {
  const clock = handClock(t);
  let stream = null;
  const raw = (prompt, opts) => { if (opts.onText) { stream = opts.onText; return new Promise(() => {}); } return Promise.resolve({ text: JSON.stringify({ terms: [{ term: "A", text: "Erklärung von A" }], cards: [{ front: "Was ist A?", back: "A ist A." }] }) }); };
  const sample = busy.limitSample(raw);
  const saved = [], progress = [];
  const live = createLive({ state: { current: null }, keepLesson: async (l) => { saved.push(JSON.parse(JSON.stringify(l))); return l.id || "l1"; }, openLesson: async () => {}, signature: (l) => JSON.stringify(l), stopCurrent() {}, showLesson() {}, onLessonView: () => false, incompleteText: "unvollständig", hasStore: () => true });
  const session = live.start({ mayOpen: () => false });
  const p = generateQuick(sample, { topic: "Thema", profile: "", today: "2026-12-16", language: "de", onProgress: (x) => progress.push(x), onDraft: (l, info) => session.draft(l, info) });
  await tick();
  stream({ text: partial(1) + "x" }); // ein Schritt ist da, der Strom stockt
  await tick();
  clock.fire(); // 10 Minuten um
  let result, err;
  try { result = await p; } catch (e) { err = e; }
  if (err) { assert.ok(session.hasDraft()); await session.finish(null, { incomplete: true }); } else await session.finish(result.lesson, { incomplete: result.incomplete });
  await tick();
  const atFinish = saved.length, nProgress = progress.length;
  // Die Antwort kommt jetzt doch noch (der Aufruf wurde nie abgebrochen)
  stream({ text: partial(3) + "x" });
  await tick(); await tick(); await tick();
  assert.equal(saved.length, atFinish, "nach dem Abschluss darf nichts mehr gespeichert werden");
  assert.equal(progress.length, nProgress, "nach dem Abschluss darf kein Fortschritt mehr gemeldet werden");
});
