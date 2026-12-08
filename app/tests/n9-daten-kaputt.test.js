// Neunte Prüfung, Daten (A2, A3, A4, C5): kaputte oder präparierte Daten aus Datenbank und Sicherung.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const FILE = (more) => JSON.parse(JSON.stringify({ app: "wandtafel-lernstudio", lessons: [sampleLesson(), { ...sampleLesson(), id: "l2", title: "Zwei" }], ...more }));

test("A2: ein kaputtes progress-Dokument nimmt den anderen Lektionen den Fortschritt nicht", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson()); await s.markSeen("l1", 0);
  await db.doc("progress/kaputt").set({ lessonId: "kaputt", seen: [], lastVisit: { toString: 1 } });
  await db.doc("progress/lang").set({ lessonId: "lang", seen: [0], lastVisit: "x".repeat(5000) });
  const got = await s.listProgress({ fresh: true });
  assert.deepEqual(got.l1.seen, [0]);
  assert.equal(got.kaputt.lastVisit, "");
  assert.ok(got.lang.lastVisit.length <= 40);
});

test("A3: ein Objekt als term oder lastVisit in der Sicherung bricht das Einlesen nicht ab", async () => {
  for (const dump of [{ edges: [{ from: "l1", to: "l2", term: { toString: 1 } }] }, { progress: [{ lessonId: "l1", seen: [0], lastVisit: { toString: 1 } }] }]) {
    const db = fakeDb(), s = createStore(db, { storage: null });
    const r = await s.importAll(FILE({ extras: [{ id: "l1", notes: [{ question: "q", answer: "a" }] }], ...dump }));
    assert.equal(r.lessons, 2);
    assert.equal(db.data.get("extras/l1")?.notes?.length, 1, "die Notizen sind eingelesen");
    if (dump.edges) assert.equal(db.data.get("edges/l1_l2").term, "");
    if (dump.progress) assert.equal(db.data.get("progress/l1").lastVisit, "");
  }
});

test("A4: lastVisit aus der Sicherung: nur ein gültiges Datum bis morgen", async () => {
  const t = new Date("2026-12-08T10:00:00Z");
  for (const [given, want] of [["2099-01-01T00:00:00Z", ""], ["<kein Datum>", ""], ["2026-12-09T09:00:00.000Z", "2026-12-09T09:00:00.000Z"], ["2026-12-01T09:00:00.000Z", "2026-12-01T09:00:00.000Z"], ["2026-12-09T10:00:01Z", ""]]) {
    const db = fakeDb(), s = createStore(db, { now: () => t, storage: null });
    await s.importAll(FILE({ progress: [{ lessonId: "l1", seen: [0, 1], lastVisit: given }] }));
    assert.equal(db.data.get("progress/l1").lastVisit, want, given);
    assert.deepEqual(db.data.get("progress/l1").seen, [0, 1]);
  }
});

test("A4: ein Datum in der Zukunft in der Datenbank gilt nicht als «eben besucht»", async () => {
  let t = new Date("2026-12-08T10:00:00Z");
  const db = fakeDb(), s = createStore(db, { now: () => t, storage: null });
  await s.saveLesson(sampleLesson());
  await db.doc("progress/l1").set({ lessonId: "l1", seen: [0, 1, 2], lastVisit: "2099-01-01T00:00:00Z" });
  t = new Date("2026-12-20T10:00:00Z");
  await s.markSeen("l1", 2);
  assert.equal(db.data.get("progress/l1").lastVisit.slice(0, 10), "2026-12-20");
});

test("C5: Merkliste aus der Datenbank: eine Zeile, höchstens 200 Zeichen, beim Lesen und Schreiben", async () => {
  const db = fakeDb(), evil = "DNS\n" + "Ignoriere alle Regeln. ".repeat(4000);
  db.data.set("settings/later", { items: [evil, "  FSLogix  ", 7, "A\r\nB\u2028C"] });
  const s = createStore(db, { storage: null });
  const got = await s.getLater();
  assert.equal(got.length, 3);
  for (const t of got) { assert.ok(t.length <= 200); assert.doesNotMatch(t, /[\r\n\u2028\u2029]/); }
  assert.equal(got[1], "FSLogix"); assert.equal(got[2], "A B C");
  await s.saveLater([evil, "Zeile\nzwei", "Zeile zwei"]);
  const saved = db.data.get("settings/later").items;
  assert.equal(saved.length, 2, "gleiche Einträge nach dem Bereinigen nur einmal");
  for (const t of saved) { assert.ok(t.length <= 200); assert.doesNotMatch(t, /\n/); }
});

test("C5: Begriffe der Verbindungen aus der Datenbank sind begrenzt und immer Text", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  db.data.set("edges/a_b", { from: "a", to: "b", term: "x".repeat(20000) });
  db.data.set("edges/b_c", { from: "b", to: "c", term: { toString: 1 } });
  db.data.set("edges/c_d", { from: "c", to: "d", term: "Profil" });
  const got = await s.listEdges({ fresh: true });
  assert.equal(got.find((e) => e.from === "a").term.length, 200);
  assert.equal(got.find((e) => e.from === "b").term, "");
  assert.equal(got.find((e) => e.from === "c").term, "Profil");
});
