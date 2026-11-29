// Befunde der unabhängigen Prüfung der ganzen App (29.11.2026)
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-29T11:00:00Z");
async function boot({ db, sample = fakeSample([]), hash = "", caps = {} }) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const seeded = (settings = { autoPlay: false, voice: "off" }) => { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", settings); return db; };
const pick = (win, input, files) => { Object.defineProperty(input, "files", { value: files, configurable: true }); input.dispatchEvent(new win.Event("change", { bubbles: true })); };
const fileOf = (win, dump) => [new win.File([JSON.stringify(dump)], "s.json", { type: "application/json" })];
const Q = { q: "Frage?", options: ["A", "B", "C", "D"], correct: 0, why: "" };

// ---------- 1: Sicherung einlesen ----------
test("Sicherung einlesen: gibt es Lektionen schon, fragt die App zuerst; «Abbrechen» ändert nichts", async () => {
  const db = seeded(); db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "x" });
  const { $, win } = await boot({ db, hash: "#profil" });
  const dump = { app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1", title: "Alt" }, { ...sampleLesson(), id: "neu", title: "Neu" }], progress: [{ lessonId: "l1", seen: [], lastVisit: "" }] };
  pick(win, $("#backup-file"), fileOf(win, dump)); await tick(80);
  assert.match($("#backup-msg").textContent, /2 Lektionen/);
  assert.match($("#backup-msg").textContent, /1 davon gibt es schon/);
  assert.equal(db.data.has("lessons/neu"), false, "vor der Bestätigung wird nichts geschrieben");
  $('[data-act="import-no"]').click(); await tick(40);
  assert.equal(db.data.has("lessons/neu"), false);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1]);
  assert.equal($('[data-act="import-yes"]'), null);
  pick(win, $("#backup-file"), fileOf(win, dump)); await tick(80);
  $('[data-act="import-yes"]').click(); await tick(150);
  assert.equal(db.data.get("lessons/l1").title, "Alt");
  assert.ok(db.data.has("lessons/neu"));
});
test("Sicherung einlesen: ohne schon vorhandene Lektionen geht es ohne Rückfrage", async () => {
  const db = seeded();
  const { $, win } = await boot({ db, hash: "#profil" });
  pick(win, $("#backup-file"), fileOf(win, { app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "neu", title: "Neu" }] })); await tick(150);
  assert.ok(db.data.has("lessons/neu"));
});
test("importAll: vorhandene Notizen, eigene Karten und Auswahlfragen bleiben und werden um die aus der Datei ergänzt", async () => {
  const db = fakeDb(), s = createStore(db);
  await s.saveLesson({ ...sampleLesson(), id: "l1" });
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ question: "Neu?", answer: "ja" }], cards: [{ front: "Eigene", back: "Karte" }], quiz: [Q], quizSig: "s" });
  await s.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1" }],
    extras: [{ id: "l1", notes: [{ question: "Alt?", answer: "ja" }, { question: "Neu?", answer: "ja" }], cards: [{ front: "Aus Datei", back: "x" }], quiz: [{ ...Q, q: "Aus Datei?" }] }] });
  const x = await s.getExtras("l1");
  assert.deepEqual(x.notes.map((n) => n.question).sort(), ["Alt?", "Neu?"]);
  assert.deepEqual(x.cards.map((c) => c.front).sort(), ["Aus Datei", "Eigene"]);
  assert.deepEqual(x.quiz.map((q) => q.q), ["Frage?"], "die vorhandenen Fragen gelten");
});
test("Sicherung einlesen scheitert mittendrin: Bilder schon geschriebener Lektionen bleiben, nur verwaiste werden gelöscht", async () => {
  const { fakeAssets } = await import("./fakes.js");
  const db = fakeDb(), assets = fakeAssets(); db.data.set("settings/main", { autoPlay: false });
  const withImg = (id, img) => { const l = { ...sampleLesson(), id, title: id }; l.steps = [...l.steps, { title: "Bild", image: { assetId: img, alt: "Bild", spots: [] }, lines: [{ text: "Schau.", language: "de" }] }]; return l; };
  const doc = db.doc.bind(db);
  db.doc = (path) => { const d = doc(path); return path === "lessons/zwei" ? { ...d, async set() { throw { code: "unavailable" }; } } : d; };
  const { $, win } = await boot({ db, caps: { assets }, hash: "#profil" });
  const data = "AQID"; // drei Bytes
  pick(win, $("#backup-file"), fileOf(win, { app: "wandtafel-lernstudio", version: 2, lessons: [withImg("eins", "img1"), withImg("zwei", "img2")], images: [{ id: "img1", type: "image/png", data }, { id: "img2", type: "image/png", data }] })); await tick(200);
  assert.equal(assets.uploads.length, 2);
  const kept = db.data.get("lessons/eins").steps.at(-1).image.assetId;
  assert.equal(assets.deleted.includes(kept), false, "das Bild der geschriebenen Lektion bleibt");
  assert.equal(assets.deleted.length, 1);
});

const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
// ---------- 3: «Neu erzeugen» und währenddessen weggehen ----------
test("«Neu erzeugen»: wer währenddessen zur Landkarte wechselt, sieht beim Zurückkehren die neue Fassung", async () => {
  const db = seeded();
  const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
  let release; const sample = async () => new Promise((r) => { release = () => r({ text: JSON.stringify(fresh) }); });
  const { $, win } = await boot({ db, sample });
  await openL1($, win);
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick(20);
  win.location.hash = "#karte"; await tick(40);
  release(); await tick(80);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Neu gebaut");
  win.location.hash = "#lektion"; await tick(60);
  assert.match($("#steps button").textContent, /Neu gebaut/);
});
// ---------- 5: Prüfergebnis darf nicht verloren gehen ----------
test("pruneQueue lässt erledigte Prüfaufträge stehen: ihr Ergebnis übernimmt applyChecks, nicht der Besen", async () => {
  const db = fakeDb(), s = createStore(db);
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { issues: [] } });
  db.data.set("queue/q2", { id: "q2", type: "research", status: "done" });
  await s.pruneQueue();
  assert.equal(db.data.has("queue/q1"), true);
  assert.equal(db.data.has("queue/q2"), false);
});
// ---------- 6: Reiter springt nicht unter den Händen weg ----------
test("Schrittwechsel lässt den Reiter «Fragen und Notizen» stehen, solange dort getippt wird; sonst gilt wieder «Erklärung»", async () => {
  const { $, win } = await boot({ db: seeded() });
  await openL1($, win);
  $("#tab-ask").click();
  $("#ask-input").value = "Halb getippt"; $("#ask-input").focus();
  $('[data-act="next"]').click(); await tick(30);
  assert.equal($("#tab-ask").getAttribute("aria-selected"), "true");
  assert.equal($("#panel-ask").hidden, false);
  $("#ask-input").value = ""; $('[data-act="next"]').focus();
  $('[data-act="next"]').click(); await tick(30);
  assert.equal($("#tab-text").getAttribute("aria-selected"), "true");
});
test("Schrittwechsel lässt den Reiter «Üben» stehen, solange Auswahlfragen angefangen sind", async () => {
  const db = seeded({ autoPlay: false, voice: "off", purpose: "learn" });
  db.data.set("extras/l1", { quiz: [1, 2, 3].map((n) => ({ ...Q, q: `Frage ${n}?` })) });
  const { $, win } = await boot({ db });
  await openL1($, win);
  $("#tab-test").click(); $("#mc").open = true; $("#mc").dispatchEvent(new win.Event("toggle")); await tick(40);
  assert.ok($(".mc-q"));
  $('[data-act="next"]').click(); await tick(30);
  assert.equal($("#tab-test").getAttribute("aria-selected"), "true");
});
// ---------- 2: Einlesen endet nach dem Verlassen der Einstellungen ----------
test("Sicherung einlesen: wer währenddessen zur Landkarte wechselt, behält die Landkarte", async () => {
  const db = seeded();
  const doc = db.doc.bind(db); // das Schreiben der Lektion dauert: so endet das Einlesen sicher erst nach dem Wechsel
  db.doc = (path) => { const d = doc(path); return path === "lessons/neu" ? { ...d, async set(v) { await tick(80); return d.set(v); } } : d; };
  const { $, win } = await boot({ db, hash: "#profil" });
  pick(win, $("#backup-file"), fileOf(win, { app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "neu", title: "Neu" }] })); await tick(30);
  win.location.hash = "#karte"; await tick(250);
  assert.ok(db.data.has("lessons/neu"));
  assert.equal($("#backup-file"), null, "die Einstellungen liegen nicht über der Landkarte");
  assert.ok($("svg.map"));
});
