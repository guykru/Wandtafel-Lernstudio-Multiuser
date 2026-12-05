// Vertiefte Prüfung vom 5.12.2026 (Nachmittag), Abschnitt «Klein»: je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson, coverage } from "../src/schema.js";
import { createStore } from "../src/store.js";
import { generateQuick } from "../src/generate.js";
import { fakeDb, fakeSample } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

// ---------- K1: veraltete Stellen wandern mit, wenn ein kaputter Schritt wegfällt ----------
test("K1: «outdated» wandert beim Wegfall eines kaputten Schritts mit; Schrittnummern ausserhalb fallen weg", () => {
  const l = sampleLesson();
  const raw = { ...l, sourceType: "document", steps: [l.steps[0], "kaputt", ...l.steps.slice(1, 5)],
    outdated: [{ step: 3, note: "Alt", url: "https://learn.microsoft.com/a" }, { step: 2, note: "Weg", url: "https://learn.microsoft.com/b" }, { step: 99, note: "Zu hoch", url: "https://learn.microsoft.com/c" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps.length, 5);
  assert.deepEqual(lesson.outdated.map((x) => [x.step, x.note]), [[2, "Alt"]]);
});

// ---------- K2: «check» belegt nie Schritte, auch nicht bei einer eigenen Unterlage ----------
test("K2: neue Quellen eines «check» bringen bei einer eigenen Unterlage keine Schrittbelege mit", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document", sources: [] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "done",
    result: { checkedAt: "2026-12-05", issues: [], sources: [{ title: "Neu", url: "https://learn.microsoft.com/neu", kind: "vendor", supports: [1, 2, 3, "issues"] }] } });
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  const neu = l.sources.find((x) => x.url === "https://learn.microsoft.com/neu");
  assert.ok(neu, "die neue Quelle ist da");
  assert.deepEqual((neu.supports ?? []).filter(Number.isInteger), [], "keine Schrittnummern");
  assert.equal(coverage(validateLesson(l).lesson)?.n ?? 0, 0, "kein Schritt gilt als belegt");
});

// ---------- K3: eine Modell-Antwort macht keinen Schritt zur Abzweigung ----------
test("K3: Abzweigungen kommen nie aus einer Modell-Antwort", async () => {
  const l = sampleLesson();
  l.steps[2] = { ...l.steps[2], branch: { question: "Was wäre, wenn?", id: "b1" } };
  const { lesson } = await generateQuick(fakeSample([JSON.stringify(l)]), { topic: "AVD", today: "2026-12-05" });
  assert.equal(lesson.steps.length, 5);
  assert.ok(lesson.steps.every((st) => !st.branch), "kein Schritt ist eine Abzweigung");
});

// ---------- K4: saveEdit behält, was eine Änderungsprüfung inzwischen geschrieben hat ----------
test("K4: saveEdit übernimmt confirmedAt und changedReason aus dem frisch gelesenen Stand", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  const opened = { ...sampleLesson(), id: "l1" };
  const reason = { at: "2026-12-05", asOf: opened.asOf, changed: [{ url: "", claim: "Alte Angabe", finding: "Neue Version" }] };
  db.data.set("lessons/l1", { ...opened, confirmedAt: "2026-12-05", changedReason: reason });
  await s.saveEdit({ ...opened, title: "Neu" });
  const l = db.data.get("lessons/l1");
  assert.equal(l.title, "Neu");
  assert.equal(l.confirmedAt, "2026-12-05");
  assert.deepEqual(l.changedReason, reason);
});

// ---------- K5: importAll begrenzt «seen» ----------
test("K5: importAll übernimmt in «seen» nur Schritte, die es gibt, je einmal", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  const seen = [0, 2, 2, 4, 5, 99, ...Array.from({ length: 3000 }, (_, i) => i + 1000)];
  await s.importAll({ app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "l1" }], progress: [{ lessonId: "l1", seen }] });
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 2, 4]);
});
