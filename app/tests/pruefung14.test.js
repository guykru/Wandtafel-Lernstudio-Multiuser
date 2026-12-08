// Prüfung 14 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const src = (n, host = "learn.microsoft.com") => ({ title: `Q${n}`, url: `https://${host}/${n}`, kind: "vendor" });
async function checkWith(lesson, result) {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", ...lesson });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { issues: [], requirements: [], pitfalls: [], ...result } });
  const done = await s.applyChecks();
  return { db, done, l: db.data.get("lessons/l1") };
}

test("P14-A1: eine Prüfung verdrängt die ursprünglichen Quellen nicht, auch nicht nach mehreren Prüfungen", async () => {
  const orig = [1, 2, 3, 4, 5].map((n) => src(`alt${n}`));
  const { db, l } = await checkWith({ sources: orig }, { sources: Array.from({ length: 28 }, (_, i) => src(`neu${i}`, "example.org")) });
  const urls = l.sources.map((x) => x.url);
  for (const o of orig) assert.ok(urls.includes(o.url), `${o.url} bleibt`);
  assert.ok(urls.length <= 30);
  assert.ok(urls.some((u) => u.includes("example.org")), "neue Quellen kommen dazu");
  // zweite Prüfung: die Quellen der ersten weichen, die ursprünglichen bleiben
  db.data.set("queue/q2", { id: "q2", type: "check", lessonId: "l1", status: "done", result: { issues: [], requirements: [], pitfalls: [], sources: Array.from({ length: 28 }, (_, i) => src(`n2-${i}`, "example.net")) } });
  await createStore(db, { now: () => NOW }).applyChecks();
  const after = db.data.get("lessons/l1").sources.map((x) => x.url);
  for (const o of orig) assert.ok(after.includes(o.url), `${o.url} bleibt auch nach der zweiten Prüfung`);
  assert.ok(after.some((u) => u.includes("example.net")));
});

test("P14-A2: bei einer Website-Lektion zählen Wikipedia, Reddit & Co. aus einer Prüfung nicht als Beleg; die Seite selbst bleibt Quelle", async () => {
  const { l } = await checkWith({ status: "quick", sourceType: "website", sources: [{ title: "Seite", url: "https://www.reddit.com/r/x" }] },
    { sources: [src("v"), { title: "Thread", url: "https://www.reddit.com/r/y", kind: "expert" }, { title: "Wiki", url: "https://de.wikipedia.org/wiki/X", kind: "science" }] });
  const by = (u) => l.sources.find((x) => x.url === u);
  assert.equal(by("https://www.reddit.com/r/x").blocked, undefined, "die eingelesene Seite ist die Quelle");
  assert.equal(by("https://www.reddit.com/r/y").blocked, true); assert.equal(by("https://www.reddit.com/r/y").kind, "");
  assert.equal(by("https://de.wikipedia.org/wiki/X").blocked, true); assert.equal(by("https://de.wikipedia.org/wiki/X").kind, "");
  assert.equal(by("https://learn.microsoft.com/v").blocked, undefined);
  // auch nach dem Neueinlesen (validateLesson) bleibt es so
  const again = validateLesson(l).lesson.sources;
  assert.equal(again.find((x) => x.url === "https://www.reddit.com/r/y").blocked, true);
  assert.equal(again.find((x) => x.url === "https://www.reddit.com/r/x").blocked, undefined);
});

test("P14-A1b: sind schon 30 ursprüngliche Quellen da, bekommt die Prüfung trotzdem einen Beleg", async () => {
  const orig = Array.from({ length: 30 }, (_, i) => src(`alt${i}`));
  const { l } = await checkWith({ sources: orig }, { sources: [src("neu", "example.org")] });
  assert.equal(l.sources.length, 30);
  assert.ok(l.sources.some((x) => x.url === "https://example.org/neu"));
  assert.equal(l.sources.filter((x) => x.url.includes("/alt")).length, 29);
});

test("P14-A3: «Nur Probleme und Praxis prüfen» fehlt bei einer «nicht belegten» Lektion (ihr Ergebnis würde verworfen)", async () => {
  const { checkPart } = await import("../src/lesson-parts.js");
  const { makeDom } = await import("./dom.js");
  const doc = makeDom().window.document;
  const h = (tag, props = {}) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "text") e.textContent = v; else if (k === "onclick") e.onclick = v; else e.setAttribute(k, v); } return e; };
  const ctx = { h, store: { ready: true }, state: { queue: [] }, pendingFor: () => false, languageOf: () => "de", clearMode: () => false, now: () => NOW, messageOf: String, startQueue: async () => "" };
  assert.equal(checkPart(ctx, { id: "l1" }, { sourceType: "research", unverified: true }, () => {}).hidden, true);
  assert.equal(checkPart(ctx, { id: "l1" }, { sourceType: "research" }, () => {}).hidden, false);
});

test("P14-A4–A6: Meldungen der App erscheinen auf Englisch ganz englisch", async () => {
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const en = (s) => lookup(EN, EN_PATTERNS, s);
  assert.equal(en("Die Lektion wurde in einem anderen Fenster bearbeitet. Die Änderung erscheint, sobald du fertig bist."), "The lesson was edited in another window. The change appears as soon as you are done.");
  assert.equal(en("Recherche fehlgeschlagen: Unbekannter Fehler."), "Research failed: Unknown error.");
  assert.equal(en("Prüfung fehlgeschlagen: Das Ergebnis der Prüfung war unbrauchbar."), "Check failed: The result of the check was unusable.");
  assert.equal(en("Fehler: Aus einer Sicherung eingelesen. Prüfe Thema und Adresse, dann «Nochmals versuchen»."), "Error: Read from a backup. Check topic and address, then “Try again”.");
  assert.equal(en("Recherche fehlgeschlagen: Some English error from the task."), "Research failed: Some English error from the task.", "fremde Texte bleiben");
  assert.equal(en("Lektion 2 von 5 wird neu erzeugt: Fehler … Teil 2 von 3, Schritt 5 wird geschrieben"), "Creating lesson 2 of 5 again: Fehler … part 2 of 3, writing step 5", "der Titel bleibt");
  assert.equal(en("Lektion 2 von 5 wird neu erzeugt: Netz … Schritt 1 wird geschrieben"), "Creating lesson 2 of 5 again: Netz … writing step 1");
  assert.equal(en("Netzwerk – Fehler: Unbekannter Fehler."), "Netzwerk – error: Unknown error.");
});

test("P14-W: «Echt ansehen» kennzeichnet Links von Wikipedia, Reddit & Co. als «kein Beleg · nur zum Anschauen»", async () => {
  const { renderWatch } = await import("../src/demo.js");
  const { makeDom } = await import("./dom.js");
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const el = makeDom().window.document.createElement("div");
  renderWatch(el, { watch: [{ title: "Doku", url: "https://learn.microsoft.com/x", kind: "doc" }, { title: "Thread", url: "https://www.reddit.com/r/x", kind: "doc", note: "r/sysadmin" }] });
  const [ok, bad] = [...el.querySelectorAll("a")];
  assert.match(ok.textContent, /✓ aus der Recherche/);
  assert.doesNotMatch(bad.textContent, /✓/);
  const note = bad.querySelector(".real-blocked");
  assert.equal(note.textContent, "kein Beleg · nur zum Anschauen");
  assert.equal(note.getAttribute("title"), "Wikipedia, Reddit, Stack Overflow und Quora zählen nicht als Quelle.");
  assert.equal(lookup(EN, EN_PATTERNS, "kein Beleg · nur zum Anschauen"), "not evidence · just to watch");
  assert.ok(lookup(EN, EN_PATTERNS, "Wikipedia, Reddit, Stack Overflow und Quora zählen nicht als Quelle."));
});

test("P14-B1: eine lange Karte der Lektion bleibt beim Bearbeiten ganz; der Kartenstand bleibt beim Schlüssel", async () => {
  const { editCard, mergeCards, cardText } = await import("../src/extras.js");
  const { cardKey } = await import("../src/review.js");
  const longFront = "Welche Voraussetzung gilt? " + "Das ist ein langer Fragetext mit vielen Worten. ".repeat(10);
  const longBack = "Antwort. " + "Weitere Erklärung zum Thema mit Details. ".repeat(15);
  const L = validateLesson({ ...sampleLesson(), cards: [{ front: longFront, back: longBack }] }).lesson;
  const c = L.cards[0], key = cardKey(c);
  const merged = mergeCards(L.cards, editCard({}, L.cards, key, c.front.text, c.back.text + " Ergänzt."));
  assert.equal(merged[0].front.text, c.front.text.trim(), "Vorderseite unverändert");
  assert.equal(merged[0].back.text, (c.back.text + " Ergänzt.").trim());
  assert.equal(cardKey(merged[0]), key, "gleiche Vorderseite: gleicher Schlüssel, der Stand bleibt");
  assert.equal(cardKey({ front: cardText(longFront + " x".repeat(600)) }), cardKey({ front: cardText(longFront + " x".repeat(600)) }));
  // der Editor lässt so lange Seiten zu
  const { renderCardEditor } = await import("../src/card-editor.js");
  const { makeDom } = await import("./dom.js");
  const el = makeDom().window.document.createElement("div");
  renderCardEditor(el, { cards: L.cards });
  el.querySelector('[data-act="card-edit"]').click();
  for (const i of el.querySelectorAll("input")) assert.equal(i.getAttribute("maxlength"), "1000");
});

test("P14-B7: die englische Vergleichskarte setzt “” statt «»", async () => {
  const { whenText } = await import("../src/compare.js");
  assert.equal(whenText("RDP", "you need a desktop", true), "Use “RDP” when you need a desktop.");
  assert.equal(whenText("RDP", "du einen Desktop brauchst", false), "Nimm «RDP», wenn du einen Desktop brauchst.");
});

test("P14-B5:«Gewusst» zählt am selben Tag nur einmal, auch aus einem zweiten Fenster mit altem Stand", async () => {
  const db = fakeDb(), a = createStore(db, { now: () => NOW }), b = createStore(db, { now: () => NOW });
  await a.rateCard("l1", "c_0000000a", true);
  const r = await b.rateCard("l1", "c_0000000a", true); // Fenster B hatte die Karte noch in der Liste
  assert.equal(db.data.get("progress/l1").cards.c_0000000a.box, 1);
  assert.equal(r.box, 1);
  await b.rateCard("l1", "c_0000000a", false); // «Nochmals» zählt immer
  assert.equal(db.data.get("progress/l1").cards.c_0000000a.box, 0);
  await b.rateCard("l1", "c_0000000a", true); // jetzt wieder fällig: zählt
  assert.equal(db.data.get("progress/l1").cards.c_0000000a.box, 1);
});

test("P14-B2: «Abbrechen» im Karteneditor gibt den Fokus an «Bearbeiten» derselben Karte zurück", async () => {
  const { renderCardEditor } = await import("../src/card-editor.js");
  const { makeDom } = await import("./dom.js");
  const doc = makeDom().window.document; const el = doc.createElement("div"); doc.body.appendChild(el);
  renderCardEditor(el, { cards: validateLesson(sampleLesson()).lesson.cards });
  const row = [...el.querySelectorAll(".card-row")].at(-1);
  row.querySelector('[data-act="card-edit"]').click();
  const cancel = row.querySelector('[data-act="card-cancel"]'); cancel.focus(); cancel.click();
  assert.equal(doc.activeElement, row.querySelector('[data-act="card-edit"]'));
});

test("P14-B4: Knöpfe, die während der Arbeit gesperrt sind, behalten den Fokus (aria-disabled statt disabled)", async () => {
  const { buildPractice } = await import("../src/practice-view.js");
  const { makeDom } = await import("./dom.js");
  const doc = makeDom().window.document;
  let done; const box = buildPractice(doc, { practice: { requirements: ["R."], pitfalls: [], guide: [] }, onGenerate: () => new Promise((r) => { done = r; }) });
  doc.body.appendChild(box);
  const b = box.querySelector('[data-act="guide"]'); b.focus(); b.click();
  assert.equal(b.disabled, false); assert.equal(b.getAttribute("aria-disabled"), "true"); assert.equal(doc.activeElement, b);
  b.click(); // zweiter Klick während der Arbeit: nichts
  done([]); await new Promise((r) => setTimeout(r, 0));
  assert.equal(b.getAttribute("aria-disabled"), "false");
  // dieselbe Regel in den übrigen Ansichten: kein «disabled = true» an einem eben gedrückten Knopf
  const { readFileSync } = await import("node:fs");
  for (const f of ["aids-view.js", "compare.js", "notes-view.js", "route.js", "practice-view.js", "lesson-end.js", "lesson-parts.js"]) {
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /\b(send|keepCard|b|save|btn)\.disabled = true/, f);
  }
});
