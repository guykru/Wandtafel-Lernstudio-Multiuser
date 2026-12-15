// Elfte Prüfung, C-4: Ein KI-Aufruf, der nie zurückkommt, sperrt die Lektion nicht mehr für immer.
// Zentrales Zeitlimit in claude-busy.js; hier mit eingesetztem Zeitgeber (aiClock), ohne echte Wartezeit.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import * as busy from "../src/claude-busy.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const LATE = "Die KI hat zu lange nicht geantwortet. Versuch es nochmals.";
const BUSY = "Die KI arbeitet schon an dieser Lektion. Bitte warte kurz.";
// Zeitgeber von Hand: sammelt die gestellten Fristen; fire() lässt sie ablaufen.
function handClock(t) {
  const real = { ...busy.aiClock }, timers = [];
  busy.aiClock.set = (fn, ms) => { const x = { fn, ms, live: true }; timers.push(x); return x; };
  busy.aiClock.clear = (x) => { if (x) x.live = false; };
  t.after(() => Object.assign(busy.aiClock, real));
  return { timers, live: () => timers.filter((x) => x.live), fire: () => { for (const x of timers.filter((y) => y.live)) { x.live = false; x.fn(); } } };
}
async function open(sample) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, db };
}
const OTHER = JSON.stringify({ steps: [{ title: "Anders", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Pool" }] }, lines: [{ text: "Ein Pool ist wie ein Parkhaus.", reveal: ["x"] }] }] });
const hang = () => new Promise(() => {});

test("C-4 Baustein: das Zeitlimit ist grosszügig (mindestens 10 Minuten) und bricht einen hängenden Aufruf mit verständlicher Meldung ab", async (t) => {
  const clock = handClock(t);
  assert.ok(busy.AI_LIMIT_MS >= 10 * 60 * 1000, "gründliche Antworten brechen nie fälschlich ab");
  const p = busy.limited(hang);
  assert.deepEqual(clock.live().map((x) => x.ms), [busy.AI_LIMIT_MS]);
  clock.fire();
  await assert.rejects(p, (e) => e.code === "ai_timeout" && e.message === LATE);
  assert.equal(busy.timeoutText({ code: "ai_timeout", message: LATE }, () => "anders"), LATE);
  assert.equal(busy.timeoutText({ code: "failed" }, () => "anders"), "anders");
});
test("C-4 Baustein: kommt die Antwort (oder ein Fehler) rechtzeitig, bleibt sie unverändert und die Frist ist aufgeräumt", async (t) => {
  const clock = handClock(t);
  assert.equal(await busy.limited(async () => 42), 42);
  await assert.rejects(busy.limited(async () => { throw { code: "rate_limited" }; }), (e) => e.code === "rate_limited");
  await assert.rejects(busy.limited(() => { throw { code: "failed" }; }), (e) => e.code === "failed", "auch ein sofortiger Fehler");
  assert.equal(clock.live().length, 0);
});
test("C-4: die Meldung hat eine englische Übersetzung, anbieter-neutral", () => {
  const en = EN.get(LATE);
  assert.ok(en && /the AI/i.test(en) && !/Claude/.test(en), String(en));
});

test("C-4 Frage: hängt die KI, endet «Antwort wird geschrieben …» mit einer Meldung, die Frage bleibt im Feld, die Sperre ist frei", async (t) => {
  const clock = handClock(t); let mode = "hang"; const calls = [];
  const sample = (input) => { const s = String(input); calls.push(s.slice(0, 50));
    if (mode === "hang") return hang();
    if (s.includes("Beantworte die Frage an der Wandtafel")) return Promise.resolve({ text: "" });
    return Promise.resolve({ text: s.includes('"steps"') ? OTHER : JSON.stringify({ answer: "Antwort auf die Frage." }) }); };
  const { $, win } = await open(sample);
  $("#ask-input").value = "Wozu der Pool?"; $("#ask-input").focus(); $('[data-act="ask-send"]').click();
  await waitFor(() => calls.length === 1 && clock.live().length === 1);
  $('[data-act="other-simple"]').click();
  await waitFor(() => $("#lesson-msg").textContent === BUSY); // vorher: gesperrt
  clock.fire();
  await waitFor(() => $("#lesson-msg").textContent === LATE);
  assert.equal(calls.length, 1, "nach dem Zeitlimit kein stiller zweiter Aufruf (Textweg)");
  assert.equal($("#ask-input").value, "Wozu der Pool?", "die Frage bleibt im Feld");
  assert.equal(win.document.activeElement, $('[data-act="other"]'), "der Fokus bleibt, wo er war (zuletzt auf «Anders erklären»)");
  mode = "ok";
  $('[data-act="other-simple"]').click(); // die Sperre ist gelöst
  await waitFor(() => $("#draft-bar"));
});
test("C-4 Frage: nach dem Zeitlimit lässt sich dieselbe Frage nochmals stellen", async (t) => {
  const clock = handClock(t); let mode = "hang";
  const sample = (input) => (mode === "hang" ? hang() : Promise.resolve({ text: String(input).includes("Beantworte die Frage an der Wandtafel") ? "" : JSON.stringify({ answer: "Antwort auf die Frage." }) }));
  const { $, win } = await open(sample);
  $("#ask-input").value = "Wozu der Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => clock.live().length === 1);
  clock.fire();
  await waitFor(() => $("#lesson-msg").textContent === LATE);
  mode = "ok"; $('[data-act="ask-send"]').click();
  await waitFor(() => win.document.body.textContent.includes("Antwort auf die Frage."));
});
test("C-4 «Anders erklären»: hängt die KI, kommt die Meldung, und eine Frage geht danach wieder", async (t) => {
  const clock = handClock(t); let mode = "hang";
  const sample = (input) => (mode === "hang" ? hang() : Promise.resolve({ text: String(input).includes("Beantworte die Frage an der Wandtafel") ? "" : JSON.stringify({ answer: "Antwort auf die Frage." }) }));
  const { $, win } = await open(sample);
  $('[data-act="other-simple"]').click();
  await waitFor(() => clock.live().length === 1);
  $("#ask-input").value = "Wozu der Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#lesson-msg").textContent === BUSY);
  clock.fire();
  await waitFor(() => $("#lesson-msg").textContent === LATE);
  mode = "ok"; $('[data-act="ask-send"]').click();
  await waitFor(() => win.document.body.textContent.includes("Antwort auf die Frage."));
  $('[data-act="other-simple"]').click(); // auch «Anders erklären» selbst ist nicht mehr «schon dabei»
  await waitFor(() => clock.timers.length >= 3 && !/erklärt schon anders/.test($("#lesson-msg").textContent));
});
test("C-4 Hineinzoomen: hängt die KI, kommt die Meldung, und die Sperre ist frei", async (t) => {
  const clock = handClock(t); let mode = "hang";
  const sample = (input) => (mode === "hang" ? hang() : Promise.resolve({ text: String(input).includes('"steps"') ? OTHER : "" }));
  const { $, win } = await open(sample);
  const box = await (async () => { await waitFor(() => [...win.document.querySelectorAll("svg.board [data-el]")].some((n) => n.getAttribute("data-el") === "b")); return [...win.document.querySelectorAll("svg.board [data-el]")].find((n) => n.getAttribute("data-el") === "b"); })();
  box.dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 }));
  await waitFor(() => clock.live().length === 1);
  clock.fire();
  await waitFor(() => $("#lesson-msg").textContent === LATE);
  mode = "ok"; $('[data-act="other-simple"]').click();
  await waitFor(() => $("#draft-bar"));
});
