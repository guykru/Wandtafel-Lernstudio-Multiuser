// Fable-Prüfung von PR 268 (16.12.2026), Prüfer A: Lernlogik der vier Stufen und des sanfteren Rückfalls.
import test from "node:test";
import assert from "node:assert/strict";
import { rate, gradeOf, cardKey } from "../src/review.js";
import { hardCards } from "../src/hard.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";

const NOW = new Date("2026-12-16T10:00:00");
const LATER = new Date("2026-12-16T10:05:00");
const days = (st, from = LATER) => Math.round((Date.parse(st.due) - from.getTime()) / 86400000);

test("A-1: Wiederlernen am selben Tag hebt nicht über das Rückfall-Fach (sonst sofort wieder «sicher»)", () => {
  const lapsed = rate({ box: 5, due: "2026-12-16T09:00:00", misses: 1, rated: "2026-11-16T10:00:00" }, "again", NOW);
  assert.equal(lapsed.box, 2);
  for (const g of ["good", "easy", "hard", true]) {
    const again = rate(lapsed, g, LATER);
    assert.equal(again.box, 2, `nach ${g} bleibt die Karte in Fach 2`);
    assert.equal(days(again), 3, "Abstand des Rückfall-Fachs");
    assert.equal(again.misses, 2);
  }
  // Junge Karte wie bisher: 2 → 0, am selben Tag gewusst → Fach 1, morgen
  const young = rate(rate({ box: 2, due: "2026-12-16T09:00:00" }, "again", NOW), "good", LATER);
  assert.deepEqual([young.box, days(young)], [1, 1]);
  // Am nächsten Tag gilt wieder die normale Leiter
  const next = rate(rate(lapsed, "good", LATER), "good", new Date("2026-12-19T10:00:00"));
  assert.equal(next.box, 3);
});
test("A-1: rate() trägt den Zeitpunkt der Bewertung (rated), auch im Speicher der Ansicht", () => {
  assert.equal(rate(undefined, true, NOW).rated, NOW.toISOString());
  assert.equal(rate({ box: 3 }, "again", NOW).rated, NOW.toISOString());
});
test("A-1: vergessene 30-Tage-Karte bleibt nach dem Wiederlernen am selben Tag unter Fach 3 und in «Schwierige Karten»", () => {
  const card = { front: { text: "F" }, back: { text: "B" } };
  const st = rate(rate({ box: 5, due: "2026-12-16T09:00:00", misses: 1 }, "again", NOW), "easy", LATER);
  assert.ok(st.box < 3, "nicht «sicher» im Prüfungsziel (goal.js: Fach 3 oder höher)");
  assert.equal(hardCards([card], { [cardKey(card)]: st }).length, 1);
});
test("A-8: nur true und die drei Stufen gelten als gewusst; jeder andere Wert als «Nochmals»", () => {
  for (const v of [true, "hard", "good", "easy"]) assert.notEqual(gradeOf(v), "again", String(v));
  for (const v of [false, null, undefined, "agian", "quatsch", 1, {}]) assert.equal(gradeOf(v), "again", String(v));
});
test("A-4/A-6: Lernstand «Kind» bekommt nie vier Stufen und keinen sanften Rückfall", async () => {
  const store = createStore(fakeDb(), { now: () => NOW });
  const k = "c_0000beef";
  assert.equal((await store.rateCard("l1", k, "easy", { kid: true })).box, 1, "«Leicht» zählt beim Kind wie «Gewusst»");
  assert.equal(rate({ box: 5, due: "2026-12-16T09:00:00" }, false, NOW, null, { soft: false }).box, 0, "Kind: vergessen heisst wie bisher zurück auf 0");
});
