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
const NOW = new Date("2026-11-28T11:00:00Z");
async function boot({ caps = {}, hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const seeded = (extra = {}) => { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", ...extra }); return db; };
// Wartet auf die Lektion statt auf eine feste Pause (unter parallelem Lauf reichten 30 ms nicht immer: Prüfung 9).
const openL1 = async ($, win) => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]') && $("#panel-test")); await tick(30); };
const ANSWER = JSON.stringify({ answer: "Ein Host Pool ist eine Gruppe von Session Hosts." });
const ask = async ($) => { $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click(); await tick(30); };

// ---------- Notizen ----------
test("Antwort als Notiz speichern: steht unter «Meine Notizen» und in der Datenbank, mit Schritt", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db, sample: fakeSample([ANSWER]) } });
  await openL1($, win);
  assert.equal($("#notes").hidden, true);
  await ask($);
  $('[data-act="note-keep"]').click(); await tick(30);
  assert.equal($('[data-act="note-keep"]').textContent, "Notiz gespeichert");
  assert.equal($("#notes").hidden, false);
  assert.match($("#notes").textContent, /Schritt \d.*Was ist ein Host Pool\?.*Gruppe von Session Hosts/s);
  const saved = db.data.get("extras/l1");
  assert.equal(saved.notes.length, 1);
  assert.ok(Number.isInteger(saved.notes[0].step));
  assert.equal(saved.notes[0].at, NOW.toISOString());
});
test("Notizen sind beim nächsten Öffnen wieder da und lassen sich in zwei Klicks löschen", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 1, stepTitle: "Zweiter", question: "Wozu?", answer: "Darum.", at: NOW.toISOString() }], cards: [], hidden: [] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  assert.match($("#notes").textContent, /Wozu\?.*Darum\./s);
  const del = $('[data-act="note-delete"]');
  del.click(); await tick();
  assert.equal(del.textContent, "Wirklich löschen");
  assert.ok(db.data.has("extras/l1"));
  del.click(); await tick(30);
  assert.equal(db.data.has("extras/l1"), false);
  assert.equal($("#notes").hidden, true);
});
test("Notizen bleiben, wenn die Lektion durch eine neue Fassung ersetzt wird", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 0, question: "Wozu?", answer: "Darum.", at: NOW.toISOString() }] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  const next = sampleLesson(); next.steps[0].title = "Neu gefasst";
  await db.doc("lessons/l1").set({ ...next, id: "l1", status: "researched" }); await tick(40);
  assert.match($("#notes").textContent, /Wozu\?/);
  assert.ok(db.data.has("extras/l1"));
});
test("ohne Speicher bleibt die Notiz für die Sitzung", async () => {
  const { $, win } = await boot({ caps: { sample: fakeSample([JSON.stringify(sampleLesson()), ANSWER]) } });
  $("#new-topic").value = "AVD"; $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  await ask($);
  $('[data-act="note-keep"]').click(); await tick(30);
  assert.match($("#notes").textContent, /Was ist ein Host Pool\?/);
});
test("Der Spickzettel zeigt die Notizen", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 0, question: "Wozu?", answer: "Darum.", at: NOW.toISOString() }] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  $('[data-act="sheet"]').click(); await tick();
  assert.match($("#sheet .sheet-notes").textContent, /Wozu\?.*Darum\./s);
});

// ---------- Selbsttest ----------
test("Selbsttest: aufklappen zeigt die erste Frage aus den Karteikarten, ohne Aufruf von Claude", async () => {
  const sample = fakeSample([]);
  const { $, win } = await boot({ caps: { db: seeded(), sample } });
  await openL1($, win);
  const box = $("#selftest");
  assert.match(box.querySelector("summary").textContent, /Selbsttest: 1 Frage/);
  box.open = true; box.dispatchEvent(new win.Event("toggle")); await tick();
  assert.equal(box.querySelector(".selftest-q").textContent, "Host Pool?");
  assert.equal(box.querySelector('[data-act="selftest-known"]'), null);
  assert.equal(sample.calls.length, 0);
});
test("Selbsttest im Modus Lernen: «Gewusst» speichert den Kartenstand", async () => {
  const db = seeded();
  db.data.set("settings/main", { purpose: "learn", aidFeel: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  const box = $("#selftest");
  box.open = true; box.dispatchEvent(new win.Event("toggle")); await tick();
  box.querySelector('[data-act="selftest-show"]').click();
  box.querySelector('[data-act="selftest-known"]').click(); await tick(30);
  const key = cardKey({ front: "Host Pool?" });
  assert.equal(db.data.get("progress/l1").cards[key].box, 1);
  assert.match(box.textContent, /1 von 1 gewusst/);
});
test("Lektion ohne Karten hat keinen Selbsttest", async () => {
  const { $, win } = await boot({ caps: { db: seeded({ cards: [] }), sample: fakeSample([]) } });
  await openL1($, win);
  assert.equal($("#selftest"), null);
});

// ---------- Eigene Karten ----------
const toCards = async ($, win) => { await openL1($, win); win.location.hash = "#karten"; await tick(30); };
const addCard = async ($, win, f, b) => {
  const [fi, bi] = win.document.querySelectorAll(".card-new input");
  fi.value = f; bi.value = b;
  $(".card-new").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
};
test("eigene Karte schreiben: gespeichert, sofort in den Karteikarten, Bearbeiten bleibt offen", async () => {
  const db = seeded();
  const { $, $$, win } = await boot({ caps: { db } });
  await toCards($, win);
  assert.match($(".count").textContent, /Karte 1 von 1/);
  await addCard($, win, "Was ist RDP?", "Ein Protokoll.");
  assert.deepEqual(db.data.get("extras/l1").cards, [{ front: "Was ist RDP?", back: "Ein Protokoll." }]);
  assert.match($(".count").textContent, /Karte 1 von 2/);
  assert.equal($("#card-edit").open, true);
  assert.equal($$(".card-row").length, 2);
});
test("gleiche Vorderseite wird abgelehnt, nichts wird gespeichert", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  await toCards($, win);
  await addCard($, win, "host pool?", "anders");
  assert.match($("#card-edit .msg").textContent, /schon eine Karte mit dieser Vorderseite/);
  assert.equal(db.data.has("extras/l1"), false);
});
test("Karte der Lektion ändern: die Lektion bleibt, die eigene Fassung ersetzt sie in der Ansicht", async () => {
  const db = seeded();
  const { $, $$, win } = await boot({ caps: { db } });
  await toCards($, win);
  $('[data-act="card-edit"]').click();
  const [, b] = $$(".card-row textarea");
  b.value = "Session Hosts mit gleicher Aufgabe";
  $('[data-act="card-save"]').click(); await tick(40);
  assert.equal(db.data.get("lessons/l1").cards[0].back.text, "Gruppe von Session Hosts");
  assert.equal($$(".card-row").length, 1);
  assert.match($(".card-row").textContent, /Session Hosts mit gleicher Aufgabe.*eigene Karte/s);
});
test("Karte ausblenden und wieder zeigen", async () => {
  const db = seeded();
  const { $, $$, win } = await boot({ caps: { db } });
  await toCards($, win);
  $('[data-act="card-remove"]').click(); await tick(40);
  assert.equal($$(".card-row").length, 0);
  assert.match($(".empty").textContent, /noch keine Karteikarten/);
  $('[data-act="card-restore"]').click(); await tick(40);
  assert.equal($$(".card-row").length, 1);
  assert.equal(db.data.has("extras/l1"), false);
});
test("Modus Lernen: eine eigene Karte ist fällig und zählt auf der Wandtafel", async () => {
  const db = seeded();
  db.data.set("settings/main", { purpose: "learn" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Host Pool?" })]: { box: 3, due: "2026-12-20T00:00:00.000Z" } } });
  db.data.set("extras/l1", { lessonId: "l1", cards: [{ front: "Eigene?", back: "Ja." }] });
  const { $ } = await boot({ caps: { db } });
  assert.match($("#due").textContent, /1 Karte fällig/);
});

// ---------- Wochenrückblick ----------
test("Wandtafel zeigt den Rückblick auf die letzten 7 Tage", async () => {
  const db = seeded();
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-27T09:00:00.000Z" });
  const { $ } = await boot({ caps: { db } });
  const week = $("#week");
  assert.equal(week.tagName, "SECTION");
  assert.match(week.textContent, /Letzte 7 Tage/);
  assert.deepEqual([...week.querySelectorAll(".stat")].map((s) => s.textContent), ["1Lektion geöffnet", "0abgeschlossen"]);
  assert.doesNotMatch(week.textContent, /wiederholt/);
});
test("ohne Lektionen gibt es keinen Rückblick", async () => {
  const { $ } = await boot({ caps: { db: fakeDb() } });
  assert.equal($("#week"), null);
});
test("Lektion löschen entfernt auch Notizen und eigene Karten", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", cards: [{ front: "Eigene?", back: "Ja." }] });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(140);
  assert.equal(db.data.has("extras/l1"), false);
});

// ---------- Vollständige Sicherung ----------
test("Sicherung enthält Bilder, Notizen und Warteschlange; nach dem Einlesen in eine leere App ist alles wieder da", async () => {
  const { fakeAssets } = await import("./fakes.js");
  const mkLesson = () => { const l = { ...sampleLesson(), id: "l1" }; l.steps = [...l.steps, { title: "Bild", image: { assetId: "img1", alt: "Bild", width: 10, height: 10, spots: [] }, lines: [{ text: "Ein Bild.", reveal: [] }] }]; return l; };
  const db = fakeDb(); db.data.set("lessons/l1", mkLesson());
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 0, question: "Wozu?", answer: "Darum.", at: NOW.toISOString() }] });
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "Neu", status: "open", createdAt: NOW.toISOString() });
  const saved = [];
  const win1 = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win1.location.hash = "#profil";
  win1.fetch = async (url) => ({ ok: url === "/_blob/img1", blob: async () => new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])], { type: "image/png" }) });
  await startApp({ claude: { use: async (n) => ({ db, downloads: { save: async (f) => { saved.push(f); } } })[n] ?? null }, document: win1.document, now: () => NOW, wait: noWait });
  await tick();
  win1.document.querySelector('[data-act="backup-save"]').click(); await tick(60);
  assert.match(win1.document.querySelector("#backup-msg").textContent, /1 Lektion und 1 Bild übergeben/);
  const dump = JSON.parse(saved[0].data);
  assert.equal(dump.images.length, 1); assert.equal(dump.extras.length, 1); assert.equal(dump.queue.length, 1);

  const db2 = fakeDb(), assets = fakeAssets();
  const { $, win } = await boot({ caps: { db: db2, assets }, hash: "#profil" });
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [new win.File([saved[0].data], "s.json", { type: "application/json" })], configurable: true });
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(80);
  assert.match($("#backup-msg").textContent, /1 Lektion eingelesen.*1 Bild wiederhergestellt.*1 Auftrag aus der Sicherung wartet in der Warteschlange auf deine Freigabe/s);
  assert.equal(assets.uploads.length, 1);
  assert.equal(db2.data.get("lessons/l1").steps.at(-1).image.assetId, assets.uploads[0].id);
  assert.equal(db2.data.get("extras/l1").notes[0].question, "Wozu?");
  assert.equal(db2.data.get("queue/q1").status, "error"); // wartet auf Freigabe (Sicherheit, Prüfung 5)
});
test("Sicherung: ein Bild, das sich nicht lesen lässt, wird gemeldet statt verschwiegen", async () => {
  const l = { ...sampleLesson(), id: "l1" }; l.steps = [...l.steps, { title: "Bild", image: { assetId: "img1", alt: "Bild", width: 10, height: 10, spots: [] }, lines: [{ text: "Ein Bild.", reveal: [] }] }];
  const db = fakeDb(); db.data.set("lessons/l1", l);
  const { $ } = await boot({ caps: { db, downloads: { save: async () => {} } }, hash: "#profil" });
  $('[data-act="backup-save"]').click(); await tick(60);
  assert.match($("#backup-msg").textContent, /1 Bild liess sich nicht lesen und fehlt in der Datei/);
});
test("eine fremde Datei lädt keine Bilder hoch", async () => {
  const { fakeAssets } = await import("./fakes.js");
  const assets = fakeAssets();
  const { $, win } = await boot({ caps: { db: fakeDb(), assets }, hash: "#profil" });
  const data = JSON.stringify({ app: "etwas-anderes", lessons: [{ id: "a", steps: [{ image: { assetId: "x" } }] }], images: [{ id: "x", type: "image/png", data: "AAAA" }] });
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [new win.File([data], "s.json", { type: "application/json" })], configurable: true });
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.equal(assets.uploads.length, 0);
  assert.match($("#backup-msg").textContent, /keine Sicherung dieser App/);
});
test("Karte mit neuer Vorderseite behält ihren Wiederholungsstand", async () => {
  const db = seeded();
  const oldKey = cardKey({ front: "Host Pool?" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [oldKey]: { box: 3, due: "2026-12-20T00:00:00.000Z" } } });
  const { $, $$, win } = await boot({ caps: { db } });
  await toCards($, win);
  $('[data-act="card-edit"]').click();
  const [f] = $$(".card-row textarea");
  f.value = "Was ist ein Host Pool?";
  $('[data-act="card-save"]').click(); await tick(60);
  const cards = db.data.get("progress/l1").cards;
  assert.equal(cards[cardKey({ front: "Was ist ein Host Pool?" })].box, 3);
  assert.equal(cards[oldKey], undefined);
  assert.equal($$(".card-row").length, 1);
});

// ---------- Suche im Inhalt ----------
test("Suche findet Text in den Schritten und in Notizen; ein Klick öffnet die Lektion beim Schritt", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 2, question: "Wozu Kerberos?", answer: "Für die Anmeldung.", at: NOW.toISOString() }] });
  const { $, $$, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  const search = $("#map-search");
  search.value = "kerberos"; search.dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $(".search-hit")); // die Inhaltssuche wartet beim Tippen kurz (C-14)
  assert.match($("#search-box").textContent, /Im Inhalt gefunden.*Notiz.*Wozu Kerberos\?/s);
  assert.equal($("#map-search-msg").textContent, "1 Treffer im Inhalt");
  $(".search-hit").click(); await tick(40);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".count").textContent, /Schritt 3 \//);
  win.location.hash = "#karte"; await tick(30);
  const s2 = $("#map-search");
  s2.value = "gibtesnirgends"; s2.dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $("#map-search-msg").textContent === "Kein Treffer");
  assert.equal($$(".search-hit").length, 0);
});
test("Selbsttest liest den Kartenstand beim Aufklappen frisch: die am wenigsten gefestigte Karte kommt zuerst", async () => {
  const two = { ...sampleLesson(), id: "l1" };
  two.cards = [{ front: { text: "Erste?", language: "de" }, back: { text: "1", language: "de" } }, { front: { text: "Zweite?", language: "de" }, back: { text: "2", language: "de" } }];
  const db = fakeDb(); db.data.set("lessons/l1", two); db.data.set("settings/main", { purpose: "learn", aidFeel: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  // nach dem Laden der Wandtafel von anderswo bewertet: «Erste?» ist gefestigt (der Zwischenspeicher darf das nicht verdecken)
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [cardKey({ front: "Erste?" })]: { box: 4, due: "2026-12-30T00:00:00.000Z" } } });
  const box = $("#selftest");
  box.open = true; box.dispatchEvent(new win.Event("toggle")); await tick(40);
  assert.equal(box.querySelector(".selftest-q").textContent, "Zweite?");
});
test("nach dem Löschen einer Notiz bleibt der Fokus in «Meine Notizen»", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 0, question: "A?", answer: "a", at: NOW.toISOString() }, { id: "n2", step: 0, question: "B?", answer: "b", at: NOW.toISOString() }] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  const del = $('[data-act="note-delete"]');
  del.click(); del.click(); await tick(40);
  assert.ok($("#notes").contains(win.document.activeElement), "Fokus: " + win.document.activeElement?.tagName);
});
test("Suche: Treffer nur im Inhalt werden angesagt, Enter öffnet den ersten, und ein Neuzeichnen der Karte lässt den Fokus auf dem Treffer", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 2, question: "Wozu Kerberos?", answer: "Für die Anmeldung.", at: NOW.toISOString() }] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  const search = $("#map-search");
  search.value = "kerberos"; search.dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $(".search-hit")); // die Inhaltssuche wartet beim Tippen kurz (C-14)
  assert.equal($("#map-search-msg").textContent, "1 Treffer im Inhalt");
  const hit = $(".search-hit"); hit.focus();
  await db.doc("lessons/l9").set({ ...sampleLesson(), id: "l9", title: "Neu dazu" }); await tick(60);
  assert.equal(win.document.activeElement, hit, "der Treffer wurde nicht ersetzt");
  search.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(40);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".count").textContent, /Schritt 3 \//);
});
test("nach dem Löschen der letzten Notiz liegt der Fokus auf dem Fragefeld", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 0, question: "A?", answer: "a", at: NOW.toISOString() }] });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  const del = $('[data-act="note-delete"]');
  del.click(); del.click(); await tick(40);
  assert.equal(win.document.activeElement, $("#ask-input"));
});

// ---------- Reiter unter der Tafel ----------
const withExtras = () => { const l = { ...sampleLesson(), id: "l1" };
  l.steps[0].commands = [{ shell: "PowerShell", code: "Get-Service frxsvc", note: "prüft den Dienst" }];
  l.steps[1].demo = { type: "toggle", prompt: "Was passiert?", switches: [{ id: "s", label: "Schalter", on: false }], outcomes: [{ when: { s: true }, text: "Folge", highlight: [] }], fallback: "Normal" };
  const db = fakeDb(); db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, voice: "off" }); return db; };
test("Reiter: «Erklärung» ist gewählt; Befehle und Ausprobieren sind nur wählbar, wenn der Schritt sie hat", async () => {
  const { $, win } = await boot({ caps: { db: withExtras(), sample: fakeSample([]) } });
  await openL1($, win);
  assert.equal($("#tab-text").getAttribute("aria-selected"), "true");
  assert.equal($("#panel-text").hidden, false); assert.equal($("#panel-commands").hidden, true);
  assert.equal($("#tab-commands").disabled, false); assert.ok($("#tab-commands").classList.contains("has"));
  assert.equal($("#tab-demo").disabled, true);
  $("#tab-commands").click();
  assert.equal($("#panel-commands").hidden, false);
  assert.match($("#panel-commands").textContent, /Get-Service frxsvc/);
});
test("Reiter: beim nächsten Schritt springt die Ansicht zurück auf «Erklärung»", async () => {
  const { $, win } = await boot({ caps: { db: withExtras(), sample: fakeSample([]) } });
  await openL1($, win);
  $("#tab-commands").click();
  $('[data-act="next"]').click(); await tick(30);
  assert.equal($("#tab-text").getAttribute("aria-selected"), "true");
  assert.equal($("#panel-text").hidden, false);
  assert.equal($("#tab-commands").disabled, true, "Schritt 2 hat keine Befehle");
  assert.equal($("#tab-demo").disabled, false);
});
test("Reiter: eine Antwort öffnet «Fragen und Notizen»; eine gespeicherte Notiz setzt dort den Punkt", async () => {
  const { $, win } = await boot({ caps: { db: withExtras(), sample: fakeSample([ANSWER]) } });
  await openL1($, win);
  assert.equal($("#tab-ask").classList.contains("has"), false);
  await ask($);
  assert.equal($("#tab-ask").getAttribute("aria-selected"), "true");
  assert.equal($("#panel-ask").hidden, false);
  $('[data-act="note-keep"]').click(); await tick(30);
  assert.ok($("#tab-ask").classList.contains("has"));
});
test("Reiter: «Selbsttest» zeigt den Test gleich an; ohne Karten ist der Reiter gesperrt", async () => {
  const a = await boot({ caps: { db: withExtras(), sample: fakeSample([]) } });
  await openL1(a.$, a.win);
  a.$("#tab-test").click();
  assert.equal(a.$("#selftest").open, true);
  const b = await boot({ caps: { db: seeded({ cards: [] }), sample: fakeSample([]) } });
  await openL1(b.$, b.win);
  assert.equal(b.$("#tab-test").disabled, true);
});
test("Reiter: die Auswahl zu einem angeklickten Begriff steht ausserhalb der Reiter und ist immer sichtbar", async () => {
  const { $, win } = await boot({ caps: { db: withExtras(), sample: fakeSample([]) } });
  await openL1($, win);
  assert.equal($(".tabpanel #more-box, .tabpanel .morebox"), null);
  assert.ok([...win.document.querySelectorAll(".tabpanel")].every((p) => !p.contains($('[data-act="explain"]') ?? win.document.body)));
});
