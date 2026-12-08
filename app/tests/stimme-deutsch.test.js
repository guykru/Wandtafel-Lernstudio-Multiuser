// Wahl der natürlichen Stimme (Guy, 2.12.2026): vier Stimmen, «Probehören» mit einem deutschen Satz, jede Lesung nennt die gewählte Stimme.
// Dazu: Wer die Oberfläche auf Englisch stellt, bekommt auch neue Lektionen auf Englisch (und zurück).
import test from "node:test";
import assert from "node:assert/strict";
import { createVoice, CLAUDE_VOICES, claudeVoiceOf } from "../src/voice.js";
import { startApp as startAppRaw } from "../src/app.js";
import { DEFAULT_SETTINGS } from "../src/store.js";
import { EN } from "../src/i18n-en.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeTts, fakeSynth, FakeUtterance, VOICES, noWait } from "./fakes.js";

const startApp = (o) => startStepwise(startAppRaw, o);
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-02T11:00:00Z");
async function boot({ caps = {}, hash = "", prepare } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (prepare) prepare(win);
  if (hash) win.location.hash = hash;
  const claude = { use: async (n) => caps[n] ?? null };
  await startApp({ claude, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, $, $$ };
}
const change = (win, el, value) => { el.value = value; el.dispatchEvent(new win.Event("change", { bubbles: true })); };
const withSynth = (synth) => (win) => { synth.voices = VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; };

// --- Stimme (voice.js) ---
test("Natürliche Stimme: ohne Wahl geht «buttery» mit, wie bisher der Standard", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait });
  await v.speak([{ text: "Der Host Pool verteilt die Sitzungen.", language: "de" }]);
  assert.equal(tts.opts[0].voice, "buttery");
});
test("Natürliche Stimme: die gewählte Stimme geht bei jeder Lesung mit, auch nach einem Wechsel", async () => {
  let chosen = "airy";
  const tts = fakeTts(); const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait, claudeVoice: () => chosen });
  await v.speak([{ text: "Erster Satz.", language: "de" }, { text: "Second line.", language: "en" }]);
  assert.deepEqual(tts.opts.map((o) => o.voice), ["airy", "airy"]);
  chosen = "rounded";
  await v.speak([{ text: "Dritter Satz.", language: "de" }], { rate: 1.15 });
  assert.deepEqual(tts.opts.at(-1), { rate: 1.15, language: "de", voice: "rounded" });
});
test("Natürliche Stimme: ein unbekannter Wert gilt als Standard", async () => {
  assert.deepEqual(CLAUDE_VOICES, ["buttery", "airy", "glassy", "rounded"]);
  assert.equal(claudeVoiceOf("glassy"), "glassy");
  assert.equal(claudeVoiceOf("loud"), "buttery");
  assert.equal(claudeVoiceOf(undefined), "buttery");
  const tts = fakeTts(); const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait, claudeVoice: () => "<script>" });
  await v.speak([{ text: "Satz.", language: "de" }]);
  assert.equal(tts.opts[0].voice, "buttery");
});
test("Natürliche Stimme: eine einmalige Wahl (Probehören) gilt nur für diese Lesung", async () => {
  const tts = fakeTts(); const v = createVoice({ tts, mode: "system", synth: fakeSynth(), Utterance: FakeUtterance, wait: noWait, claudeVoice: () => "airy" });
  await v.speak([{ text: "Probe.", language: "de" }], { mode: "claude", claudeVoice: "glassy" });
  assert.equal(tts.opts[0].voice, "glassy");
  await v.speak([{ text: "Probe.", language: "de" }], { mode: "claude" });
  assert.equal(tts.opts[1].voice, "airy");
});
test("Natürliche Stimme: auch der zusammenhängende Text (Block-Modus) und der zweite Versuch nennen die Stimme", async () => {
  let onLine = () => {}, n = 0;
  const tts = { calls: [], opts: [], onLine(cb) { onLine = cb; }, onPosition() {}, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(lines, opts) { tts.calls.push(lines); tts.opts.push(opts); if (n++ === 0) throw { code: "upstream_error" }; for (const l of lines) onLine({ id: l.id }); } };
  const v = createVoice({ tts, mode: "claude", Utterance: FakeUtterance, wait: noWait, claudeVoice: () => "glassy" });
  await v.speak([{ text: "Erster Satz.", language: "de" }, { text: "Zweiter Satz.", language: "de" }]);
  assert.equal(tts.calls.length, 2);
  assert.deepEqual(tts.opts.map((o) => o.voice), ["glassy", "glassy"]);
});

// --- Speicher ---
test("Einstellungen: claudeVoice ist «buttery», wenn nichts gewählt ist", () => {
  assert.equal(DEFAULT_SETTINGS.claudeVoice, "buttery");
});

// --- Einstellungen in der App ---
test("Einstellungen: Auswahl der vier Natürliche Stimmen mit verständlichen Namen, gespeichert und in der Lektion verwendet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const tts = fakeTts();
  const { $, $$, win } = await boot({ caps: { db, tts }, hash: "#profil" });
  const sel = $("#set-claude-voice");
  assert.ok(sel, "Auswahl da");
  assert.ok($("#set-voice-group").contains(sel), "im Bereich «Stimme und Wiedergabe»");
  assert.deepEqual($$("#set-claude-voice option").map((o) => [o.value, o.textContent]), [["buttery", "Weich (Standard)"], ["airy", "Luftig"], ["glassy", "Klar"], ["rounded", "Rund"]]);
  assert.equal(sel.value, "buttery");
  assert.ok(sel.closest("label")?.textContent.includes("Natürliche Stimme"), "beschriftet");
  change(win, sel, "rounded");
  await waitFor(() => db.data.get("settings/main")?.claudeVoice === "rounded");
  win.location.hash = "#karte"; await tick(30);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="play"]') || $("#play"), { timeout: 3000 }).catch(() => {});
  await waitFor(() => tts.opts.length > 0, { timeout: 3000 });
  assert.ok(tts.opts.every((o) => o.voice === "rounded"), JSON.stringify(tts.opts));
});
test("Einstellungen: gespeicherte Natürliche Stimme gilt gleich nach dem Start", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { claudeVoice: "airy", autoPlay: false });
  const tts = fakeTts();
  const { $, win } = await boot({ caps: { db, tts } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => tts.opts.length > 0, { timeout: 3000 });
  assert.equal(tts.opts[0].voice, "airy");
  assert.equal($("#set-claude-voice"), null);
});
test("Probehören: liest den deutschen Satz mit der natürlichen Stimme in der eben gewählten Stimme, auch wenn sonst die eingebaute spricht", async () => {
  const db = fakeDb(); db.data.set("settings/main", { voice: "system", claudeVoice: "buttery" });
  const tts = fakeTts(); const synth = fakeSynth();
  const { $, win } = await boot({ caps: { db, tts }, hash: "#profil", prepare: withSynth(synth) });
  const sel = $("#set-claude-voice");
  sel.value = "glassy"; // noch nicht gespeichert
  const btn = $('[data-act="preview-claude-voice"]');
  assert.ok(btn && btn.textContent === "Probehören");
  btn.focus(); btn.click();
  await waitFor(() => tts.calls.length === 1);
  assert.equal(tts.calls[0][0].text, "Der Host Pool verteilt die Sitzungen auf die Session Hosts.");
  assert.equal(tts.opts[0].voice, "glassy");
  assert.equal(tts.opts[0].language, "de");
  assert.equal(synth.spoken.length, 0, "die eingebaute Stimme schweigt");
  assert.equal(win.document.activeElement, btn, "der Fokus bleibt auf dem Knopf");
});
test("Probehören bleibt deutsch, auch mit englischer Oberfläche", async () => {
  const db = fakeDb(); db.data.set("settings/main", { uiLanguage: "en" });
  const tts = fakeTts();
  const { $ } = await boot({ caps: { db, tts }, hash: "#profil" });
  $('[data-act="preview-claude-voice"]').click();
  await waitFor(() => tts.calls.length === 1);
  assert.equal(tts.calls[0][0].text, "Der Host Pool verteilt die Sitzungen auf die Session Hosts.");
  assert.equal(tts.opts[0].language, "de");
});
test("ohne Natürliche Stimme im Fenster fehlt ihre Auswahl", async () => {
  const { $ } = await boot({ caps: { db: fakeDb() }, hash: "#profil", prepare: withSynth(fakeSynth()) });
  assert.equal($("#set-claude-voice"), null);
  assert.equal($('[data-act="preview-claude-voice"]'), null);
});

// --- Englische Oberfläche: neue Lektionen auf Englisch ---
test("Oberfläche auf Englisch stellt auch neue Lektionen auf Englisch, zurück auf Deutsch ebenso; danach bleibt die Sprache einzeln wählbar", async () => {
  const db = fakeDb(); db.data.set("settings/main", { language: "de", uiLanguage: "de" });
  const { $, win } = await boot({ caps: { db }, hash: "#profil" });
  change(win, $("#set-ui-language"), "en");
  await waitFor(() => db.data.get("settings/main")?.uiLanguage === "en");
  assert.equal($("#set-language").value, "en");
  await waitFor(() => db.data.get("settings/main")?.language === "en");
  change(win, $("#set-language"), "de");
  await waitFor(() => db.data.get("settings/main")?.language === "de");
  assert.equal(db.data.get("settings/main").uiLanguage, "en", "die Oberfläche bleibt englisch");
  change(win, $("#set-ui-language"), "de");
  await waitFor(() => db.data.get("settings/main")?.uiLanguage === "de");
  assert.equal($("#set-language").value, "de");
});

// --- Englische Oberfläche: Texte ---
test("Englisch: die neuen Texte sind übersetzt (mit “” statt «»)", () => {
  const en = new Map(EN);
  for (const de of ["Natürliche Stimme", "Weich (Standard)", "Luftig", "Klar", "Rund", "Probehören"]) {
    assert.ok(en.has(de), `fehlt: ${de}`);
    assert.ok(!/[«»]/.test(en.get(de)), `Anführungszeichen: ${de}`);
  }
  assert.equal(en.get("Weich (Standard)"), "Soft (default)");
});

// --- Nachprüfung ---
test("Probehören bei Limit: keine Ersatzstimme, keine Sperre für Lektionen, ein Hinweis sagt warum", async () => {
  const notices = [];
  const tts = fakeTts({ fail: "rate_limited" }); const synth = fakeSynth();
  const v = createVoice({ tts, synth, mode: "claude", Utterance: FakeUtterance, wait: noWait, fallback: () => true, onNotice: (c, i) => notices.push([c, i]) });
  const r = await v.speak([{ text: "Probe.", language: "de" }], { mode: "claude", claudeVoice: "airy", probe: true });
  assert.equal(r, "halted");
  assert.equal(synth.spoken.length, 0, "die eingebaute Stimme liest den Probesatz nicht");
  assert.equal(v.blocked(), null, "keine Sperre, die danach Lektionen trifft");
  assert.equal(v.mode(), "claude");
  assert.deepEqual(notices.map(([c]) => c), ["probe"]);
});
test("Probehören in der App: der Hinweis bei Ausfall nennt das Probehören, auf Deutsch und Englisch", async () => {
  for (const [ui, re] of [["de", /Probehören geht später wieder/], ["en", /Preview works again later/]]) {
    const db = fakeDb(); db.data.set("settings/main", { uiLanguage: ui });
    const tts = fakeTts({ fail: "unavailable" });
    const { $, win } = await boot({ caps: { db, tts }, hash: "#profil", prepare: withSynth(fakeSynth()) });
    $('[data-act="preview-claude-voice"]').click();
    await waitFor(() => $("#voice-band"));
    assert.match($("#voice-band").textContent, re);
    assert.equal(win.document.querySelectorAll("#voice-band").length, 1);
  }
});
