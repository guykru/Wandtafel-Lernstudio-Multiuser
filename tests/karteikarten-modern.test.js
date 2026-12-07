// Karteikarten im Stil der Player-Leiste (Mockup, Guy 7.12.2026): Reiter, Striche, Karte mit Etikett, Bewertung mit Termin, Fusszeile
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { renderReview, renderCards } from "../src/cards.js";

const NOW = new Date("2026-11-29T11:00:00Z");
async function boot({ db, sample = fakeSample([]) }) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const seeded = (settings = { purpose: "learn", autoPlay: false, voice: "off" }) => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", title: "Erste", topic: "Erste" }); db.data.set("settings/main", settings);
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString() }); return db;
};
const openCards = async ($, win) => {
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="play"]'));
  win.location.hash = "#karten";
  await waitFor(() => $(".cards-head"));
};

test("Karteikarten (Lernen): Reiter «Fällig» und «Alle Karten» mit Zahl, «Fällig» gewählt; die Überschrift bleibt «Karteikarten: Titel»", async () => {
  const { $, $$, win } = await boot({ db: seeded() });
  await openCards($, win); await waitFor(() => $('[data-act="review-reveal"]'));
  assert.deepEqual($$('.cards-head [role="tab"]').filter((t) => !t.hidden).map((t) => t.textContent), ["Fällig", "Alle Karten"]);
  assert.equal($("#tab-cards-due").getAttribute("aria-selected"), "true");
  assert.equal($("#tab-cards-all").getAttribute("data-count"), String($$("#panel-cards-all .card-bars i").length));
  assert.ok(Number($("#tab-cards-due").getAttribute("data-count")) > 0);
  assert.equal($(".cards-head h2").textContent, "Karteikarten: Erste");
  assert.equal($("#panel-cards-all").hidden, true);
  $("#tab-cards-all").click();
  assert.equal($("#panel-cards-all").hidden, false); assert.equal($("#panel-cards-due").hidden, true);
  assert.equal($('#view a[href="#lektion"]'), null, "«Zurück zur Lektion» entfällt, die Kopfzeile hat «Lektion»");
});

test("Karteikarten (Entdecken): nur «Alle Karten», die Reiterleiste ist ausgeblendet; «Umdrehen» dreht die Karte", async () => {
  const { $, win } = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openCards($, win); await waitFor(() => $(".card"));
  assert.equal($(".cards-head .tabs").hidden, true);
  assert.equal($(".card-side").textContent, "Frage");
  $('[data-act="card-flip"]').click();
  assert.equal($(".card-side").textContent, "Antwort");
  assert.ok($(".flashcard").classList.contains("back"));
  assert.equal($(".card-bars i.now"), $(".card-bars i"));
});

test("Wiederholen: Termin neben «Gewusst» vor dem Bewerten, Striche je Karte (gewusst / nochmals), verbleibende Zahl für den Reiter", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  const cards = [{ front: "A?", back: "a" }, { front: "B?", back: "b" }, { front: "C?", back: "c" }];
  const left = [];
  renderReview(el, cards, { due: [0, 1, 2], onRate: () => "2026-12-14T10:00:00.000Z", whenKnown: () => "2026-12-14T10:00:00.000Z", onLeft: (n) => left.push(n) });
  const when = el.querySelector(".review-when");
  assert.equal(when.hidden, true, "vor dem Aufdecken kein Termin");
  assert.deepEqual([...el.querySelectorAll(".card-bars i")].map((i) => i.className), ["now", "", ""]);
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(when.hidden, false);
  assert.match(when.textContent, /^wieder am (Mo|So), 1[34]\.12\.$/); // Zeitzone der Testumgebung
  assert.equal(el.querySelector('[data-act="review-known"]').textContent, "Gewusst");
  assert.equal(el.querySelector('[data-act="review-known"]').getAttribute("aria-describedby"), when.id);
  el.querySelector('[data-act="review-known"]').click();
  el.querySelector(".card").click(); el.querySelector('[data-act="review-again"]').click();
  assert.deepEqual([...el.querySelectorAll(".card-bars i")].map((i) => i.className), ["ok", "again", "now"]);
  assert.equal(el.querySelector(".card-tally").textContent, "1 gewusst · 1 nochmals");
  assert.deepEqual(left.slice(0, 3), [3, 3, 2]);
});

test("Wiederholen: die eigene Antwort steht nach dem Aufdecken in der Fusszeile der Karte; ohne Antwort bleibt die Fusszeile weg", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderReview(el, [{ front: "A?", back: "eins zwei" }, { front: "B?", back: "b" }], { due: [0, 1], onRate: () => null });
  const foot = el.querySelector(".flashcard .card-foot");
  assert.ok(foot.contains(el.querySelector("#review-answer")));
  el.querySelector("#review-answer").value = "eins drei";
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(foot.hidden, false); assert.match(foot.textContent, /Deine Antwort: eins drei/);
  el.querySelector('[data-act="review-known"]').click();
  assert.equal(foot.hidden, false, "die nächste Vorderseite zeigt wieder das Antwortfeld");
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(foot.hidden, true);
});

test("Karteikarten: «Neue Karte» in der Fusszeile öffnet «Karten bearbeiten» und setzt den Fokus ins Feld für die Vorderseite", async () => {
  const { $, win } = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openCards($, win);
  $('[data-act="card-add-open"]').click();
  assert.equal($("#card-edit").open, true);
  assert.equal(win.document.activeElement, $("#card-edit .card-new input"));
});

test("Karteikarten: Vorlesen steht als Symbol in der Ecke der Karte und behält seinen Namen", () => {
  const w = makeDom(); const el = w.document.createElement("div"); const said = [];
  renderCards(el, [{ front: "A?", back: "a" }], { speak: (l) => said.push(l.text) });
  const say = el.querySelector(".flashcard .card-top .card-say");
  assert.equal(say.textContent, "Vorlesen"); say.click();
  assert.deepEqual(said, ["A?"]);
});

// Befunde des Prüfers (7.12.2026)
test("Wiederholen: nach dem Aufdecken ohne eigene Antwort kommt das Antwortfeld auf der nächsten Vorderseite wieder", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderReview(el, [{ front: "A?", back: "a" }, { front: "B?", back: "b" }], { due: [0, 1], onRate: () => null });
  const foot = el.querySelector(".card-foot");
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(foot.hidden, true);
  el.querySelector('[data-act="review-known"]').click();
  assert.equal(foot.hidden, false);
  el.querySelector(".card").click(); el.querySelector(".card").click();
  assert.equal(foot.hidden, false, "auch nach zweimal Umdrehen per Klick");
});
test("Viele Karten: die Striche werden enger statt überzulaufen", () => {
  const w = makeDom();
  const many = (n) => Array.from({ length: n }, (_, i) => ({ front: `F${i}`, back: `B${i}` }));
  const a = w.document.createElement("div"); renderCards(a, many(10)); assert.equal(a.querySelector(".card-bars").className, "card-bars");
  const b = w.document.createElement("div"); renderCards(b, many(40)); assert.ok(b.querySelector(".card-bars").classList.contains("fine"));
  const c = w.document.createElement("div"); renderReview(c, many(80), { due: many(80).map((_, i) => i) }); assert.ok(c.querySelector(".card-bars").classList.contains("dense"));
});
test("Karteikarten: Reiter «Zeig mir, wo» ist übersetzt; der Lektionstitel bleibt unübersetzt", async () => {
  const { EN } = await import("../src/i18n-en.js");
  assert.equal(EN.get("Zeig mir, wo"), "Show me where");
  const { $, win } = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openCards($, win);
  assert.equal($(".cards-title").getAttribute("translate"), "no");
});
test("Karteikarten: liegt der Fokus auf dem Bereich «Fällig» selbst, deckt die Leertaste trotzdem auf", async () => {
  const { $, win } = await boot({ db: seeded() });
  await openCards($, win); await waitFor(() => $('[data-act="review-reveal"]'));
  const panel = $("#panel-cards-due"); panel.focus();
  const ev = new win.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
  panel.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, "die Seite scrollt nicht");
  assert.equal($('[data-act="review-reveal"]').hidden, true);
  assert.equal($(".card-side").textContent, "Antwort");
});
