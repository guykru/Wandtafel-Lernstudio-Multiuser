// Neunte Prüfung, Nachprüfung (A1): Der Fortschritt trägt die Kennung der Fassung, an der gelernt wurde.
// Der Abgleich setzt nur zurück, was nicht schon zur neuen Fassung gehört – unabhängig von den Uhren der Geräte.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { createLessonSync } from "../src/sync.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const signature = (l) => `${l.status}|${l.asOf}|${JSON.stringify(l.steps ?? [])}`;
const device = (db, now) => {
  const store = createStore(db, { storage: null, now });
  const state = { lessons: [], signatures: new Map(), edits: new Map(), local: new Map(), current: null };
  const resets = [];
  const spy = { ...store, resetProgress: (...a) => { const p = store.resetProgress(...a); resets.push(p); return p; } };
  const run = createLessonSync({ state, store: spy, live: { skip: () => false, other: () => null }, win: { location: { hash: "#karte" } }, validateLesson, signature, sideOf: () => "", stopCurrent() {}, showLesson() {}, showCards() {}, openLesson() {}, mapView: { active: () => false, refresh() {} } });
  return { store, state, run, resets, settled: async () => { await waitFor(() => resets.length > 0); await Promise.allSettled(resets); } };
};
const NEXT = () => ({ ...sampleLesson(), status: "researched", asOf: "2026-12-08", sourceType: "research", sources: [{ title: "a", url: "https://learn.microsoft.com/a", kind: "vendor" }] });

test("A1 Fall 1: das Handy lernt die alte Fassung, nachdem der Task zurückgesetzt hat, und wird geschlossen: ein anderes Gerät setzt zurück", async () => {
  let t = Date.parse("2026-12-08T08:00:00Z"); const now = () => new Date(t);
  const db = fakeDb(), phone = device(db, now), desk = device(db, now);
  await phone.store.saveLesson(sampleLesson());
  const v1 = await phone.store.listLessons(); phone.run(v1); desk.run(v1);
  t += 60000; await db.doc("lessons/l1").set(NEXT()); await db.doc("progress/l1").delete().catch(() => {}); // Task: neue Fassung, Fortschritt zurück (ohne Kennung)
  t += 60000; await phone.store.markSeen("l1", 0); await phone.store.markSeen("l1", 1); // das Handy kennt die neue Fassung noch nicht
  t += 60000; desk.run(await desk.store.listLessons()); await desk.settled();
  assert.deepEqual((await desk.store.getProgress("l1")).seen, [], "Fortschritt an der alten Fassung gilt nicht für die neue");
});

test("A1 Fall 2: die Uhr des Handys geht 10 Minuten nach: sein Fortschritt an der neuen Fassung bleibt", async () => {
  let t = Date.parse("2026-12-08T08:00:00Z"); const desknow = () => new Date(t), phonenow = () => new Date(t - 600000);
  const db = fakeDb(), phone = device(db, phonenow), desk = device(db, desknow);
  await phone.store.saveLesson(sampleLesson());
  const v1 = await phone.store.listLessons(); phone.run(v1); desk.run(v1);
  t += 60000; await db.doc("lessons/l1").set(NEXT());
  phone.run(await phone.store.listLessons()); await phone.settled();
  t += 60000; await phone.store.markSeen("l1", 0);
  t += 3600000; desk.run(await desk.store.listLessons()); await desk.settled();
  assert.deepEqual((await desk.store.getProgress("l1")).seen, [0]);
});

test("A1: Fortschritt ohne Kennung (alte Dokumente, Task) wird wie bisher zurückgesetzt; die Kennung ist begrenzt", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson());
  await db.doc("progress/l1").set({ lessonId: "l1", seen: [0, 1], lastVisit: new Date().toISOString() });
  assert.equal(await s.resetProgress("l1", { version: "v2" }), true);
  assert.deepEqual((await s.getProgress("l1")).seen, []);
  s.trackVersions(() => "x".repeat(500));
  await s.markSeen("l1", 0);
  assert.equal((await db.doc("progress/l1").get()).data().ver.length, 120);
  s.trackVersions(() => ({ kein: "Text" }));
  await s.markSeen("l1", 1);
  assert.equal(typeof (await db.doc("progress/l1").get()).data().ver, "string", "ein Wert, der kein Text ist, ersetzt die Kennung nicht");
});

test("A1: schon gesehener Schritt an einer neuen Fassung schreibt die Kennung nach (sonst gälte der Fortschritt als alt)", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson());
  let v = "v1"; s.trackVersions(() => v);
  await s.markSeen("l1", 0);
  v = "v2"; await s.markSeen("l1", 0); // eben erst besucht, aber an der anderen Fassung
  assert.equal((await db.doc("progress/l1").get()).data().ver, "v2");
  assert.equal(await s.resetProgress("l1", { version: "v2" }), false, "gehört schon zur neuen Fassung: bleibt");
  assert.deepEqual((await s.getProgress("l1")).seen, [0]);
});

test("A1: die Kennung kommt mit der Sicherung mit, begrenzt und nur als Text", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson());
  s.trackVersions(() => "v1"); await s.markSeen("l1", 0);
  const dump = await s.exportAll();
  dump.progress[0].ver = "y".repeat(400);
  const db2 = fakeDb(), s2 = createStore(db2, { storage: null });
  await s2.importAll(dump);
  assert.equal((await db2.doc("progress/l1").get()).data().ver.length, 120);
  dump.progress[0].ver = { toString: 1 };
  const db3 = fakeDb(), s3 = createStore(db3, { storage: null });
  await s3.importAll(dump);
  assert.equal((await db3.doc("progress/l1").get()).data().ver, undefined);
});

test("B9: «Alle erneuern» (renewBox) reiht über store.queueBatch ein und schliesst die Serie ab", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/renew-all.js", import.meta.url), "utf8");
  assert.match(src, /store\.queueBatch\?\.\(\)/, "renewBox nimmt den Stapel des Speichers");
  assert.match(src, /done: batch\.done/, "der Abschluss (gescheiterte Aufträge ablösen) geht an renewQueued");
});
