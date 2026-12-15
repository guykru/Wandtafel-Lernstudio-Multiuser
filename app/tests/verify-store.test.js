// Recherche für eigene Unterlagen: Übernahme des Ergebnisses, Sicherung, Abgleich und Task-Text.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore } from "../src/store.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";

const NOW = new Date("2026-12-03T11:00:00Z");
const docLesson = () => ({ ...sampleLesson(), id: "l1", sourceType: "document", asOf: "2022-03-14", status: "quick",
  issues: [{ title: "Altes Problem", text: "x" }], cards: sampleLesson().cards });
const SRC = [{ title: "Entra", url: "https://learn.microsoft.com/entra", kind: "vendor" }];
const result = { checkedAt: "2026-12-03", outdated: [{ step: 2, find: "Host Pool", now: "Hostpool", note: "Heisst heute anders.", element: "b", url: "https://learn.microsoft.com/entra" }],
  issues: [{ title: "Neues Problem", text: "seit Oktober" }], requirements: ["Lizenz."], pitfalls: [], sources: SRC };
const entry = (o = {}) => ({ id: "q1", type: "verify", lessonId: "l1", topic: "AVD", terms: ["Azure Virtual Desktop", "Host Pool"], status: "done", result, ...o });
const setup = (lesson = docLesson(), q = entry()) => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", lesson); db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1] });
  if (q) db.data.set(`queue/${q.id}`, q);
  return { db, s };
};

test("verify: Ergebnis kommt an die Lektion; Schritte, Stand, Art, Karten und Fortschritt bleiben; Eintrag weg", async () => {
  const { db, s } = setup();
  const before = structuredClone(db.data.get("lessons/l1"));
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.steps, before.steps); assert.equal(l.status, "quick"); assert.equal(l.asOf, "2022-03-14"); assert.equal(l.sourceType, "document");
  assert.deepEqual(l.cards, before.cards);
  assert.equal(l.outdated.length, 1); assert.equal(l.outdated[0].now, "Hostpool"); assert.equal(l.outdated[0].element, "b");
  assert.equal(l.verifiedAt, "2026-12-03"); assert.deepEqual(l.verifyTerms, ["Azure Virtual Desktop", "Host Pool"]);
  assert.equal(l.issues[0].title, "Neues Problem");
  assert.equal(l.sources[0].check, true, "Quellen belegen die Prüfung, nicht die Schritte");
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1]);
  assert.equal(db.data.has("queue/q1"), false);
});
test("verify: ohne belegte Quelle oder bei einer Lektion, die keine Unterlage ist → Fehler, Lektion unverändert", async () => {
  for (const [lesson, q] of [[docLesson(), entry({ result: { ...result, sources: [] } })], [{ ...docLesson(), sourceType: "claude" }, entry()], [docLesson(), entry({ result: "x" })]]) {
    const { db, s } = setup(lesson, q);
    const before = structuredClone(db.data.get("lessons/l1"));
    await s.applyChecks();
    assert.deepEqual(db.data.get("lessons/l1"), before);
    assert.equal(db.data.get("queue/q1").status, "error");
    assert.equal(db.data.get("queue/q1").error, "Das Ergebnis der Prüfung war unbrauchbar.");
  }
});
test("verify: eine neue Prüfung ersetzt alle Hinweise, auch ausgeblendete; ohne veraltete Stelle bleibt die Liste leer", async () => {
  const { db, s } = setup({ ...docLesson(), outdated: [{ step: 1, find: "x", now: "y", note: "alt", url: "https://learn.microsoft.com/alt", hidden: true }], verifiedAt: "2026-11-01" }, entry({ result: { ...result, outdated: [] } }));
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.outdated, []); assert.equal(l.verifiedAt, "2026-12-03");
});
test("Hinweis ausblenden und wieder einblenden: nur outdated ändert sich", async () => {
  const { db, s } = setup(docLesson(), null);
  await s.applyChecks();
  const { db: db2, s: s2 } = setup(docLesson(), entry());
  await s2.applyChecks();
  const before = structuredClone(db2.data.get("lessons/l1"));
  await s2.setOutdatedHidden("l1", 0, true);
  const l = db2.data.get("lessons/l1");
  assert.equal(l.outdated[0].hidden, true);
  assert.deepEqual({ ...l, outdated: before.outdated }, before);
  await s2.setOutdatedHidden("l1", 0, false);
  assert.equal(db2.data.get("lessons/l1").outdated[0].hidden, undefined);
  await s2.setOutdatedHidden("l1", 5, true); // gibt es nicht: nichts passiert
  assert.equal(db.data.get("lessons/l1").outdated, undefined);
});
test("pruneQueue lässt erledigte verify-Aufträge stehen (ihr Ergebnis muss noch an die Lektion)", async () => {
  const { db, s } = setup();
  await s.pruneQueue();
  assert.equal(db.data.has("queue/q1"), true);
});
test("Sicherung: ein erledigter verify-Auftrag mit Ergebnis geht mit und wird wieder eingelesen", async () => {
  const { s } = setup();
  const dump = await s.exportAll();
  assert.equal(dump.queue.length, 1); assert.equal(dump.queue[0].type, "verify");
  const db2 = fakeDb(), s2 = createStore(db2, { now: () => NOW });
  dump.queue[0] = { ...dump.queue[0], status: "open", terms: ["AVD", "https://intern.firma.ch"] };
  await s2.importAll(dump);
  const q = db2.data.get("queue/q1");
  assert.equal(q.type, "verify"); assert.equal(q.status, "error", "läuft nicht von selbst");
  assert.deepEqual(q.terms, ["AVD"], "nur gültige Begriffe");
});

// ---------- Abgleich in der App ----------
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(20);
  return { win, $ };
}
test("Abgleich: das Ergebnis kommt bei offener Lektion an – Meldung, Fortschritt bleibt", async () => {
  const { db } = setup(docLesson(), null);
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const { $ } = await boot(db);
  await db.doc("queue/q1").set(entry()); await waitFor(() => !db.data.has("queue/q1")); await tick(60);
  assert.match($("#lesson-msg").textContent, /Die Unterlage wurde mit der Recherche geprüft\./);
  assert.ok(db.data.get("progress/l1").seen.length >= 2);
});
test("Abgleich: kommt das Ergebnis während einer Eingabe, wartet die Anzeige und ein Hinweis erscheint", async () => {
  const { db } = setup(docLesson(), null);
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const { $ } = await boot(db);
  $("#ask-input").value = "Halb getippt";
  await db.doc("queue/q1").set(entry()); await waitFor(() => !db.data.has("queue/q1")); await tick(60);
  assert.equal($("#ask-input").value, "Halb getippt");
  assert.match($("#lesson-msg").textContent, /Die Unterlage wurde mit der Recherche geprüft\. Du siehst sie, sobald du die Lektion neu öffnest\./);
});

// ---------- Task-Text ----------
test("Task-Text: type verify sucht frei mit Fachbegriffen (seit 14.12.2026), schreibt nur result und belegt jede Stelle", () => {
  const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  const v = md.slice(md.indexOf('- "verify":'), md.indexOf("\nRecherche mit Budget"));
  assert.ok(md.includes('- "verify":'));
  assert.match(v, /Einträgen von "terms"/);
  assert.match(v, /nie Namen von Personen, Kunden oder dem eigenen Arbeitgeber/);
  assert.doesNotMatch(v, /Kein anderes Wort aus der Lektion/);
  assert.match(v, /"outdated"/);
  assert.match(v, /Hersteller-Quelle ausdrücklich belegt/);
  assert.match(v, /Im Zweifel kein Eintrag/);
  assert.match(v, /ändere weder lessons\/\{lessonId\} noch progress\/\{lessonId\}/);
  assert.match(md, /"first" gilt für alle types/); // seit 4.12.2026
  assert.match(md, /Lektion \(ausser bei type "check" und "verify"\)/);
  assert.match(md, /Bei type "check" und "verify" schreibst du "result" und status "done" mit finishedAt in einem Schreiben/);
});
