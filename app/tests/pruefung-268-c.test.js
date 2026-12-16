// Fable-Prüfung von PR 268 (16.12.2026), Befunde A-3, A-5, C-1, C-2, C-5: vier Stufen in der Ansicht.
import test from "node:test";
import assert from "node:assert/strict";
import { renderReview } from "../src/cards.js";
import { gradesFor } from "../src/pico.js";
import { keysList } from "../src/keys.js";
import { makeDom } from "./dom.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const NOW = new Date("2026-12-16T09:00:00");
function review(opts) {
  const win = makeDom("<!DOCTYPE html><body><div id=r></div></body>"); const el = win.document.getElementById("r");
  const cards = [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }, { front: { text: "F3" }, back: { text: "B3" } }];
  renderReview(el, cards, { due: [0, 1, 2], onRate: () => NOW.toISOString(), whenKnown: () => NOW.toISOString(), ...opts });
  return { el, q: (s) => el.querySelector(s) };
}

test("A-3/C-1: mit vier Stufen sagt der Termin, dass er für «Gewusst» gilt", () => {
  const { q } = review({ grades: 4 });
  q('[data-act="review-reveal"]').click();
  assert.match(q(".review-when").textContent, /^Gewusst: wieder am /);
  const two = review({});
  two.q('[data-act="review-reveal"]').click();
  assert.match(two.q(".review-when").textContent, /^wieder am /, "zwei Knöpfe: wie bisher");
});

test("C-2: nach «Schwer» und «Leicht» steht nicht «Gewusst.»", () => {
  const { q } = review({ grades: 4 });
  q('[data-act="review-reveal"]').click(); q('[data-act="review-hard"]').click();
  assert.match(q(".review-next").textContent, /^Schwer\. Die Karte kommt am /);
  q('[data-act="review-reveal"]').click(); q('[data-act="review-easy"]').click();
  assert.match(q(".review-next").textContent, /^Leicht\. Die Karte kommt am /);
  q('[data-act="review-reveal"]').click(); q('[data-act="review-known"]').click();
  assert.equal(q(".review-next"), null, "Runde fertig");
});

test("A-5: gradesFor – vier Stufen nur mit Einstellung, nie im Modus «Kinder»", () => {
  assert.equal(gradesFor({}), 2);
  assert.equal(gradesFor({ cardGrades4: true }), 4);
  assert.equal(gradesFor({ cardGrades4: "ja" }), 2);
  assert.equal(gradesFor({ cardGrades4: true, kidsOn: true, purpose: "kids" }), 2);
  assert.equal(gradesFor(undefined), 2);
});

test("A-5: Karten-Ansicht und gemischte Runde nutzen gradesFor (nicht eigene Regeln)", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const f of ["cards-view.js", "mixed-view.js"]) {
    const src = await readFile(new URL(`../src/${f}`, import.meta.url), "utf8");
    assert.match(src, /gradesFor\(state\.settings\)/, f);
    assert.doesNotMatch(src, /cardGrades4/, f);
  }
});

test("C-5: Tastenhilfe nennt S und L", () => {
  const text = JSON.stringify(keysList((tag, attrs, ...kids) => ({ tag, attrs, kids })));
  assert.match(text, /S \/ L/);
});

test("englische Texte für die neuen Meldungen", () => {
  for (const t of ["Gewusst: wieder am Mi, 17.12.", "Schwer. Die Karte kommt am Mi, 17.12. wieder.", "Leicht. Die Karte kommt am Mi, 17.12. wieder."]) {
    assert.ok(lookup(EN, EN_PATTERNS, t), t);
  }
});
test("C-5: englische Tastenhilfe für S / L", () => {
  assert.equal(lookup(EN, EN_PATTERNS, "beim Wiederholen mit vier Stufen: Schwer / Leicht"), "when reviewing with four grades: hard / easy");
});
test("Termin unter den Knöpfen ist auf der Vorderseite verborgen", () => {
  const { q } = review({ grades: 4 });
  assert.equal(q(".review-when").hidden, true);
  q('[data-act="review-reveal"]').click();
  assert.equal(q(".review-when").hidden, false);
});
test("C-4: vier Stufen – CSS hält vier in einer Reihe oder zwei mal zwei (nachgemessen im Browser 390–1280 px)", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.review-rate\[data-grades="4"\] button:not\(\[data-act="review-reveal"\]\) \{ min-width: 0; flex: 1 1 clamp\(calc\(25% - 11px\), calc\(\(842px - 100%\) \* 999\), calc\(50% - 7px\)\); \}/);
  assert.match(css, /:root\[data-spacing\] \.card \{ line-height: 1\.5; \}/);
});
