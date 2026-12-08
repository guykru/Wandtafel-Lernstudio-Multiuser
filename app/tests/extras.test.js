import test from "node:test";
import assert from "node:assert/strict";
import { cleanExtras, isEmpty, mergeCards, addNote, removeNote, addCard, editCard, removeCard, restoreHidden, MAX_NOTES } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const gen = [{ front: { text: "Was ist ein Host Pool?", language: "de" }, back: { text: "Eine Gruppe von Session Hosts.", language: "de" } },
  { front: { text: "Was macht FSLogix?", language: "de" }, back: { text: "Es lagert das Profil aus.", language: "de" } }];

test("cleanExtras: aus Unbrauchbarem wird ein leeres Paket", () => {
  for (const raw of [null, 3, "x", [], { notes: "x", cards: 5, hidden: {} }]) {
    const x = cleanExtras(raw);
    assert.deepEqual(x, { notes: [], cards: [], hidden: [], quiz: [], quizSig: "", incident: null, incidentSig: "" });
    assert.equal(isEmpty(x), true);
  }
});
test("cleanExtras: behält brauchbare Notizen, Karten und ausgeblendete Schlüssel, kürzt und begrenzt", () => {
  const x = cleanExtras({
    notes: [{ id: "n1", step: 2, stepTitle: "Anmeldung", question: " Was? ", answer: "Das.", at: "2026-11-28T10:00:00.000Z" }, { question: "", answer: "leer" }, { id: "n3", question: "q", answer: "a".repeat(5000), step: -4 }],
    cards: [{ front: " Vorne ", back: "Hinten" }, { front: "", back: "x" }, "kaputt"],
    hidden: ["c_0123abcd", "böse", 5],
  });
  assert.equal(x.notes.length, 2);
  assert.deepEqual(x.notes[0], { id: "n1", step: 2, stepTitle: "Anmeldung", question: "Was?", answer: "Das.", at: "2026-11-28T10:00:00.000Z" });
  assert.equal(x.notes[1].answer.length, 2000);
  assert.equal(x.notes[1].step, 0);
  assert.deepEqual(x.cards, [{ front: "Vorne", back: "Hinten" }]);
  assert.deepEqual(x.hidden, ["c_0123abcd"]);
});
test("addNote: neueste zuerst, eigene Kennung; bei MAX_NOTES wird abgelehnt statt die älteste still zu verlieren", () => {
  let x = cleanExtras(null);
  for (let i = 0; i < MAX_NOTES; i++) x = addNote(x, { step: 1, stepTitle: "S", question: `Frage ${i}`, answer: "A" }, new Date("2026-11-28T10:00:00Z"));
  assert.equal(x.notes.length, MAX_NOTES);
  assert.equal(x.notes[0].question, `Frage ${MAX_NOTES - 1}`);
  assert.equal(new Set(x.notes.map((n) => n.id)).size, MAX_NOTES);
  assert.equal(x.notes[0].at, "2026-11-28T10:00:00.000Z");
  assert.throws(() => addNote(x, { step: 1, question: "Eine zu viel", answer: "A" }, new Date()), (e) => e.code === "too_many_notes");
  assert.equal(x.notes.at(-1).question, "Frage 0");
});
test("cleanExtras: doppelte Kennungen von Notizen und doppelte Vorderseiten eigener Karten werden aufgelöst", () => {
  const x = cleanExtras({ notes: [{ id: "n1", question: "A", answer: "a" }, { id: "n1", question: "B", answer: "b" }], cards: [{ front: "Gleich?", back: "1" }, { front: "gleich?", back: "2" }] });
  assert.equal(new Set(x.notes.map((n) => n.id)).size, 2);
  assert.deepEqual(x.cards, [{ front: "Gleich?", back: "1" }]);
});
test("addNote: dieselbe Frage mit derselben Antwort kommt nicht doppelt", () => {
  let x = addNote(cleanExtras(null), { step: 0, question: "Q", answer: "A" }, new Date());
  x = addNote(x, { step: 0, question: "Q", answer: "A" }, new Date());
  assert.equal(x.notes.length, 1);
});
test("removeNote entfernt genau eine Notiz", () => {
  let x = addNote(cleanExtras(null), { step: 0, question: "Q1", answer: "A" }, new Date());
  x = addNote(x, { step: 0, question: "Q2", answer: "A" }, new Date());
  const id = x.notes[1].id;
  x = removeNote(x, id);
  assert.deepEqual(x.notes.map((n) => n.question), ["Q2"]);
});

test("mergeCards: ohne Extras bleiben die Karten der Lektion", () => {
  assert.deepEqual(mergeCards(gen, null), gen);
  assert.deepEqual(mergeCards(undefined, null), []);
});
test("mergeCards: eigene Karten kommen dazu, in der Sprache der Lektion und als eigene markiert", () => {
  const m = mergeCards(gen, { cards: [{ front: "Eigene?", back: "Ja." }] }, "en");
  assert.equal(m.length, 3);
  assert.deepEqual(m[2], { front: { text: "Eigene?", language: "en" }, back: { text: "Ja.", language: "en" }, own: true });
});
test("mergeCards: ausgeblendete Karten fehlen; eine eigene Karte mit gleicher Vorderseite ersetzt die der Lektion", () => {
  const m = mergeCards(gen, { hidden: [cardKey(gen[0])], cards: [{ front: "was macht  fslogix?", back: "Neu." }] });
  assert.equal(m.length, 1);
  assert.equal(m[0].back.text, "Neu.");
  assert.equal(m[0].own, true);
});

test("addCard: neue eigene Karte; leere Seiten und doppelte Vorderseiten werden abgelehnt", () => {
  const x = addCard(cleanExtras(null), gen, " Neu? ", " Ja ");
  assert.deepEqual(x.cards, [{ front: "Neu?", back: "Ja" }]);
  assert.throws(() => addCard(x, gen, "", "x"), (e) => e.code === "empty_card");
  assert.throws(() => addCard(x, gen, "neu?", "x"), (e) => e.code === "duplicate_card");
  assert.throws(() => addCard(x, gen, "Was ist ein Host Pool?", "x"), (e) => e.code === "duplicate_card");
});
test("editCard: eigene Karte wird ersetzt", () => {
  let x = addCard(cleanExtras(null), gen, "Neu?", "Ja");
  x = editCard(x, gen, cardKey({ front: "Neu?" }), "Neu?", "Doch");
  assert.deepEqual(x.cards, [{ front: "Neu?", back: "Doch" }]);
  assert.deepEqual(x.hidden, []);
});
test("editCard: eine Karte der Lektion wird ausgeblendet und als eigene Fassung geführt", () => {
  const key = cardKey(gen[0]);
  const x = editCard(cleanExtras(null), gen, key, "Was ist ein Host Pool genau?", "Session Hosts mit gleicher Aufgabe.");
  assert.deepEqual(x.hidden, [key]);
  assert.deepEqual(x.cards, [{ front: "Was ist ein Host Pool genau?", back: "Session Hosts mit gleicher Aufgabe.", from: key }]); // from: ersetzt diese Karte der Lektion (Prüfung 6)
  assert.equal(mergeCards(gen, x).length, 2);
});
test("editCard: die neue Vorderseite darf keiner anderen Karte gleichen", () => {
  assert.throws(() => editCard(cleanExtras(null), gen, cardKey(gen[0]), "Was macht FSLogix?", "x"), (e) => e.code === "duplicate_card");
});
test("removeCard: eigene Karte verschwindet, eine der Lektion wird ausgeblendet; restoreHidden holt sie zurück", () => {
  let x = addCard(cleanExtras(null), gen, "Neu?", "Ja");
  x = removeCard(x, gen, cardKey({ front: "Neu?" }));
  assert.deepEqual(x.cards, []);
  x = removeCard(x, gen, cardKey(gen[1]));
  assert.deepEqual(x.hidden, [cardKey(gen[1])]);
  assert.equal(mergeCards(gen, x).length, 1);
  assert.equal(mergeCards(gen, restoreHidden(x)).length, 2);
});

// ---------- Speicher ----------
test("store.changeExtras: liest, ändert, speichert; listExtras liefert pro Lektion", async () => {
  const s = createStore(fakeDb());
  const id = await s.saveLesson({ ...sampleLesson(), id: "l1" });
  const x = await s.changeExtras(id, (cur) => addNote(cur, { step: 0, question: "Q", answer: "A" }, new Date("2026-11-28T10:00:00Z")));
  assert.equal(x.notes.length, 1);
  assert.equal((await s.listExtras({ fresh: true })).l1.notes[0].question, "Q");
  assert.equal((await s.getExtras("l1")).notes.length, 1);
});
test("store.changeExtras: zwei Änderungen gleichzeitig gehen beide ein", async () => {
  const s = createStore(fakeDb());
  await Promise.all([s.changeExtras("l1", (c) => addNote(c, { step: 0, question: "Q1", answer: "A" }, new Date())), s.changeExtras("l1", (c) => addNote(c, { step: 0, question: "Q2", answer: "A" }, new Date()))]);
  assert.equal((await s.getExtras("l1")).notes.length, 2);
});
test("store.changeExtras: ein leeres Paket löscht das Dokument", async () => {
  const db = fakeDb(), s = createStore(db);
  const x = await s.changeExtras("l1", (c) => addNote(c, { step: 0, question: "Q", answer: "A" }, new Date()));
  await s.changeExtras("l1", (c) => removeNote(c, x.notes[0].id));
  assert.deepEqual(await s.listExtras({ fresh: true }), {});
});
test("deleteLesson löscht auch Notizen und eigene Karten", async () => {
  const s = createStore(fakeDb());
  await s.saveLesson({ ...sampleLesson(), id: "l1" });
  await s.changeExtras("l1", (c) => addCard(c, [], "V", "H"));
  await s.deleteLesson("l1");
  assert.deepEqual(await s.listExtras({ fresh: true }), {});
});
