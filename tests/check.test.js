import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const base = () => ({ ...sampleLesson(), id: "l1", status: "researched", asOf: "2026-10-01",
  issues: [{ title: "Altes Problem", text: "ist behoben" }],
  sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }],
  practice: { requirements: ["Alte Voraussetzung."], pitfalls: [{ symptom: "S", cause: "C", fix: "F" }], guide: [{ title: "Erster Schritt", action: "Tu das.", check: "Prüf das." }], guideVia: "cli" } });
const result = { checkedAt: "2026-11-28", issues: [{ title: "Neues Problem", text: "seit November" }], requirements: ["Neue Voraussetzung."], pitfalls: [{ symptom: "S2", cause: "C2", fix: "F2" }],
  sources: [{ title: "Known Issues", url: "https://learn.microsoft.com/b" }, { title: "Doku", url: "https://learn.microsoft.com/a" }, { title: "böse", url: "javascript:alert(1)" }] };
const setup = async (res = result, entry = {}) => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", base());
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "done", result: res, ...entry });
  return { db, s };
};

test("validateLesson behält checkedAt, wenn es ein Datum ist", () => {
  assert.equal(validateLesson({ ...sampleLesson(), checkedAt: "2026-11-28" }).lesson.checkedAt, "2026-11-28");
  assert.equal(validateLesson({ ...sampleLesson(), checkedAt: "gestern" }).lesson.checkedAt, "");
  assert.equal(validateLesson(sampleLesson()).lesson.checkedAt, "");
});
test("applyChecks: Probleme und Praxis werden ersetzt, Quellen ergänzt, das Datum gesetzt, der Eintrag gelöscht", async () => {
  const { db, s } = await setup();
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.issues, [{ title: "Neues Problem", text: "seit November" }]);
  assert.deepEqual(l.practice.requirements, ["Neue Voraussetzung."]);
  assert.equal(l.practice.pitfalls[0].symptom, "S2");
  assert.equal(l.checkedAt, "2026-11-28");
  assert.deepEqual(l.sources.map((x) => x.url), ["https://learn.microsoft.com/a", "https://learn.microsoft.com/b"]);
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: Schritte, Stand, Karten und die Anleitung bleiben unverändert", async () => {
  const { db, s } = await setup();
  const before = structuredClone(db.data.get("lessons/l1"));
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.steps, before.steps);
  assert.equal(l.status, "researched"); assert.equal(l.asOf, "2026-10-01");
  assert.deepEqual(l.cards, before.cards);
  assert.deepEqual(l.practice.guide, before.practice.guide); assert.equal(l.practice.guideVia, "cli");
});
test("applyChecks: keine Probleme mehr → die Liste wird leer; leere Praxis-Listen lassen das Bisherige stehen", async () => {
  const { db, s } = await setup({ checkedAt: "2026-11-28", issues: [], requirements: [], pitfalls: [] });
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.issues, []);
  assert.deepEqual(l.practice.requirements, ["Alte Voraussetzung."]);
  assert.equal(l.practice.pitfalls.length, 1);
  assert.equal(l.checkedAt, "2026-11-28");
});
test("applyChecks: ohne Datum im Ergebnis gilt heute; ein unbrauchbares Ergebnis ändert die Lektion nicht und der Eintrag verschwindet", async () => {
  const a = await setup({ issues: [] });
  await a.s.applyChecks();
  assert.equal(a.db.data.get("lessons/l1").checkedAt, "2026-11-28");
  const b = await setup("kaputt");
  assert.deepEqual(await b.s.applyChecks(), []);
  assert.equal(b.db.data.get("lessons/l1").issues[0].title, "Altes Problem");
  assert.equal(b.db.data.has("queue/q1"), false);
});
test("applyChecks: offene, laufende und fehlgeschlagene Einträge sowie andere Typen bleiben liegen", async () => {
  const { db, s } = await setup(result, { status: "working" });
  db.data.set("queue/q2", { id: "q2", type: "refresh", lessonId: "l1", status: "done" });
  db.data.set("queue/q3", { id: "q3", type: "check", lessonId: "l1", status: "error", error: "x" });
  assert.deepEqual(await s.applyChecks(), []);
  assert.ok(db.data.has("queue/q1")); assert.ok(db.data.has("queue/q2")); assert.ok(db.data.has("queue/q3"));
});
test("applyChecks: gelöschte Lektion → nur der Eintrag verschwindet", async () => {
  const { db, s } = await setup();
  db.data.delete("lessons/l1");
  assert.deepEqual(await s.applyChecks(), []);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: höchstens 12 Quellen", async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ title: `Q${i}`, url: `https://example.com/${i}` }));
  const { db, s } = await setup({ ...result, sources: many });
  await s.applyChecks();
  assert.equal(db.data.get("lessons/l1").sources.length, 12);
});

// ---------- in der App ----------
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeSample, noWait } from "./fakes.js";
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, hash = "") {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  return { win, $ };
}
const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };

test("«Nur Probleme und Praxis prüfen» stellt einen Auftrag vom Typ check in die Warteschlange", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  const { $, win } = await boot(db);
  await openL1($, win);
  $('[data-act="check"]').click(); await tick(30);
  const q = [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
  assert.equal(q.length, 1);
  assert.equal(q[0].type, "check"); assert.equal(q[0].lessonId, "l1"); assert.equal(q[0].status, "open");
  assert.match($("#lesson-msg").textContent, /Schritte, Bilder und dein Fortschritt bleiben/);
  $('[data-act="check"]').click(); await tick(30);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1, "kein zweiter Auftrag, solange einer wartet");
});
test("eigene Unterlagen haben den Knopf nicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...base(), sourceType: "document" });
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.equal($('[data-act="check"]').hidden, true);
});
test("beim Start wird ein fertiges Ergebnis übernommen, bevor erledigte Einträge verschwinden", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result });
  const { $, win } = await boot(db);
  assert.equal(db.data.get("lessons/l1").checkedAt, "2026-11-28");
  assert.equal(db.data.has("queue/q1"), false);
  await openL1($, win);
  assert.match($("#issues").textContent, /Neues Problem/);
  assert.match($("#issues").textContent, /Geprüft am 28\.11\.2026/);
});
test("Ergebnis kommt bei offener Lektion an: Kästen sind neu, Fortschritt und Schritt bleiben", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", base());
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: NOW.toISOString() });
  const { $, win } = await boot(db);
  await openL1($, win);
  assert.match($("#issues").textContent, /Altes Problem/);
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result }); await tick(80);
  assert.match($("#issues").textContent, /Neues Problem/);
  assert.match($("#lesson-msg").textContent, /wurden geprüft/);
  assert.ok(db.data.get("progress/l1").seen.length >= 2, "der Fortschritt wurde nicht zurückgesetzt");
  assert.equal(db.data.has("queue/q1"), false);
});
test("Task-Text beschreibt die Teil-Aktualisierung: Ergebnis im Eintrag, Lektion und Fortschritt unberührt", async () => {
  const fs = await import("node:fs");
  const md = fs.readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(md, /- "check": Teil-Aktualisierung/);
  assert.match(md, /im Feld "result"/);
  assert.match(md, /ändere weder lessons\/\{lessonId\} noch progress\/\{lessonId\}/);
  assert.match(md, /behält dabei alle bisherigen Felder/);
});
