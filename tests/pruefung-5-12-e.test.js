// Prüfung vom 5.12.2026 (Nachmittag), Abschnitt «Klein»: je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as rawApp } from "../src/app.js";
import { createUndoDelete } from "../src/undo-delete.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait, fakeTimer, fakeSynth, FakeUtterance } from "./fakes.js";
import { createVoice } from "../src/voice.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-05T10:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, db = fakeDb(), caps = {}, hash = "", now = () => NOW, undoMs = 25, extra = {}, prepare = null } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  if (hash) win.location.hash = hash;
  prepare?.(win);
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now, wait: noWait, shrink: async (f) => f, undoMs, ...extra });
  const doc = win.document, $ = (s) => doc.querySelector(s);
  return { win, doc, db, $ };
}
const openL1 = async ($, win, id = "l1") => { await waitFor(() => $(`svg.map [data-id="${id}"]`)); $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10); };
const lostFocus = (doc) => { const a = doc.activeElement; return !a || a === doc.body || !a.isConnected || !!a.closest("[hidden]"); };

// ---------- 1: undo.cancel()/cancelAll() während das Löschen läuft ----------
const mini = () => {
  const win = makeDom('<!DOCTYPE html><body><main id="v" tabindex="-1"></main><div id="bands"></div></body>');
  const doc = win.document, timer = fakeTimer(), removed = [];
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids); return e; };
  let release; const gate = new Promise((r) => { release = r; });
  const u = createUndoDelete({ h, bands: doc.getElementById("bands"), removeLesson: async (id) => { removed.push(id); await gate; }, ms: 10000, timers: timer });
  return { u, timer, removed, release };
};
test("1: cancel() meldet nicht «bleibt», wenn das Löschen schon läuft", async () => {
  const { u, timer, removed, release } = mini();
  u.start("l1", "A");
  timer.advance(10000);
  assert.deepEqual(removed, ["l1"], "das Löschen läuft");
  assert.equal(u.cancel("l1"), false, "zu spät: die Lektion bleibt nicht");
  assert.equal(u.has("l1"), true, "gilt weiter als gelöscht");
  release(); await tick();
  assert.equal(u.has("l1"), false);
});
test("1: cancelAll() lässt laufende Löschungen weiterlaufen und holt nur die vorgemerkten zurück", async () => {
  const { u, timer, release } = mini();
  u.start("l1", "A"); timer.advance(10000); u.start("l2", "B");
  u.cancelAll();
  assert.equal(u.has("l1"), true, "l1 wird gerade gelöscht");
  assert.equal(u.has("l2"), false, "l2 bleibt");
  release(); await tick();
});

// ---------- 2: Fünf-Minuten-Runde zählt Aufgaben, nicht Handlungen ----------
test("2: eine Karte mit «Nochmals» und danach «Gewusst» zählt als eine erledigte Aufgabe", async () => {
  const { showRound } = await import("../src/round.js");
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'); const doc = win.document, $ = (s) => doc.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const card = (k) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + k, card: { front: { text: "F" + k }, back: { text: "B" + k } } });
  const trouble = { kind: "trouble", lesson: { ...sampleLesson(), id: "l1" }, pitfall: { symptom: "S", cause: "C", fix: "F" } };
  showRound({ h, view: doc.getElementById("v"), store: { rateCard: async () => {} }, now: () => NOW, doc }, [card(1), card(2), trouble], { onExit() {} });
  $('[data-act="round-start"]').click();
  $('[data-act="round-flip"]').click(); $('[data-act="round-again"]').click();
  await waitFor(() => /Karte 2 von/.test($("#round .meta").textContent));
  $('[data-act="round-skip"]').click();
  await waitFor(() => $('[data-act="round-flip"]') && /F1/.test($("#round .round-stage").textContent));
  $('[data-act="round-flip"]').click(); $('[data-act="round-known"]').click();
  await waitFor(() => /Fehlersuche/.test($("#round .meta").textContent));
  $('[data-act="round-end"]').click();
  assert.match($("#round .round-stage").textContent, /1 von 3 erledigt/);
});

// ---------- 3: Frist bei ausbleibendem Satzende ----------
test("3: bleibt bei einem langen Satz (300 Zeichen) das Satzende aus, geht es nach rund 1,5-facher Dauer weiter, nicht erst nach 70 s", async () => {
  const synth = fakeSynth(); synth.auto = false; const timer = fakeTimer();
  const v = createVoice({ Utterance: FakeUtterance, synth, mode: "system", wait: noWait, timer });
  v.speak([{ text: "a".repeat(300), language: "de" }, { text: "Zwei.", language: "de" }], { onLine() {} });
  await waitFor(() => synth.spoken.length === 1);
  timer.advance(25000); await tick(5);
  assert.equal(synth.spoken.length, 1, "die erwartete Dauer (rund 19 s) ist noch nicht grosszügig überschritten");
  timer.advance(10000); // 35 s
  await waitFor(() => synth.spoken.length === 2);
});

// ---------- 4: Mikrofon bei «Tafel erklären» hält die Wiedergabe an ----------
const boardLesson = () => ({ ...sampleLesson(), id: "l1", steps: [{ ...sampleLesson().steps[0], scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] } }, ...sampleLesson().steps.slice(1)] });
test("4: «Mikrofon» bei «Tafel erklären» hält die laufende Wiedergabe an", async () => {
  const { fakeDictation } = await import("./fakes.js");
  const dictation = fakeDictation(); let hold = false;
  const { $, win } = await boot({ lessons: { l1: boardLesson() }, settings: { purpose: "learn" }, caps: { dictation }, extra: { wait: () => (hold ? new Promise(() => {}) : Promise.resolve()) } });
  await openL1($, win);
  hold = true;
  $('[data-act="play"]').click();
  await waitFor(() => $('[data-act="play"]').textContent === "Pause");
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $('[data-act="explain-board-mic"]'));
  $('[data-act="explain-board-mic"]').click();
  assert.equal(dictation.started, 1);
  await waitFor(() => $('[data-act="play"]').textContent === "Wiedergabe");
});

// ---------- 5: «Vorlesen» einer Karte verstummt beim Bewerten und Blättern ----------
import { renderReview, renderCards } from "../src/cards.js";
const cardList = () => [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }];
const byText = (el, t) => [...el.querySelectorAll("button")].find((b) => b.textContent === t);
test("5: «Vorlesen» in der Wiederholung verstummt nach «Gewusst» und beim Umdrehen", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="x"></div></body>'); const el = win.document.getElementById("x");
  let hushed = 0;
  renderReview(el, cardList(), { due: [0, 1], speak: () => {}, hush: () => { hushed++; } });
  byText(el, "Vorlesen").click();
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(hushed, 1, "Umdrehen beendet das Vorlesen");
  byText(el, "Vorlesen").click();
  el.querySelector('[data-act="review-known"]').click();
  assert.equal(hushed, 2, "Bewerten beendet das Vorlesen");
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(hushed, 2, "ohne Vorlesen nichts zu beenden");
});
test("5: «Vorlesen» bei den Karteikarten verstummt beim Blättern", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="x"></div></body>'); const el = win.document.getElementById("x");
  let hushed = 0;
  renderCards(el, cardList(), { speak: () => {}, hush: () => { hushed++; } });
  byText(el, "Vorlesen").click(); byText(el, "Weiter").click();
  assert.equal(hushed, 1);
  byText(el, "Vorlesen").click(); el.querySelector("button.card").click();
  assert.equal(hushed, 2);
});
test("5: Karteikarten-Ansicht und gemischte Wiederholung geben «hush» mit (Stimme anhalten)", () => {
  for (const f of ["cards-view.js", "mixed-view.js"]) assert.match(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /hush: \(\) => voice\.stop\(\)/, f);
});

// ---------- 6: Öffnen einer nicht mehr vorhandenen Lektion stoppt die laufende ----------
const withSynth = (synth) => (win) => { win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; };
test("6: wer eine inzwischen gelöschte Lektion öffnet, hält die laufende Wiedergabe an", async () => {
  const db = fakeDb(); const synth = fakeSynth(); synth.auto = false;
  const { $, win } = await boot({ db, settings: { voice: "system" }, prepare: withSynth(synth), lessons: { l1: { ...sampleLesson(), id: "l1" }, l2: { ...sampleLesson(), id: "l2", title: "Zweite Lektion" } } });
  await openL1($, win);
  $('[data-act="play"]').click();
  await waitFor(() => synth.spoken.length > 0);
  const c0 = synth.cancelled;
  win.document.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
  await waitFor(() => $("#quick-open") && !$("#quick-open").hidden);
  const input = $("#quick-input"); input.value = "Zweite"; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  db.data.delete("lessons/l2");
  input.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await waitFor(() => synth.cancelled > c0, { timeout: 500 });
});
