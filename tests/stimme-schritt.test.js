// Deutsch bleibt Deutsch, Schritt für Schritt anhören (1.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { createPlayer } from "../src/player.js";
import { validateLesson } from "../src/schema.js";
import { fakeTts, FakeUtterance, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";

test("Claude-Stimme: jeder Aufruf nennt die Sprache, nicht nur die Zeile", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Attack simulation training ist ein Teil von Microsoft Defender for Office 365." }, { text: "Der Admin plant die Simulation." }]);
  assert.deepEqual(tts.opts.map((o) => o?.language), ["de", "de"]);
  assert.ok(tts.calls.flat().every((l) => l.language === "de"));
});
test("Claude-Stimme: wechselt die Sprache, beginnt ein neuer Aufruf mit eigener Sprache", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Das ist deutsch.", language: "de" }, { text: "This is English.", language: "en" }, { text: "Und wieder deutsch.", language: "de" }]);
  assert.deepEqual(tts.opts.map((o) => o.language), ["de", "en", "de"]);
  assert.deepEqual(tts.calls.map((c) => c.length), [1, 1, 1]);
});
test("Claude-Stimme: das Tempo bleibt neben der Sprache erhalten", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Hallo und willkommen." }], { rate: 1.2 });
  assert.deepEqual(tts.opts[0], { rate: 1.2, language: "de" });
});

function setupPlay(opts) {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const mk = () => win.document.createElement("div");
  const steps = [];
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, onStep: (i) => steps.push(i), listenThrough: () => true, ...opts });
  return { player, steps, last: lesson.steps.length - 1 };
}
const settle = () => new Promise((r) => setTimeout(r, 40));

test("Schritt für Schritt: hält trotz «am Stück» am Ende jedes Schritts, «Wiedergabe» spielt den nächsten", async () => {
  const { player, steps } = setupPlay();
  player.stepByStep(true);
  assert.equal(player.stepping(), true);
  assert.equal(player.isThrough(), false);
  await waitFor(() => !player.state().playing && player.stepDone()); await settle();
  assert.equal(player.state().index, 0, "bleibt beim ersten Schritt");
  player.play(); await waitFor(() => player.state().index === 1); await waitFor(() => !player.state().playing && player.stepDone()); await settle();
  assert.equal(player.state().index, 1, "hält wieder");
  assert.deepEqual([...new Set(steps)], [0, 1]);
});
test("Schritt für Schritt: einschalten spielt nichts nochmals, sondern macht dort weiter, wo die Wiedergabe steht", async () => {
  const { player, steps, last } = setupPlay();
  player.go(0); assert.equal(player.state().playing, true);
  player.stepByStep(true); await waitFor(() => !player.state().playing && player.stepDone()); await settle();
  assert.deepEqual(steps, [0], "der laufende Schritt beginnt nicht von vorn");
  assert.equal(player.state().index, 0, "hält am Ende des laufenden Schritts");
  player.stepByStep(false);
  assert.equal(player.stepping(), false); assert.equal(player.isThrough(), true);
  player.play(); await waitFor(() => player.state().index === last && !player.state().playing);
});
test("Schritt für Schritt: «Am Stück anhören» schaltet es aus", () => {
  const { player } = setupPlay();
  player.stepByStep(true); player.listenAll();
  assert.equal(player.stepping(), false);
});

import { attachedText } from "../src/branch-view.js";
test("Meldung nach dem Anhängen sagt, wo der Schritt steht", () => {
  assert.equal(attachedText(["4a"], "Payload ist die simulierte Phishing-Nachricht"), "Die Antwort ist jetzt fester Teil der Lektion: Schritt 4a «Payload ist die simulierte Phishing-Nachricht», gleich nach Schritt 4. Du findest ihn unter «Inhalt».");
  assert.equal(attachedText(["12b", "12c"], "T"), "Die Antwort ist jetzt fester Teil der Lektion: Schritte 12b und 12c, gleich nach Schritt 12. Du findest sie unter «Inhalt».");
});

test("Schritt für Schritt: hält am letzten Schritt einer wachsenden Lektion; «Wiedergabe» spielt den neuen Schritt", async () => {
  const raw = validateLesson(sampleLesson()).lesson;
  const win = makeDom(); const svg = makeSvg(win); const mk = () => win.document.createElement("div");
  const player = createPlayer({ lesson: raw, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, listenThrough: () => true });
  const last = raw.steps.length - 1;
  player.show(last); player.stepByStep(true);
  player.go(last); await waitFor(() => !player.state().playing && player.stepDone()); await settle();
  raw.steps.push(structuredClone(raw.steps[0]));
  player.play(); await waitFor(() => player.state().index === last + 1);
});

test("Claude-Stimme: jeder Satz ist ein eigener Aufruf, damit ein englisch gelesener Satz nicht auf die nächsten abfärbt", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  const seen = [];
  await v.speak([{ text: "Eine Training campaign weist Training ohne Simulation zu." }, { text: "Die Microsoft Graph API liefert die Daten an ein eigenes Tool." }, { text: "Für Attack simulation training gibt es keine PowerShell-Cmdlets." }], { onLine: (i) => seen.push(i) });
  assert.deepEqual(tts.calls.map((c) => c.map((l) => l.id)), [["0"], ["1"], ["2"]]);
  assert.deepEqual(seen, [0, 1, 2]);
});
