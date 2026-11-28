import test from "node:test";
import assert from "node:assert/strict";
import { renderCards } from "../src/cards.js";
import { makeDom } from "./dom.js";

const cards = [
  { front: { text: "Host Pool?", language: "de" }, back: { text: "Gruppe von <Session Hosts>", language: "de" } },
  { front: { text: "buongiorno", language: "it" }, back: { text: "guten Tag", language: "de" } },
];
const btn = (el, t) => [...el.querySelectorAll("button")].find((b) => b.textContent === t);
test("Karten: Klick dreht um und zeigt die Rückseite wörtlich", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderCards(el, cards, {});
  const card = el.querySelector(".card");
  assert.equal(card.textContent, "Host Pool?");
  card.click();
  assert.equal(el.querySelector(".card").textContent, "Gruppe von <Session Hosts>");
});
test("Weiter und Zurück blättern; Sprache wird gesetzt; Zähler ohne Bewertung", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderCards(el, cards, {});
  btn(el, "Weiter").click();
  assert.equal(el.querySelector(".card").textContent, "buongiorno");
  assert.equal(el.querySelector(".card").lang, "it");
  assert.equal(el.querySelector(".count").textContent, "Karte 2 von 2");
  btn(el, "Weiter").click();
  assert.equal(el.querySelector(".card").textContent, "buongiorno");
  btn(el, "Zurück").click();
  assert.equal(el.querySelector(".card").textContent, "Host Pool?");
  assert.doesNotMatch(el.textContent, /richtig|falsch|Punkte/i);
});
test("Vorlesen ruft speak mit der sichtbaren Seite", () => {
  const w = makeDom(); const el = w.document.createElement("div"); const said = [];
  renderCards(el, cards, { speak: (line) => said.push(line) });
  btn(el, "Vorlesen").click();
  assert.deepEqual(said, [{ text: "Host Pool?", language: "de" }]);
});
test("0 Karten zeigt Leerzustand", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderCards(el, [], {});
  assert.match(el.textContent, /noch keine Karteikarten/);
  assert.equal(el.querySelector(".card"), null);
});
