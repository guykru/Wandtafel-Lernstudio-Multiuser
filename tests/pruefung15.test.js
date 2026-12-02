// Prüfung 15 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { validateLesson, isResearched, blockedSource } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");

// ---------- Daten, Speicher und Erzeugen ----------
test("P15-A2: Quellen einer Prüfung machen eine herabgestufte Lektion (nur Wikipedia/Reddit) nicht wieder «recherchiert»", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const raw = { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", sources: [{ title: "Wiki", url: "https://de.wikipedia.org/wiki/X" }], watch: [{ title: "V", url: "https://www.youtube.com/watch?v=1", kind: "video" }] };
  db.data.set("lessons/l1", raw);
  assert.equal(validateLesson(raw).lesson.status, "quick");
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { issues: [], requirements: [], pitfalls: [], sources: [{ title: "Doku", url: "https://learn.microsoft.com/x", kind: "vendor" }] } });
  await s.applyChecks();
  const stored = db.data.get("lessons/l1"), v = validateLesson(stored).lesson;
  assert.ok(stored.sources.some((x) => x.check === true), "die Prüfung hat ihre Quelle gespeichert");
  assert.equal(v.status, "quick"); assert.equal(v.downgraded, true); assert.deepEqual(v.watch, []);
  assert.equal(isResearched(stored), false);
});

test("P15-A1: ein hängendes Lesen der Einstellungen blockiert spätere Speicherungen nicht", async () => {
  const db = fakeDb(); db.data.set("settings/main", { theme: "chalk" });
  const orig = db.doc.bind(db); let armed = true;
  db.doc = (path) => { const ref = orig(path); if (path !== "settings/main") return ref;
    return { ...ref, get: () => { if (armed) { armed = false; return new Promise(() => {}); } return ref.get(); } }; };
  const s = createStore(db, { now: () => NOW });
  s.readSettings(); // hängt für immer
  await s.patchSettings({ theme: "light" });
  assert.equal(db.data.get("settings/main").theme, "light");
});

test("P15-A3: saveEdit schreibt nicht über eine inzwischen geänderte oder gelöschte Lektion", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const L = { ...sampleLesson(), id: "l1" };
  db.data.set("lessons/l1", { ...L, steps: [...L.steps, { title: "Von B angehängt", lines: [{ text: "B." }] }] }); // anderes Fenster hat inzwischen geändert
  await assert.rejects(s.saveEdit({ ...L, editedAt: "x" }, { same: (f) => f.steps.length === L.steps.length }), (e) => e.code === "replaced");
  assert.equal(db.data.get("lessons/l1").steps.length, L.steps.length + 1, "die Änderung von B bleibt");
  db.data.delete("lessons/l1");
  await assert.rejects(s.saveEdit({ ...L, editedAt: "x" }, { same: () => true }), (e) => e.code === "gone");
  assert.equal(db.data.has("lessons/l1"), false, "eine gelöschte Lektion entsteht nicht wieder");
});

// App starten (Lektion l1 offen)
import { startApp as rawApp } from "../src/app.js";
import { startStepwise } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeSample, noWait } from "./fakes.js";
async function boot({ lesson = { ...sampleLesson(), id: "l1" }, settings = {}, sample = fakeSample([]), db = fakeDb(), caps = {} } = {}) {
  db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  const open = async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#steps button")); };
  return { win, doc, db, $, $$, open };
}

test("P15-A3: «Neu erzeugen» speichert nicht über eine inzwischen anderswo geänderte oder gelöschte Lektion", async () => {
  for (const other of ["changed", "deleted"]) {
    let gate; const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
    const sample = async () => { await new Promise((r) => { gate = r; }); return { text: JSON.stringify(fresh) }; };
    const a = await boot({ sample });
    await a.open();
    a.$('[data-act="regenerate"]').click(); a.$('[data-act="regenerate-confirm"]').click();
    await waitFor(() => gate);
    // ein anderes Fenster ändert oder löscht – hier noch nicht angekommen (ohne Meldung an die Beobachter)
    if (other === "changed") a.db.data.set("lessons/l1", { ...a.db.data.get("lessons/l1"), steps: a.db.data.get("lessons/l1").steps.map((s, i) => (i ? s : { ...s, title: "Von B" })) });
    else a.db.data.delete("lessons/l1");
    gate(); await waitFor(() => /Die Lektion wurde inzwischen (geändert|gelöscht)\. Die neu erzeugte Fassung wird nicht gespeichert\./.test(a.doc.body.textContent));
    if (other === "changed") assert.equal(a.db.data.get("lessons/l1").steps[0].title, "Von B", "die Änderung von B bleibt");
    else assert.equal(a.db.data.has("lessons/l1"), false, "die gelöschte Lektion entsteht nicht wieder");
  }
});

test("P15-A4: stepMap ordnet gleichnamige Bildschritte über ihr Bild zu", async () => {
  const { stepMap } = await import("../src/sync.js");
  const img = (id) => ({ title: "Bild", image: { assetId: id, alt: "", spots: [] }, lines: [{ text: "x" }] });
  const A = img("a1"), B = img("b2"), C = img("c3");
  assert.deepEqual(stepMap([A, B, C], [B, C]), [null, 0, 1]);
  assert.deepEqual(stepMap([{ title: "X" }, { title: "X" }], [{ title: "X" }, { title: "X" }]), [0, 1], "gewöhnliche Schritte wie bisher");
});

test("P15-A6/A7: englische Texte: Anleitung aus einem anderen Fenster, Hinweis «Nutzungslimit» bei englischen Fehlern", async () => {
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { failText } = await import("../src/research-progress.js");
  assert.ok(lookup(EN, EN_PATTERNS, "Die Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt. Du siehst sie, sobald du die Lektion neu öffnest."));
  assert.equal(failText({ type: "research", error: "Aborted several times." }), "Recherche fehlgeschlagen: Aborted several times. Möglicherweise war das Nutzungslimit erreicht.");
  assert.equal(lookup(EN, EN_PATTERNS, failText({ type: "research", error: "Aborted several times." })), "Research failed: Aborted several times. The usage limit may have been reached.");
  assert.equal(failText({ type: "check", error: "" }), "Prüfung fehlgeschlagen: Unbekannter Fehler.");
});

test("P15-A8: Sperrliste: weitere Seiten von Wikipedia & Co. und Kopien davon zählen nie als Beleg", () => {
  for (const u of ["https://stackapps.com/q/1", "https://www.wikipedia.de/x", "https://www.wikidata.org/wiki/Q1", "https://commons.wikimedia.org/wiki/F", "https://de.wikiversity.org/wiki/X",
    "https://archive.ph/https://de.wikipedia.org/wiki/X", "https://webcache.googleusercontent.com/search?q=cache:https://de.wikipedia.org/wiki/X"]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://learn.microsoft.com/x", "https://archive.ph/https://learn.microsoft.com/x", "https://webcache.googleusercontent.com/search?q=cache:https://learn.microsoft.com/x"]) assert.equal(blockedSource(u), false, u);
});
