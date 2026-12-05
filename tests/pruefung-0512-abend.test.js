// Prüfung 5.12.2026 Abend: Befunde M2 bis M9 und kleine Befunde, je mit einem Test, der den Fehler zuerst zeigte.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { docLesson, NOW } from "./verify-helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));

// M2: Während einer laufenden Unterlagen-Prüfung (verify) verschiebt eine Abzweigung die Schritte; der Task liefert Nummern nach alter Zählung.
test("M2: während einer laufenden Unterlagen-Prüfung lässt sich keine Abzweigung anhängen; die Schritte bleiben", async () => {
  const answer = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
  const db = fakeDb(); db.data.set("lessons/l1", docLesson());
  db.data.set("queue/v1", { id: "v1", type: "verify", lessonId: "l1", terms: ["AVD"], status: "working", createdAt: NOW.toISOString(), startedAt: NOW.toISOString() });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([answer], { board: true }) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  const n = db.data.get("lessons/l1").steps.length;
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input"));
  $$("#steps button")[0].click(); await tick(30);
  $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#draft-bar"));
  $('[data-act="branch-keep"]').click(); await tick(40);
  assert.equal(db.data.get("lessons/l1").steps.length, n, "nichts gespeichert");
  assert.match(win.document.body.textContent, /Prüfung/);
  assert.ok($("#draft-bar"), "der Entwurf bleibt offen (als Notiz speichern geht)");
});

// M3: Die gespeicherte Lektion hat einen kaputten Schritt (null). saveEdit schreibt bereinigte Schritte; die Belege und veralteten
// Stellen aus dem frischen Stand zählen noch roh und verrutschten um einen Schritt.
test("M3: saveEdit bei einem kaputten gespeicherten Schritt: Belege und veraltete Stellen bleiben an ihrem Schritt", async () => {
  const { validateLesson, moveSupports } = await import("../src/schema.js");
  const { moveOutdated } = await import("../src/verify.js");
  const step = (t) => ({ title: t, scene: { elements: [{ type: "box", id: "a" + t, col: 0, row: 0, label: t }] }, lines: [{ text: "Satz " + t }] });
  const SRC = "https://learn.microsoft.com/a";
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  // roh: A, null, C, D, E, F – belegt sind C und D (roh 3, 4), veraltet D (roh 4)
  db.data.set("lessons/L", { id: "L", title: "T", topic: "T", status: "quick", sourceType: "document", asOf: "2026-12-01", verifiedAt: "2026-12-03",
    outdated: [{ step: 4, find: "Satz D", now: "neu", note: "alt", url: SRC }], sources: [{ title: "MS", url: SRC, kind: "vendor", check: true, supports: [3, 4] }],
    steps: [step("A"), null, step("C"), step("D"), step("E"), step("F")] });
  const names = (raw) => { const v = validateLesson(raw).lesson; return { belegt: v.sources[0].supports.map((n) => v.steps[n - 1].title), veraltet: v.outdated.map((o) => v.steps[o.step - 1].title) }; };
  assert.deepEqual(names(db.data.get("lessons/L")), { belegt: ["C", "D"], veraltet: ["D"] });
  const lesson = validateLesson(db.data.get("lessons/L")).lesson, id = (i) => i;
  await store.saveEdit({ ...lesson, id: "L", editedAt: "e" }, { outdated: (l) => moveOutdated(l, id), supports: (l) => moveSupports(l, id) });
  assert.deepEqual(names(db.data.get("lessons/L")), { belegt: ["C", "D"], veraltet: ["D"] });
});

// M5: Eine PDF-/Website-Lektion wird geöffnet, bevor das Aufräumen "sourceType" nachträgt; eine eigene Änderung danach schrieb sie ohne zurück.
test("M5: saveEdit übernimmt sourceType, status und unverified aus dem frischen Stand", async () => {
  const { validateLesson } = await import("../src/schema.js");
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  const base = { ...sampleLesson(), id: "q1", status: "quick" };
  db.data.set("lessons/q1", base);
  const open = { ...validateLesson(base).lesson, id: "q1" };
  db.data.set("lessons/q1", { ...base, sourceType: "pdf", unverified: true });
  await store.saveEdit({ ...open, editedAt: "e" }, {});
  const after = db.data.get("lessons/q1");
  assert.equal(after.sourceType, "pdf"); assert.equal(after.unverified, true);
});
