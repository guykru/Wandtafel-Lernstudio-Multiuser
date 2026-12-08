import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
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
// Wartet auf die Lektion statt auf eine feste Pause (unter parallelem Lauf reichten 30 ms nicht immer: Prüfung 9).
const openL1 = async ($, win) => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]') && $("#panel-test")); await tick(30); };
const toggle = (el, win) => { el.open = true; el.dispatchEvent(new win.Event("toggle")); };

const hardShown = ($) => { const t = $("#tab-cards-hard"); return !!t && !t.hidden; }; // Reiter «Schwierig» sichtbar
test("Modus Entdecken: keine Lernhilfen – der Reiter heisst immer «Üben», weder Fehlersuche noch «Erklär es selbst»", async () => {
  const { $, win } = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openL1($, win);
  assert.equal($("#tab-test").textContent, "Üben");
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
  a.$("#set-aidTrouble").checked = false; a.$("#set-aidExplain").checked = false; a.$("#set-aidQuiz").checked = false;
  a.$("#set-aidTrouble").dispatchEvent(new a.win.Event("change", { bubbles: true })); await tick(40);
  assert.equal(db.data.get("settings/main").aidTrouble, false); assert.equal(db.data.get("settings/main").aidExplain, false);
  assert.notEqual(db.data.get("settings/main").aidMixed, false); // Prüfung 12: nur das Geänderte wird geschrieben, der Standard bleibt
  a.win.location.hash = "#karte"; await tick(30);
  await openL1(a.$, a.win);
  assert.equal(a.$("#trouble").hidden, true); assert.equal(a.$("#explain").hidden, true);
  assert.equal(a.$("#tab-test").textContent, "Üben");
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
  assert.equal(hardShown(a.$), true); assert.equal(a.$("#tab-cards-hard").getAttribute("data-count"), "1"); // Reiter «Schwierig» mit Zahl (seit 7.12.2026 statt Klappe)
  assert.match(a.$("#hard-cards").textContent, /Host Pool\?.*3-mal nicht gewusst/s);
  const b = await boot({ db: mk({ purpose: "learn", autoPlay: false, voice: "off", aidHard: false }) });
  await openL1(b.$, b.win); b.win.location.hash = "#karten"; await tick(60);
  assert.equal(hardShown(b.$), false);
  const c = await boot({ db: mk({ purpose: "explore", autoPlay: false, voice: "off" }) });
  await openL1(c.$, c.win); c.win.location.hash = "#karten"; await tick(60);
  assert.equal(hardShown(c.$), false);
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
  assert.equal($("#tab-test").textContent, "Üben");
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
  assert.equal(hardShown(b.$), true);
  b.$('#purpose [data-purpose="explore"]').click(); await tick(40);
  assert.equal(hardShown(b.$), false);
});

// ---------- Multiple Choice ----------
const QUIZ = { questions: [{ q: "Was ist ein Host Pool?", options: ["Ein Profil", "Eine Gruppe von Session Hosts", "Ein Netzwerk", "Eine Lizenz"], correct: 1, why: "Er bündelt Session Hosts." },
  { q: "Wer betreibt die Control Plane?", options: ["Microsoft", "Du selbst", "Citrix", "Niemand"], correct: 0, why: "Sie ist ein Dienst von Microsoft." },
  { q: "Wozu dient FSLogix?", options: ["Profile auslagern", "Lizenzen zählen", "Hosts starten", "Netze trennen"], correct: 0, why: "" }] };
const FRESH = { questions: ["Neue Frage?", "Neue Frage 2?", "Neue Frage 3?"].map((q) => ({ q, options: ["A", "B", "C", "D"], correct: 2, why: "" })) };
const openMc = async ($, win) => { toggle($("#mc"), win); await tick(60); };
test("Multiple Choice: beim ersten Aufklappen schreibt Claude die Fragen einmal; sie werden gespeichert und beim nächsten Mal ohne Aufruf gezeigt", async () => {
  const db = seeded(), sample = fakeSample([JSON.stringify(QUIZ)]);
  const a = await boot({ db, sample });
  await openL1(a.$, a.win);
  assert.ok(a.$("#panel-test").contains(a.$("#mc")));
  assert.equal(sample.calls.length, 0, "vor dem Aufklappen kein Aufruf");
  await openMc(a.$, a.win);
  assert.equal(sample.calls.length, 1);
  assert.match(a.$("#mc").textContent, /Frage 1 von 3/);
  assert.equal(db.data.get("extras/l1").quiz.length, 3);
  const b = await boot({ db, sample });
  await openL1(b.$, b.win); await openMc(b.$, b.win);
  assert.equal(sample.calls.length, 1, "gespeicherte Fragen brauchen keinen neuen Aufruf");
  assert.equal(b.$(".mc-q").textContent, "Was ist ein Host Pool?");
});
test("Multiple Choice: Antwort wählen zeigt die Rückmeldung; am Schluss das Ergebnis und «Neue Fragen erzeugen» ersetzt die gespeicherten", async () => {
  const db = seeded(), sample = fakeSample([JSON.stringify(QUIZ), JSON.stringify(FRESH)]);
  const { $, $$, win } = await boot({ db, sample });
  await openL1($, win); await openMc($, win);
  $$(".mc-option").find((b) => b.textContent === "Eine Gruppe von Session Hosts").click();
  assert.match($(".mc-feedback").textContent, /^Richtig\./);
  $('[data-act="mc-next"]').click();
  $$(".mc-option").find((b) => b.textContent === "Citrix").click();
  assert.match($(".mc-feedback").textContent, /^Nicht richtig\. Richtig ist: Microsoft/);
  $('[data-act="mc-next"]').click();
  $$(".mc-option").find((b) => b.textContent === "Profile auslagern").click();
  $('[data-act="mc-next"]').click();
  assert.match($("#mc").textContent, /2 von 3 richtig/);
  $('[data-act="mc-new"]').click();
  await waitFor(() => db.data.get("extras/l1")?.quiz?.[0]?.q === "Neue Frage?" && $(".mc-q")?.textContent === "Neue Frage?"); // Speichern mit Nachlesen (Prüfung 6) braucht unter Last etwas länger
  assert.equal(sample.calls.length, 2);
  assert.deepEqual(db.data.get("extras/l1").quiz.map((q) => q.q), ["Neue Frage?", "Neue Frage 2?", "Neue Frage 3?"]);
  assert.equal($(".mc-q").textContent, "Neue Frage?");
});
test("Multiple Choice: im Modus Entdecken und abgeschaltet ist der Bereich versteckt und Claude wird nicht gefragt", async () => {
  const s1 = fakeSample([JSON.stringify(QUIZ)]);
  const a = await boot({ db: seeded({ purpose: "explore", autoPlay: false, voice: "off" }), sample: s1 });
  await openL1(a.$, a.win);
  assert.equal(a.$("#mc").hidden, true);
  await openMc(a.$, a.win);
  assert.equal(s1.calls.length, 0);
  const s2 = fakeSample([JSON.stringify(QUIZ)]);
  const b = await boot({ db: seeded({ purpose: "learn", autoPlay: false, voice: "off", aidQuiz: false }), sample: s2 });
  await openL1(b.$, b.win);
  assert.equal(b.$("#mc").hidden, true);
  assert.equal(b.$("#tab-test").textContent, "Üben", "die anderen Lernhilfen bleiben");
});
test("Multiple Choice: wechselt der Modus, während Claude schreibt, wird nichts gespeichert und nichts gezeigt", async () => {
  let release; const db = seeded();
  const sample = async () => new Promise((r) => { release = () => r({ text: JSON.stringify(QUIZ) }); });
  const { $, win } = await boot({ db, sample });
  await openL1($, win);
  toggle($("#mc"), win); await tick(20);
  assert.match($("#mc").textContent, /Die KI schreibt die Fragen/);
  $('#purpose [data-purpose="explore"]').click(); await tick(20);
  release(); await tick(60);
  assert.equal(db.data.has("extras/l1"), false);
  assert.equal($(".mc-q"), null);
});
test("Multiple Choice: eine unbrauchbare Antwort gibt eine Meldung und einen Knopf für einen neuen Versuch", async () => {
  const sample = fakeSample(["Unsinn", JSON.stringify(QUIZ)]);
  const { $, win } = await boot({ db: seeded(), sample });
  await openL1($, win); await openMc($, win);
  assert.match($("#mc .msg").textContent, /nicht geklappt/);
  $('[data-act="mc-retry"]').click(); await tick(60);
  assert.equal($(".mc-q").textContent, "Was ist ein Host Pool?");
});
test("Multiple Choice lässt sich in den Einstellungen abschalten", async () => {
  const db = seeded();
  const { $, win } = await boot({ db, hash: "#profil" });
  assert.equal($("#set-aidQuiz").checked, true);
  $("#set-aidQuiz").checked = false;
  $("#set-aidQuiz").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  assert.equal(db.data.get("settings/main").aidQuiz, false);
});

// ---------- Multiple Choice: Befunde aus der Prüfung ----------
test("Multiple Choice: hat ein zweites Fenster die Fragen schon erzeugt, werden sie übernommen statt neu geschrieben", async () => {
  const db = seeded(), sample = fakeSample([JSON.stringify(QUIZ), JSON.stringify(FRESH)]);
  const a = await boot({ db, sample }), b = await boot({ db, sample });
  await openL1(a.$, a.win); await openL1(b.$, b.win);
  await openMc(a.$, a.win);
  await openMc(b.$, b.win);
  assert.equal(sample.calls.length, 1);
  assert.equal(b.$(".mc-q").textContent, "Was ist ein Host Pool?");
});
test("Multiple Choice: nach einem Moduswechsel während des Schreibens ist der Bereich zu und lässt sich im Modus Lernen neu öffnen", async () => {
  let release; let calls = 0;
  const sample = async () => { calls++; return calls === 1 ? new Promise((r) => { release = () => r({ text: JSON.stringify(QUIZ) }); }) : { text: JSON.stringify(QUIZ) }; };
  const { $, win } = await boot({ db: seeded(), sample });
  await openL1($, win);
  toggle($("#mc"), win); await tick(20);
  $('#purpose [data-purpose="explore"]').click(); await tick(20);
  release(); await tick(60);
  assert.equal($("#mc").open, false);
  $('#purpose [data-purpose="learn"]').click(); await tick(20);
  await openMc($, win);
  assert.equal($(".mc-q").textContent, "Was ist ein Host Pool?");
});
test("Multiple Choice: scheitert «Neue Fragen erzeugen», bleiben die bisherigen Fragen sichtbar und die Meldung steht dabei", async () => {
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions });
  const { $, $$, win } = await boot({ db, sample: fakeSample(["Unsinn"]) });
  await openL1($, win); await openMc($, win);
  $('[data-act="mc-new"]').click(); await tick(60);
  assert.match($("#mc .msg").textContent, /nicht geklappt/);
  assert.equal($(".mc-q").textContent, "Was ist ein Host Pool?");
  assert.equal(db.data.get("extras/l1").quiz.length, 3);
  assert.equal($$(".mc-option").length, 4);
});
test("Multiple Choice: «Nochmals» und fertig erzeugte Fragen setzen den Fokus auf die erste Antwort", async () => {
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions });
  const { $, win } = await boot({ db, sample: fakeSample([JSON.stringify(FRESH)]) });
  await openL1($, win); await openMc($, win);
  const finish = () => { while ($(".mc-option")) { $(".mc-option").click(); $('[data-act="mc-next"]').click(); } };
  finish(); $('[data-act="mc-again"]').focus(); $('[data-act="mc-again"]').click();
  assert.equal(win.document.activeElement, $(".mc-option"));
  finish(); $('[data-act="mc-new"]').focus(); $('[data-act="mc-new"]').click();
  assert.equal(win.document.activeElement, $("#mc .msg"), "während des Schreibens liegt der Fokus auf der Meldung");
  await tick(60);
  assert.equal($(".mc-q").textContent, "Neue Frage?");
  assert.equal(win.document.activeElement, $(".mc-option"));
});
test("Multiple Choice: eine Teil-Aktualisierung der Lektion unterbricht angefangene Fragen nicht", async () => {
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions });
  const { $, win } = await boot({ db });
  await openL1($, win); await openMc($, win);
  $(".mc-option").click(); $('[data-act="mc-next"]').click();
  assert.match($("#mc").textContent, /Frage 2 von 3/);
  await db.doc("lessons/l1").set({ ...db.data.get("lessons/l1"), issues: [{ title: "Neues Problem", text: "neu" }], checkedAt: "2026-11-29" }); await tick(80);
  assert.equal($("#mc").open, true);
  assert.match($("#mc").textContent, /Frage 2 von 3/);
  assert.match($("#lesson-msg").textContent, /sobald du die Lektion neu öffnest/);
});

// ---------- Multiple Choice: kleine Befunde ----------
test("Multiple Choice: ohne Claude und ohne gespeicherte Fragen fehlt der Bereich; mit gespeicherten gibt es ihn ohne «Neue Fragen erzeugen»", async () => {
  const a = await boot({ db: seeded(), sample: null });
  await openL1(a.$, a.win);
  assert.equal(a.$("#mc"), null);
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions });
  const b = await boot({ db, sample: null });
  await openL1(b.$, b.win); await openMc(b.$, b.win);
  assert.equal(b.$(".mc-q").textContent, "Was ist ein Host Pool?");
  assert.equal(b.$('[data-act="mc-new"]'), null);
});
test("Multiple Choice: abgeschaltet wird Claude auch beim Aufklappen nicht gefragt; ein Doppelklick löst nur einen Aufruf aus", async () => {
  const s1 = fakeSample([JSON.stringify(QUIZ)]);
  const a = await boot({ db: seeded({ purpose: "learn", autoPlay: false, voice: "off", aidQuiz: false }), sample: s1 });
  await openL1(a.$, a.win); await openMc(a.$, a.win);
  assert.equal(s1.calls.length, 0);
  const s2 = fakeSample([JSON.stringify(QUIZ), JSON.stringify(FRESH), JSON.stringify(FRESH)]);
  const b = await boot({ db: seeded(), sample: s2 });
  await openL1(b.$, b.win); await openMc(b.$, b.win);
  b.$('[data-act="mc-new"]').click(); b.$('[data-act="mc-new"]').click(); await tick(60);
  assert.equal(s2.calls.length, 2);
});
test("Multiple Choice: «Neue Fragen erzeugen» steht schon unter der ersten Frage", async () => {
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions });
  const { $, win } = await boot({ db, sample: fakeSample([JSON.stringify(FRESH)]) });
  await openL1($, win);
  await openMc($, win);
  assert.match($("#mc").textContent, /Frage 1 von 3/);
  $('[data-act="mc-new"]').click(); await tick(60);
  assert.equal($(".mc-q").textContent, "Neue Frage?");
});
test("Multiple Choice: scheitert das Speichern, fragt «Nochmals versuchen» Claude nicht ein zweites Mal", async () => {
  const db = seeded(), sample = fakeSample([JSON.stringify(QUIZ), JSON.stringify(FRESH)]);
  const { $, win } = await boot({ db, sample });
  await openL1($, win);
  const doc = db.doc.bind(db); let fail = true;
  db.doc = (path) => { const d = doc(path); if (path !== "extras/l1") return d; const set = d.set; return { ...d, async set(v) { if (fail) throw { code: "unavailable" }; return set(v); } }; };
  await openMc($, win);
  assert.ok($('[data-act="mc-retry"]'));
  fail = false;
  $('[data-act="mc-retry"]').click(); await tick(60);
  assert.equal(sample.calls.length, 1);
  assert.equal($(".mc-q").textContent, "Was ist ein Host Pool?");
  assert.equal(db.data.get("extras/l1").quiz.length, 3);
});
test("Multiple Choice: wird die Lektion gelöscht, während Claude schreibt, entsteht kein verwaister Eintrag", async () => {
  let release; const db = seeded();
  const sample = async () => new Promise((r) => { release = () => r({ text: JSON.stringify(QUIZ) }); });
  const { $, win } = await boot({ db, sample });
  await openL1($, win);
  toggle($("#mc"), win); await tick(20);
  await db.doc("lessons/l1").delete(); await tick(40);
  release(); await tick(60);
  assert.equal(db.data.has("extras/l1"), false);
});
test("Multiple Choice: sind die Fragen älter als die Lektion, steht ein Hinweis dabei; frisch erzeugte haben keinen", async () => {
  const db = seeded(); db.data.set("extras/l1", { quiz: QUIZ.questions, quizSig: "alt|x|y" });
  const { $, win } = await boot({ db, sample: fakeSample([JSON.stringify(FRESH)]) });
  await openL1($, win); await openMc($, win);
  assert.match($("#mc-stale").textContent, /Lektion wurde seither geändert/);
  assert.equal($("#mc-stale").hidden, false);
  $('[data-act="mc-new"]').click(); await tick(60);
  assert.equal($("#mc-stale").hidden, true);
  assert.ok(db.data.get("extras/l1").quizSig.length > 3);
  assert.notEqual(db.data.get("extras/l1").quizSig, "alt|x|y");
});
test("Schwierige Karten: die Liste zieht nach, sobald eine Karte beim Wiederholen schwierig wird", async () => {
  const db = seeded({ purpose: "learn", autoPlay: false, voice: "off" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Host Pool?" })]: { box: 0, due: NOW.toISOString(), misses: 1 } } });
  const a = await boot({ db });
  await openL1(a.$, a.win); a.win.location.hash = "#karten"; await tick(60);
  assert.equal(hardShown(a.$), false);
  const btn = (t) => [...a.win.document.querySelectorAll("button")].find((b) => b.textContent === t);
  btn("Nochmals").click(); await tick(20);
  assert.equal(hardShown(a.$), true); assert.equal(a.$("#tab-cards-hard").getAttribute("data-count"), "1");
});
test("Schwierige Karten: eine gewählter Reiter bleibt beim Bewerten gewählt", async () => {
  const db = seeded({ purpose: "learn", autoPlay: false, voice: "off" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Host Pool?" })]: { box: 0, due: NOW.toISOString(), misses: 3 } } });
  const a = await boot({ db });
  await openL1(a.$, a.win); a.win.location.hash = "#karten"; await tick(60);
  a.$("#tab-cards-hard").click();
  [...a.win.document.querySelectorAll("button")].find((b) => b.textContent === "Nochmals").click(); await tick(20);
  assert.equal(a.$("#tab-cards-hard").getAttribute("aria-selected"), "true", "der Reiter «Schwierig» bleibt gewählt");
});
