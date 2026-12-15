// Elfte Prüfung, A-1 und A-11: Prüfungsziel in «Nur abrufen» und nach dem Prüfungstag; Zeitpunkt der Bewertung im Kartenstand.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { dueCards, cardKey } from "../src/review.js";
import { coverage, cappedCards, cleanGoal, nextStep } from "../src/goal.js";
import { weekSummary } from "../src/week.js";
import { lessonFade } from "../src/fade.js";

const cards = [{ front: "f1", back: "b1" }], K = cardKey(cards[0]);
const L = { id: "L", title: "L", steps: [{ title: "a", lines: [{ text: "x" }] }], cards };
const GOAL = { title: "Prüfung", date: "2026-12-20", start: "2026-11-01", topics: [{ id: "t1", title: "T", lessons: ["L"] }] };
async function setup(at) {
  const clock = { t: at }, db = fakeDb(), store = createStore(db, { storage: null, now: () => clock.t });
  db.data.set("lessons/L", L);
  await store.saveGoal(GOAL);
  return { clock, db, store };
}

test("A-1: «Nur abrufen»: eine heute gewusste Karte ist nicht sofort wieder fällig und steigt nicht mehrfach", async () => {
  const { clock, db, store } = await setup(new Date(2026, 11, 15, 10)); // lastCall = 13.12.
  const first = await store.rateCard("L", K, true);
  assert.equal(first.box, 1);
  let p = await store.listProgress({ fresh: true });
  assert.equal(p.L.cards[K].due, db.data.get("progress/L").cards[K].due, "der eben gesetzte Termin wird nicht vorgezogen");
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0);
  const again = await store.rateCard("L", K, true);
  assert.equal(again.box, 1, "am selben Tag kein zweites Fach");
  // Abstand nach der Zeit bis zur Prüfung (5 Tage → höchstens 2 Tage), nie nach dem Vortag
  assert.ok(Date.parse(first.due) <= new Date(2026, 11, 18).getTime());
  // am Termin wieder fällig, danach nicht mehr
  clock.t = new Date(2026, 11, Number(first.due.slice(8, 10)), 12);
  p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 1);
  assert.equal((await store.rateCard("L", K, true)).box, 2);
  p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0);
  assert.equal(nextStep(await store.getGoal(), [L], p, clock.t).kind === "cards", false);
});

test("A-1: ein vor «Nur abrufen» gesetzter später Termin wird weiter vorgezogen (auch ohne Zeitpunkt der Bewertung)", () => {
  const g = cleanGoal(GOAL), limit = new Date(2026, 11, 13).toISOString();
  const now = new Date(2026, 11, 15, 10);
  const old = { a: { box: 4, due: new Date(2026, 11, 25).toISOString() }, b: { box: 4, due: new Date(2026, 11, 25).toISOString(), rated: new Date(2026, 11, 11, 9).toISOString() }, c: { box: 1, due: new Date(2026, 11, 16, 9).toISOString(), rated: new Date(2026, 11, 14, 9).toISOString() } };
  const out = cappedCards(g, "L", old, now);
  assert.equal(out.a.due, limit); assert.equal(out.b.due, limit);
  assert.equal(out.c.due, old.c.due, "in «Nur abrufen» bewertet: bleibt");
  assert.equal(out.b.rated, old.b.rated);
});

test("A-1: nach dem Prüfungstag gilt der normale Plan", async () => {
  const { clock, db, store } = await setup(new Date(2026, 11, 1, 10));
  db.data.set("progress/L", { lessonId: "L", seen: [], lastVisit: "", cards: { [K]: { box: 4, due: new Date(2027, 2, 1, 9).toISOString() } } });
  clock.t = new Date(2027, 1, 10, 10);
  let p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0, "späterer Termin bleibt nach der Prüfung");
  clock.t = new Date(2027, 2, 2, 10);
  const r = await store.rateCard("L", K, true);
  assert.equal(r.box, 5);
  p = await store.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0);
  assert.equal(p.L.cards[K].due.slice(0, 10) > "2027-03-25", true, "voller Abstand von Fach 5");
});

test("A-1/A-11: Abdeckung, Wochenrückblick und Verblassen rechnen mit dem echten Zeitpunkt der Bewertung", async () => {
  const { clock, db, store } = await setup(new Date(2026, 10, 20, 10)); // 30 Tage vor der Prüfung
  db.data.set("progress/L", { lessonId: "L", seen: [], lastVisit: "", cards: { [K]: { box: 3, due: new Date(2026, 10, 20, 8).toISOString() } } });
  const r = await store.rateCard("L", K, true);
  assert.equal(r.box, 4);
  assert.ok(Date.parse(r.due) < new Date(2026, 11, 3).getTime(), "Termin gekürzt (nicht + 14 Tage)");
  assert.equal(db.data.get("progress/L").cards[K].rated, clock.t.toISOString());
  const p = await store.listProgress({ fresh: true });
  assert.equal(weekSummary([L], p, [], clock.t).reviewed, 1);
  assert.equal(lessonFade(L, p.L, clock.t).days, 0);
  assert.equal(coverage(await store.getGoal(), [L], p, clock.t).sure, 100);
  // ohne gespeicherten Zeitpunkt (alte Stände): Rückrechnung wie bisher
  const oldState = { L: { cards: { [K]: { box: 2, due: new Date(2026, 10, 22, 10).toISOString() } } } };
  assert.equal(weekSummary([L], oldState, [], clock.t).reviewed, 1);
  assert.equal(lessonFade(L, oldState.L, clock.t).days, 1);
  // ein Zeitpunkt in der Zukunft oder Unsinn zählt nicht
  const bad = { L: { cards: { [K]: { box: 2, due: new Date(2026, 10, 22, 10).toISOString(), rated: "Unsinn" } } } };
  assert.equal(weekSummary([L], bad, [], clock.t).reviewed, 1);
});

test("A-1: der Zeitpunkt der Bewertung übersteht Sicherung und Einlesen; Lernstand «Kind» bleibt ohne Obergrenze", async () => {
  const { clock, db, store } = await setup(new Date(2026, 11, 15, 10));
  await store.rateCard("L", K, true);
  const kid = await store.rateCard("L", K, true, { kid: true });
  assert.equal(kid.due.slice(0, 10), "2026-12-16");
  const dump = await store.exportAll();
  const db2 = fakeDb(), s2 = createStore(db2, { storage: null, now: () => clock.t });
  await s2.importAll(JSON.parse(JSON.stringify(dump)));
  assert.equal(db2.data.get("progress/L").cards[K].rated, clock.t.toISOString());
  const p = await s2.listProgress({ fresh: true });
  assert.equal(dueCards(cards, p.L.cards, clock.t).length, 0);
});
