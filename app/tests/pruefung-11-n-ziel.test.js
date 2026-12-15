// Nachprüfung der elften Prüfung, N-1: ein in «Nur abrufen» gesetzter Termin NACH der Prüfung wird weiterhin vorgezogen.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { dueCards, cardKey, rate } from "../src/review.js";
import { cappedCards, dueCap, lastCall } from "../src/goal.js";

const goal = (date, lessons = ["L"]) => ({ title: "Prüfung", date, start: "2026-11-01", topics: [{ id: "t1", title: "T", lessons }] });
const NEAR = goal("2026-12-20"), FAR = goal("2027-01-30");
const LIMIT = new Date(2026, 11, 13).toISOString();

test("N-1: Prüfung nach vorn verschoben: Termin nach der Prüfung wird vorgezogen", () => {
  assert.equal(lastCall(NEAR), "2026-12-13");
  const at = new Date(2026, 11, 14, 10);
  const st = { ...rate({ box: 3, due: "2026-12-01T00:00:00Z" }, true, at, dueCap(FAR, "L", at)), rated: at.toISOString() };
  assert.ok(Date.parse(st.due) > new Date(2026, 11, 20).getTime(), "Ausgangslage: Termin liegt nach der neuen Prüfung");
  const out = cappedCards(NEAR, "L", { k: st }, new Date(2026, 11, 15, 10));
  assert.equal(out.k.due, LIMIT);
});

test("N-1: Lektion spät zugewiesen: ohne Obergrenze gesetzter Termin wird vorgezogen", () => {
  const at = new Date(2026, 11, 15, 9);
  const st = { ...rate({ box: 4, due: "2026-12-01T00:00:00Z" }, true, at, null), rated: at.toISOString() };
  assert.ok(Date.parse(st.due) > new Date(2026, 11, 20).getTime());
  assert.equal(cappedCards(NEAR, "L", { k: st }, new Date(2026, 11, 16, 9)).k.due, LIMIT);
  // Termin am Vortag der Prüfung (freier Tag): die Obergrenze hätte ihn nie gesetzt
  const eve = { box: 2, due: new Date(2026, 11, 19, 9).toISOString(), rated: at.toISOString() };
  assert.equal(cappedCards(NEAR, "L", { k: eve }, new Date(2026, 11, 16, 9)).k.due, LIMIT);
});

test("N-1: kein Rückfall in A-1: der mit der Obergrenze gesetzte Termin bleibt, auch am letzten möglichen Tag", () => {
  for (const day of [13, 14, 15, 16, 17, 18]) {
    const at = new Date(2026, 11, day, 23, 30), cards = { k: { ...rate({ box: 4, due: "2026-12-01T00:00:00Z" }, true, at, dueCap(NEAR, "L", at)), rated: at.toISOString() } };
    assert.equal(cappedCards(NEAR, "L", cards, new Date(at.getTime() + 60000)), cards, `bewertet am ${day}.12.`);
  }
  // am Vortag und am Prüfungstag gibt es keine Obergrenze: der Termin bleibt trotzdem stehen
  for (const day of [19, 20]) {
    const at = new Date(2026, 11, day, 10), cards = { k: { ...rate({ box: 4, due: "2026-12-01T00:00:00Z" }, true, at, dueCap(NEAR, "L", at)), rated: at.toISOString() } };
    assert.equal(cappedCards(NEAR, "L", cards, new Date(at.getTime() + 60000)), cards, `bewertet am ${day}.12.`);
  }
});

test("N-1: im Speicher: verschobene Prüfung macht die Karte wieder fällig, einmal bewerten genügt", async () => {
  const cards = [{ front: "f1", back: "b1" }], K = cardKey(cards[0]);
  const clock = { t: new Date(2026, 11, 14, 10) }, db = fakeDb(), store = createStore(db, { storage: null, now: () => clock.t });
  db.data.set("lessons/L", { id: "L", title: "L", steps: [{ title: "a", lines: [{ text: "x" }] }], cards });
  db.data.set("progress/L", { cards: { [K]: { box: 3, due: "2026-12-01T00:00:00.000Z", misses: 0 } } });
  await store.saveGoal(FAR);
  const first = await store.rateCard("L", K, true);
  assert.ok(Date.parse(first.due) > new Date(2026, 11, 20).getTime());
  await store.saveGoal(NEAR);
  clock.t = new Date(2026, 11, 15, 10);
  let p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 1, "vor der Prüfung nochmals fällig");
  const second = await store.rateCard("L", K, true);
  assert.ok(Date.parse(second.due) <= new Date(2026, 11, 19).getTime(), "neuer Termin vor dem freien Tag");
  p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0, "nicht sofort wieder fällig");
  assert.equal((await store.rateCard("L", K, true)).box, second.box, "kein zweites Fach am selben Tag");
});
