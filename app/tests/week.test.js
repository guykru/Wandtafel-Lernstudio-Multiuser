import test from "node:test";
import assert from "node:assert/strict";
import { weekSummary, renderWeek } from "../src/week.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";

const now = new Date(2026, 10, 28, 12, 0, 0);
const ago = (days) => new Date(now.getTime() - days * 86400000).toISOString();
const card = (f) => ({ front: { text: f, language: "de" }, back: { text: "x", language: "de" } });
const lessons = [
  { id: "a", title: "FSLogix", steps: [{}, {}], cards: [card("A1"), card("A2")] },
  { id: "b", title: "AVD", steps: [{}, {}, {}], cards: [card("B1")] },
  { id: "c", title: "Alt", steps: [{}], cards: [] },
];
const progress = {
  a: { seen: [0, 1], lastVisit: ago(1), cards: { [cardKey(card("A1"))]: { box: 1, due: new Date(now.getTime() + 0.5 * 86400000).toISOString() }, [cardKey(card("A2"))]: { box: 3, due: new Date(now.getTime() + 3 * 86400000).toISOString() } } },
  b: { seen: [0], lastVisit: ago(3), cards: {} },
  c: { seen: [0], lastVisit: ago(20), cards: {} },
  weg: { seen: [0], lastVisit: ago(1), cards: { c_00000001: { box: 0, due: ago(1) } } },
};

test("weekSummary: besuchte Lektionen der letzten 7 Tage, neueste zuerst, mit Abschlüssen", () => {
  const s = weekSummary(lessons, progress, [], now);
  assert.deepEqual(s.visited, [{ id: "a", title: "FSLogix" }, { id: "b", title: "AVD" }]);
  assert.equal(s.completed, 1);
});
test("weekSummary: wiederholte Karten aus Termin und Fach, ohne gelöschte Lektionen", () => {
  const s = weekSummary(lessons, progress, [], now);
  // A1: Fach 1 (1 Tag), fällig in einem halben Tag → vor einem halben Tag bewertet. A2: Fach 3 (7 Tage), fällig in 3 Tagen → vor 4 Tagen bewertet.
  assert.equal(s.reviewed, 2);
});
test("weekSummary: heute fällig und in den nächsten 7 Tagen fällig", () => {
  const s = weekSummary(lessons, progress, [], now);
  assert.equal(s.dueNow, 1); // B1 ist neu und die Lektion angefangen; A1 ist erst morgen früh fällig
  assert.equal(s.dueSoon, 2);
});
test("weekSummary: offene Lernpfade zählen", () => {
  assert.equal(weekSummary(lessons, progress, [{ next: { id: "b" } }, { next: null }], now).openPaths, 1);
});
test("weekSummary: ohne Daten ist alles null", () => {
  assert.deepEqual(weekSummary([], {}, [], now), { visited: [], completed: 0, reviewed: 0, dueSoon: 0, dueNow: 0, openPaths: 0 });
  assert.equal(weekSummary(null, null, null, now).visited.length, 0);
});

test("renderWeek: Entdecken zeigt Lektionen und Pfade, keine Kartenzahlen; ein Klick öffnet die Lektion", () => {
  const doc = makeDom().document, opened = [];
  const box = renderWeek(doc, weekSummary(lessons, progress, [{ next: {} }], now), { open: (id) => opened.push(id) });
  assert.equal(box.tagName, "SECTION"); assert.equal(box.id, "week");
  const stats = () => [...box.querySelectorAll(".stat")].map((s) => s.textContent);
  assert.deepEqual(stats(), ["2Lektionen geöffnet", "1abgeschlossen"]);
  assert.doesNotMatch(box.textContent, /wiederholt/);
  box.querySelector('[data-id="b"]').click();
  assert.deepEqual(opened, ["b"]);
  assert.equal(box.querySelector(".chip").getAttribute("translate"), "no");
});
test("renderWeek: Lernen zeigt die Kartenzahlen (heute fällig steht nur in «Heute»)", () => {
  const box = renderWeek(makeDom().document, weekSummary(lessons, progress, [], now), { learn: true });
  assert.deepEqual([...box.querySelectorAll(".stat")].map((s) => s.textContent), ["2Lektionen geöffnet", "1abgeschlossen", "2Karten wiederholt", "2in 7 Tagen fällig"]);
});
test("renderWeek: ohne Besuch ein ruhiger Hinweis", () => {
  const box = renderWeek(makeDom().document, weekSummary(lessons, {}, [], now));
  assert.match(box.textContent, /keine Lektion geöffnet/);
});
test("weekSummary: Stände von Karten, die es nicht mehr gibt, zählen nicht", () => {
  const p = { a: { seen: [0], lastVisit: ago(1), cards: { ...progress.a.cards, c_0000dead: { box: 0, due: ago(1) }, c_0000beef: { box: 1, due: new Date(now.getTime() + 2 * 86400000).toISOString() } } } };
  const s = weekSummary(lessons, p, [], now);
  assert.equal(s.reviewed, 2); assert.equal(s.dueSoon, 2);
});
