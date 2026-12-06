import test from "node:test";
import assert from "node:assert/strict";
const R = "../";
const { startApp } = await import(R + "src/app.js");
const { makeDom } = await import(R + "tests/dom.js");
const { fakeDb, fakeDictation, fakeSynth, FakeUtterance, VOICES, noWait } = await import(R + "tests/fakes.js");
const { sampleLesson, waitFor } = await import(R + "tests/helpers.js");

const SETTINGS = { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" };
async function open({ dict = null, sample, settings = {}, lesson = sampleLesson(), synth = null }) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1", language: "de" });
  db.data.set("settings/main", { ...SETTINGS, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  if (synth) { synth.voices = VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; }
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation: dict, tts: null })[n] ?? null }, document: win.document, now: () => new Date("2026-12-06T10:00:00"), wait: noWait, undoMs: 50 });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  return { win, $, db };
}

test("A: Sprachbefehl «stopp», während eine Antwort vorgelesen wird, bringt die Stimme zum Schweigen", async () => {
  const dict = fakeDictation(), synth = fakeSynth(); synth.auto = false;
  const sample = async (input) => (String(input).includes("Beantworte die Frage an der Wandtafel") ? { text: "" } : { text: JSON.stringify({ answer: "Ein Host Pool ist eine Gruppe von Session Hosts." }) });
  const { $ } = await open({ dict, sample, synth, settings: { voiceCommands: true, voice: "system" } });
  await waitFor(() => $('[data-act="listen"]'));
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening");
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => synth.pending.some((u) => /Gruppe von Session Hosts/.test(u.text)));
  const cancelled = synth.cancelled;
  dict.hear("stopp");
  await new Promise((r) => setTimeout(r, 30));
  console.log("Meldung:", $("#lesson-msg").textContent, "| cancel seit dem Befehl:", synth.cancelled - cancelled);
  assert.ok(synth.cancelled > cancelled, "die Antwort wird weiter vorgelesen, obwohl «Erkannt: «stopp»» gemeldet wird");
});

const OTHER = JSON.stringify({ steps: [{ title: "Anders", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Pool" }] }, lines: [{ text: "Ein Pool ist wie ein Parkhaus.", reveal: ["x"] }] }] });
const BUSY = "Claude arbeitet schon an dieser Lektion. Bitte warte kurz.";

test("C: Frage läuft: «Anders erklären» startet keinen zweiten Aufruf, sondern meldet es; die Antwort kommt an", async () => {
  let answer; const calls = [];
  const sample = async (input) => {
    const s = String(input); calls.push(s.slice(0, 60));
    if (s.includes("Beantworte die Frage an der Wandtafel")) return { text: "" }; // keine Tafel-Antwort: Textweg
    if (/anders|Vergleich|einfacher|technischer/i.test(s) && s.includes('"steps"')) return { text: OTHER };
    return new Promise((r) => { answer = () => r({ text: JSON.stringify({ answer: "Antwort auf die Frage." }) }); });
  };
  const { $, win } = await open({ sample });
  $("#ask-input").value = "Wozu der Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => typeof answer === "function");
  const before = calls.length;
  $('[data-act="other-simple"]').click();
  await waitFor(() => $("#lesson-msg").textContent === BUSY);
  assert.equal(calls.length, before, "kein zweiter Claude-Aufruf");
  assert.equal($("#draft-bar"), null);
  answer();
  await waitFor(() => win.document.body.textContent.includes("Antwort auf die Frage."));
  $('[data-act="other-simple"]').click(); // danach ist die Sperre frei
  await waitFor(() => $("#draft-bar"));
});

test("C2: «Anders erklären» läuft: eine Frage wird nicht gestellt und bleibt im Feld", async () => {
  let release; const calls = [];
  const sample = async (input) => {
    const s = String(input); calls.push(s.slice(0, 60));
    if (s.includes('"steps"') && !s.includes("Beantworte die Frage")) return new Promise((r) => { release = () => r({ text: OTHER }); });
    return { text: JSON.stringify({ answer: "Antwort." }) };
  };
  const { $ } = await open({ sample });
  $('[data-act="other-simple"]').click();
  await waitFor(() => typeof release === "function");
  const before = calls.length;
  $("#ask-input").value = "Wozu der Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#lesson-msg").textContent === BUSY);
  assert.equal(calls.length, before); assert.equal($("#ask-input").value, "Wozu der Pool?");
  release();
  await waitFor(() => $("#draft-bar"));
});

test("Englisch: die Meldung der gemeinsamen Sperre ist übersetzt", async () => {
  const { EN } = await import("../src/i18n-en.js");
  assert.ok(new Map(EN).get(BUSY));
});
