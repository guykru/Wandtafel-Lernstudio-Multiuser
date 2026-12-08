// Stimme je Sprache (7.12.2026): natürliche Stimme und eingebaute Stimme lassen sich für Deutsch und Englisch einzeln wählen.
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { naturalList } from "../src/voice-choice.js";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeTts, fakeSynth, FakeUtterance, VOICES, noWait } from "./fakes.js";

const startApp = (o) => startStepwise(startAppRaw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-07T11:00:00Z");
const NATURAL = { de: [{ id: "de-DE-SeraphinaMultilingualNeural", name: "Seraphina" }, { id: "de-CH-LeniNeural", name: "Leni (Schweiz)" }], en: [{ id: "en-US-AvaMultilingualNeural", name: "Ava" }, { id: "en-GB-SoniaNeural", name: "Sonia (UK)" }] };
const platformTts = () => Object.assign(fakeTts(), { voices: NATURAL });
async function boot({ caps = {}, hash = "", prepare } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (prepare) prepare(win);
  if (hash) win.location.hash = hash;
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const change = (win, el, value) => { el.value = value; el.dispatchEvent(new win.Event("change", { bubbles: true })); };
const withSynth = (synth) => (win) => { synth.voices = VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; };

test("natürliche Stimme: die Wahl je Sprache geht mit, wenn die Plattform ihre Stimmen nennt", async () => {
  const tts = platformTts();
  const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait, naturalVoice: () => ({ de: "de-CH-LeniNeural", en: "en-GB-SoniaNeural" }) });
  assert.equal(v.naturalVoices(), NATURAL);
  await v.speak([{ text: "Ein Satz.", language: "de" }]);
  assert.deepEqual(tts.opts[0], { language: "de", voice: "buttery", voices: { de: "de-CH-LeniNeural", en: "en-GB-SoniaNeural" } });
  await v.speak([{ text: "Probe.", language: "en" }], { naturalVoices: { en: "en-US-AvaMultilingualNeural" } });
  assert.deepEqual(tts.opts.at(-1).voices, { de: "de-CH-LeniNeural", en: "en-US-AvaMultilingualNeural" }, "einmalige Wahl (Probehören) gilt nur hier");
});

test("natürliche Stimme: ohne Liste der Plattform (claude.ai) bleibt der Aufruf wie bisher", async () => {
  const tts = fakeTts();
  const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait, naturalVoice: () => ({ de: "x" }) });
  assert.equal(v.naturalVoices(), null);
  await v.speak([{ text: "Ein Satz.", language: "de" }]);
  assert.deepEqual(tts.opts[0], { language: "de", voice: "buttery" });
});

test("eingebaute Stimme: Deutsch und Englisch je mit eigener Wahl", async () => {
  const synth = fakeSynth(); synth.voices = VOICES;
  const v = createVoice({ synth, mode: "system", Utterance: FakeUtterance, wait: noWait, systemVoice: "com.apple.voice.compact.de-DE.Anna", systemVoiceEn: "com.apple.voice.compact.en-US.Samantha" });
  assert.deepEqual(v.systemVoices("en").map((x) => x.name), ["Samantha"]);
  await v.speak([{ text: "Erster Satz.", language: "de" }, { text: "Second line.", language: "en" }], { onLine() {} });
  assert.deepEqual(synth.spoken.map((u) => u.voice?.name), ["Anna", "Samantha"]);
  v.setSystemVoice("com.apple.voice.premium.de-DE.Petra", "de");
  v.setSystemVoice("gibt-es-nicht", "en");
  await v.speak([{ text: "Dritter.", language: "de" }, { text: "Fourth.", language: "en" }], { onLine() {} });
  assert.deepEqual(synth.spoken.slice(2).map((u) => u.voice?.name), ["Petra (Premium)", "Samantha"], "unbekannte Wahl: die beste Stimme der Sprache");
});

test("Liste der Plattform wird geprüft: nur Einträge mit gültiger Kennung", () => {
  assert.deepEqual(naturalList({ de: [{ id: "ok-1", name: "Gut" }, { id: "<script>", name: "x" }, null, { name: "ohne" }, { id: "nur-id" }] }, "de"), [{ id: "ok-1", name: "Gut" }, { id: "nur-id", name: "nur-id" }]);
  assert.deepEqual(naturalList(null, "de"), []);
  assert.deepEqual(naturalList({ de: "kein Array" }, "de"), []);
});

test("Einstellungen: natürliche Stimme je Sprache wählen, probehören und speichern", async () => {
  const db = fakeDb(), tts = platformTts();
  const { win, $, $$ } = await boot({ caps: { db, tts }, hash: "#profil" });
  assert.deepEqual($$("#set-natural-voice-de option").map((o) => [o.value, o.textContent]), [["de-DE-SeraphinaMultilingualNeural", "Seraphina"], ["de-CH-LeniNeural", "Leni (Schweiz)"]]);
  assert.deepEqual($$("#set-natural-voice-en option").map((o) => o.value), ["en-US-AvaMultilingualNeural", "en-GB-SoniaNeural"]);
  assert.equal($("#set-claude-voice"), null, "die vier Stimmen von claude.ai fehlen hier");
  assert.match($("#set-voice-group").textContent, /Natürliche Stimme \(Deutsch\).*Natürliche Stimme \(Englisch\)/s);
  change(win, $("#set-natural-voice-de"), "de-CH-LeniNeural");
  await waitFor(() => db.data.get("settings/main")?.naturalVoiceDe === "de-CH-LeniNeural");
  change(win, $("#set-natural-voice-en"), "en-GB-SoniaNeural");
  await waitFor(() => db.data.get("settings/main")?.naturalVoiceEn === "en-GB-SoniaNeural");
  $('[data-act="preview-natural-voice-en"]').click();
  await waitFor(() => tts.calls.length === 1);
  assert.equal(tts.calls[0][0].language, "en");
  assert.equal(tts.opts[0].voices.en, "en-GB-SoniaNeural");
});

test("Einstellungen: gespeicherte natürliche Stimmen gelten in der Lektion", async () => {
  const db = fakeDb(), tts = platformTts();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, naturalVoiceDe: "de-CH-LeniNeural", naturalVoiceEn: "en-GB-SoniaNeural" });
  const { win, $ } = await boot({ caps: { db, tts } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => tts.opts.length > 0, { timeout: 3000 });
  assert.deepEqual(tts.opts[0].voices, { de: "de-CH-LeniNeural", en: "en-GB-SoniaNeural" });
});

test("Einstellungen: eingebaute Stimme auch für Englisch wählen und speichern", async () => {
  const db = fakeDb(), synth = fakeSynth();
  const { win, $, $$ } = await boot({ caps: { db }, hash: "#profil", prepare: withSynth(synth) });
  assert.deepEqual($$("#set-system-voice-en option").map((o) => o.textContent), ["Automatisch (beste Stimme)", "Samantha"]);
  change(win, $("#set-system-voice-en"), "com.apple.voice.compact.en-US.Samantha");
  await waitFor(() => db.data.get("settings/main")?.systemVoiceEn === "com.apple.voice.compact.en-US.Samantha");
  $('[data-act="preview-voice-en"]').click(); await tick();
  assert.equal(synth.spoken.at(-1).voice.name, "Samantha");
  assert.equal(synth.spoken.at(-1).text, "This is how this voice sounds at the board.");
});
