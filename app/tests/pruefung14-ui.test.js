// Prüfung 14 (2.12.2026): Lektion und Oberfläche – Schrittnummern bei Abzweigungen und Fokus nach Aktionen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as rawApp } from "../src/app.js";
import { validateLesson } from "../src/schema.js";
import { searchContent } from "../src/search.js";
import { buildSheet, sheetHtml } from "../src/sheet.js";
import { mainCount } from "../src/branch-view.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const box = (id, col) => ({ type: "box", id, col, row: 0, label: id.toUpperCase() });
const st = (t, els, extra = {}) => ({ title: t, scene: { elements: els }, lines: [{ text: `Satz ${t}.`, reveal: els.map((e) => e.id) }], commands: [{ shell: "PowerShell", code: `Get-${t}`, note: "" }], ...extra });
// Lektion mit Abzweigung: 1, 2, 2a, 3
const branched = () => validateLesson({ ...sampleLesson(), id: "l1", steps: [st("Eins", [box("a", 0)]), st("Zwei", [box("b", 1)]), st("Warum", [box("x", 2)], { builds: true, branch: { question: "Warum?" } }), st("Drei", [box("c", 3)])] }).lesson;

async function boot(lesson = branched(), settings = {}, progress = null) {
  const db = fakeDb(); db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings });
  if (progress) db.data.set("progress/l1", progress);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, doc, db, $, $$ };
}
const openLesson = async (a) => { a.$('svg.map [data-id="l1"]').dispatchEvent(new a.win.MouseEvent("click", { bubbles: true })); await waitFor(() => a.$("#ask-input")); };
const count = (a) => a.$$(".meta, .count").map((m) => m.textContent).find((t) => /^Schritt \S+ \/ /.test(t)) ?? "";

test("P14-C4: Hilfsfunktionen zählen nur die Schritte, nicht die Abzweigungen", () => {
  const L = branched();
  assert.equal(mainCount(L), 3);
});

test("P14-N2: «Schritt 2a von 5» und «Gesamtbild aus Schritt 2a» sind auf Englisch übersetzt", async () => {
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  assert.equal(lookup(EN, EN_PATTERNS, "Schritt 2a von 5"), "Step 2a of 5");
  assert.equal(lookup(EN, EN_PATTERNS, "Gesamtbild aus Schritt 2a: Warum"), "Overview from step 2a: Warum");
  assert.equal(lookup(EN, EN_PATTERNS, "Schritt 3 von 5"), "Step 3 of 5");
});

test("P14-B8: die Suche nennt eine Abzweigung «Schritt 2a»", () => {
  const L = branched();
  assert.ok(searchContent([L], {}, "Warum")[0].hits.some((h) => h.where === "Schritt 2a"));
  assert.ok(searchContent([L], {}, "Satz Drei")[0].hits.some((h) => h.where === "Schritt 3"));
});

test("P14-C4: Spickzettel nummeriert wie der Inhalt; die Abzweigung steht beim Schritt", () => {
  const L = branched(), doc = makeDom().window.document;
  const sheet = buildSheet(doc, L, {});
  assert.deepEqual([...sheet.querySelectorAll(".sheet-command > p.meta")].map((p) => p.textContent), ["Schritt 1 · PowerShell", "Schritt 2 · PowerShell", "Schritt 2a · PowerShell", "Schritt 3 · PowerShell"]);
  const ol = sheet.querySelector(".sheet-steps > ol");
  assert.equal(ol.children.length, 3);
  assert.equal(ol.children[1].querySelector("ul li").textContent, "2a Warum");
  const html = sheetHtml(L);
  assert.match(html, /<li>Zwei<ul><li>2a Warum<\/li><\/ul><\/li><li>Drei<\/li>/);
  assert.match(html, /Schritt 2a · PowerShell/);
});

test("P14-C4: Taste «3» öffnet Schritt 3, nicht die Abzweigung 2a", async () => {
  const a = await boot(); await openLesson(a);
  a.doc.body.dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "3", bubbles: true }));
  await waitFor(() => /^Schritt 3 \//.test(count(a)));
});

test("P14-C4: «Weiterlernen» auf der Wandtafel nennt den Schritt wie im Inhalt und zählt die Schritte ohne Abzweigungen", async () => {
  const a = await boot(branched(), {}, { lessonId: "l1", seen: [0, 1], lastVisit: "2026-11-28T10:00:00.000Z" });
  await waitFor(() => /Schritt 2a von 3/.test(a.$("#resume")?.textContent ?? a.doc.body.textContent));
});

const finished = async (purpose = "explore") => { const a = await boot(branched(), { autoPlay: null, autoChosen: false, mode: "normal", pauseAtDemo: false, purpose }); await openLesson(a); await waitFor(() => a.$("#lesson-end") && !a.$("#lesson-end").hidden); return a; };
test("P14-C4: die Schlusskarte zählt die Schritte ohne Abzweigungen und nennt die Abzweigung «2a»", async () => {
  const a = await finished();
  const end = a.$("#lesson-end");
  assert.match(end.textContent, /Das waren die 3 Schritte/);
  assert.match(end.querySelector(".end-steps > li:nth-child(3)").textContent, /^2a\. Warum$/);
});

test("P14-C1: nach einer Aktion im Menü «Mehr» bleibt der Fokus beim Menü", async () => {
  const a = await boot(); await openLesson(a);
  const more = a.$("#lesson-more"); more.open = true;
  const b = a.$('[data-act="overview"]'); b.focus(); b.click();
  assert.equal(more.open, false);
  assert.notEqual(a.doc.activeElement, a.doc.body);
  assert.equal(a.doc.activeElement, more.querySelector("summary"));
});

test("P14-C2: «Nein» auf der Schlusskarte gibt den Fokus weiter", async () => {
  const a = await finished("explore");
  const no = a.$('[data-act="end-learn-no"]'); no.focus(); no.click();
  assert.ok(a.$("#lesson-end").contains(a.doc.activeElement), "Fokus bleibt in der Schlusskarte");
});

test("P14-C5: Taste «F» in der Schrittliste lässt den Fokus nicht verschwinden", async () => {
  const a = await boot(); await openLesson(a);
  const b = a.$("#steps button"); b.focus();
  b.dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "f", bubbles: true }));
  await waitFor(() => a.doc.documentElement.classList.contains("focus-mode"));
  assert.ok(!a.$("#steps").contains(a.doc.activeElement), "nicht auf einem verborgenen Knopf");
  assert.notEqual(a.doc.activeElement, a.doc.body);
});
