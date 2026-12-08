// Sprachbefehle (Idee 13): Knopf «Hören» und Taste H, Befehle per Diktat.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeDictation, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { parseCommand } from "../src/voice-commands.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot({ on = true, answers = [], dict = fakeDictation() } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...(on ? { voiceCommands: true } : {}) });
  const sample = fakeSample(answers);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  await tick();
  const $ = (q) => win.document.querySelector(q);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  await tick(20);
  return { win, doc: win.document, db, sample, dict, $ };
}
const say = (app, text) => { app.dict.cbs.final({ text }); };

test("Sprachbefehle: Befehle erkennen, nur ganze kurze Äusserungen; Fragen mit «Was ist …»", () => {
  assert.deepEqual(parseCommand("Weiter."), { act: "next" });
  assert.deepEqual(parseCommand("bitte zurück"), { act: "prev" });
  assert.deepEqual(parseCommand("Nochmal!"), { act: "replay" });
  assert.deepEqual(parseCommand("Stopp"), { act: "stop" });
  assert.deepEqual(parseCommand("langsamer"), { act: "slower" });
  assert.deepEqual(parseCommand("Anders erklären"), { act: "other" });
  assert.deepEqual(parseCommand("einfacher"), { act: "other-simple" });
  assert.deepEqual(parseCommand("merken"), { act: "mark" });
  assert.deepEqual(parseCommand("next step"), { act: "next" });
  assert.deepEqual(parseCommand("Was ist ein Host Pool"), { act: "ask", text: "Was ist ein Host Pool?" });
  assert.equal(parseCommand("Der Benutzer meldet sich an und geht dann weiter"), null);
  assert.equal(parseCommand("weiter so und dann"), null);
  assert.equal(parseCommand(""), null);
});

test("Sprachbefehle: ohne Schalter oder ohne Diktat kein Knopf «Hören»", async () => {
  const off = await boot({ on: false });
  assert.ok(!off.$('[data-act="listen"]'));
  off.doc.body.dispatchEvent(new off.win.KeyboardEvent("keydown", { key: "h", bubbles: true }));
  assert.equal(off.dict.started, 0);
});

test("Sprachbefehle: «Hören» startet das Diktat; «weiter», «zurück», «stopp», «langsamer», «merken» wirken", async () => {
  const app = await boot();
  const btn = app.$('[data-act="listen"]');
  assert.ok(btn.closest(".playbar .pb-right")); // Player-Leiste: «Hören» steht bei den Symbolen rechts
  btn.click();
  assert.equal(app.dict.started, 1);
  app.dict.cbs.state({ state: "listening" });
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  say(app, "weiter");
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.match(app.$("#lesson-msg").textContent, /Erkannt: «weiter»/);
  say(app, "zurück");
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 1");
  app.$('[data-act="play"]').click();
  say(app, "Stopp.");
  await waitFor(() => app.$('[data-act="play"]').textContent === "Wiedergabe");
  const rate = app.$("#rate"), before = rate.selectedIndex;
  say(app, "langsamer");
  assert.equal(rate.selectedIndex, Math.max(0, before - 1));
  assert.equal(app.db.data.get("settings/main").rate ?? Number(rate.value), Number(rate.value));
  assert.match(app.$("#lesson-msg").textContent, /Tempo Langsam/);
  say(app, "merken");
  await waitFor(() => app.db.data.get("extras/l1")?.moments?.length === 1 && /Moment gemerkt/.test(app.$("#lesson-msg").textContent));
  say(app, "blabla foo");
  assert.match(app.$("#lesson-msg").textContent, /Nicht verstanden: «blabla foo»/);
  btn.click();
  assert.equal(app.dict.stopped, 1);
  assert.equal(btn.getAttribute("aria-pressed"), "false");
});

test("Sprachbefehle: «Was ist …?» stellt die Frage; während die Stimme spricht, zählen keine Fragen und keine langen Sätze", async () => {
  const app = await boot({ answers: [JSON.stringify({ answer: "Eine Gruppe von Session Hosts." })] });
  app.$('[data-act="listen"]').click(); app.dict.cbs.state({ state: "listening" });
  say(app, "Was ist ein Host Pool");
  await waitFor(() => app.sample.calls.length === 1);
  assert.match(app.sample.calls[0].input, /Was ist ein Host Pool\?/);
  const { commandsPart } = await import("../src/voice-commands.js");
  const done = []; let spoken = "";
  const fake = { h: (t, a = {}) => { const e = app.doc.createElement(t); for (const [k, v] of Object.entries(a)) if (k === "text") e.textContent = v; else e.setAttribute(k, v); return e; }, dictation: { available: true, start() {}, stop() {} }, setDictTarget: (t) => { fake.t = t; }, state: { settings: { voiceCommands: true } } };
  const part = commandsPart(fake, {}, { acts: { next: () => done.push("next"), ask: (q) => done.push(q), rate: () => "", other: () => {} }, speaking: () => true, say: (t) => { spoken = t; } });
  part.toggle(); fake.t.state("listening");
  fake.t.final("Was ist ein Host Pool");
  fake.t.final("Der Benutzer meldet sich an.");
  assert.deepEqual(done, []);
  assert.doesNotMatch(spoken, /Nicht verstanden/);
  fake.t.final("weiter");
  assert.deepEqual(done, ["next"]);
});

test("Sprachbefehle: Taste H schaltet; es gibt keinen Neustart von selbst (Stille beendet das Diktat der Plattform nicht), nach einem Ende steht wieder «Hören»", async () => {
  const app = await boot();
  app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "h", bubbles: true }));
  assert.equal(app.dict.started, 1);
  await waitFor(() => app.dict.state() === "listening");
  assert.equal(app.$('[data-act="listen"]').getAttribute("aria-pressed"), "true");
  await app.dict.end("hidden");
  assert.equal(app.dict.started, 1);
  assert.match(app.$("#lesson-msg").textContent, /«Hören» drücken/);
  assert.equal(app.$('[data-act="listen"]').getAttribute("aria-pressed"), "false");
  assert.equal(app.$('[data-act="listen"]').textContent, "Hören");
  // vom Betrachter beendet: kein Neustart
  app.$('[data-act="listen"]').click(); await waitFor(() => app.dict.state() === "listening");
  await app.dict.end("viewer_stopped");
  assert.equal(app.dict.started, 2);
  // nach dem Verlassen der Lektion zählt nichts mehr
  app.$('[data-act="listen"]').click(); await waitFor(() => app.dict.state() === "listening");
  app.win.location.hash = "#karte"; await tick(30);
  assert.ok(app.dict.stopped >= 1);
  assert.equal(app.dict.state(), "idle");
});

test("Sprachbefehle: Schalter in den Einstellungen und englische Texte", async () => {
  const app = await boot({ on: false });
  app.win.location.hash = "#profil";
  await waitFor(() => app.$("#set-voice-commands"));
  assert.equal(app.$("#set-voice-commands").checked, false);
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  for (const t of ["Hören", "Hört zu", "Sprachbefehle aus.", "Hört nicht mehr zu.", "Das Zuhören hat aufgehört. Zum Weiterhören «Hören» drücken (Taste H).", "Hört zu. Sag z. B. «weiter», «stopp», «langsamer» oder «Was ist …?».",
    "Das Mikrofon wurde nicht erlaubt. Die Knöpfe gehen weiterhin.", "Hier gibt es keine Stimme zum Stummschalten.", "Anders erklären ist hier nicht möglich.", "Sprachbefehle: weiter, zurück, nochmal, stopp, langsamer, schneller, anders erklären, merken, «Was ist …?» (Taste H)"]) assert.ok(en(t), t);
  assert.ok(en("Erkannt: «weiter»"));
  assert.ok(en("Erkannt: «langsamer» → Tempo Langsam"));
  assert.ok(en("Nicht verstanden: «blabla». Sag z. B. «weiter», «stopp» oder «Was ist …?»."));
});

// ---------- Prüfung: Befunde des unabhängigen Prüfers ----------
const OTHER = JSON.stringify({ steps: [{ title: "Einfacher", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Pool" }] }, lines: [{ text: "Ein Pool ist eine Gruppe." }] }] });
test("Prüfung Sprachbefehle: nach einem Neuaufbau (einfacher erklärt) hört es weiter und Befehle wirken", async () => {
  const app = await boot({ answers: [OTHER] });
  app.$('[data-act="listen"]').click(); app.dict.cbs.state({ state: "listening" });
  say(app, "einfacher");
  await waitFor(() => app.$("#draft-bar"));
  assert.equal(app.$('[data-act="listen"]').getAttribute("aria-pressed"), "true");
  assert.equal(app.dict.stopped, 0);
  say(app, "weiter");
  await waitFor(() => /Erkannt: «weiter»/.test(app.$("#lesson-msg").textContent));
  assert.notEqual(app.$("#ask-input").value, "weiter");
});

test("Prüfung Sprachbefehle: vorgelesene Antwort und kurz danach gilt nicht als Frage; lange Fragen und mehrere Sätze auch nicht", async () => {
  assert.equal(parseCommand("Warum braucht man einen Host Pool, wenn es doch Session Hosts gibt und die Benutzer sich anmelden"), null);
  assert.equal(parseCommand("Was ist ein Host Pool. Er verteilt die Sitzungen."), null);
  assert.deepEqual(parseCommand("What's a host pool"), { act: "ask", text: "What's a host pool?" });
  const { commandsPart } = await import("../src/voice-commands.js");
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document;
  const h = (t, a = {}, ...kids) => { const e = doc.createElement(t); for (const [k, v] of Object.entries(a)) if (k === "text") e.textContent = v; else e.setAttribute(k, v); e.append(...kids); return e; };
  let talking = true, spoken = ""; const done = [];
  const fake = { h, dictation: { available: true, start() {}, stop() {} }, setDictTarget: (t) => { fake.t = t; }, state: { settings: { voiceCommands: true } } };
  const part = commandsPart(fake, {}, { acts: { next: () => done.push("next"), ask: (q) => done.push(q), rate: () => "", other: () => {} }, speaking: () => talking, say: (t) => { spoken = t; } });
  part.toggle(); fake.t.state("listening");
  fake.t.text("Was ist");
  talking = false; // die Stimme ist eben fertig, der Satz kommt erst jetzt an
  fake.t.final("Was ist ein Host Pool");
  fake.t.final("Ein Host Pool ist eine Gruppe");
  assert.deepEqual(done, []);
  assert.doesNotMatch(spoken, /Nicht verstanden/);
});

test("Prüfung Sprachbefehle: «Nicht verstanden» nur bei kurzen Äusserungen und höchstens alle 10 Sekunden", async () => {
  const app = await boot();
  app.$('[data-act="listen"]').click(); app.dict.cbs.state({ state: "listening" });
  say(app, "das ist ein langer Satz aus dem Radio");
  assert.doesNotMatch(app.$("#lesson-msg").textContent, /Nicht verstanden/);
  say(app, "hallo du");
  assert.match(app.$("#lesson-msg").textContent, /Nicht verstanden: «hallo du»/);
  say(app, "zurück"); say(app, "noch was");
  assert.doesNotMatch(app.$("#lesson-msg").textContent, /Nicht verstanden: «noch was»/);
});

test("Prüfung Sprachbefehle: kein Neustart nach Ablehnung oder Fehler; ohne Erlaubnis keine Meldung «Hört zu» und kein Knopf", async () => {
  const app = await boot({ dict: fakeDictation("dismissed") });
  app.$('[data-act="listen"]').click();
  await tick(5);
  assert.equal(app.dict.started, 1);
  assert.equal(app.$('[data-act="listen"]').getAttribute("aria-pressed"), "false");
  const no = await boot({ dict: fakeDictation("not_granted") });
  no.$('[data-act="listen"]').click();
  await waitFor(() => no.$('[data-act="listen"]').hidden);
  no.doc.body.dispatchEvent(new no.win.KeyboardEvent("keydown", { key: "h", bubbles: true }));
  assert.equal(no.dict.started, 1);
  assert.doesNotMatch(no.$("#lesson-msg").textContent, /Hört zu/);
});

test("Prüfung Sprachbefehle: übernimmt ein laufendes Fragefeld-Mikrofon; Frage überschreibt Getipptes nicht; Name bleibt «Hören»", async () => {
  const app = await boot({ answers: [JSON.stringify({ answer: "Eine Gruppe." })] });
  app.$('[data-act="mic"]').click(); app.dict.cbs.state({ state: "listening" });
  assert.equal(app.$('[data-act="mic"]').textContent, "Stopp");
  app.$('[data-act="listen"]').click();
  assert.equal(app.dict.started, 1, "nicht nochmals gestartet");
  assert.equal(app.$('[data-act="mic"]').textContent, "Mikrofon");
  assert.equal(app.$('[data-act="listen"]').getAttribute("aria-pressed"), "true");
  assert.equal(app.$('[data-act="listen"]').textContent, "Hören");
  app.$("#ask-input").value = "meine eigene Frage";
  say(app, "Was ist ein Host Pool");
  await waitFor(() => app.sample.calls.length === 1);
  assert.equal(app.$("#ask-input").value, "meine eigene Frage");
});

test("Prüfung Sprachbefehle: «anders erklären» ohne Claude wirft nicht", async () => {
  const { commandsPart } = await import("../src/voice-commands.js"); void commandsPart;
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", voiceCommands: true });
  const dict = fakeDictation(), win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, dictation: dict })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  await tick();
  win.document.querySelector('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.document.querySelector('[data-act="listen"]'));
  win.document.querySelector('[data-act="listen"]').click(); dict.cbs.state({ state: "listening" });
  assert.doesNotThrow(() => dict.cbs.final({ text: "anders erklären" }));
  assert.match(win.document.querySelector("#lesson-msg").textContent, /nicht möglich/);
});
