// Prüfung 6, Nachprüfung (Opus): Befunde 1 bis 8 zu den Korrekturen der sechsten Prüfung.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeDictation, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { createDictation } from "../src/ask.js";
import { validateLesson } from "../src/schema.js";
import { translateLesson } from "../src/translate.js";
import { openProfileQuiz } from "../src/profile-quiz-view.js";

const SETTINGS = { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" };
async function open({ dict, sample = fakeSample([]), settings = {}, lesson = sampleLesson() }) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  db.data.set("settings/main", { ...SETTINGS, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict, tts: null })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, db };
}

test("N1: Neuaufbau derselben Lektion («Erzählmodus einschalten»): «Hören» bleibt an, «weiter» ist ein Befehl und kein Text im Fragefeld", async () => {
  const dict = fakeDictation();
  const { $ } = await open({ dict, settings: { voiceCommands: true, calm: true, narration: "story" } });
  await waitFor(() => $('[data-act="listen"]'));
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening" && $('[data-act="listen"]').getAttribute("aria-pressed") === "true");
  const old = $('[data-act="listen"]'), title = $("h3.step-title").textContent;
  $('[data-act="narration-on"]').click();
  await waitFor(() => $('[data-act="listen"]') && $('[data-act="listen"]') !== old);
  assert.equal($('[data-act="listen"]').getAttribute("aria-pressed"), "true");
  assert.equal(dict.state(), "listening");
  dict.hear("weiter");
  await waitFor(() => $("h3.step-title").textContent !== title);
  assert.equal($("#ask-input").value, "");
});

// Plattform, die jeden Zustand erst einen Augenblick später meldet (wie über postMessage)
function lateDictation() {
  let st = "idle"; const cbs = {}, f = { started: 0, stopped: 0, state: () => st };
  const emit = (s, reason) => setTimeout(() => { st = s; cbs.state?.(reason ? { state: s, reason } : { state: s }); }, 1);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  return Object.assign(f, {
    onPartial(c) { cbs.partial = c; }, onFinal(c) { cbs.final = c; }, onState(c) { cbs.state = c; },
    async start() { f.started++; if (st === "listening" || st === "starting") return; emit("starting"); await pause(3); emit("listening"); },
    async stop() { f.stopped++; if (st === "idle") return; emit("finishing"); await pause(5); emit("idle", "stopped"); },
    hear(text) { cbs.final?.({ text }); },
  });
}

test("N2: «Hören» aus und sofort wieder ein, bevor die Plattform das Beenden meldet: am Schluss hört sie zu und der Knopf zeigt es", async () => {
  const dict = lateDictation();
  const { $ } = await open({ dict, settings: { voiceCommands: true } });
  const btn = () => $('[data-act="listen"]');
  await waitFor(() => btn());
  btn().click();
  await waitFor(() => dict.state() === "listening" && btn().getAttribute("aria-pressed") === "true");
  const stops = dict.stopped;
  btn().click(); btn().click(); // aus, ein
  await waitFor(() => dict.stopped > stops && dict.started >= 3 && dict.state() === "listening");
  await waitFor(() => btn().getAttribute("aria-pressed") === "true");
  const title = $("h3.step-title").textContent;
  dict.hear("weiter");
  await waitFor(() => $("h3.step-title").textContent !== title);
});

test("N2: stop() meldet sofort «hört nicht mehr zu», auch wenn die Plattform es erst später sagt", () => {
  const cbs = {}, d = { onPartial() {}, onFinal() {}, onState(c) { cbs.s = c; }, start: async () => {}, stop: async () => {} };
  const api = createDictation(d);
  api.start(); cbs.s({ state: "starting" }); cbs.s({ state: "listening" });
  assert.equal(api.listening, true);
  api.stop();
  assert.equal(api.listening, false); assert.equal(api.stopping, true);
});

test("N6: ein abgelehnter Start nach «aus und gleich wieder ein» endet in idle (genau eine Meldung, nichts bleibt «aktiv»)", async () => {
  const cbs = {}, states = [];
  let n = 0, reject;
  const d = { onPartial() {}, onFinal() {}, onState(c) { cbs.s = c; }, stop: async () => {},
    start: () => (n++ === 0 ? Promise.resolve() : new Promise((_, r) => { const no = () => r({ code: "no_gesture" }); if (reject) no(); else reject = no; })) /* ein weiterer Versuch wird gleich abgelehnt */ };
  const api = createDictation(d, { onState: (s, r) => states.push(`${s}:${r ?? ""}`) });
  api.start(); cbs.s({ state: "starting" }); cbs.s({ state: "listening" });
  api.stop(); cbs.s({ state: "finishing" });
  api.start(); // nochmals gedrückt, während die alte Sitzung endet
  cbs.s({ state: "idle", reason: "stopped" }); // Ende der alten Sitzung: geht nicht ans Ziel
  assert.equal(api.active, true);
  reject(); // der neue Start wird abgelehnt, ohne Zustandsmeldung
  await waitFor(() => api.active === false);
  assert.equal(api.listening, false);
  assert.deepEqual(states.filter((s) => s.startsWith("idle")), ["idle:no_gesture"]);
});

test("N6: meldet sich die Plattform nach dem Ende der alten Sitzung gar nicht mehr, gilt der neue Start als gescheitert", async () => {
  const cbs = {}, states = [];
  const d = { onPartial() {}, onFinal() {}, onState(c) { cbs.s = c; }, stop: async () => {}, start: async () => {} };
  const api = createDictation(d, { onState: (s, r) => states.push(`${s}:${r ?? ""}`) });
  api.lostMs = 5;
  api.start(); cbs.s({ state: "starting" }); cbs.s({ state: "listening" });
  api.stop(); api.start();
  cbs.s({ state: "finishing" }); cbs.s({ state: "idle", reason: "stopped" });
  await waitFor(() => api.active === false);
  assert.equal(states.at(-1), "idle:failed");
});

test("N3: Produktnamen ab 25 Zeichen dürfen unverändert zurückkommen – die Übersetzung gilt (ein Aufruf)", async () => {
  const names = ["Azure Virtual Desktop Host Pool", "Microsoft Entra Conditional Access", "FSLogix Profile Container VHDX"];
  const l = validateLesson({ id: "x", title: "Anmeldung bei AVD", language: "de",
    steps: [{ title: "Ablauf", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }] },
      lines: [{ text: "Der Benutzer meldet sich zuerst am Gateway an.", reveal: ["a"] }, { text: "Danach lädt der Host das Profil aus dem Speicher." }] }],
    terms: names.map((t) => ({ term: t, hint: "Begriff" })) }).lesson;
  const inputOf = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
  let calls = 0;
  const m = async (p) => { calls++; return { text: JSON.stringify({ t: Object.fromEntries(Object.entries(inputOf(p)).map(([k, v]) => [k, names.includes(v) ? v : `EN ${v}`])) }) }; };
  const r = await translateLesson(m, l, "en");
  assert.equal(calls, 1); assert.equal(r.lesson.language, "en");
  assert.deepEqual(r.lesson.terms.map((t) => t.term), names);
  assert.equal(r.lesson.steps[0].lines[0].text, "EN Der Benutzer meldet sich zuerst am Gateway an.");
});

test("N3: kommen alle Sätze unverändert zurück (nur die Namen stimmen), gilt es weiterhin nicht als übersetzt", async () => {
  const l = validateLesson({ id: "x", title: "Anmeldung", language: "de", steps: [{ title: "Ablauf", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }] },
    lines: [{ text: "Der Benutzer meldet sich zuerst am Gateway an.", reveal: ["a"] }, { text: "Danach lädt der Host das Profil aus dem Speicher." }] }] }).lesson;
  const inputOf = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
  const echo = async (p) => ({ text: JSON.stringify({ t: Object.fromEntries(Object.entries(inputOf(p)).map(([k, v]) => [k, v.length >= 25 ? v : `EN ${v}`])) }) });
  await assert.rejects(translateLesson(echo, l, "en"), (e) => e?.code === "failed");
});

test("N4: jede endliche Höchstlänge steht im Auftrag (auch 300 und 400); bleibt ein Wert zu lang, wird er an einer Wortgrenze gekürzt statt die Lektion zu verwerfen", async () => {
  const sym = ("When users sign in, the profile container cannot be attached because the storage account denies the session host identity; " +
    "the user then gets a temporary profile and all settings are lost at sign-out, which looks like a broken FSLogix agent install.").slice(0, 290);
  const l = validateLesson({ id: "y", title: "Profiles", language: "en",
    steps: [{ title: "Sign-in", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "User" }] }, lines: [{ text: "The user signs in through the gateway first.", reveal: ["a"] }] }],
    practice: { pitfalls: [{ symptom: sym, cause: "RBAC", fix: "Grant the role." }] } }).lesson;
  const inputOf = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
  const long = "Wenn sich Benutzer anmelden, kann der Profilcontainer nicht eingebunden werden, ".repeat(4).trim(), log = [];
  const m = async (p) => { log.push(p); return { text: JSON.stringify({ t: Object.fromEntries(Object.entries(inputOf(p)).map(([k, v]) => [k, v === sym ? long : `DE ${v}`])) }) }; };
  const r = await translateLesson(m, l, "de");
  assert.equal(log.length, 2, "ein zweiter Versuch, dann kürzen");
  const key = Object.entries(inputOf(log[0])).find(([, v]) => v === sym)[0];
  assert.match(log[0], new RegExp(`Höchstlängen[^\\n]*\\b${key}: 300\\b`));
  const got = r.lesson.practice.pitfalls[0].symptom;
  assert.ok(got.length <= 300 && got.endsWith("…"), got);
  assert.ok(long.startsWith(got.slice(0, -1)) && /[\s,]$/.test(long.slice(0, got.length)), "an einer Wortgrenze gekürzt");
  assert.equal(r.lesson.language, "de");
});

test("N7: Escape, während «In Einstellungen übernehmen» noch schreibt: schliesst einmal, mit dem gespeicherten Stand", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"><button id="from">x</button></div></body>'), doc = win.document;
  const h = (t, a = {}, ...kids) => { const e = doc.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } e.append(...kids.filter((k) => k != null)); return e; };
  let release = null; const saves = [], closes = [];
  const store = { ready: true, readSettings: async () => ({ profile: "Alt", interests: "" }), patchSettings: (p) => new Promise((r) => { release = () => { saves.push(p); r(); }; }) };
  const q = openProfileQuiz({ h, doc, state: { settings: { profile: "Alt" } }, store, settingsLoaded: true }, { from: doc.getElementById("from"), onClose: (s) => closes.push(s) });
  q.show(5);
  await waitFor(() => doc.querySelector('[data-act="pq-take"]'));
  doc.querySelector('[data-act="pq-take"]').click();
  await waitFor(() => release);
  doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.deepEqual(closes, [], "während des Schreibens bricht Escape nicht ab");
  release();
  await waitFor(() => closes.length > 0);
  assert.deepEqual(closes, [true]); assert.equal(saves.length, 1);
  assert.equal(doc.getElementById("profile-quiz"), null);
});

test("N8: ins Fragefeld diktiert, dann baut ein Entwurf die Ansicht neu: das nächste Stück hängt an, «Mikrofon» zeigt «Stopp»", async () => {
  const OTHER = JSON.stringify({ steps: [{ title: "Einfacher", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Pool" }] }, lines: [{ text: "Ein Pool ist eine Gruppe." }] }] });
  let release; const gate = new Promise((r) => { release = r; });
  const dict = fakeDictation();
  const { $ } = await open({ dict, sample: async () => { await gate; return { text: OTHER }; } });
  await waitFor(() => $('[data-act="other-simple"]'));
  $('[data-act="other-simple"]').click();
  dict.gesture(() => $('[data-act="mic"]').click());
  await waitFor(() => dict.state() === "listening");
  dict.hear("Was ist");
  assert.equal($("#ask-input").value, "Was ist");
  release();
  await waitFor(() => $("#draft-bar"));
  assert.equal($("#ask-input").value, "Was ist");
  assert.equal($('[data-act="mic"]').textContent, "Stopp");
  dict.partial("ein Host Pool");
  assert.equal($("#ask-input").value, "Was ist ein Host Pool");
});

test("Nachprüfung: «Mikrofon» bei «Tafel erklären» übernimmt von «Hören», statt das Diktat zu beenden; ein zweiter Klick beendet es", async () => {
  const lesson = { ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], scene: { elements: [
    { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
    { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] } }, ...sampleLesson().steps.slice(1)] };
  const dict = fakeDictation();
  const { $, win } = await open({ dict, lesson, settings: { voiceCommands: true, purpose: "learn" } });
  await waitFor(() => $('[data-act="listen"]'));
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening");
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $('[data-act="explain-board-mic"]'));
  const mic = $('[data-act="explain-board-mic"]');
  dict.gesture(() => mic.click());
  assert.equal(dict.stopped, 0, "das Diktat läuft weiter");
  assert.equal(dict.state(), "listening");
  assert.equal(mic.textContent, "Stopp");
  assert.equal($('[data-act="listen"]').getAttribute("aria-pressed"), "false");
  dict.hear("Der Benutzer geht zum Gateway");
  assert.equal($("#explain-board-input").value, "Der Benutzer geht zum Gateway");
  dict.gesture(() => mic.click());
  await waitFor(() => dict.state() === "idle");
  assert.equal(mic.textContent, "Mikrofon");
});
