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

// ---------- 7: Fokus geht nicht verloren ----------
test("7a: «Nochmals versuchen» in der Warteschlange: der Knopf verschwindet, der Fokus nicht", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "error", error: "Netz", createdAt: "2026-12-05T09:00:00Z" });
  const { $, doc } = await boot({ db });
  await waitFor(() => $('[data-act="queue-retry"]'));
  $('[data-act="queue-retry"]').focus(); $('[data-act="queue-retry"]').click();
  await waitFor(() => db.data.get("queue/q1").status === "open" && !$('[data-act="queue-retry"]'));
  await tick();
  assert.ok(!lostFocus(doc), `Fokus auf ${doc.activeElement?.outerHTML?.slice(0, 80)}`);
});
test("7a: «Entfernen» in der Warteschlange: der Fokus geht zum nächsten Eintrag oder zur Überschrift", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "error", error: "Netz", createdAt: "2026-12-05T09:00:00Z" });
  db.data.set("queue/q2", { id: "q2", type: "research", topic: "FSLogix", status: "error", error: "Netz", createdAt: "2026-12-05T09:01:00Z" });
  const { $, doc } = await boot({ db });
  await waitFor(() => doc.querySelectorAll('[data-act="queue-remove"]').length === 2);
  $('[data-act="queue-remove"]').focus(); $('[data-act="queue-remove"]').click();
  await waitFor(() => doc.querySelectorAll('[data-act="queue-remove"]').length === 1);
  assert.equal(doc.activeElement, $('[data-act="queue-remove"]'), "zum gleichen Knopf des nächsten Eintrags");
  $('[data-act="queue-remove"]').click();
  await waitFor(() => !$('[data-act="queue-remove"]'));
  await tick();
  assert.ok(!lostFocus(doc), `Fokus auf ${doc.activeElement?.outerHTML?.slice(0, 80)}`);
});
test("7b: «Auswahl aufheben» lässt den Fokus nicht ins Nichts fallen", async () => {
  const { createBulkDelete } = await import("../src/bulk-delete.js");
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids); return n; };
  const back = doc.createElement("button"); doc.body.appendChild(back);
  const bulk = createBulkDelete({ h, box, remove: async () => {}, returnFocus: back });
  bulk.toggle("a");
  box.querySelector('[data-act="pick-clear"]').focus(); box.querySelector('[data-act="pick-clear"]').click();
  assert.equal(doc.activeElement, back);
});
test("7c: Doppelklick auf «Neue Lektion» im kompakten Kopf lässt die Eingabe offen (kein Fokus in einem verborgenen Feld)", async () => {
  const { $, win, doc } = await boot();
  await waitFor(() => $('[data-act="new-lesson"]'));
  const btn = $('[data-act="new-lesson"]');
  btn.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 1 }));
  btn.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 2 }));
  assert.equal($("#new-form").hidden, false);
  assert.equal(doc.activeElement, $("#new-topic"));
});
test("7c: der Auslöser schliesst die Eingabe, während der Fokus darin steht: er geht zum Suchfeld", async () => {
  const { $, doc } = await boot();
  await waitFor(() => $('[data-act="new-lesson"]'));
  $('[data-act="new-lesson"]').click(); assert.equal(doc.activeElement, $("#new-topic"));
  $('[data-act="new-lesson"]').click(); // Klick ohne Fokuswechsel (Safari)
  assert.equal($("#new-form").hidden, true);
  assert.equal(doc.activeElement, $("#map-search"), "der Knopf ist verborgen; der Fokus geht zum Suchfeld");
});
test("7d: verschwindet «Jetzt abarbeiten» im kompakten Kopf, landet der Fokus nicht im verborgenen Themenfeld", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-12-05T09:00:00.000Z" });
  const { $, doc } = await boot({ db });
  await waitFor(() => $('[data-act="run-queue"]') && !$('[data-act="run-queue"]').hidden);
  assert.equal($("#new-form").hidden, true, "kompakter Kopf, Eingabe zu");
  $('[data-act="run-queue"]').focus();
  await db.doc("queue/q1").set({ ...db.data.get("queue/q1"), status: "done" });
  await waitFor(() => $('[data-act="run-queue"]').hidden);
  assert.ok(!lostFocus(doc), `Fokus auf ${doc.activeElement?.outerHTML?.slice(0, 80)}`);
});

// ---------- 8: letzte Lektion mit Entf gelöscht, dann Strg+Z ----------
test("8: nach dem Löschen der letzten Lektion (Fokus im leeren Themenfeld) holt Strg+Z sie zurück", async () => {
  const { $, win, doc } = await boot({ undoMs: 60000 });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').focus();
  $('svg.map [data-id="l1"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
  await waitFor(() => !$('svg.map [data-id="l1"]') && doc.activeElement === $("#new-topic"));
  const ev = new win.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });
  $("#new-topic").dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, "die Taste gilt dem Rückgängig");
  await waitFor(() => $('svg.map [data-id="l1"]'));
});
test("8: hat man im Feld schon getippt, gehört Strg+Z dem Feld", async () => {
  const { $, win, doc } = await boot({ undoMs: 60000 });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').focus();
  $('svg.map [data-id="l1"]').dispatchEvent(new win.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
  await waitFor(() => doc.activeElement === $("#new-topic"));
  const t = $("#new-topic"); t.value = "x"; t.dispatchEvent(new win.Event("input", { bubbles: true })); t.value = ""; t.dispatchEvent(new win.Event("input", { bubbles: true }));
  const ev = new win.KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });
  t.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, false);
});

// ---------- 9: Tafelbild mit vielen verschachtelten Rahmen ----------
import { layoutScene, renderScene, BOARD, estWidth } from "../src/scene.js";
import { makeSvg } from "./dom.js";
const nested = (n, inner) => ({ elements: [...Array.from({ length: n }, (_, k) => ({ type: "group", id: "g" + k, col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "Rahmen Nummer " + k })), inner] });
test("9: 3 bis 5 gleich grosse verschachtelte Rahmen lassen Kästen und Symbolen eine Mindesthöhe", () => {
  for (const n of [3, 4, 5]) {
    const box = layoutScene(nested(n, { type: "box", id: "x", col: 0, row: 0, label: "Kasten" })).boxes.find((b) => b.id === "x");
    assert.ok(box.h >= 30, `${n} Rahmen: Kasten ${box.h} px`);
    const ico = layoutScene(nested(n, { type: "icon", id: "x", col: 0, row: 0, icon: "server", label: "Server" })).boxes.find((b) => b.id === "x");
    assert.ok(ico.h >= 50, `${n} Rahmen: Symbol ${ico.h} px`);
  }
});
test("9: ein Symbol wird nie gespiegelt (keine negative Skalierung)", () => {
  for (const n of [3, 4, 5]) {
    const svg = makeSvg(makeDom());
    renderScene(svg, nested(n, { type: "icon", id: "x", col: 0, row: 0, icon: "server", label: "Server" }));
    const t = svg.querySelector('[data-el="x"] .icon')?.getAttribute("transform") ?? "";
    const k = Number(/scale\(([-\d.e]+)\)/.exec(t)?.[1]);
    assert.ok(k > 0, `${n} Rahmen: ${t}`);
  }
});
test("9: eine Rahmenbeschriftung steht nie ausserhalb der Tafel", () => {
  const els = [{ type: "group", id: "g0", col: 4, row: 1, colSpan: 1, rowSpan: 1, label: "Rahmen mit Titel 0" }, { type: "group", id: "g1", col: 4, row: 1, colSpan: 2, rowSpan: 1, label: "Rahmen mit Titel 1" },
    { type: "group", id: "g2", col: 5, row: 1, colSpan: 1, rowSpan: 2, label: "Rahmen mit Titel 2" }, { type: "group", id: "g3", col: 5, row: 2, colSpan: 1, rowSpan: 2, label: "Rahmen mit Titel 3" },
    { type: "group", id: "g4", col: 1, row: 1, colSpan: 4, rowSpan: 1, label: "Rahmen mit Titel 4" }, { type: "box", id: "b0", col: 5, row: 3, label: "Kasten 0" }];
  for (const b of layoutScene({ elements: els }).boxes.filter((x) => x.type === "group" && x.title.text)) {
    assert.ok(b.title.x >= 0 && b.title.x + estWidth(b.title.text) * 20 / 24 * 0.8 <= BOARD.w, `${b.id}: x ${b.title.x}, «${b.title.text}»`);
    assert.ok(b.title.x + 4 <= b.x + b.w, `${b.id}: im eigenen Rahmen`);
  }
  const svg = makeSvg(makeDom()); renderScene(svg, { elements: els });
  const g2 = svg.querySelector('[data-el="g2"]');
  assert.equal(g2.querySelector("title")?.textContent, "Rahmen mit Titel 2", "ohne Platz: der Name steht im Tooltip");
});

// ---------- 10: englische Reste ----------
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup, createTranslator } from "../src/i18n.js";
const pats = EN_PATTERNS.map(([re, to, inner]) => [new RegExp(re, "u"), to, inner]);
test("10: «– aus Website» im Namen eines Punkts der Wandtafel ist übersetzt", () => {
  for (const [de, en] of [["AVD – aus Website – Schnellversion", "AVD – from website – quick version"], ["AVD – aus Website – recherchiert", "AVD – from website – researched"],
    ["AVD – aus Website – recherchiert – 2 von 5 Schritten gesehen", "AVD – from website – researched – 2 of 5 steps seen"], ["AVD – aus Website – Schnellversion – 1 von 5 Schritten gesehen", "AVD – from website – quick version – 1 of 5 steps seen"]])
    assert.equal(lookup(EN, pats, de), en);
});
test("10: der Rückgängig-Hinweis zeigt auf Englisch “” statt «» (der Titel bleibt unübersetzt)", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="bands"></div></body>'); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids); return e; };
  const u = createUndoDelete({ h, bands: doc.getElementById("bands"), removeLesson: async () => {}, timers: fakeTimer() });
  u.start("l1", "Gelöscht");
  const band = doc.querySelector(".undo-band");
  assert.match(band.textContent, /^«Gelöscht» gelöscht\. Rückgängig$/);
  createTranslator(doc.body, EN, pats).enable();
  await tick();
  assert.match(band.textContent, /^“Gelöscht” deleted\. Undo$/, band.textContent);
});
test("10: «Was wäre, wenn «X» ausfällt?» ist auf Englisch übersetzt, der Name bleibt", () => {
  const src = readFileSync(new URL("../src/what-if.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /translate: "no", text: `Was wäre, wenn/);
  for (const [de, en] of [["Was wäre, wenn", "What if"], ["«", "“"], ["» ausfällt?", "” fails?"]]) assert.equal(lookup(EN, pats, de), en);
});

// ---------- 11: Element-id mit Anführungszeichen ----------
import { whatIfNote } from "../src/what-if.js";
test("11: «Was wäre, wenn»: ein Kasten mit \" in der id lässt sich antippen, ohne dass etwas wirft", () => {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const elements = [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: 'b"x', col: 1, row: 0, label: "B" }, { type: "box", id: "c", col: 2, row: 0, label: "C" }];
  const svg = makeSvg(win); renderScene(svg, { elements });
  const ctx = { h, doc, sample: async () => ({ text: "{}" }), languageOf: () => "de", clearMode: () => false, messageOf: () => "x", onLesson: () => true, state: {} };
  const note = whatIfNote(ctx, { cur: { id: "l1" }, lesson: { ...sampleLesson(), id: "l1" }, stepIndex: 0, elements, id: "a", label: "A", svg, close: () => {} });
  doc.body.appendChild(note);
  const node = [...note.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === 'b"x');
  node.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const again = [...note.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === 'b"x');
  assert.equal(again.getAttribute("aria-pressed"), "true");
  assert.equal(doc.activeElement, again, "der Fokus bleibt auf dem Kasten");
});
test("11: «Rückgängig» sucht die Lektion ohne zusammengesetzten Selektor (id mit \" wirft nicht)", () => {
  const src = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /data-id="\$\{id\}"/);
});

// ---------- 12: gesperrt über aria-disabled, damit der geklickte Knopf den Fokus behält ----------
test("12: «Neue Tipps» bleibt fokussierbar, solange gesucht wird; ein zweiter Klick fragt nicht nochmals", async () => {
  let release, calls = 0;
  const sample = async () => { calls++; await new Promise((r) => { release = r; }); return { text: JSON.stringify({ tips: [{ topic: "Intune", why: "Geräte" }] }) }; };
  const { $, doc } = await boot({ caps: { sample } });
  await waitFor(() => $('[data-act="more-tips"]') && !$('[data-act="more-tips"]').hidden);
  const b = $('[data-act="more-tips"]'); b.focus(); b.click();
  await waitFor(() => release);
  assert.equal(b.disabled, false); assert.equal(b.getAttribute("aria-disabled"), "true");
  assert.equal(doc.activeElement, b);
  b.click(); assert.equal(calls, 1);
  release();
  await waitFor(() => b.getAttribute("aria-disabled") === "false");
});
test("12: «Sicherung herunterladen» und «Ohne Sicherung fortfahren» sperren über aria-disabled", async () => {
  const { createBulkDelete } = await import("../src/bulk-delete.js");
  const doc = makeDom().document; const box = doc.createElement("div"); doc.body.appendChild(box);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null)); return n; };
  let done; const bulk = createBulkDelete({ h, box, remove: async () => {}, backup: () => new Promise((r) => { done = r; }) });
  doc.body.appendChild(bulk.allButton(() => ["a", "b"]));
  doc.querySelector('[data-act="delete-all"]').click();
  const save = box.querySelector('[data-act="delete-all-backup"]'), skip = box.querySelector('[data-act="delete-all-skip"]');
  save.focus(); save.click();
  assert.equal(save.disabled, false); assert.equal(save.getAttribute("aria-disabled"), "true"); assert.equal(doc.activeElement, save);
  assert.equal(skip.getAttribute("aria-disabled"), "true");
  skip.click(); assert.equal(box.querySelector('[data-act="delete-confirm"]'), null, "gesperrt: nichts passiert");
  save.click(); // gesperrt: keine zweite Sicherung
  done(["ok"]); await tick();
  assert.ok(box.querySelector('[data-act="delete-confirm"]'));
});
test("12: die übrigen Knöpfe sperren sich beim Klick nicht mehr mit disabled", () => {
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.doesNotMatch(src("map-tips.js"), /b\.disabled = true/);
  assert.doesNotMatch(src("lesson-lower.js"), /b\.disabled = true/);
  assert.doesNotMatch(src("lesson-view.js"), /addBtn\.disabled = true/);
  assert.doesNotMatch(src("branch-view.js"), /keep\.disabled = true/);
  assert.doesNotMatch(src("renew-all.js"), /stopBtn\.disabled = true/);
  assert.doesNotMatch(src("map-view.js"), /moreTips\.disabled = true/);
});
test("10/12 Nachtrag: «Als Karteikarte merken» bei «Was wäre, wenn»: englische Karte mit “”, Knopf sperrt über aria-disabled", () => {
  const src = readFileSync(new URL("../src/what-if.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /What if «/); assert.match(src, /What if “\$\{label\}” fails\?/);
  assert.doesNotMatch(src, /card\.disabled = true/);
});
