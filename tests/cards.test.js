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

// ---------- Wiederholen nach Abstand ----------
test("Wiederholen: nur fällige Karten; erst nach dem Umdrehen bewerten; «Nochmals» kommt am Schluss wieder, am Ende steht die Zusammenfassung", async () => {
  const { renderReview } = await import("../src/cards.js");
  const w = makeDom(); const el = w.document.createElement("div");
  const three = [...cards, { front: { text: "Drain Mode?", language: "de" }, back: { text: "Keine neuen Sitzungen", language: "de" } }];
  const rated = [];
  renderReview(el, three, { due: [0, 2], onRate: (i, known) => rated.push([i, known]) });
  assert.match(el.querySelector(".count").textContent, /Noch 2 fällig/);
  assert.equal(el.querySelector(".card").textContent, "Host Pool?");
  assert.equal(btn(el, "Gewusst").hidden, true);
  el.querySelector(".card").click();
  assert.equal(btn(el, "Gewusst").hidden, false);
  btn(el, "Nochmals").click();
  assert.deepEqual(rated, [[0, false]]);
  assert.equal(el.querySelector(".card").textContent, "Drain Mode?");
  el.querySelector(".card").click(); btn(el, "Gewusst").click();
  assert.equal(el.querySelector(".card").textContent, "Host Pool?");
  el.querySelector(".card").click(); btn(el, "Gewusst").click();
  assert.deepEqual(rated, [[0, false], [2, true], [0, true]]);
  assert.equal(el.querySelector(".card"), null);
  assert.match(el.textContent, /Für heute ist alles wiederholt/);
});
test("Wiederholen ohne fällige Karten sagt das gleich", async () => {
  const { renderReview } = await import("../src/cards.js");
  const w = makeDom(); const el = w.document.createElement("div");
  renderReview(el, cards, { due: [], onRate: () => {} });
  assert.match(el.textContent, /Für heute ist alles wiederholt/);
});
