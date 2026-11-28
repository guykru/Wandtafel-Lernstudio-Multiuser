import test from "node:test";
import assert from "node:assert/strict";
import { rate, dueCards, dueSummary, INTERVALS, cardKey } from "../src/review.js";
const K = (n) => cardKey({ front: { text: "F" + n } });
import { buildPaths } from "../src/paths.js";
import { backlinks } from "../src/paths.js";

const NOW = new Date("2026-11-28T11:00:00Z");
const DAY = 86400000;
const cards = [1, 2, 3].map((n) => ({ front: { text: "F" + n }, back: { text: "B" + n } }));

test("rate: gewusst rückt ein Fach weiter mit wachsendem Abstand, nicht gewusst zurück ins erste Fach und gleich wieder fällig", () => {
  assert.deepEqual(INTERVALS, [1, 3, 7, 14, 30]);
  const a = rate(undefined, true, NOW);
  assert.equal(a.box, 1);
  assert.equal(Date.parse(a.due) - NOW.getTime(), 1 * DAY);
  const b = rate(a, true, NOW);
  assert.equal(b.box, 2);
  assert.equal(Date.parse(b.due) - NOW.getTime(), 3 * DAY);
  const top = rate({ box: 5, due: "" }, true, NOW);
  assert.equal(top.box, 5);
  assert.equal(Date.parse(top.due) - NOW.getTime(), 30 * DAY);
  const c = rate(b, false, NOW);
  assert.equal(c.box, 0);
  assert.equal(c.due, NOW.toISOString());
});
test("dueCards: neue Karten und abgelaufene sind fällig, künftige nicht; Zustände zu Karten, die es nicht mehr gibt, zählen nicht", () => {
  const st = { [K(1)]: { box: 2, due: "2026-11-27T00:00:00Z" }, [K(2)]: { box: 1, due: "2026-12-05T00:00:00Z" }, [K(9)]: { box: 1, due: "2026-01-01T00:00:00Z" } };
  assert.deepEqual(dueCards(cards, st, NOW), [0, 2]);
  assert.deepEqual(dueCards([], st, NOW), []);
});
test("dueSummary: fällige Karten pro Lektion, Lektionen ohne Fälliges fehlen", () => {
  const lessons = [{ id: "a", title: "A", cards }, { id: "b", title: "B", cards: cards.slice(0, 1) }, { id: "c", title: "C", cards: [] }];
  const progress = { a: { lastVisit: "2026-11-20T10:00:00Z" }, b: { cards: { [K(1)]: { box: 1, due: "2026-12-05T00:00:00Z" } } } };
  assert.deepEqual(dueSummary(lessons, progress, NOW), [{ id: "a", title: "A", due: 3 }]);
  // Noch nie geöffnete Lektionen zählen nicht: sonst wäre am ersten Tag alles fällig.
  assert.deepEqual(dueSummary(lessons, {}, NOW), []);
});
test("buildPaths: jede Wurzel mit Unterlektionen ist ein Pfad in Baumreihenfolge, mit Stand und nächster Lektion", () => {
  const L = (id, steps = 2) => ({ id, title: id.toUpperCase(), steps: Array(steps).fill({}) });
  const lessons = [L("a"), L("b"), L("c"), L("d"), L("solo")];
  const edges = [{ from: "a", to: "b" }, { from: "b", to: "c" }, { from: "a", to: "d" }, { from: "c", to: "a" }];
  const progress = { a: { seen: [0, 1] }, b: { seen: [0] } };
  const paths = buildPaths(lessons, edges, progress);
  assert.equal(paths.length, 1);
  assert.deepEqual(paths[0].lessons.map((l) => l.id), ["a", "b", "c", "d"]);
  assert.equal(paths[0].done, 1);
  assert.equal(paths[0].next.id, "b");
  assert.equal(paths[0].title, "A");
});
test("backlinks: Lektionen, die auf diese verweisen – über eine Verbindung, einen Begriff oder einen Tipp", () => {
  const lessons = [
    { id: "hp", title: "Host Pool", terms: [], next: [] },
    { id: "avd", title: "AVD", terms: [{ term: "host pool" }], next: [] },
    { id: "sc", title: "Scaling", terms: [], next: [{ topic: "Host Pool" }] },
    { id: "fs", title: "FSLogix", terms: [], next: [] },
    { id: "x", title: "Anderes", terms: [{ term: "Drain" }], next: [] },
  ];
  const edges = [{ from: "fs", to: "hp" }, { from: "hp", to: "x" }];
  assert.deepEqual(backlinks(lessons, edges, "hp").map((l) => l.id).sort(), ["avd", "fs", "sc"]);
});

test("fällig ist eine Karte am Tag ihres Termins, nicht erst zur Uhrzeit", () => {
  const morning = new Date("2026-11-29T07:00:00Z");
  assert.deepEqual(dueCards(cards.slice(0, 1), { [K(1)]: { box: 1, due: "2026-11-29T19:00:00Z" } }, morning), [0]);
  assert.deepEqual(dueCards(cards.slice(0, 1), { [K(1)]: { box: 1, due: "2026-11-30T19:00:00Z" } }, morning), []);
});
test("backlinks verträgt unsaubere Dokumente", () => {
  assert.deepEqual(backlinks([{ id: "a", title: "A" }, { id: "b", title: "B", terms: [null, "x"], next: "kaputt" }], [], "a"), []);
});

test("cardKey: hängt am Text der Vorderseite, nicht an der Position; Gross-/Kleinschreibung und Leerraum zählen nicht", () => {
  assert.match(K(1), /^c_[0-9a-f]{8}$/);
  assert.equal(cardKey({ front: { text: "  host  POOL? " } }), cardKey({ front: { text: "Host Pool?" } }));
  assert.notEqual(K(1), K(2));
});
test("Kartenstand überlebt eine neue Fassung: gleiche Karte an anderer Stelle bleibt, Karten ohne Text zählen nie", () => {
  const st = { [K(2)]: { box: 3, due: "2026-12-20T00:00:00Z" } };
  const neu = [{ front: { text: "Neu" }, back: { text: "x" } }, { front: { text: "" }, back: { text: "leer" } }, { front: { text: "F2" }, back: { text: "B2" } }];
  assert.deepEqual(dueCards(neu, st, NOW), [0]);
});

test("Karten in Kurzform (Seite als blosser Text) zählen gleich wie in der Ansicht; zwei Karten mit gleicher Vorderseite sind nur einmal fällig", () => {
  const short = [{ front: "Frage?", back: "Antwort" }, { front: { text: 12 }, back: { text: "x" } }];
  assert.deepEqual(dueCards(short, {}, NOW), [0]);
  assert.equal(cardKey({ front: "Frage?" }), cardKey({ front: { text: "frage?" } }));
  const twins = [{ front: { text: "Was ist X?" }, back: { text: "a" } }, { front: { text: "was ist  x?" }, back: { text: "b" } }, { front: { text: "Y?" }, back: { text: "c" } }];
  assert.deepEqual(dueCards(twins, {}, NOW), [0, 2]);
});
