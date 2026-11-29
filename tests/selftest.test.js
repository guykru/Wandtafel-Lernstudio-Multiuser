import test from "node:test";
import assert from "node:assert/strict";
import { pickCards, renderSelftest } from "../src/selftest.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";

const card = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
const cards = [card("A?", "a"), card("B?", "b"), card("C?", "c"), card("D?", "d"), card("", "leer"), card("A?", "doppelt")];
const fixed = () => { let n = 0; return () => (n += 0.1); };

test("pickCards: höchstens n, keine leeren und keine doppelten Karten", () => {
  const p = pickCards(cards, {}, 3, fixed());
  assert.equal(p.length, 3);
  assert.ok(p.every((i) => i < 4));
  assert.equal(pickCards(cards, {}, 10, fixed()).length, 4);
  assert.deepEqual(pickCards([], {}, 3), []);
  assert.deepEqual(pickCards(null, {}, 3), []);
});
test("pickCards: die am wenigsten gefestigten Karten zuerst", () => {
  const states = { [cardKey(cards[0])]: { box: 4 }, [cardKey(cards[1])]: { box: 2 }, [cardKey(cards[2])]: { box: 5 } };
  assert.deepEqual(pickCards(cards, states, 2, fixed()), [3, 1]);
});

const setup = (opts) => { const doc = makeDom().document; const el = doc.createElement("div"); doc.body.appendChild(el); const ok = renderSelftest(el, cards, opts); return { el, ok }; };
const click = (el, act) => el.querySelector(`[data-act="${act}"]`).click();

test("ohne Karten: Hinweis statt Test", () => {
  const { el, ok } = setup({ picks: [] });
  assert.equal(ok, false);
  assert.match(el.textContent, /noch keine Karteikarten/);
});
test("Entdecken: Frage, Antwort erst nach Klick, dann weiter bis zum Schluss – ohne Bewertung", () => {
  const rated = [];
  const { el } = setup({ picks: [0, 1], onRate: (...a) => rated.push(a) });
  assert.match(el.textContent, /Frage 1 von 2/);
  assert.equal(el.querySelector(".selftest-q").textContent, "A?");
  assert.equal(el.querySelector(".selftest-a").hidden, true);
  assert.equal(el.querySelector('[data-act="selftest-known"]'), null);
  click(el, "selftest-show");
  assert.equal(el.querySelector(".selftest-a").hidden, false);
  click(el, "selftest-next");
  assert.equal(el.querySelector(".selftest-q").textContent, "B?");
  click(el, "selftest-show"); click(el, "selftest-next");
  assert.match(el.textContent, /Das waren die 2 Fragen/);
  assert.deepEqual(rated, []);
});
test("Lernen: «Gewusst» und «Nochmals» bewerten die Karte, am Schluss steht das Ergebnis", () => {
  const rated = [];
  const { el } = setup({ picks: [2, 3], learn: true, onRate: (i, ok) => rated.push([i, ok]) });
  click(el, "selftest-show"); click(el, "selftest-known");
  click(el, "selftest-show"); click(el, "selftest-again-card");
  assert.deepEqual(rated, [[2, true], [3, false]]);
  assert.match(el.textContent, /1 von 2 gewusst/);
});
test("«Neue Fragen» ruft onAgain", () => {
  let again = 0;
  const { el } = setup({ picks: [0], onAgain: () => again++ });
  click(el, "selftest-show"); click(el, "selftest-next");
  click(el, "selftest-again");
  assert.equal(again, 1);
});
test("Inhalte der Karten bleiben unübersetzt", () => {
  const { el } = setup({ picks: [0] });
  assert.equal(el.querySelector(".selftest-q").getAttribute("translate"), "no");
  assert.equal(el.querySelector(".selftest-a").getAttribute("translate"), "no");
});
test("nach «Neue Fragen» liegt der Fokus auf «Antwort zeigen»", () => {
  const doc = makeDom().document; const el = doc.createElement("div"); doc.body.appendChild(el);
  renderSelftest(el, cards, { picks: [0], focusFirst: true });
  assert.equal(doc.activeElement, el.querySelector('[data-act="selftest-show"]'));
});
