import test from "node:test";
import assert from "node:assert/strict";
import { wordsOf, wordAtChar, createWordClock, findWord, plain } from "../src/word-sync.js";
import { createVoice } from "../src/voice.js";
import { fakeSynth, FakeUtterance, fakeTts, fakeTimer } from "./fakes.js";

const tick = () => new Promise((r) => setTimeout(r, 5));

test("wordsOf: Wörter mit Lage im Text", () => {
  assert.deepEqual(wordsOf(" Der  Benutzer meldet."), [{ text: "Der", start: 1, end: 4 }, { text: "Benutzer", start: 6, end: 14 }, { text: "meldet.", start: 15, end: 22 }]);
  assert.deepEqual(wordsOf(""), []);
});
test("wordAtChar: Zeichen → Wort, zwischen Wörtern das folgende", () => {
  const w = wordsOf("Der Benutzer meldet sich an.");
  assert.equal(wordAtChar(w, 0), 0); assert.equal(wordAtChar(w, 4), 1); assert.equal(wordAtChar(w, 3), 1); assert.equal(wordAtChar(w, 99), 4);
});
test("Schätzung: Wörter kommen gleichmässig über die Dauer, Pause hält an, Fortsetzen macht weiter", () => {
  const timer = fakeTimer(), got = [];
  const words = wordsOf("aaaa bbbb cccc dddd"); // Anfänge 0, 5, 10, 15 von 19 Zeichen
  const c = createWordClock({ words, durationMs: 1900, timer, onWord: (k, rest) => got.push([k, Math.round(rest)]) });
  c.start();
  assert.deepEqual(got, [[0, 1900]]);
  timer.advance(500); assert.deepEqual(got.map((g) => g[0]), [0, 1]);
  c.pause(); timer.advance(5000); assert.equal(got.length, 2);
  c.resume(); timer.advance(500); assert.deepEqual(got.map((g) => g[0]), [0, 1, 2]);
  assert.equal(got[2][1], 900);
  c.stop(); timer.advance(5000); assert.equal(got.length, 3);
});
test("findWord: ganze Beschriftung, erstes Wort ab 4 Zeichen, Wortanfang, Gross/Klein und Satzzeichen egal", () => {
  const w = (t) => wordsOf(t);
  assert.deepEqual(findWord("Benutzer", w("Die Anmeldung des Benutzers dauert.")), { at: 3, len: 1 });
  assert.deepEqual(findWord("Host Pool", w("Er landet im Host Pool.")), { at: 3, len: 2 });
  assert.deepEqual(findWord("Profil-Container", w("Dort liegt der profil-container.")), { at: 3, len: 1 });
  assert.deepEqual(findWord("Session Host Pool", w("Jeder Session wird zugeteilt.")), { at: 1, len: 1 });
  assert.equal(findWord("Der Host", w("Hier steht der Server.")), null); // erstes Wort zu kurz, ganze Beschriftung fehlt
  assert.equal(findWord("A", w("An einem Tag.")), null);
  assert.deepEqual(findWord("VDA", w("Der VDA startet.")), { at: 1, len: 1 });
  assert.equal(findWord("", w("Text")), null);
  assert.equal(plain("«Pool.»"), "pool");
});

test("eingebaute Stimme: boundary-Ereignisse melden das Wort (charIndex → Wortindex)", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const timer = fakeTimer(), words = [];
  const v = createVoice({ synth, Utterance: FakeUtterance, mode: "system", timer });
  const done = v.speak([{ text: "Der Benutzer meldet sich an." }], { onWord: (i, w) => words.push([i, w]) });
  await tick();
  const u = synth.pending[0];
  assert.deepEqual(words, [[0, 0]]); // Schätzung beginnt, bis die erste Grenze kommt
  u.onboundary({ name: "word", charIndex: 4 }); u.onboundary({ name: "sentence", charIndex: 0 }); u.onboundary({ name: "word", charIndex: 13 });
  timer.advance(10000); // die Schätzung schweigt, sobald echte Grenzen kommen
  assert.deepEqual(words, [[0, 0], [0, 1], [0, 2]]);
  u.onend(); assert.equal(await done, "done");
});
test("Stimme aus: Wort-Takt aus der bekannten Dauer; Pause hält ihn an", async () => {
  const timer = fakeTimer(), words = [];
  let release; const wait = () => new Promise((r) => { release = r; });
  const v = createVoice({ mode: "off", wait, timer });
  const done = v.speak([{ text: "eins zwei drei vier" }], { onWord: (i, w) => words.push(w) });
  await tick();
  assert.deepEqual(words, [0]);
  timer.advance(400); assert.deepEqual(words, [0, 1]); // Dauer 1500 ms, «zwei» bei 5/19
  v.pause(); timer.advance(3000); assert.deepEqual(words, [0, 1]);
  v.resume(); timer.advance(1100); assert.deepEqual(words, [0, 1, 2, 3]);
  release(); assert.equal(await done, "done");
});
test("Natürliche Stimme: Schätzung je Zeile, angehalten mit der Pause; ohne onWord keine Uhr", async () => {
  const timer = fakeTimer(), words = [];
  const tts = fakeTts(); let finish; tts.speak = async (lines) => { tts.calls.push(lines); tts.cb({ id: lines[0].id }); await new Promise((r) => { finish = r; }); };
  tts.onLine = (cb) => { tts.cb = cb; };
  const v = createVoice({ tts, mode: "claude", timer });
  const done = v.speak([{ text: "eins zwei" }], { onWord: (i, w) => words.push([i, w]) });
  await tick();
  assert.deepEqual(words, [[0, 0]]);
  v.pause(); timer.advance(100000); assert.deepEqual(words, [[0, 0]]);
  v.resume(); timer.advance(100000); assert.deepEqual(words, [[0, 0], [0, 1]]);
  finish(); assert.equal(await done, "done");
  const quiet = createVoice({ tts, mode: "claude", timer });
  const d2 = quiet.speak([{ text: "eins zwei" }]); await tick(); finish(); assert.equal(await d2, "done");
});
