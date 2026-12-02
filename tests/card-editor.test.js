import test from "node:test";
import assert from "node:assert/strict";
import { renderCardEditor } from "../src/card-editor.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";

const card = (f, b, own) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" }, ...(own ? { own: true } : {}) });
const cards = [card("A?", "a"), card("Eigene?", "ja", true)];
const tick = () => new Promise((r) => setTimeout(r, 0));
const setup = (opts = {}) => { const doc = makeDom().document; const el = doc.createElement("div"); doc.body.appendChild(el); const calls = [];
  renderCardEditor(el, { cards, onAdd: async (...a) => calls.push(["add", ...a]), onEdit: async (...a) => calls.push(["edit", ...a]), onRemove: async (...a) => calls.push(["remove", ...a]), onRestore: async () => calls.push(["restore"]), ...opts });
  return { el, calls, win: doc.defaultView }; };

test("zeigt jede Karte, eigene sind markiert und heissen «Löschen», die der Lektion «Ausblenden»", () => {
  const { el } = setup();
  const rows = [...el.querySelectorAll(".card-row")];
  assert.equal(rows.length, 2);
  assert.equal(rows[0].querySelector('[data-act="card-remove"]').textContent, "Ausblenden");
  assert.equal(rows[1].querySelector('[data-act="card-remove"]').textContent, "Löschen");
  assert.match(rows[1].textContent, /eigene Karte/);
  assert.equal(rows[0].querySelector("p").getAttribute("translate"), "no");
});
test("neue Karte: das Formular übergibt beide Seiten", async () => {
  const { el, calls, win } = setup();
  const [f, b] = el.querySelectorAll(".card-new input");
  f.value = "Neu?"; b.value = "Ja";
  el.querySelector(".card-new").dispatchEvent(new win.Event("submit", { cancelable: true }));
  await tick();
  assert.deepEqual(calls, [["add", "Neu?", "Ja"]]);
});
test("Bearbeiten: Felder mit dem bisherigen Text, Speichern übergibt den Schlüssel der Karte", async () => {
  const { el, calls } = setup();
  el.querySelector('[data-act="card-edit"]').click();
  const [f, b] = el.querySelectorAll(".card-row textarea") // Textbereich seit Prüfung 15;
  assert.equal(f.value, "A?"); assert.equal(b.value, "a");
  b.value = "besser";
  el.querySelector('[data-act="card-save"]').click();
  await tick();
  assert.deepEqual(calls, [["edit", cardKey(cards[0]), "A?", "besser"]]);
});
test("Abbrechen zeigt die Karte wieder unverändert", () => {
  const { el, calls } = setup();
  el.querySelector('[data-act="card-edit"]').click();
  el.querySelector('[data-act="card-cancel"]').click();
  assert.equal(el.querySelectorAll(".card-row input, .card-row textarea").length, 0);
  assert.deepEqual(calls, []);
});
test("Löschen übergibt den Schlüssel; ein Fehler erscheint als Meldung", async () => {
  const { el } = setup({ onRemove: async () => { throw { message: "Speichern ist hier nicht möglich." }; } });
  const del = el.querySelectorAll('[data-act="card-remove"]')[1];
  del.click(); await tick();
  assert.equal(del.textContent, "Wirklich löschen", "eine eigene Karte verschwindet erst beim zweiten Klick");
  assert.equal(el.querySelector(".msg").textContent, "");
  del.click(); await tick();
  assert.equal(el.querySelector(".msg").textContent, "Speichern ist hier nicht möglich.");
});
test("ausgeblendete Karten lassen sich zurückholen; ohne ausgeblendete fehlt der Knopf", async () => {
  assert.equal(setup().el.querySelector('[data-act="card-restore"]'), null);
  const { el, calls } = setup({ hiddenCount: 2 });
  const b = el.querySelector('[data-act="card-restore"]');
  assert.match(b.textContent, /2 ausgeblendete Karten/);
  b.click(); await tick();
  assert.deepEqual(calls, [["restore"]]);
});
test("ohne Karten steht ein Hinweis und das Formular", () => {
  const { el } = setup({ cards: [] });
  assert.match(el.textContent, /Noch keine Karten/);
  assert.ok(el.querySelector(".card-new"));
});
test("Ausblenden einer Karte der Lektion geht mit einem Klick (lässt sich zurückholen)", async () => {
  const { el, calls } = setup();
  el.querySelectorAll('[data-act="card-remove"]')[0].click(); await tick();
  assert.deepEqual(calls, [["remove", cardKey(cards[0])]]);
});
