// Elfte Prüfung, A-4 bis A-7 und A-10: Sicherung einlesen, Aufträge aus einer Datei, Merker «Lernstand des Kindes gelöscht», Aufräumen nach refresh.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { cleanGoal, cleanTopics, phases, coverage, nextStep, newerGoal } from "../src/goal.js";
import { fakeDb } from "./fakes.js";

const step = (i, extra = {}) => ({ title: "S" + i, lines: [{ text: "Text " + i }], elements: [{ id: "a" + i, type: "box", label: "A", col: 1, row: 1 }], ...extra });
const lesson = (id, extra = {}) => ({ id, schemaVersion: 1, title: "Titel " + id, topic: "Thema " + id, status: "quick", steps: [1, 2, 3].map((i) => step(i)), cards: [{ front: "f1", back: "b1" }], ...extra });
const NOW = new Date("2026-12-15T10:00:00Z");
const mk = () => { const db = fakeDb(), store = createStore(db, { storage: null, now: () => NOW }); return { db, store }; };
const BAD = { toString: null }; // gültiges JSON, aber String() wirft

test("A-4: cleanGoal und Verwandte werfen nie, auch nicht bei Werten, die sich nicht in Text wandeln lassen", () => {
  assert.equal(cleanGoal({ title: BAD, date: "2027-01-01" }), null);
  const g = cleanGoal({ title: "P", date: "2027-01-01", topics: [{ title: BAD }, { title: "T", lessons: ["a"] }, { title: 7 }], source: { title: BAD, url: "https://learn.microsoft.com/x" } });
  assert.deepEqual(g.topics.map((t) => t.title), ["T", "7"]);
  assert.equal(g.source.title, "");
  assert.deepEqual(cleanTopics([{ title: ["x"] }]), []);
  for (const fn of [() => phases({ title: BAD, date: "2027-01-01" }), () => coverage({ title: BAD, date: "2027-01-01" }, [], {}), () => nextStep({ title: BAD, date: "2027-01-01" }, [], {}, NOW), () => newerGoal(null, { title: BAD, date: "2027-01-01" })]) assert.doesNotThrow(fn);
});

test("A-4: eine Sicherung mit unbrauchbarem Prüfungsziel wird ganz eingelesen (Notizen, Merkliste), das Ziel bleibt weg", async () => {
  const { db, store } = mk();
  const r = await store.importAll({ app: "wandtafel-lernstudio", lessons: [lesson("a")], goal: { title: BAD, date: "2027-01-01" }, extras: [{ id: "a", notes: [{ question: "Frage", answer: "Antwort" }] }], later: ["Thema"] });
  assert.equal(r.lessons, 1);
  assert.ok(db.data.has("extras/a")); assert.ok(db.data.has("settings/later"));
  assert.equal(await store.getGoal(), null);
  // ein solcher Wert in der Datenbank: der Fortschritt lässt sich trotzdem lesen
  db.data.set("settings/goal", { goal: { title: BAD, date: "2027-01-01" } });
  assert.deepEqual(Object.keys(await store.listProgress({ fresh: true })), []);
});

test("A-5: Aufträge aus einer Sicherung, die eine Website- oder Unterlagen-Lektion durch Web-Recherche ersetzen würden, fallen weg", async () => {
  const { db, store } = mk();
  const dump = { app: "wandtafel-lernstudio", lessons: [lesson("w", { sourceType: "website" }), lesson("d", { sourceType: "document" }), lesson("n")],
    queue: [{ id: "q1", type: "refresh", lessonId: "w", topic: "X", status: "open" }, { id: "q2", type: "research", lessonId: "d", topic: "X", status: "open" }, { id: "q3", type: "check", lessonId: "d", topic: "X", status: "open" },
      { id: "q4", type: "verify", lessonId: "d", terms: ["Azure"], status: "open" }, { id: "q5", type: "check", lessonId: "w", topic: "X", status: "open" }, { id: "q6", type: "refresh", lessonId: "n", topic: "X", status: "open" }] };
  await store.importAll(dump);
  const have = [...db.data.keys()].filter((k) => k.startsWith("queue/")).sort();
  assert.deepEqual(have, ["queue/q4", "queue/q5", "queue/q6"]);
});

test("A-5: enqueue und «Nochmals versuchen» lehnen research/refresh für Website und eigene Unterlage ab; verify und check (Website) bleiben", async () => {
  const { db, store } = mk();
  db.data.set("lessons/w", lesson("w", { sourceType: "website" })); db.data.set("lessons/d", lesson("d", { sourceType: "document" })); db.data.set("lessons/n", lesson("n"));
  for (const item of [{ type: "refresh", lessonId: "w", topic: "x" }, { type: "research", lessonId: "w", topic: "x" }, { type: "refresh", lessonId: "d", topic: "x" }, { type: "check", lessonId: "d", topic: "x" }])
    await assert.rejects(() => store.enqueue(item), (e) => e.code === "own_source" && /Web-Recherche/.test(e.message), JSON.stringify(item));
  assert.ok(await store.enqueue({ type: "verify", lessonId: "d", terms: ["Azure"] }));
  assert.ok(await store.enqueue({ type: "check", lessonId: "w", topic: "x" }));
  assert.ok(await store.enqueue({ type: "refresh", lessonId: "n", topic: "x" }));
  assert.ok(await store.enqueue({ type: "research", topic: "neu" }));
  // ein gescheiterter Auftrag, der schon in der Datenbank steht (ältere Sicherung): wird nicht freigegeben
  db.data.set("queue/alt", { id: "alt", type: "refresh", lessonId: "w", topic: "x", status: "error", error: "Aus einer Sicherung eingelesen." });
  await assert.rejects(() => store.retryQueue("alt"), (e) => e.code === "own_source");
  assert.equal(db.data.get("queue/alt").status, "error");
});

test("A-6: neue Fassung einer Lektion: der Merker «Lernstand des Kindes gelöscht» bleibt", async () => {
  const { db, store } = mk();
  db.data.set("lessons/k", lesson("k", { audience: "kids" })); db.data.set("progress/k", { lessonId: "k", seen: [0], lastVisit: "2026-12-01T10:00:00.000Z", kidsCards: {} });
  assert.equal(await store.resetProgress("k"), true);
  assert.deepEqual(db.data.get("progress/k"), { lessonId: "k", seen: [], lastVisit: "", ver: "", kidsCards: {} });
  // ohne Merker und ohne Karten: wie bisher gelöscht
  db.data.set("progress/x", { lessonId: "x", seen: [0] });
  await store.resetProgress("x"); assert.equal(db.data.has("progress/x"), false);
});

test("A-7: refresh «geändert» wird aufgeräumt, bevor sein Eintrag verschwindet (Kinder-Lektion bleibt eine für Kinder)", async () => {
  const { db, store } = mk();
  const src = [{ title: "x", url: "https://learn.microsoft.com/x", kind: "vendor", supports: [1, 2, 3] }];
  db.data.set("lessons/a", lesson("a", { status: "researched", sourceType: "research", sources: src }));
  db.data.set("lessons/b", lesson("b", { status: "researched", sources: src })); // vom Task neu geschrieben, "audience" und "sourceType" vergessen
  db.data.set("former/b", { lesson: lesson("b", { audience: "kids", status: "researched", sourceType: "research", sources: src }), savedAt: NOW.toISOString() });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "a", status: "done", result: { checkedAt: "2026-12-15", issues: [], requirements: [], pitfalls: [], sources: [] } });
  db.data.set("queue/q2", { id: "q2", type: "refresh", lessonId: "b", status: "done", audience: "kids", ifChanged: true, result: { unchanged: false, changed: [{ url: "https://learn.microsoft.com/x", claim: "c", finding: "f" }] } });
  // wie beim Start (app.js): applyChecks mit der gelesenen Liste, danach pruneQueue(null)
  await store.applyChecks(await store.listQueue());
  await store.pruneQueue(null);
  assert.equal(db.data.get("lessons/b").audience, "kids");
  assert.equal(db.data.get("lessons/b").sourceType, "research");
  assert.equal(db.data.has("queue/q2"), false);
});

test("A-10: eingelesene Website- und Prüfaufträge tragen kein Feld mit dem Wert undefined", async () => {
  const { db, store } = mk();
  await store.importAll({ app: "wandtafel-lernstudio", lessons: [lesson("d", { sourceType: "document" })], queue: [{ id: "u1", type: "url", url: "https://example.ch/a", status: "open" }, { id: "v1", type: "verify", lessonId: "d", terms: ["Azure"], status: "open" }] });
  for (const id of ["u1", "v1"]) { const q = db.data.get(`queue/${id}`); assert.ok(q, id); for (const [k, v] of Object.entries(q)) assert.notEqual(v, undefined, `${id}.${k}`); }
});
