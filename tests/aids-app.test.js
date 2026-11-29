import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { cardKey } from "../src/review.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-29T11:00:00Z");
async function boot({ db, sample = fakeSample([]), hash = "" }) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const lessonWith = (id, title, extra = {}) => ({ ...sampleLesson(), id, title, topic: title,
  practice: { requirements: ["Eine Freigabe."], pitfalls: [{ symptom: "Profil lädt nicht", cause: "Rechte fehlen", fix: "NTFS-Rechte setzen" }, { symptom: "Anmeldung dauert lang", cause: "Container zu gross", fix: "Ausnahmen setzen" }] }, ...extra });
const seeded = (settings = { purpose: "learn", autoPlay: false, voice: "off" }) => { const db = fakeDb(); db.data.set("lessons/l1", lessonWith("l1", "Erste")); db.data.set("settings/main", settings); return db; };
const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
const toggle = (el, win) => { el.open = true; el.dispatchEvent(new win.Event("toggle")); };

test("Modus Entdecken: keine Lernhilfen – der Reiter heisst «Selbsttest», weder Fehlersuche noch «Erklär es selbst»", async () => {
  const { $, win } = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openL1($, win);
  assert.equal($("#tab-test").textContent, "Selbsttest");
  assert.equal($("#trouble").hidden, true); assert.equal($("#explain").hidden, true);
  assert.ok($("#panel-test").classList.contains("single"));
});
test("Modus Lernen: der Reiter heisst «Üben» und enthält Selbsttest, Fehlersuche und «Erklär es selbst»", async () => {
  const { $, win } = await boot({ db: seeded() });
  await openL1($, win);
  assert.equal($("#tab-test").textContent, "Üben");
  const panel = $("#panel-test");
  assert.ok(panel.contains($("#selftest")) && panel.contains($("#trouble")) && panel.contains($("#explain")));
  assert.match($("#trouble summary").textContent, /Fehlersuche üben: 2 Fälle/);
  toggle($("#trouble"), win); await tick();
  assert.match($("#trouble").textContent, /Fall 1 von 2/);
  $('[data-act="trouble-show"]').click();
  assert.match($(".trouble-solution").textContent, /Ursache: .+Behebung: /s);
});
test("Lernhilfen lassen sich in den Einstellungen einzeln abschalten", async () => {
  const db = seeded();
  const a = await boot({ db, hash: "#profil" });
  assert.equal(a.$("#set-aidTrouble").checked, true);
  a.$("#set-aidTrouble").checked = false; a.$("#set-aidExplain").checked = false;
  a.$("#set-aidTrouble").dispatchEvent(new a.win.Event("change", { bubbles: true })); await tick(40);
  assert.equal(db.data.get("settings/main").aidTrouble, false); assert.equal(db.data.get("settings/main").aidExplain, false);
  assert.equal(db.data.get("settings/main").aidMixed, true);
  a.win.location.hash = "#karte"; await tick(30);
  await openL1(a.$, a.win);
  assert.equal(a.$("#trouble").hidden, true); assert.equal(a.$("#explain").hidden, true);
  assert.equal(a.$("#tab-test").textContent, "Selbsttest");
});
test("Erklär es selbst: Rückmeldung in drei Listen, der Knopf springt zum genannten Schritt; zu kurzer Text gibt einen Hinweis ohne Aufruf", async () => {
  const sample = fakeSample([JSON.stringify({ right: ["Der Host Pool ist richtig beschrieben."], gaps: ["Der Scaling Plan fehlt."], wrong: [], step: 3 })]);
  const { $, win } = await boot({ db: seeded(), sample });
  await openL1($, win);
  $("#explain-input").value = "kurz";
  $('[data-act="explain-send"]').click(); await tick(30);
  assert.match($("#explain .msg").textContent, /zwei, drei Sätze/);
  assert.equal(sample.calls.length, 0);
  $("#explain-input").value = "Ein Host Pool ist eine Gruppe von Session Hosts, auf die Benutzer verteilt werden.";
  $('[data-act="explain-send"]').click(); await tick(40);
  assert.match($("#explain-result").textContent, /Das stimmt.*Host Pool ist richtig.*Das fehlt noch.*Scaling Plan fehlt/s);
  assert.doesNotMatch($("#explain-result").textContent, /Das stimmt so nicht/);
  $('[data-act="explain-step"]').click(); await tick(30);
  assert.match($(".count").textContent, /Schritt 3 \//);
});
test("Schwierige Karten: Liste in den Karteikarten mit Sprung zum Schritt; im Modus Entdecken oder abgeschaltet fehlt sie", async () => {
  const mk = (settings) => { const db = seeded(settings);
    db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Host Pool?" })]: { box: 0, due: NOW.toISOString(), misses: 3 } } }); return db; };
  const a = await boot({ db: mk({ purpose: "learn", autoPlay: false, voice: "off" }) });
  await openL1(a.$, a.win); a.win.location.hash = "#karten"; await tick(60);
  assert.match(a.$("#hard-cards summary").textContent, /1 schwierige Karte/);
  assert.match(a.$("#hard-cards").textContent, /Host Pool\?.*3-mal nicht gewusst/s);
  const b = await boot({ db: mk({ purpose: "learn", autoPlay: false, voice: "off", aidHard: false }) });
  await openL1(b.$, b.win); b.win.location.hash = "#karten"; await tick(60);
  assert.equal(b.$("#hard-cards"), null);
  const c = await boot({ db: mk({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openL1(c.$, c.win); c.win.location.hash = "#karten"; await tick(60);
  assert.equal(c.$("#hard-cards"), null);
});
test("Gemischte Wiederholung: Knopf ab zwei Lektionen mit fälligen Karten; die Sitzung nennt die Lektion und speichert pro Lektion", async () => {
  const db = seeded();
  db.data.set("lessons/l2", lessonWith("l2", "Zweite", { cards: [{ front: { text: "Zweite Frage?", language: "de" }, back: { text: "Antwort", language: "de" } }] }));
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString() });
  db.data.set("progress/l2", { lessonId: "l2", seen: [0], lastVisit: NOW.toISOString() });
  const { $, win } = await boot({ db });
  const btn = $('[data-act="review-all"]');
  assert.ok(btn, "Knopf «Alle fälligen Karten gemischt wiederholen»");
  btn.click(); await tick(60);
  assert.equal(win.location.hash, "#karten");
  assert.match($(".frame h2").textContent, /Gemischte Wiederholung/);
  assert.match($("#mixed-from").textContent, /Aus der Lektion: (Erste|Zweite)/);
  const first = /Erste/.test($("#mixed-from").textContent) ? "l1" : "l2";
  $(".card").click();
  [...win.document.querySelectorAll("button")].find((b) => b.textContent === "Gewusst").click(); await tick(40);
  assert.equal(Object.values(db.data.get(`progress/${first}`).cards)[0].box, 1);
  assert.match($("#mixed-from").textContent, first === "l1" ? /Zweite/ : /Erste/);
  win.location.hash = "#karte"; await tick(30);
  win.location.hash = "#karten"; await tick(40);
  assert.doesNotMatch(win.document.querySelector("#view").textContent, /Gemischte Wiederholung/, "nach dem Verlassen gilt wieder die normale Ansicht");
});
test("Gemischte Wiederholung fehlt mit nur einer Lektion, im Modus Entdecken und wenn sie abgeschaltet ist", async () => {
  const one = await boot({ db: (() => { const db = seeded(); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString() }); return db; })() });
  assert.equal(one.$('[data-act="review-all"]'), null);
  const two = (settings) => { const db = seeded(settings); db.data.set("lessons/l2", lessonWith("l2", "Zweite"));
    for (const id of ["l1", "l2"]) db.data.set(`progress/${id}`, { lessonId: id, seen: [0], lastVisit: NOW.toISOString() }); return db; };
  assert.equal((await boot({ db: two({ purpose: "learn", aidMixed: false }) })).$('[data-act="review-all"]'), null);
  assert.equal((await boot({ db: two({ purpose: "explore" }) })).$('[data-act="review-all"]'), null);
});
test("Moduswechsel bei offener Lektion gilt sofort: in «Entdecken» verschwinden die Lernhilfen und Claude wird nicht mehr gefragt; zurück in «Lernen» sind sie wieder da", async () => {
  const sample = fakeSample([JSON.stringify({ right: ["ok"], gaps: [], wrong: [], step: 0 })]);
  const { $, win } = await boot({ db: seeded(), sample });
  await openL1($, win);
  assert.equal($("#tab-test").textContent, "Üben");
  $('#purpose [data-purpose="explore"]').click(); await tick(30);
  assert.equal($("#tab-test").textContent, "Selbsttest");
  assert.equal($("#trouble").hidden, true); assert.equal($("#explain").hidden, true);
  assert.ok($("#panel-test").classList.contains("single"));
  $("#explain-input").value = "Ein Host Pool ist eine Gruppe von Session Hosts für die Benutzer.";
  $('[data-act="explain-send"]').click(); await tick(30);
  assert.equal(sample.calls.length, 0, "kein Aufruf im Modus «Entdecken»");
  $('#purpose [data-purpose="learn"]').click(); await tick(30);
  assert.equal($("#tab-test").textContent, "Üben");
  assert.equal($("#trouble").hidden, false); assert.equal($("#explain").hidden, false);
});
test("Moduswechsel zu «Entdecken» beendet die gemischte Wiederholung und entfernt die Liste schwieriger Karten", async () => {
  const mk = () => { const db = seeded();
    db.data.set("lessons/l2", lessonWith("l2", "Zweite"));
    db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Host Pool?" })]: { box: 0, due: NOW.toISOString(), misses: 3 } } });
    db.data.set("progress/l2", { lessonId: "l2", seen: [0], lastVisit: NOW.toISOString() }); return db; };
  const a = await boot({ db: mk() });
  a.$('[data-act="review-all"]').click(); await tick(60);
  assert.match(a.$(".frame h2").textContent, /Gemischte Wiederholung/);
  a.$('#purpose [data-purpose="explore"]').click(); await tick(40);
  assert.doesNotMatch(a.win.document.querySelector("#view").textContent, /Gemischte Wiederholung/);
  const b = await boot({ db: mk() });
  await openL1(b.$, b.win); b.win.location.hash = "#karten"; await tick(60);
  assert.ok(b.$("#hard-cards"));
  b.$('#purpose [data-purpose="explore"]').click(); await tick(40);
  assert.equal(b.$("#hard-cards"), null);
});
