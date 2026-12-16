// Vorschlag 5 (16.12.2026): Karten-Termine mit vier Stufen (Nochmals, Schwer, Gewusst, Leicht) und sanfterem Rückfall.
// Datenformat bleibt { box 0–5, due, misses, rated }: Sicherung, Abgleich, Prüfungsziel, Wochenrückblick und Fading lesen es wie bisher.
import test from "node:test";
import assert from "node:assert/strict";
import { rate, gradeOf, GRADES, LAPSE, INTERVALS } from "../src/review.js";
import { renderReview } from "../src/cards.js";
import { createStore, cleanSettings, DEFAULT_SETTINGS } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { makeDom } from "./dom.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const NOW = new Date("2026-12-16T10:00:00");
const days = (st) => Math.round((Date.parse(st.due) - NOW.getTime()) / 86400000);

test("gradeOf: true = Gewusst (good), false = Nochmals (again), Stufen bleiben, Unbekanntes gilt als again", () => {
  assert.deepEqual(GRADES, ["again", "hard", "good", "easy"]);
  assert.equal(gradeOf(true), "good"); assert.equal(gradeOf(false), "again");
  for (const g of GRADES) assert.equal(gradeOf(g), g);
  assert.equal(gradeOf("quatsch"), "again", "Unbekanntes gilt sicherheitshalber als «Nochmals»");
});
test("Gewusst wie bisher: ein Fach weiter; Leicht: zwei Fächer; Schwer: gleiches Fach (mindestens 1), gleicher Abstand", () => {
  assert.deepEqual([rate({ box: 2, due: "" }, "good", NOW).box, days(rate({ box: 2, due: "" }, "good", NOW))], [3, 7]);
  assert.deepEqual([rate({ box: 2, due: "" }, "easy", NOW).box, days(rate({ box: 2, due: "" }, "easy", NOW))], [4, 14]);
  assert.deepEqual([rate({ box: 5, due: "" }, "easy", NOW).box, days(rate({ box: 5, due: "" }, "easy", NOW))], [5, 30]);
  assert.deepEqual([rate({ box: 3, due: "" }, "hard", NOW).box, days(rate({ box: 3, due: "" }, "hard", NOW))], [3, 7]);
  assert.deepEqual([rate(undefined, "hard", NOW).box, days(rate(undefined, "hard", NOW))], [1, 1]);
  assert.equal(rate({ box: 2, due: "", misses: 1 }, "hard", NOW).misses, 1, "Schwer zählt nicht als Fehler");
});
test("Nochmals: junge Karten (Fach 0–2) zurück auf 0 wie bisher, lange gekonnte fallen nicht ganz zurück; gleich wieder fällig, Fehler gezählt", () => {
  assert.deepEqual(LAPSE, [0, 0, 0, 1, 2, 2]);
  for (let b = 0; b <= 5; b++) { const r = rate({ box: b, due: "" }, "again", NOW); assert.equal(r.box, LAPSE[b]); assert.equal(r.due, NOW.toISOString()); assert.equal(r.misses, 1); }
  assert.equal(rate({ box: 5, due: "" }, false, NOW).box, 2, "auch mit false (zwei Stufen)");
  // Nach dem Rückfall am selben Tag gewusst: höchstens 7 Tage statt 30
  assert.equal(days(rate(rate({ box: 5, due: "" }, "again", NOW), "good", NOW)), INTERVALS[1], "am selben Tag neu gelernt: Box 2, nicht Box 3");
});
test("Speichern: «again» als Text zählt nicht als gewusst (heute schon gewusst bleibt sonst stehen)", async () => {
  const db = fakeDb(); const store = createStore(db, { now: () => NOW });
  const key = "c_0000abcd";
  await store.rateCard("l1", key, "easy");
  assert.equal((await store.listProgress({ fresh: true })).l1.cards[key].box, 2);
  const r = await store.rateCard("l1", key, "again"); // heute schon gewusst, jetzt doch nicht: muss gelten
  assert.equal(r.box, 0); assert.equal(r.misses, 1);
});
test("Einstellung cardGrades4: Standard aus, nur true gilt", () => {
  assert.equal(DEFAULT_SETTINGS.cardGrades4, false);
  assert.equal(cleanSettings({ cardGrades4: true }).cardGrades4, true);
  assert.equal(cleanSettings({ cardGrades4: "ja" }).cardGrades4, false);
});
function review(opts) {
  const win = makeDom("<!DOCTYPE html><body><div id=r></div></body>"); const el = win.document.getElementById("r");
  const cards = [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }];
  const got = [];
  renderReview(el, cards, { due: [0, 1], onRate: (i, g) => { got.push([i, g]); return NOW.toISOString(); }, ...opts });
  const q = (s) => el.querySelector(s);
  return { win, el, q, got };
}
test("Karten: ohne Einstellung zwei Knöpfe wie bisher (onRate bekommt true/false)", () => {
  const { q, got } = review({});
  q('[data-act="review-reveal"]').click();
  assert.equal(q('[data-act="review-hard"]'), null); assert.equal(q('[data-act="review-easy"]'), null);
  q('[data-act="review-known"]').click();
  assert.deepEqual(got, [[0, true]]);
});
test("Karten mit vier Stufen: Schwer und Leicht erscheinen erst auf der Antwortseite, mit Tasten S und L; Nochmals legt die Karte zurück in die Runde", () => {
  const { win, el, q, got } = review({ grades: 4 });
  assert.ok(q('[data-act="review-hard"]').hidden && q('[data-act="review-easy"]').hidden, "vor dem Aufdecken verborgen");
  q('[data-act="review-reveal"]').click();
  assert.ok(!q('[data-act="review-hard"]').hidden && !q('[data-act="review-easy"]').hidden);
  assert.equal(q('[data-act="review-hard"]').getAttribute("aria-keyshortcuts"), "S");
  assert.equal(q('[data-act="review-easy"]').getAttribute("aria-keyshortcuts"), "L");
  q('[data-act="review-easy"]').click();
  q('[data-act="review-reveal"]').click();
  el.dispatchEvent(new win.KeyboardEvent("keydown", { key: "s", bubbles: true }));
  assert.deepEqual(got, [[0, "easy"], [1, "hard"]]);
});
test("englische Texte", () => {
  for (const t of ["Schwer", "Leicht", "Vier Stufen beim Wiederholen: Nochmals, Schwer, Gewusst, Leicht"]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});
