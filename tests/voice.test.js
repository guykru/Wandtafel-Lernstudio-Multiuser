import test from "node:test";
import assert from "node:assert/strict";
import { createVoice } from "../src/voice.js";
import { fakeTts, fakeSynth, FakeUtterance, noWait, VOICES } from "./fakes.js";

const mixed = [{ text: "Erste Zeile.", language: "de" }, { text: "Second line.", language: "en" }];
const lines = [{ text: "Erste Zeile.", language: "de" }, { text: "Zweite Zeile.", language: "de" }];
const mk = (o) => createVoice({ Utterance: FakeUtterance, wait: noWait, ...o });

test("claude: übergibt Zeilen mit language und meldet onLine in Reihenfolge", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  const seen = [];
  const r = await v.speak([lines[0], { text: "Second line.", language: "en" }], { onLine: (i) => seen.push(i) });
  assert.equal(r, "done");
  assert.deepEqual(seen, [0, 1]);
  assert.equal(tts.calls[0][0].text, "Erste Zeile.");
  assert.equal(tts.calls[1][0].language, "en"); // eine andere Sprache ist ein eigener Aufruf
});
test("tts null und mode claude → fällt auf system", async () => {
  const synth = fakeSynth(); const v = mk({ tts: null, synth, mode: "claude" });
  assert.deepEqual(v.available(), ["system", "off"]);
  await v.speak(lines, { onLine() {} });
  assert.equal(synth.spoken.length, 2);
});
test("system: eine Utterance pro Zeile, lang de-CH bei 'de', en-US bei 'en'", async () => {
  const synth = fakeSynth(); const v = mk({ tts: fakeTts(), synth, mode: "system" });
  const seen = [];
  await v.speak(mixed, { onLine: (i) => seen.push(i) });
  assert.deepEqual(synth.spoken.map((u) => u.lang), ["de-CH", "en-US"]);
  assert.deepEqual(seen, [0, 1]);
});
test("rate_limited → kein Ausweichen auf die eingebaute Stimme: der Schritt läuft ohne Ton zu Ende", async () => {
  const tts = fakeTts({ fail: "rate_limited" }); const synth = fakeSynth(); const shown = [];
  const v = mk({ tts, synth, mode: "claude" });
  const r = await v.speak(lines, { onLine: (i) => shown.push(i) });
  assert.equal(r, "done"); assert.equal(tts.calls.length, 1); assert.equal(synth.spoken.length, 0);
  assert.deepEqual(shown, [0, 1]);
  assert.deepEqual(v.available(), ["claude", "system", "off"]);
  assert.equal(v.wanted(), "claude");
});
test("über 2000 Zeichen wird in mehrere tts-Aufrufe geteilt, keiner über 2000", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  const long = "Ein Satz mit Inhalt. ".repeat(150);
  const seen = [];
  await v.speak([{ text: long, language: "de" }, { text: "Ende.", language: "de" }], { onLine: (i) => seen.push(i) });
  assert.ok(tts.calls.length >= 2);
  for (const c of tts.calls) assert.ok(c.reduce((n, l) => n + l.text.length, 0) <= 2000);
  assert.deepEqual(seen, [0, 1]);
});
test("off oder keine Stimme: onLine für jede Zeile, dann done", async () => {
  const v = mk({ tts: null, synth: null, mode: "claude" });
  assert.deepEqual(v.available(), ["off"]);
  const seen = [];
  assert.equal(await v.speak(lines, { onLine: (i) => seen.push(i) }), "done");
  assert.deepEqual(seen, [0, 1]);
});
test("stop() löst speak mit 'stopped' auf", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  const p = v.speak(lines, { onLine() {} });
  await Promise.resolve();
  v.stop();
  assert.equal(await p, "stopped");
  assert.equal(synth.cancelled, 1);
});
test("neues speak() beendet das laufende mit 'stopped'", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  const p1 = v.speak(lines, { onLine() {} });
  await Promise.resolve();
  synth.auto = true;
  const p2 = v.speak(lines, { onLine() {} });
  assert.equal(await p1, "stopped"); assert.equal(await p2, "done");
  assert.equal(synth.cancelled, 1);
});
test("leere Zeilenliste → done", async () => {
  assert.equal(await mk({ tts: fakeTts(), synth: null, mode: "claude" }).speak([], { onLine() {} }), "done");
});
test("ausdrücklich gewählte Systemstimme: stop() stoppt sie", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: fakeTts({ fail: "rate_limited" }), synth, mode: "system" });
  const p = v.speak(lines, { onLine() {} });
  await new Promise((r) => setTimeout(r, 2));
  assert.equal(synth.spoken.length, 1);
  v.stop();
  assert.equal(await p, "stopped");
  assert.equal(synth.cancelled, 1);
});
test("speak() nach pause() hebt die Pause der Systemstimme auf", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const v = mk({ tts: null, synth, mode: "system" });
  v.speak(lines, { onLine() {} }); await Promise.resolve();
  v.pause(); synth.auto = true;
  const r = await v.speak(lines, { onLine() {} });
  assert.equal(r, "done"); assert.ok(synth.resumed >= 1);
});
test("neues speak() stoppt eine laufende Natürliche Stimme ausdrücklich", async () => {
  const tts = fakeTts(); let release; tts.speak = (l) => { tts.calls.push(l); return new Promise((r) => { release = r; }); };
  const v = mk({ tts, synth: null, mode: "claude" });
  const p1 = v.speak(lines, { onLine() {} }); await Promise.resolve();
  tts.speak = async (l) => { tts.calls.push(l); };
  await v.speak(lines, { onLine() {} });
  assert.equal(tts.stopped, 1); assert.equal(await p1, "stopped"); release();
});
test("systemVoices liefert nur deutsche Stimmen, nach Name sortiert", () => {
  const synth = fakeSynth(); synth.voices = VOICES;
  const v = mk({ tts: null, synth, mode: "system" });
  assert.deepEqual(v.systemVoices().map((x) => x.name), ["Anna", "Petra (Premium)"]);
  assert.equal(v.systemVoices()[1].uri, "com.apple.voice.premium.de-DE.Petra");
  assert.deepEqual(mk({ tts: null, synth: null }).systemVoices(), []);
});
test("gewählte Systemstimme gilt für deutsche Zeilen, nicht für andere Sprachen", async () => {
  const synth = fakeSynth(); synth.voices = VOICES;
  const v = mk({ tts: null, synth, mode: "system" });
  v.setSystemVoice("com.apple.voice.premium.de-DE.Petra");
  await v.speak(mixed, { onLine() {} });
  assert.equal(synth.spoken[0].voice.name, "Petra (Premium)");
  assert.equal(synth.spoken[1].voice.name, "Samantha", "englische Zeilen: die beste englische Stimme, nicht die gewählte deutsche (7.12.2026)");
  assert.equal(synth.spoken[1].lang, "en-US");
});
test("unbekannte Systemstimme wird ignoriert", async () => {
  const synth = fakeSynth(); synth.voices = VOICES;
  const v = mk({ tts: null, synth, mode: "system" });
  v.setSystemVoice("gibt-es-nicht");
  await v.speak(lines, { onLine() {} });
  assert.equal(synth.spoken[0].voice.name, "Petra (Premium)", "statt der unbekannten: die beste deutsche Stimme (7.12.2026)");
  assert.equal(synth.spoken[0].lang, "de-DE");
});
test("speak mit mode 'system' nutzt die Systemstimme, auch wenn Claude gewählt ist", async () => {
  const tts = fakeTts(); const synth = fakeSynth();
  const v = mk({ tts, synth, mode: "claude" });
  await v.speak(lines, { onLine() {}, mode: "system" });
  assert.equal(tts.calls.length, 0); assert.equal(synth.spoken.length, 2);
  assert.equal(v.mode(), "claude");
});

// ---------- Natürliche Stimme wechselt nicht mehr unnötig auf die eingebaute ----------
// tts, das der Reihe nach scheitert oder spricht: steps = [{ throw: {code, reason?, retryAfterMs?} } | "ok"]
function scriptedTts(steps) {
  let onLine = () => {};
  const t = { calls: [], onLine(cb) { onLine = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(batch) { t.calls.push(batch); const s = steps.shift() ?? "ok"; if (s !== "ok") throw s.throw; for (const l of batch) { onLine({ line: 0, id: l.id }); await Promise.resolve(); } } };
  return t;
}
test("vom Betrachter oder vom System beendet (Escape, Tab verborgen, Mikrofon): keine Ersatzstimme, die Wiedergabe hält an", async () => {
  for (const reason of ["viewer_stopped", "hidden", "interrupted"]) {
    const synth = fakeSynth(); const tts = scriptedTts([{ throw: { code: "stopped", reason } }]);
    const v = mk({ tts, synth, mode: "claude" });
    assert.equal(await v.speak(lines, { onLine() {} }), "halted", reason);
    assert.equal(synth.spoken.length, 0, reason);
  }
  for (const code of ["busy", "no_gesture"]) {
    const synth = fakeSynth(); const v = mk({ tts: scriptedTts([{ throw: { code } }]), synth, mode: "claude" });
    assert.equal(await v.speak(lines, { onLine() {} }), "halted", code);
    assert.equal(synth.spoken.length, 0, code);
  }
});
test("zu lange pausiert (time_limit): nach «Weiter» spricht wieder die natürliche Stimme ab dem Satz, nicht die eingebaute", async () => {
  const synth = fakeSynth(); const tts = scriptedTts([{ throw: { code: "stopped", reason: "time_limit" } }, "ok"]);
  const v = mk({ tts, synth, mode: "claude" });
  const p = v.speak(lines, { onLine() {} });
  v.pause();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(tts.calls.length, 1);
  v.resume();
  assert.equal(await p, "done");
  assert.equal(tts.calls.length, 2);
  assert.equal(synth.spoken.length, 0);
});
test("kurzer Fehler des Sprachdienstes: ein zweiter Versuch mit der natürlichen Stimme; scheitert auch er, läuft der Schritt ohne Ton – ohne Ersatzstimme", async () => {
  const synth = fakeSynth(); const notes = [];
  const once = scriptedTts([{ throw: { code: "upstream_error" } }, "ok"]);
  const v = mk({ tts: once, synth, mode: "claude", onNotice: (c) => notes.push(c) });
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
  assert.equal(once.calls.length, 2); assert.equal(synth.spoken.length, 0); assert.deepEqual(notes, []);
  const twice = scriptedTts([{ throw: { code: "upstream_error" } }, { throw: { code: "upstream_error" } }]);
  const v2 = mk({ tts: twice, synth, mode: "claude", onNotice: (c) => notes.push(c) });
  assert.equal(await v2.speak(lines, { onLine() {} }), "done");
  assert.equal(synth.spoken.length, 0);
  assert.deepEqual(notes, ["upstream_error"]);
});
test("Limit erreicht: Hinweis mit Wartezeit, die Schritte laufen ohne Ton weiter; kein neuer Versuch pro Schritt, erst nach der Wartezeit wieder die natürliche Stimme", async () => {
  let t = 1000; const synth = fakeSynth(); const notes = []; const shown = [];
  const tts = scriptedTts([{ throw: { code: "rate_limited", retryAfterMs: 30000 } }, "ok"]);
  const v = mk({ tts, synth, mode: "claude", onNotice: (c, info) => notes.push([c, info.retryAfterMs, info.silent]), clock: () => t });
  assert.equal(await v.speak(lines, { onLine: (i) => shown.push(i) }), "done");
  assert.deepEqual(notes, [["rate_limited", 30000, true]]);
  assert.deepEqual(shown, [0, 1]);
  assert.equal(await v.speak(lines, { onLine() {} }), "done"); // nächster Schritt: still, ohne neuen Versuch und ohne zweiten Hinweis
  assert.equal(tts.calls.length, 1); assert.equal(notes.length, 1);
  t += 31000;
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
  assert.equal(tts.calls.length, 2);
  assert.equal(synth.spoken.length, 0);
});
test("ein Text, den die natürliche Stimme ablehnt (invalid_argument): der Schritt läuft still mit Hinweis, keine andere Stimme", async () => {
  const synth = fakeSynth(); const notes = []; const shown = [];
  const v = mk({ tts: scriptedTts([{ throw: { code: "invalid_argument" } }]), synth, mode: "claude", onNotice: (c) => notes.push(c) });
  assert.equal(await v.speak(lines, { onLine: (i) => shown.push(i) }), "done");
  assert.deepEqual(notes, ["invalid_argument"]);
  assert.equal(synth.spoken.length, 0);
  assert.deepEqual(shown, [0, 1]);
});
test("Protokoll: jeder Abbruch der natürlichen Stimme wird mit Zeit, Grund und Folge festgehalten, höchstens 30 Einträge", async () => {
  let t = 5000;
  const v = mk({ tts: scriptedTts([{ throw: { code: "stopped", reason: "hidden" } }, { throw: { code: "rate_limited", retryAfterMs: 1000 } }]), synth: fakeSynth(), mode: "claude", clock: () => t });
  await v.speak(lines, { onLine() {} }); t = 6000;
  await v.speak(lines, { onLine() {} });
  assert.deepEqual(v.log(), [{ at: 5000, code: "stopped", reason: "hidden", outcome: "halted" }, { at: 6000, code: "rate_limited", reason: "", outcome: "silent" }]);
  const many = mk({ tts: fakeTts({ fail: "unavailable" }), synth: null, mode: "claude" });
  for (let i = 0; i < 35; i++) { many.setMode("claude"); await many.speak(lines, { onLine() {} }); }
  assert.equal(many.log().length, 30);
});
test("Vorlesen für die App ausgeschaltet (not_granted): es spricht keine andere Stimme an ihrer Stelle", async () => {
  const synth = fakeSynth(); const notes = [];
  const v = mk({ tts: scriptedTts([{ throw: { code: "not_granted" } }]), synth, mode: "claude", onNotice: (c) => notes.push(c) });
  assert.equal(await v.speak(lines, { onLine() {} }), "halted");
  assert.equal(synth.spoken.length, 0);
  assert.deepEqual(notes, ["not_granted"]);
  assert.equal(v.mode(), "off");
  assert.deepEqual(v.available(), ["system", "off"]);
  v.setMode("system");                           // ausdrücklich gewählt: dann darf die eingebaute sprechen
  await v.speak(lines, { onLine() {} });
  assert.equal(synth.spoken.length, 2);
});

test("time_limit ohne Pause führt nicht in eine Endlosschleife: höchstens ein neuer Versuch, dann hält die Wiedergabe an", async () => {
  const tl = { throw: { code: "stopped", reason: "time_limit" } };
  const tts = scriptedTts([tl, tl, tl, tl, tl, tl]); const synth = fakeSynth();
  const v = mk({ tts, synth, mode: "claude" });
  assert.equal(await v.speak(lines, { onLine() {} }), "halted");
  assert.ok(tts.calls.length <= 2, "Aufrufe: " + tts.calls.length);
  assert.equal(synth.spoken.length, 0);
});
test("beendet mit Grund Limit oder Ausfall zählt wie der Fehler selbst: Hinweis, keine Ersatzstimme, ohne Ton weiter", async () => {
  const synth = fakeSynth(); const notes = [];
  const v = mk({ tts: scriptedTts([{ throw: { code: "stopped", reason: "rate_limited" } }]), synth, mode: "claude", onNotice: (c) => notes.push(c) });
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
  assert.deepEqual(notes, ["rate_limited"]);
  assert.equal(synth.spoken.length, 0);
});
test("nach «ausgeschaltet» versucht eine ausdrückliche Wahl der natürlichen Stimme es wieder", async () => {
  const tts = scriptedTts([{ throw: { code: "not_granted" } }, "ok"]);
  const v = mk({ tts, synth: fakeSynth(), mode: "claude" });
  await v.speak(lines, { onLine() {} });
  assert.equal(v.mode(), "off");
  v.setMode("claude");
  assert.equal(v.mode(), "claude");
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
});
test("Natürliche Stimme in diesem Fenster nicht vorhanden: es spricht die eingebaute, und das lässt sich abfragen", async () => {
  const v = mk({ tts: null, synth: fakeSynth(), mode: "claude" });
  assert.equal(v.mode(), "system");
  assert.equal(v.wanted(), "claude");
});
test("Schalter «bei Limit einspringen» an: die eingebaute Stimme übernimmt mit Hinweis und bleibt bis zum Ende der Wartezeit", async () => {
  let t = 1000; const synth = fakeSynth(); const notes = [];
  const tts = scriptedTts([{ throw: { code: "rate_limited", retryAfterMs: 30000 } }, "ok"]);
  const v = mk({ tts, synth, mode: "claude", fallback: () => true, onNotice: (c, info) => notes.push([c, info.fallback]), clock: () => t });
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
  assert.deepEqual(notes, [["rate_limited", true]]);
  assert.equal(synth.spoken.length, 2);
  await v.speak(lines, { onLine() {} });       // nächster Schritt: gleich die eingebaute, kein neuer Versuch
  assert.equal(tts.calls.length, 1); assert.equal(synth.spoken.length, 4);
  assert.equal(v.log()[0].outcome, "system");
  t += 31000;
  await v.speak(lines, { onLine() {} });
  assert.equal(tts.calls.length, 2); assert.equal(synth.spoken.length, 4);
});
test("Schalter an, aber ohne eingebaute Stimme: ohne Ton weiter; vom Betrachter beendet: es bleibt beim Anhalten", async () => {
  const none = mk({ tts: scriptedTts([{ throw: { code: "rate_limited" } }]), synth: null, mode: "claude", fallback: () => true });
  assert.equal(await none.speak(lines, { onLine() {} }), "done"); // ohne Ton weiter
  const synth = fakeSynth();
  const stopped = mk({ tts: scriptedTts([{ throw: { code: "stopped", reason: "viewer_stopped" } }]), synth, mode: "claude", fallback: () => true });
  assert.equal(await stopped.speak(lines, { onLine() {} }), "halted");
  assert.equal(synth.spoken.length, 0);
});
test("Schalter an: eine ausdrückliche Wahl der natürlichen Stimme versucht es sofort wieder", async () => {
  const synth = fakeSynth();
  const tts = scriptedTts([{ throw: { code: "rate_limited", retryAfterMs: 600000 } }, "ok"]);
  const v = mk({ tts, synth, mode: "claude", fallback: () => true });
  await v.speak(lines, { onLine() {} });
  v.setMode("claude");
  await v.speak(lines, { onLine() {} });
  assert.equal(tts.calls.length, 2);
});
test("blocked(): solange die natürliche Stimme aussetzt, nennt die Stimme Grund und Ende; danach und nach ausdrücklicher Wahl nichts mehr", async () => {
  let t = 1000;
  const v = mk({ tts: scriptedTts([{ throw: { code: "rate_limited", retryAfterMs: 30000 } }, { throw: { code: "unavailable" } }]), synth: fakeSynth(), mode: "claude", fallback: () => true, clock: () => t });
  assert.equal(v.blocked(), null);
  await v.speak(lines, { onLine() {} });
  assert.deepEqual(v.blocked(), { code: "rate_limited", until: 31000, known: true });
  t = 32000;
  assert.equal(v.blocked(), null);
  await v.speak(lines, { onLine() {} });
  assert.deepEqual(v.blocked(), { code: "unavailable", until: 332000, known: false });
  v.setMode("claude");
  assert.equal(v.blocked(), null);
});
test("setRate: während die natürliche Stimme spricht, wird das Tempo ohne Neustart gesetzt; sonst meldet es false", async () => {
  const rates = []; let release;
  const tts = { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, setRate(r) { rates.push(r); }, calls: 0, speak() { tts.calls++; return new Promise((r) => { release = r; }); } };
  const v = mk({ tts, synth: fakeSynth(), mode: "claude" });
  assert.equal(v.setRate(1.2), false, "nichts läuft");
  const p = v.speak(lines, { onLine() {} });
  await new Promise((r) => setTimeout(r, 2));
  assert.equal(v.setRate(1.2), true);
  assert.deepEqual(rates, [1.2]);
  assert.equal(tts.calls, 1, "kein neuer Start");
  release(); await p;
  const sys = mk({ tts: null, synth: fakeSynth(), mode: "system" });
  assert.equal(sys.setRate(1.2), false);
  const old = mk({ tts: { onLine() {}, onState() {}, stop() {}, speak: () => new Promise(() => {}) }, synth: null, mode: "claude" });
  old.speak(lines, { onLine() {} }); await new Promise((r) => setTimeout(r, 2));
  assert.equal(old.setRate(1.2), false, "ältere Plattform ohne setRate");
});
test("setRate gilt auch für die folgenden Stücke derselben Lesung", async () => {
  const log = []; const releases = [];
  const tts = { onLine() {}, onState() {}, stop() {}, pause() {}, resume() {}, setRate(r) { log.push(["setRate", r]); },
    speak(b, o) { log.push(["speak", o?.rate]); return new Promise((r) => releases.push(r)); } };
  const v = mk({ tts, synth: fakeSynth(), mode: "claude" });
  const long = [{ text: "a".repeat(1900) + ".", language: "de" }, { text: "b".repeat(1900) + ".", language: "de" }];
  const p = v.speak(long, { onLine() {}, rate: 1 });
  await new Promise((r) => setTimeout(r, 2));
  v.setRate(1.5);
  releases.shift()(); await new Promise((r) => setTimeout(r, 2));
  releases.shift()(); await p;
  assert.deepEqual(log, [["speak", 1], ["setRate", 1.5], ["speak", 1.5]]);
});
test("zu lange pausiert mitten im Schritt: nach «Wiedergabe» geht es beim angehaltenen Satz weiter, nicht am Anfang des Schritts", async () => {
  const three = [{ text: "Eins.", language: "de" }, { text: "Zwei.", language: "de" }, { text: "Drei.", language: "de" }];
  let onLine = () => {}; const calls = []; const heard = [];
  const tts = { onLine(cb) { onLine = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(batch) {
      calls.push(batch.map((l) => l.id));
      if (calls.length === 1) { onLine({ line: 0, id: "0" }); onLine({ line: 1, id: "1" }); throw { code: "stopped", reason: "time_limit" }; }
      for (const l of batch) onLine({ line: 0, id: l.id });
    } };
  const v = mk({ tts, synth: null, mode: "claude" });
  const p = v.speak(three, { onLine: (i) => heard.push(i) });
  v.pause();
  await new Promise((r) => setTimeout(r, 5));
  v.resume();
  assert.equal(await p, "done");
  assert.deepEqual(calls[1], ["1", "2"]);
  assert.deepEqual(heard, [0, 1, 1, 2]);
  assert.equal(v.log().at(-1).outcome, "waited");
});
test("kommt das Zeitlimit erst kurz nach «Wiedergabe» an, läuft die Lesung trotzdem weiter", async () => {
  const tts = scriptedTts([{ throw: { code: "stopped", reason: "time_limit" } }, "ok"]);
  const v = mk({ tts, synth: null, mode: "claude" });
  assert.equal(await v.speak(lines, { onLine() {} }), "done");
  assert.equal(tts.calls.length, 2);
});
test("Protokoll: ein Zeitlimit ohne Pause heisst nicht «zu lange pausiert»", async () => {
  const v = mk({ tts: scriptedTts([{ throw: { code: "stopped", reason: "time_limit" } }, "ok"]), synth: null, mode: "claude" });
  await v.speak(lines, { onLine() {} });
  assert.equal(v.log().at(-1).outcome, "resumed");
});
test("Protokollzeile für ein Zeitlimit ohne Pause: «Zeitlimit der Stimme · geht beim Satz weiter»", async () => {
  const { voiceLogParts } = await import("../src/voice-log.js");
  const p = voiceLogParts([{ at: 0, code: "stopped", reason: "time_limit", outcome: "resumed" }, { at: 0, code: "stopped", reason: "time_limit", outcome: "waited" }]);
  assert.deepEqual(p.map((x) => x.slice(1)), [["zu lange pausiert", "geht nach «Wiedergabe» beim Satz weiter"], ["Zeitlimit der Stimme", "geht beim Satz weiter"]]);
});

// Englischer Akzent (30.11.2026): Ohne Sprachangabe rät die natürliche Stimme die Sprache je Zeile, bei vielen englischen
// Fachbegriffen manchmal Englisch. Ein deutscher Satz, den Claude fälschlich mit "en" markiert, wird ebenso englisch gelesen.
test("claude: jede Zeile geht mit Sprache an die Stimme, ohne Angabe Deutsch", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  await v.speak([{ text: "Die Service Principals brauchen Reader and Data Access." }]);
  assert.equal(tts.calls[0][0].language, "de");
});
test("claude: ein deutscher Satz mit Markierung en wird deutsch gelesen, ein englischer Satz bleibt englisch", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  await v.speak([
    { text: "Bei Entra joined Session Hosts erhalten die Service Principals die Rolle Reader and Data Access.", language: "en" },
    { text: "The application could not be registered on the session host.", language: "en" },
    { text: "Voilà, c'est la fin.", language: "fr" },
  ]);
  assert.deepEqual(tts.calls.flat().map((p) => p.language), ["de", "en", "fr"]);
});
test("claude: unbrauchbare Sprachangabe wird zu Deutsch", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  await v.speak([{ text: "Hallo zusammen.", language: "Deutsch" }, { text: "Hi there.", language: "EN-us" }]);
  assert.deepEqual(tts.calls.flat().map((p) => p.language), ["de", "en-US"]);
});
test("claude: französische und englische Sätze mit zufälligen Gleichklängen bleiben in ihrer Sprache", async () => {
  const tts = fakeTts(); const v = mk({ tts, synth: null, mode: "claude" });
  await v.speak([{ text: "Les données des utilisateurs et des groupes.", language: "fr" }, { text: "The hat and the den are in the old house.", language: "en" }]);
  assert.deepEqual(tts.calls.flat().map((p) => p.language), ["fr", "en"]);
});
test("speechLanguage: Niederländisch, Dänisch und englische Sätze mit Umlaut-Ortsnamen bleiben in ihrer Sprache (Nachprüfung)", async () => {
  const { speechLanguage } = await import("../src/voice.js");
  assert.equal(speechLanguage({ text: "Ik heb die man in den Haag gezien.", language: "nl" }), "nl");
  assert.equal(speechLanguage({ text: "Det er den bil, der står derovre.", language: "da" }), "da");
  assert.equal(speechLanguage({ text: "Users in Zürich use the IM client with the VPN.", language: "en" }), "en");
  assert.equal(speechLanguage({ text: "The die is cast and the den is empty.", language: "en" }), "en");
  assert.equal(speechLanguage({ text: "Hi.", language: "en_US" }), "en-US");
  assert.equal(speechLanguage({ text: "Bei Entra joined Session Hosts erhalten die Service Principals die Rolle Reader and Data Access.", language: "en" }), "de");
});
// Prüfung 5.12.2026 Abend, M1: spricht die natürliche Stimme gerade (oder lag ein Aufruf höchstens 2 s zurück)?
test("claudeSpeaking: nur während einer Claude-Lesung oder kurz danach, nicht in der Pause", async () => {
  let t = 1000; let release; const tts = { onLine() {}, onState() {}, speak: () => new Promise((r) => { release = r; }), stop() { release?.(); }, pause() {}, resume() {} };
  const v = mk({ tts, mode: "claude", clock: () => t });
  assert.equal(v.claudeSpeaking(), false, "noch nie gesprochen");
  v.speak([{ text: "Hallo", id: "0" }]); await new Promise((r) => setTimeout(r, 5));
  t += 5000; assert.equal(v.claudeSpeaking(), true, "spricht");
  v.pause(); assert.equal(v.claudeSpeaking(), false, "Pause, Aufruf lange her");
  t -= 4000; assert.equal(v.claudeSpeaking(), true, "Aufruf vor 1 s");
  t += 4000; v.resume(); release(); await new Promise((r) => setTimeout(r, 5));
  assert.equal(v.claudeSpeaking(), true, "eben zu Ende");
  t += 2500; assert.equal(v.claudeSpeaking(), false, "zu Ende, länger als 2 s her");
});
