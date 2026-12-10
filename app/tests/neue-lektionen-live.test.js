// Neue Lektionen vom Recherche-Task erscheinen ohne Neuladen (Nachlesen beim Zurückkehren, ruhiger Hinweis).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { createStore } from "../src/store.js";
import { createLiveRefresh, newLessonNote } from "../src/live-refresh.js";

const NOW = new Date("2026-11-28T11:00:00Z");
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const claude = { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null };
  await startStepwise(startAppRaw, { claude, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  return win;
}

test("still geschriebene Lektion erscheint nach Rückkehr ins Fenster, mit Hinweis", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const win = await boot(db); const doc = win.document;
  await waitFor(() => doc.querySelector("svg, .map, #app")?.textContent.includes("Azure Virtual Desktop"));
  assert.ok(!doc.getElementById("new-lessons-band"));
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan", topic: "Scaling Plan" }); // ohne Snapshot, wie der Task in claude.ai
  assert.ok(!doc.body.textContent.includes("Scaling Plan"));
  doc.dispatchEvent(new win.Event("visibilitychange"));
  await waitFor(() => doc.body.textContent.includes("Scaling Plan"));
  const band = doc.getElementById("new-lessons-band");
  assert.match(band.textContent, /Neu auf der Wandtafel: «Scaling Plan»\./);
  assert.equal(band.getAttribute("role"), "status");
});

test("Nachlesen: gedrosselt, nie im verborgenen Fenster", async () => {
  let n = 0, t = 0; const store = { pollWatchers: async () => { n++; } };
  const doc = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  const timers = { set: () => ({ unref() {} }), clear() {} };
  const r = createLiveRefresh({ store, doc, win: null, now: () => t, timers });
  await r.poll(); await r.poll(); assert.equal(n, 1); // zu bald
  t += 21000; await r.poll(); assert.equal(n, 2);
  doc.visibilityState = "hidden"; t += 99999; await r.poll(); assert.equal(n, 2);
  r.stop();
});

test("Hinweis sammelt mehrere neue Lektionen in einem Band", () => {
  let el = null; const note = newLessonNote((id, parts) => { el = { querySelector: () => ({ set textContent(v) { el.text = v; } }), text: parts[0] }; }, () => el);
  note({ title: "A" }); note({ title: "B" }); note({ title: "C" });
  assert.equal(el.text, "Neu auf der Wandtafel: «A» und 2 weitere.");
});

test("Standard-Zeitgeber vertragen den Aufruf ohne this (Browser: Illegal invocation)", () => {
  const real = { st: globalThis.setTimeout, ct: globalThis.clearTimeout };
  globalThis.setTimeout = function (f, ms) { if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation"); return real.st(f, ms); };
  globalThis.clearTimeout = function (t) { if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation"); return real.ct(t); };
  try { const r = createLiveRefresh({ store: { pollWatchers: async () => {} }, doc: { visibilityState: "visible" }, win: null }); r.stop(); } finally { globalThis.setTimeout = real.st; globalThis.clearTimeout = real.ct; }
});

test("eigene Lektion gilt als hier geschrieben (kein Hinweis); Lesen nach Snapshot oder bei unverändertem Stand ruft nichts auf", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  const seen = []; store.watchLessons((l) => seen.push(l.length));
  await waitFor(() => seen.length >= 1);
  await store.saveLesson({ ...sampleLesson(), id: "mine" });
  assert.equal(store.wrote("mine"), true); assert.equal(store.wrote("other"), false);
  await waitFor(() => seen.length >= 2); const n = seen.length;
  await store.pollWatchers(); assert.equal(seen.length, n, "unverändert: kein Abgleich");
  db.data.set("lessons/task", { ...sampleLesson(), id: "task" }); // still, wie der Task
  await store.pollWatchers(); assert.equal(seen.at(-1), 2); assert.equal(store.wrote("task"), false);
});
