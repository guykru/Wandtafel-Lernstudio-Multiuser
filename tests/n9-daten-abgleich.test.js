// Neunte Prüfung, Daten (A1, A5): Abgleich zwischen Geräten.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { createLessonSync } from "../src/sync.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const signature = (l) => `${l.status}|${l.asOf}|${JSON.stringify(l.steps ?? [])}`;
const device = (db, now) => {
  const store = createStore(db, { storage: null, ...(now ? { now } : {}) });
  const state = { lessons: [], signatures: new Map(), edits: new Map(), local: new Map(), current: null };
  const resets = [];
  const spy = { ...store, resetProgress: (...a) => { const p = store.resetProgress(...a); resets.push(p); return p; } };
  const run = createLessonSync({ state, store: spy, live: { skip: () => false, other: () => null }, win: { location: { hash: "#karte" } }, validateLesson, signature, sideOf: () => "", stopCurrent() {}, showLesson() {}, showCards() {}, openLesson() {}, mapView: { active: () => false, refresh() {} }, now });
  return { store, state, run, settled: async () => { await waitFor(() => resets.length > 0); await Promise.allSettled(resets); } };
};
const NEXT = () => ({ ...sampleLesson(), status: "researched", asOf: "2026-12-08", sourceType: "research", sources: [{ title: "a", url: "https://learn.microsoft.com/a", kind: "vendor" }] });

test("A1: ein Gerät, das die alte Fassung noch im Speicher hat, löscht den Fortschritt der neuen Fassung nicht", async () => {
  let t = Date.parse("2026-12-08T08:00:00Z"); const now = () => new Date(t);
  const db = fakeDb(), phone = device(db, now), desk = device(db, now);
  await phone.store.saveLesson(sampleLesson());
  const v1 = await phone.store.listLessons(); phone.run(v1); desk.run(v1);
  t += 60000; await phone.store.markSeen("l1", 0);
  t += 60000; await db.doc("lessons/l1").set(NEXT()); // der Task schreibt die neue Fassung
  phone.run(await phone.store.listLessons()); await phone.settled();
  assert.deepEqual((await phone.store.getProgress("l1")).seen, [], "das wache Gerät beginnt neu");
  for (const i of [0, 1, 2, 3]) { t += 60000; await phone.store.markSeen("l1", i); }
  t += 3 * 3600000; // Stunden später wacht der Desktop auf
  desk.run(await desk.store.listLessons()); await desk.settled();
  assert.deepEqual((await desk.store.getProgress("l1")).seen, [0, 1, 2, 3]);
});

test("A1: der eigene Fortschritt an der alten Fassung beginnt weiterhin neu, auch lange nach dem letzten Abgleich", async () => {
  let t = Date.parse("2026-12-08T08:00:00Z"); const now = () => new Date(t);
  const db = fakeDb(), desk = device(db, now);
  await desk.store.saveLesson(sampleLesson());
  desk.run(await desk.store.listLessons());
  t += 2 * 3600000; await desk.store.markSeen("l1", 0); await desk.store.markSeen("l1", 1); // lange nach dem letzten Abgleich gelernt
  t += 60000; await db.doc("lessons/l1").set(NEXT());
  desk.run(await desk.store.listLessons()); await desk.settled();
  assert.deepEqual((await desk.store.getProgress("l1")).seen, []);
});

test("A1: Fortschritt eines anderen Geräts von vor dem letzten Abgleich beginnt neu", async () => {
  let t = Date.parse("2026-12-08T08:00:00Z"); const now = () => new Date(t);
  const db = fakeDb(), phone = device(db, now), desk = device(db, now);
  await phone.store.saveLesson(sampleLesson());
  await phone.store.markSeen("l1", 0);
  t += 60000; desk.run(await desk.store.listLessons());
  t += 60000; await db.doc("lessons/l1").set(NEXT());
  desk.run(await desk.store.listLessons()); await desk.settled();
  assert.deepEqual((await desk.store.getProgress("l1")).seen, []);
});

test("A1: resetProgress ohne Angabe setzt wie bisher immer zurück (Schreiber der neuen Fassung)", async () => {
  const db = fakeDb(), a = createStore(db, { storage: null }), b = createStore(db, { storage: null });
  await a.saveLesson(sampleLesson()); await a.markSeen("l1", 0);
  assert.equal(await b.resetProgress("l1"), true);
  assert.deepEqual((await b.getProgress("l1")).seen, []);
});

test("A5: «Deutsch behalten» von zwei Geräten: beide Einträge bleiben", async () => {
  const db = fakeDb(), a = createStore(db, { storage: null }), b = createStore(db, { storage: null });
  await a.saveSettings({});
  const stale = (await b.getSettings()).keepLang;
  await a.patchSettings({ keepLang: ["l1"] });
  const got = await b.patchSettings({ keepLang: [...stale, "l2"] });
  assert.deepEqual([...(await a.getSettings()).keepLang].sort(), ["l1", "l2"]);
  assert.deepEqual([...got.keepLang].sort(), ["l1", "l2"], "das Ergebnis nennt die vereinigte Liste");
  await b.patchSettings({ keepLang: ["l2", "l1"] });
  assert.equal((await a.getSettings()).keepLang.length, 2, "keine Doppel");
});
