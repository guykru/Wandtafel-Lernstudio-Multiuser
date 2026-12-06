// Prüfung 6: Sprachbefehle und Diktat gegen den Vertrag der Plattform (idle → starting → listening → finishing → idle mit Grund).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeDictation, fakeSynth, FakeUtterance, VOICES, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { parseCommand, commandsPart } from "../src/voice-commands.js";
import { createDictation } from "../src/ask.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot({ dict = fakeDictation(), voice = "off", tts = null, prepare = null, answers = [] } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice, autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", voiceCommands: true });
  const sample = fakeSample(answers);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  prepare?.(win);
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict, tts })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  await tick();
  const $ = (q) => win.document.querySelector(q);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  await tick(20);
  const btn = () => $('[data-act="listen"]');
  return { win, doc: win.document, db, sample, dict, $, btn, msg: () => $("#lesson-msg").textContent, press: (el) => dict.gesture(() => el.click()), step: () => $("h3.step-title").textContent };
}

test("P6 D1: ein Klick auf «Hören» startet genau einmal (auch wenn die Plattform Starts ohne Klick ablehnt); «Weiter.» wirkt", async () => {
  const app = await boot({ dict: fakeDictation(null, { strict: true }) });
  app.press(app.btn());
  await waitFor(() => app.dict.state() === "listening");
  await tick();
  assert.equal(app.dict.started, 1);
  assert.deepEqual(app.dict.rejected, []);
  assert.equal(app.btn().getAttribute("aria-pressed"), "true");
  assert.match(app.msg(), /Hört zu/);
  app.dict.hear("Weiter.");
  await waitFor(() => app.step() === "Schritt 2");
});

test("P6 D1: beendet der Betrachter das Mikrofon über die Plattform, startet die App es nicht neu", async () => {
  const app = await boot();
  app.press(app.btn());
  await waitFor(() => app.dict.state() === "listening");
  await app.dict.end("viewer_stopped");
  await waitFor(() => app.btn().getAttribute("aria-pressed") === "false" && /Hört nicht mehr zu/.test(app.msg()));
  assert.equal(app.dict.started, 1);
  assert.equal(app.dict.state(), "idle");
  assert.equal(app.btn().getAttribute("aria-pressed"), "false");
});

test("P6 D3: Lektion verlassen, während das Mikrofon noch öffnet: es wird beendet", async () => {
  const app = await boot();
  app.press(app.btn());
  app.win.location.hash = "#karte";
  await waitFor(() => app.dict.stopped >= 1 && app.dict.state() === "idle");
  assert.equal(app.dict.state(), "idle");
  assert.ok(app.dict.stopped >= 1);
});

test("P6 D4: aus und gleich wieder ein (noch in «finishing»): es hört zu, der Knopf zeigt es, Befehle wirken", async () => {
  const dict = fakeDictation(); dict.finishMs = 30;
  const app = await boot({ dict });
  app.press(app.btn());
  await waitFor(() => dict.state() === "listening");
  app.press(app.btn()); await tick(2); app.press(app.btn());
  await waitFor(() => dict.log.at(-1) === "listening" && dict.log.includes("idle:stopped") && app.btn().getAttribute("aria-pressed") === "true");
  assert.equal(dict.state(), "listening");
  dict.hear("weiter");
  await waitFor(() => app.step() === "Schritt 2");
});

const unit = (speaking, dictation = { available: true, start() {}, stop() {} }) => {
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document;
  const h = (t, a = {}, ...kids) => { const e = doc.createElement(t); for (const [k, v] of Object.entries(a)) if (k === "text") e.textContent = v; else e.setAttribute(k, v); e.append(...kids); return e; };
  const done = [], said = [];
  const fake = { h, dictation, setDictTarget: (t) => { fake.t = t; }, state: { settings: { voiceCommands: true } } };
  const part = commandsPart(fake, {}, { acts: { next: () => done.push("next"), ask: (q) => done.push(q), rate: () => "", other: () => {} }, speaking, say: (t) => said.push(t) });
  return { fake, part, done, said };
};

test("P6 D5: ein Satz, dessen Zwischenstand während des Vorlesens kam, wird auch spät nicht zur Frage; der nächste eigene Satz schon", async () => {
  let talking = true; const real = Date.now; let t = real();
  Date.now = () => t;
  try {
    const u = unit(() => talking);
    u.part.toggle(); u.fake.t.state("listening");
    u.fake.t.text("Warum ist");
    talking = false; t += 5000; // die Stimme ist längst fertig, das Stück kommt spät
    u.fake.t.final("Warum ist das wichtig?");
    assert.deepEqual(u.done, []);
    t += 5000;
    u.fake.t.text("Was ist"); u.fake.t.final("Was ist ein Host Pool");
    assert.deepEqual(u.done, ["Was ist ein Host Pool?"]);
  } finally { Date.now = real; }
});

test("P6 D6: das Fragefeld hängt fertige Stücke an; ein leerer Zwischenstand leert es nicht", async () => {
  const app = await boot();
  app.press(app.$('[data-act="mic"]'));
  await waitFor(() => app.dict.state() === "listening");
  app.dict.partial("was ist"); app.dict.hear("Was ist"); app.dict.partial("");
  assert.equal(app.$("#ask-input").value, "Was ist");
  app.dict.partial("ein host");
  assert.equal(app.$("#ask-input").value, "Was ist ein host");
  app.dict.hear(" ein Host Pool?"); app.dict.partial("");
  assert.equal(app.$("#ask-input").value, "Was ist ein Host Pool?");
});

test("P6 D7: «Mikrofon» übernimmt von «Hören», statt das Diktat zu beenden", async () => {
  const app = await boot();
  app.press(app.btn());
  await waitFor(() => app.dict.state() === "listening");
  app.press(app.$('[data-act="mic"]')); await tick();
  assert.equal(app.dict.stopped, 0);
  assert.equal(app.dict.started, 1);
  assert.equal(app.dict.state(), "listening");
  assert.equal(app.$('[data-act="mic"]').textContent, "Stopp");
  assert.equal(app.btn().getAttribute("aria-pressed"), "false");
  app.dict.hear("weiter bitte nicht");
  assert.equal(app.$("#ask-input").value, "weiter bitte nicht");
  assert.equal(app.step(), "Schritt 1");
  app.press(app.$('[data-act="mic"]'));
  await waitFor(() => app.dict.state() === "idle");
});

test("P6 D8/D9: ohne Erlaubnis verschwindet der Knopf, der Fokus geht zu «Wiedergabe»; «Hört zu» erst beim Zuhören", async () => {
  const app = await boot({ dict: fakeDictation("not_granted") });
  app.btn().focus(); app.press(app.btn());
  await waitFor(() => app.btn().hidden);
  assert.equal(app.doc.activeElement, app.$('[data-act="play"]'));
  assert.match(app.msg(), /nicht erlaubt/);
  const said = [];
  const no = await boot({ dict: fakeDictation("dismissed") });
  new no.win.MutationObserver(() => said.push(no.msg())).observe(no.$("#lesson-msg"), { childList: true, characterData: true, subtree: true });
  no.press(no.btn()); await waitFor(() => no.dict.log.includes("idle:dismissed") && said.length > 0);
  assert.ok(!said.some((s) => /Hört zu\./.test(s)), said.join(" | "));
  assert.equal(no.btn().getAttribute("aria-pressed"), "false");
  assert.equal(no.dict.started, 1);
});

test("P6 D9: «nicht verfügbar» blendet den Knopf aus, «Limit» sagt es; beides englisch vorhanden", async () => {
  const a = await boot();
  a.press(a.btn()); await waitFor(() => a.dict.state() === "listening");
  await a.dict.end("unavailable"); await tick();
  assert.equal(a.btn().hidden, true);
  assert.match(a.msg(), /nicht verfügbar/);
  const b = await boot();
  b.press(b.btn()); await waitFor(() => b.dict.state() === "listening");
  await b.dict.end("rate_limited"); await tick();
  assert.equal(b.btn().hidden, false);
  assert.match(b.msg(), /Limit/);
  assert.doesNotMatch(b.msg(), /hat aufgehört/);
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  assert.ok(en(a.msg()), a.msg()); assert.ok(en(b.msg()), b.msg());
  assert.ok(en("Solange «Hören» an ist, liest die eingebaute Stimme."));
});

test("P6 D10: Befehle mit Auslassungspunkten, Strichen, «okay», «noch einmal», «mach weiter»; Frage ohne doppeltes Satzzeichen; «unmute» schaltet nie stumm", () => {
  assert.deepEqual(parseCommand("Was ist ein Host Pool."), { act: "ask", text: "Was ist ein Host Pool?" });
  assert.deepEqual(parseCommand("Was ist ein Host Pool…"), { act: "ask", text: "Was ist ein Host Pool?" });
  for (const t of ["Weiter…", "Weiter –", "- Weiter", "Okay, weiter.", "Mach weiter", "ok weiter"]) assert.deepEqual(parseCommand(t), { act: "next" }, t);
  assert.deepEqual(parseCommand("Noch einmal."), { act: "replay" });
  assert.deepEqual(parseCommand("wiederhole"), { act: "replay" });
  assert.deepEqual(parseCommand("stumm"), { act: "mute" });
  assert.deepEqual(parseCommand("unmute"), { act: "unmute" });
  assert.deepEqual(parseCommand("Ton an"), { act: "unmute" });
  assert.equal(parseCommand("weiterhin"), null);
  assert.equal(parseCommand("Host-Pool weiter so"), null);
});

test("P6 D11: scheitert der Start, kommt «idle» genau einmal an; ohne Zustandsmeldung der Plattform meldet es die App", async () => {
  const got = [];
  const d = createDictation(fakeDictation("dismissed"), { onState: (s, r) => got.push(`${s}:${r ?? ""}`) });
  d.start(); await waitFor(() => got.some((g) => g.startsWith("idle")));
  assert.deepEqual(got, ["starting:", "idle:dismissed"]);
  const got2 = [];
  const d2 = createDictation(fakeDictation(null, { strict: true }), { onState: (s, r) => got2.push(`${s}:${r ?? ""}`) });
  d2.start(); await waitFor(() => got2.length > 0);
  assert.deepEqual(got2, ["idle:no_gesture"]);
  assert.equal(d2.active, false);
});

test("P6 D2: mit der Claude-Stimme liest die eingebaute Stimme, solange «Hören» an ist; danach wieder die Claude-Stimme", async () => {
  const dict = fakeDictation(), synth = fakeSynth();
  const tts = { calls: 0, busy: 0, onLine() {}, onState() {}, onWord() {}, async speak() { tts.calls++; if (dict.active()) { tts.busy++; throw { code: "busy" }; } }, stop() {}, pause() {}, resume() {} };
  const app = await boot({ dict, voice: "claude", tts, prepare: (win) => { synth.voices = VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; } });
  app.press(app.btn());
  await waitFor(() => dict.state() === "listening");
  assert.match(app.msg(), /Solange «Hören» an ist, liest die eingebaute Stimme\./);
  app.$('[data-act="play"]').click();
  await waitFor(() => synth.spoken.length > 0);
  assert.equal(tts.busy, 0);
  assert.doesNotMatch(app.doc.body.textContent, /Die Stimme wartet, bis das Mikrofon frei ist/);
  app.press(app.btn()); await tick(20); // «Hören» aus
  const before = tts.calls;
  app.$('[data-act="replay"]')?.click();
  if (app.$('[data-act="play"]').textContent === "Wiedergabe") app.$('[data-act="play"]').click();
  await waitFor(() => tts.calls > before);
});
