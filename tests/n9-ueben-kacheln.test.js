// Neunte Prüfung, Üben (D8, A6, A7): «Empfohlen» in sichtbarer Reihenfolge, neue Fassung leert die Kachel-Ergebnisse, kein «Empfohlen» in «Entdecken».
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { createStore } from "../src/store.js";
import { setTile } from "../src/extras.js";
import { practiceTiles } from "../src/practice-tiles.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const win = makeDom(), doc = win.document;
const h = (tag, a = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) { if (k === "text") n.textContent = v; else n.setAttribute(k, v); } n.append(...kids); return n; };
const box = (id) => h("details", { id, class: "selftest" }, h("summary", { text: id }));
const states = (t) => Object.fromEntries([...doc.querySelectorAll("details")].map((d) => [d.id, d.querySelector(".tile-state")?.textContent]));

test("D8: «Empfohlen» steht bei der ersten neuen Übung in der angezeigten Reihenfolge, nicht in der Reihenfolge der Klappen", () => {
  doc.body.replaceChildren();
  // Reihenfolge der Klappen wie in der App: Selbsttest, dann die Hilfen (hier absichtlich Praxis vor Wissen)
  const boxes = ["selftest", "trouble", "rebuild", "mc", "explain"].map(box);
  const now = new Date("2026-12-08T10:00:00Z");
  const t = practiceTiles(h, boxes, { results: () => ({ selftest: { hits: 3, total: 3, at: now.toISOString() } }), now: () => now });
  doc.body.append(...t.nodes);
  const s = states();
  assert.equal(s.mc, "Empfohlen", "Multiple Choice steht in der ersten Gruppe vor «Fehlersuche»");
  assert.doesNotMatch(s.trouble, /mpfohlen/);
  assert.doesNotMatch(s.rebuild, /mpfohlen/);
});

test("A7: Ist die Kachel in «Entdecken» nicht empfehlbar, geht «Empfohlen» an die nächste Übung", () => {
  doc.body.replaceChildren();
  const boxes = ["selftest", "mc"].map(box);
  let learn = false; boxes[0].noRecommend = () => !learn;
  const t = practiceTiles(h, boxes, { results: () => ({}), now: () => new Date() });
  doc.body.append(...t.nodes);
  assert.equal(states().selftest, "neu"); assert.equal(states().mc, "Empfohlen");
  learn = true; t.refresh();
  assert.equal(states().selftest, "Empfohlen"); assert.equal(states().mc, "neu");
});

test("A6: nach einer neuen Fassung (resetProgress) zeigen die Kacheln wieder «neu»; bei übersprungenem Zurücksetzen bleiben sie", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson()); await s.markSeen("l1", 0);
  await s.changeExtras("l1", (x) => setTile(x, "mc", { hits: 5, total: 5 }, new Date(Date.now() - 86400000)));
  await s.changeExtras("l1", (x) => ({ ...x, notes: [{ id: "n1", step: 0, stepTitle: "T", question: "Q?", answer: "A", at: new Date().toISOString() }] }));
  await s.resetProgress("l1", { version: "v2" }); // der Fortschritt trägt keine Kennung der neuen Fassung: zurücksetzen
  assert.equal((await s.getExtras("l1")).tiles, undefined);
  assert.equal((await s.getExtras("l1")).notes.length, 1, "eigene Notizen bleiben");
});

test("A6: ein anderes Gerät hat schon an der neuen Fassung gelernt: das Zurücksetzen entfällt, die Ergebnisse bleiben", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  await s.saveLesson(sampleLesson()); await s.markSeen("l1", 0);
  await s.changeExtras("l1", (x) => setTile(x, "mc", { hits: 5, total: 5 }, new Date()));
  const other = createStore(db, { storage: null });
  other.trackVersions(() => "v2"); await other.markSeen("l1", 1); // anderes Fenster lernt an der neuen Fassung
  await s.resetProgress("l1", { version: "v2" });
  assert.ok((await s.getExtras("l1")).tiles?.mc, "Ergebnis blieb");
});
