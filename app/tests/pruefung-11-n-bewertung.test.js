// Nachprüfung der elften Prüfung, N-3 und N-4: mehrere Bewertungen derselben Karte, von denen eine nicht gespeichert wird;
// die Meldung «nicht gespeichert» bleibt bis zum Ende der Runde stehen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { renderReview } from "../src/cards.js";
import { ratingLog, cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const UNSAVED = /Die Bewertung wurde nicht gespeichert\. Die Karte bleibt fällig\./;
const three = [1, 2, 3].map((n) => ({ front: { text: `F${n}`, language: "de" }, back: { text: `A${n}`, language: "de" } }));
const later = () => { let ok, no; const p = new Promise((a, b) => { ok = a; no = b; }); return { p, ok, no }; };
const tick = () => new Promise((r) => setImmediate(r));

test("N-3 ratingLog: frühere Bewertung scheitert, spätere gelingt → keine Meldung, Stand wird frisch gelesen", async () => {
  const log = ratingLog(), a = later(), b = later(), seen = [];
  const hooks = { unsaved: () => seen.push("unsaved"), restore: (was) => seen.push(["restore", was]), reread: () => seen.push("reread") };
  const pa = log("k", "vorher", () => a.p, hooks), pb = log("k", "nach A", () => b.p, hooks);
  a.no(new Error("x")); await tick();
  assert.deepEqual(seen, [], "solange die spätere Bewertung läuft, wird nichts gemeldet und nichts zurückgesetzt");
  b.ok(); await Promise.all([pa, pb]);
  assert.deepEqual(seen, ["reread"]);
});
test("N-3 ratingLog: beide scheitern → eine Meldung, Stand von vor der ERSTEN Bewertung", async () => {
  const log = ratingLog(), a = later(), b = later(), seen = [];
  const hooks = { unsaved: () => seen.push("unsaved"), restore: (was) => seen.push(["restore", was]), reread: () => seen.push("reread") };
  const pa = log("k", "vorher", () => a.p, hooks), pb = log("k", "nach A", () => b.p, hooks);
  b.no(new Error("x")); await tick();
  assert.deepEqual(seen, ["unsaved"], "die letzte Bewertung ist verloren: sofort melden");
  a.no(new Error("x")); await Promise.all([pa, pb]);
  assert.deepEqual(seen, ["unsaved", ["restore", "vorher"]]);
});
test("N-3 ratingLog: frühere gelingt, letzte scheitert → Meldung, Stand frisch gelesen; einzelne Bewertung wie bisher", async () => {
  const log = ratingLog(), seen = [];
  const hooks = { unsaved: () => seen.push("unsaved"), restore: (was) => seen.push(["restore", was]), reread: () => seen.push("reread") };
  await Promise.all([log("k", "vorher", async () => {}, hooks), log("k", "nach A", async () => { throw new Error("x"); }, hooks)]);
  assert.deepEqual(seen, ["unsaved", "reread"]);
  seen.length = 0;
  await log("k", undefined, () => { throw new Error("sofort"); }, hooks);
  assert.deepEqual(seen, ["unsaved", ["restore", undefined]]);
  seen.length = 0;
  await log("k", "x", async () => {}, hooks); await log("andere", "y", async () => {}, hooks);
  assert.deepEqual(seen, []);
});

test("N-4 Baustein: die Meldung bleibt beim Umdrehen und Bewerten der nächsten Karten stehen; kein «alles wiederholt»", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'), el = win.document.getElementById("v"), fails = [];
  renderReview(el, three, { due: [0, 1, 2], onRate: (_i, _ok, unsaved) => { fails.push(unsaved); return "2026-12-03T09:00:00.000Z"; } });
  const q = (s) => el.querySelector(s);
  q('[data-act="review-reveal"]').click(); q('[data-act="review-known"]').click();
  fails[0]();
  assert.match(q(".review-next").textContent, UNSAVED);
  q('[data-act="review-reveal"]').click();
  assert.match(q(".review-next").textContent, UNSAVED, "nach dem Umdrehen der nächsten Karte");
  q('[data-act="review-known"]').click();
  assert.match(q(".review-next").textContent, UNSAVED, "nach «Gewusst» der nächsten Karte");
  q('[data-act="review-reveal"]').click(); q('[data-act="review-known"]').click();
  assert.doesNotMatch(el.textContent, /Für heute ist alles wiederholt\./);
  assert.match(el.querySelector('[role="status"].review-next')?.textContent ?? "", UNSAVED);
  assert.equal(win.document.activeElement, el.querySelector('[role="status"]'), "der Fokus steht auf der Schlussmeldung");
});
test("N-4 Baustein: ohne Fehler endet die Runde wie bisher", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'), el = win.document.getElementById("v");
  renderReview(el, three, { due: [0, 1], onRate: () => "2026-12-03T09:00:00.000Z" });
  const q = (s) => el.querySelector(s);
  q('[data-act="review-reveal"]').click(); q('[data-act="review-known"]').click();
  assert.match(q(".review-next").textContent, /^Gewusst\. Die Karte kommt am/);
  q('[data-act="review-reveal"]').click();
  assert.equal(q(".review-next").textContent, "");
  q('[data-act="review-known"]').click();
  assert.match(el.textContent, /Für heute ist alles wiederholt\./);
});

// Datenbank, deren Schreiben in «progress» für die nächsten db.failNext Versuche fehlschlägt.
function flakyDb() {
  const db = fakeDb(), doc = db.doc.bind(db); db.failNext = 0; db.writes = 0;
  db.doc = (path) => { const d = doc(path); if (!String(path).startsWith("progress/")) return d;
    const wrap = (fn) => async (v) => { db.writes++; if (db.failNext > 0) { db.failNext--; throw { code: "unavailable", message: "db unavailable" }; } return fn(v); };
    return { ...d, set: wrap((v) => d.set(v)), update: wrap((v) => d.update(v)) }; };
  return db;
}
async function openCards(db, hash = "#karten") {
  const one = [{ front: { text: "Nur eine?", language: "de" }, back: { text: "A", language: "de" } }];
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", title: "Lektion l1", topic: "T", cards: one });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
  db.data.set("settings/main", { voice: "off", purpose: "learn", autoPlay: false, autoChosen: true, listenThrough: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion");
  win.location.hash = hash;
  await waitFor(() => $('[data-act="review-reveal"]'));
  return { win, $, key: cardKey(one[0]) };
}

test("N-3 «Wiederholen»: «Nochmals» wird nicht gespeichert, «Gewusst» danach schon → keine Meldung, Stand wie in der Datenbank", async () => {
  const db = flakyDb(), { $, key } = await openCards(db);
  db.failNext = 1;
  $('[data-act="review-reveal"]').click(); $('[data-act="review-again"]').click();
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => db.writes >= 2 && db.data.get("progress/l1").cards?.[key]);
  await waitFor(() => /Heute fällig: 0 Karten|Für heute ist alles wiederholt/.test($("#view")?.textContent ?? $("#app").textContent));
  await new Promise((r) => setImmediate(r));
  assert.doesNotMatch($("#app").textContent, UNSAVED);
  assert.equal(db.data.get("progress/l1").cards[key].box, 1, "in der Datenbank steht «gewusst»");
  assert.equal(db.data.get("progress/l1").cards[key].misses ?? 0, 0);
});
test("N-3 «Wiederholen»: beide Bewertungen derselben Karte nicht gespeichert → Meldung, kein Fehlversuch bleibt im Stand", async () => {
  const db = flakyDb(), { $, win, key } = await openCards(db);
  db.failNext = 2;
  $('[data-act="review-reveal"]').click(); $('[data-act="review-again"]').click();
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => UNSAVED.test($("#app").textContent));
  await waitFor(() => db.writes >= 2);
  assert.equal(db.data.get("progress/l1").cards, undefined);
  // die Karte ist weiterhin fällig: eine neue Runde zeigt sie wieder, ohne Fehlversuch aus der nie gespeicherten Bewertung
  win.location.hash = "#lektion"; await waitFor(() => !$('[data-act="review-known"]')); win.location.hash = "#karten";
  await waitFor(() => $('[data-act="review-reveal"]'));
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => db.data.get("progress/l1").cards?.[key]);
  assert.equal(db.data.get("progress/l1").cards[key].misses ?? 0, 0);
});
