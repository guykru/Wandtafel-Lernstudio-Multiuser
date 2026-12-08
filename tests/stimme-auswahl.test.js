// Eingebaute Stimme ohne eigene Wahl (7.12.2026): die beste Stimme der Sprache, natürliche und weibliche zuerst;
// nie eine Stimme einer anderen Sprache (eine englische Stimme las sonst Deutsch mit englischer Aussprache).
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice, bestSystemVoice } from "../src/voice.js";
import { fakeSynth, FakeUtterance, noWait } from "./fakes.js";

const v = (name, lang, voiceURI = name) => ({ name, lang, voiceURI });
const EDGE = [
  v("Microsoft David - English (United States)", "en-US"), v("Microsoft Zira - English (United States)", "en-US"),
  v("Microsoft Stefan - German (Germany)", "de-DE"), v("Microsoft Hedda - German (Germany)", "de-DE"),
  v("Microsoft Katja Online (Natural) - German (Germany)", "de-DE"), v("Microsoft Conrad Online (Natural) - German (Germany)", "de-DE"),
  v("Microsoft Leni Online (Natural) - German (Switzerland)", "de-CH"), v("Microsoft Ava Online (Natural) - English (United States)", "en-US"),
  v("Microsoft Andrew Online (Natural) - English (United States)", "en-US"),
];

test("beste Stimme: natürliche weibliche Stimme der Sprache, bei Gleichstand die Region", () => {
  assert.equal(bestSystemVoice(EDGE, "de-CH").name, "Microsoft Leni Online (Natural) - German (Switzerland)");
  assert.equal(bestSystemVoice(EDGE, "de-DE").name, "Microsoft Katja Online (Natural) - German (Germany)");
  assert.equal(bestSystemVoice(EDGE, "en-US").name, "Microsoft Ava Online (Natural) - English (United States)");
  assert.equal(bestSystemVoice(EDGE.slice(0, 4), "de-CH").name, "Microsoft Hedda - German (Germany)", "ohne natürliche: die weibliche");
  assert.equal(bestSystemVoice([v("Google Deutsch", "de-DE"), v("Microsoft Stefan - German (Germany)", "de-DE")], "de-CH").name, "Google Deutsch");
  assert.equal(bestSystemVoice([v("Google UK English Male", "en-GB"), v("Google UK English Female", "en-GB")], "en-US").name, "Google UK English Female");
  assert.equal(bestSystemVoice(EDGE.slice(0, 2), "de-CH"), null, "keine deutsche Stimme: keine");
  assert.equal(bestSystemVoice([v("Anna", "de_DE")], "de-CH").name, "Anna", "Unterstrich in der Sprache");
});

test("ohne Stimme der Sprache: der Satz läuft ohne Ton, der Hinweis kommt einmal", async () => {
  const synth = fakeSynth(); synth.voices = EDGE.slice(0, 2);
  const notes = [];
  const voice = createVoice({ synth, mode: "system", Utterance: FakeUtterance, wait: noWait, onNotice: (code, info) => notes.push([code, info.language]) });
  const seen = [];
  await voice.speak([{ text: "Die Wärmepumpe holt Wärme von draussen.", language: "de" }, { text: "The heat pump moves heat.", language: "en" }, { text: "Und gibt sie ins Haus ab.", language: "de" }], { onLine: (i) => seen.push(i) });
  assert.deepEqual(seen, [0, 1, 2], "jede Zeile wird gemeldet");
  assert.deepEqual(synth.spoken.map((u) => [u.text, u.voice?.name]), [["The heat pump moves heat.", "Microsoft Zira - English (United States)"]]);
  assert.deepEqual(notes, [["no_voice", "de"]]);
});

test("Stimmen noch nicht geladen: wie bisher wählt der Browser nach der Sprache", async () => {
  const synth = fakeSynth();
  const voice = createVoice({ synth, mode: "system", Utterance: FakeUtterance, wait: noWait });
  await voice.speak([{ text: "Ein Satz.", language: "de" }], { onLine() {} });
  assert.equal(synth.spoken[0].voice, undefined);
  assert.equal(synth.spoken[0].lang, "de-CH");
});
