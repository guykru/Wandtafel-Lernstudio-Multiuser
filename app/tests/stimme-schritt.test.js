// Deutsch bleibt Deutsch, Schritt für Schritt anhören (1.12.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { createPlayer } from "../src/player.js";
import { validateLesson } from "../src/schema.js";
import { fakeTts, FakeUtterance, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";

test("Natürliche Stimme: jeder Aufruf nennt die Sprache, nicht nur die Zeile", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Attack simulation training ist ein Teil von Microsoft Defender for Office 365." }, { text: "Der Admin plant die Simulation." }]);
  assert.equal(tts.calls.length, 1);
  assert.equal(tts.opts[0]?.language, "de");
  assert.ok(tts.calls[0].every((l) => l.language === "de"));
});
test("Natürliche Stimme: wechselt die Sprache, beginnt ein neuer Aufruf mit eigener Sprache", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Das ist deutsch.", language: "de" }, { text: "This is English.", language: "en" }, { text: "Und wieder deutsch.", language: "de" }]);
  assert.deepEqual(tts.opts.map((o) => o.language), ["de", "en", "de"]);
  assert.deepEqual(tts.calls.map((c) => c.length), [1, 1, 1]);
});
test("Natürliche Stimme: das Tempo bleibt neben der Sprache erhalten", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Hallo und willkommen." }], { rate: 1.2 });
  assert.deepEqual(tts.opts[0], { rate: 1.2, language: "de", voice: "buttery" }); // seit 2.12.2026 nennt jede Lesung die natürliche Stimme
});

function setupPlay(opts) {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const mk = () => win.document.createElement("div");
  const steps = [];
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, onStep: (i) => steps.push(i), listenThrough: () => true, ...opts });
  return { player, steps, last: lesson.steps.length - 1 };
}
// Uhr, die bei jedem Ablesen 100 s weiterläuft: Diese Tests schicken grosse Positionen sofort; die Prüfung auf Plausibilität (2.12.2026) soll hier nicht greifen.
const runningClock = () => { let t = 0; return () => (t += 100000); };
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
  assert.equal(attachedText(["12b", "12c"], "T"), "Die Antwort ist jetzt fester Teil der Lektion: Schritte 12b und 12c, gleich nach Schritt 12a. Du findest sie unter «Inhalt».");
  assert.equal(attachedText(["4b"], "T"), "Die Antwort ist jetzt fester Teil der Lektion: Schritt 4b «T», gleich nach Schritt 4a. Du findest ihn unter «Inhalt».");
  assert.equal(attachedText(["4a", "4b"], "T"), "Die Antwort ist jetzt fester Teil der Lektion: Schritte 4a und 4b, gleich nach Schritt 4. Du findest sie unter «Inhalt».");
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

// Hörtest Guy (1.12.2026): Nur der ganze Schritt als EIN zusammenhängender Text bleibt deutsch (Variante D).
function posTts() {
  let onLine = () => {}, onPos = () => {};
  const t = { calls: [], opts: [], onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(lines, opts) { t.calls.push(lines); t.opts.push(opts);
      for (const l of lines) { onLine({ line: 0, id: l.id }); for (let ms = 0; ms <= l.text.length * 70; ms += 200) { onPos({ ms, line: 0 }); await Promise.resolve(); } } } };
  return t;
}
const THREE = [{ text: "Eine Training campaign weist Training ohne Simulation zu." }, { text: "Die Microsoft Graph API liefert die Daten an ein eigenes Tool." }, { text: "Für Attack simulation training gibt es keine PowerShell-Cmdlets." }];
test("Natürliche Stimme: der ganze Schritt geht als ein zusammenhängender Text hinaus; die Sätze werden trotzdem der Reihe nach gemeldet", async () => {
  const tts = posTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  const seen = [];
  assert.equal(await v.speak(THREE, { onLine: (i) => seen.push(i) }), "done");
  assert.equal(tts.calls.length, 1);
  assert.equal(tts.calls[0].length, 1, "eine einzige Zeile");
  assert.equal(tts.calls[0][0].text, THREE.map((l) => l.text).join(" "));
  assert.equal(tts.calls[0][0].language, "de"); assert.equal(tts.opts[0].language, "de");
  assert.deepEqual(seen, [0, 1, 2]);
});
test("Natürliche Stimme als Block: eine andere Sprache und die Längengrenze beginnen einen neuen Text", async () => {
  const tts = posTts(); const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  const seen = [];
  await v.speak([{ text: "Das ist deutsch.", language: "de" }, { text: "This is English.", language: "en" }, { text: "a".repeat(1500) + ".", language: "de" }, { text: "b".repeat(1500) + ".", language: "de" }], { onLine: (i) => seen.push(i) });
  assert.deepEqual(tts.calls.map((c) => c[0].language), ["de", "en", "de", "de"]);
  assert.ok(tts.calls.every((c) => c.length === 1 && c[0].text.length <= 2000));
  assert.deepEqual(seen, [0, 1, 2, 3]);
});
test("Natürliche Stimme als Block: bricht der Text ab, geht es beim zuletzt begonnenen Satz weiter", async () => {
  let onLine = () => {}, onPos = () => {}; const calls = [];
  const tts = { onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(lines) { calls.push(lines[0].text); onLine({ line: 0, id: lines[0].id });
      if (calls.length === 1) { onPos({ ms: 60000, line: 0 }); throw { code: "upstream_error" }; } } };
  const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  assert.equal(await v.speak(THREE, {}), "done");
  assert.equal(calls[1], THREE[2].text, "zweiter Versuch ab dem letzten begonnenen Satz");
});
test("Natürliche Stimme als Block: eine abgelöste Lesung nimmt der neuen die Satz-Schätzung nicht weg", async () => {
  let onLine = () => {}, onPos = () => {}; const pending = [];
  const tts = { onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {}, stop() { const x = pending.shift(); if (x) setTimeout(() => x[1]({ code: "stopped", reason: "replaced" }), 1); }, pause() {}, resume() {},
    speak(lines) { onLine({ line: 0, id: lines[0].id }); return new Promise((res, rej) => pending.push([res, rej])); } };
  const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  v.speak(THREE, {}); await new Promise((r) => setTimeout(r, 2));
  const seen = []; const p = v.speak(THREE, { onLine: (i) => seen.push(i) });
  await new Promise((r) => setTimeout(r, 5));
  onPos({ ms: 5000, line: 0 });
  assert.deepEqual(seen, [0, 1], "Satz 2 beginnt nach der gehörten Zeit, nicht erst am Schluss");
  pending.at(-1)[0](); await p;
});
test("Natürliche Stimme als Block: ein Tempowechsel mitten im Text lässt keinen Satz vorspringen", async () => {
  let onLine = () => {}, onPos = () => {}; let done;
  const tts = { onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {}, stop() {}, pause() {}, resume() {}, setRate() {},
    speak(lines) { onLine({ line: 0, id: lines[0].id }); return new Promise((r) => { done = r; }); } };
  const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  const seen = []; const p = v.speak(THREE, { onLine: (i) => seen.push(i), rate: 1 });
  await new Promise((r) => setTimeout(r, 2));
  onPos({ ms: 2300, line: 0 }); // rund 37 von 58 Zeichen des ersten Satzes
  v.setRate(1.5);
  onPos({ ms: 2400, line: 0 });
  assert.deepEqual(seen, [0], "die schon gehörte Zeit zählt im alten Tempo");
  onPos({ ms: 3600, line: 0 });
  assert.deepEqual(seen, [0, 1]);
  done(); await p;
});
test("Natürliche Stimme als Block: gemessenes Tempo (57 ms pro Zeichen, Messung Guy 1.12.2026) – der nächste Satz erscheint nicht verspätet", async () => {
  let onLine = () => {}, onPos = () => {}; let done;
  const tts = { onLine(cb) { onLine = cb; }, onPosition(cb) { onPos = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    speak(lines) { onLine({ line: 0, id: lines[0].id }); return new Promise((r) => { done = r; }); } };
  const v = createVoice({ tts, synth: null, mode: "claude", Utterance: FakeUtterance, wait: noWait, clock: runningClock() });
  const seen = []; const p = v.speak(THREE, { onLine: (i) => seen.push(i) });
  await new Promise((r) => setTimeout(r, 2));
  onPos({ ms: 3000, line: 0 }); assert.deepEqual(seen, [0], "noch im ersten Satz (58 Zeichen ≈ 3,3 s)");
  onPos({ ms: 3310, line: 0 }); assert.deepEqual(seen, [0, 1], "Satz 2 beginnt bei rund 3,3 s, nicht erst bei 3,6 s");
  done(); await p;
});

test("Schritt für Schritt: ein neuer Player übernimmt die Wahl, ohne von selbst loszuspielen", () => {
  const { player } = setupPlay({ stepwise: true });
  assert.equal(player.stepping(), true); assert.equal(player.isThrough(), false); assert.equal(player.state().playing, false);
});
