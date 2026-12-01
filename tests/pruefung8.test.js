// Prüfung 8 (1.12.2026): Befunde der vier unabhängigen Prüfer.
import test from "node:test";
import assert from "node:assert/strict";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { waitFor, sampleLesson } from "./helpers.js";
import { createNarrator } from "../src/narrate.js";
import { renderScene } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";

const ptr = (svg) => svg.querySelector("g.pointer");
const gone = (svg, id) => el(svg, id).classList.contains("gone");
const swapA = (raw) => { raw.steps[0].lines.push({ text: "Dann geht er wieder.", language: "de", reveal: [], anim: { type: "swap", hide: ["a"], show: [] } }, { text: "Schluss folgt jetzt.", language: "de", reveal: [] }); };
const swapB = (raw) => { raw.steps[0].lines.push({ text: "Dann wird er abgebaut.", language: "de", reveal: [], anim: { type: "swap", hide: ["b", "ab"], show: [] } }); };

// ---------- Erzählmodus ----------
for (const mode of ["classic", "story", "calm"]) {
  test(`${mode}: Spulen und «Schritt zeigen» hinter ein Vorher/Nachher lassen das Verblasste verblasst (K1)`, async () => {
    const s = setupNarr({ mode, mutate: swapA });
    s.player.seek(3); await tick();
    assert.equal(gone(s.svg, "a"), true, "nach seek");
    s.player.show(0); await tick();
    assert.equal(gone(s.svg, "a"), true, "nach show");
    s.player.stop();
  });
}
test("story: die Kreide bleibt nicht auf einem verblassten Element stehen (W1)", async () => {
  const s = setupNarr({ mutate: swapB });
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(1500); await s.next(); s.timer.advance(600);
  assert.equal(gone(s.svg, "b"), true);
  const p = ptr(s.svg);
  assert.ok(!p || p.classList.contains("hidden"), "Zeiger versteckt");
  assert.equal(el(s.svg, "b").classList.contains("focus"), false);
  s.player.stop();
});
test("Erwähnung: ein von der Stimme übersprungenes Wort wird beim nächsten nachgeholt, aber nur einmal (W2)", () => {
  const raw = sampleLesson(); raw.steps[0].lines.push({ text: "Der Benutzer arbeitet nun.", language: "de", reveal: [] });
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  const st = raw.steps[0];
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story" });
  n.prepare(st, st.scene.elements);
  n.line(0); n.word(0, 4, 100); n.line(1); n.word(1, 4, 100); n.line(2);
  n.word(2, 0, 900); n.word(2, 2, 500); // Wort 1 («Benutzer») wird nicht gemeldet
  assert.equal(el(svg, "a").classList.contains("tapped"), true);
  el(svg, "a").classList.remove("tapped");
  n.word(2, 3, 300);
  assert.equal(el(svg, "a").classList.contains("tapped"), false, "nicht nochmals");
  n.stop();
});
test("Pause während die Kreide einen Pfeil nachzieht: sie bleibt stehen und zieht nach «Wiedergabe» bis zum Pfeilende weiter (W3)", async () => {
  const s = setupNarr();
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(900);
  const line = el(s.svg, "ab").querySelector("line");
  const end = `translate(${line.getAttribute("x2")}px, ${line.getAttribute("y2")}px)`;
  s.player.pause();
  assert.ok(s.svg.classList.contains("narr-paused"), "Strich und Paket halten an");
  const stood = ptr(s.svg).style.transform;
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(ptr(s.svg).style.transform, stood, "in der Pause bewegt sich die Kreide nicht");
  assert.notEqual(stood, end);
  s.player.play();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
  await waitFor(() => ptr(s.svg).style.transform === end);
  s.player.stop();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
});
test("Stil: in der Pause stehen Strich, Paket und Kreide (animation-play-state)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /svg\.board\.narr-paused[^{]*\{[^}]*animation-play-state: paused/);
});

// ---------- Lektion und Wiedergabe ----------
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb, fakeSynth, noWait } from "./fakes.js";

async function app({ settings, hang = true, auto = false, sample, lessons = true } = {}) {
  const synth = fakeSynth(); synth.auto = auto;
  const db = fakeDb(); if (lessons) { db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite", topic: "Zweite" }); }
  db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: hang ? () => new Promise(() => {}) : noWait, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  const open = async (id) => { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="mute"]')); };
  return { win, db, synth, $, open };
}
test("Stumm-Hinweis nur, wenn die Wiedergabe wirklich hält: nicht mit Auto-Play (W2)", async () => {
  const a = await app({ settings: { autoPlay: true } });
  await a.open("l1"); await waitFor(() => a.synth.spoken.length > 0);
  a.$('[data-act="mute"]').click(); await tick();
  assert.doesNotMatch(a.win.document.body.textContent, /Ohne Ton hält die Wiedergabe/);
});
test("Stumm bringt auch eine Stimme zum Schweigen, die nicht die Wiedergabe der Lektion ist (W3, K2)", async () => {
  const a = await app();
  await a.open("l1"); await waitFor(() => a.synth.spoken.length > 0);
  a.$('[data-act="play"]').click(); await tick();   // Pause: der Player spielt nicht mehr
  const cancelled = a.synth.cancelled;
  a.$('[data-act="mute"]').click(); await tick();
  assert.ok(a.synth.cancelled > cancelled);
});
test("«Ton ein» nach einem Lektionswechsel nimmt die Stimme aus den Einstellungen, nicht die erste verfügbare (W4)", async () => {
  const a = await app();
  const tts = { speak: async () => new Promise(() => {}), stop() {}, pause() {}, resume() {} };
  // Claude-Stimme ist verfügbar, gewählt ist aber die eingebaute
  const b = await (async () => {
    const synth = fakeSynth(); synth.auto = false;
    const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite", topic: "Zweite" });
    db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true });
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
    win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
    await startApp({ claude: { use: async (n) => ({ db, tts })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: () => new Promise(() => {}), shrink: async (f) => f });
    await tick(); await tick();
    return { win, $: (s) => win.document.querySelector(s) };
  })();
  void a;
  const open = async (id) => { b.$(`svg.map [data-id="${id}"]`).dispatchEvent(new b.win.MouseEvent("click", { bubbles: true })); await waitFor(() => b.$('[data-act="mute"]')); };
  await open("l1");
  assert.equal(b.$("#voice-mode").value, "system");
  b.$('[data-act="mute"]').click(); await tick();
  b.win.location.hash = "#karte"; await waitFor(() => b.$("svg.map")); await open("l2");
  assert.equal(b.$("#voice-mode").value, "off");
  b.$('[data-act="mute"]').click(); await tick();
  assert.equal(b.$("#voice-mode").value, "system");
});
test("Einstellungen: ohne Stimme bleiben «automatisch weiter» und «wartet nach Demo» bedienbar (W6)", async () => {
  const a = await app({ settings: { voice: "off" } });
  a.win.location.hash = "#profil"; await waitFor(() => a.$("#set-listen-through"));
  assert.equal(a.$("#set-listen-through").checked, true);
  assert.equal(a.$("#set-pause-demo").disabled, false);
  a.$("#set-voice").value = "system"; a.$("#set-voice").dispatchEvent(new a.win.Event("change", { bubbles: true }));
  assert.equal(a.$("#set-pause-demo").disabled, true);
});
test("Schmal: der Schrittzähler bleibt sichtbar, solange «Inhalt» zu ist (W7)", async () => {
  const a = await app();
  await a.open("l1");
  const root = a.win.document.documentElement;
  assert.ok(root.classList.contains("toc-closed"));
  a.$('[data-act="toc"]').click(); await tick();
  assert.equal(root.classList.contains("toc-closed"), false);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /:root:not\(\.focus-mode\):not\(\.toc-closed\) \.frame > \.playbar > \.count \{ position: absolute/);
});
function unit(opts) {
  const raw = sampleLesson(); raw.steps[0].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }], outcomes: [], fallback: "f" };
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const mk = () => win.document.createElement("div");
  const steps = [];
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, onStep: (i) => steps.push(i), ...opts });
  return { player, steps };
}
test("Am Stück blättert nicht weiter, solange jemand die Demo bedient (W5)", async () => {
  const busy = unit({ listenThrough: () => true, busy: () => true });
  busy.player.go(0); await tick(); await tick(); await tick(); await tick();
  assert.equal(busy.steps.at(-1), 0);
  const free = unit({ listenThrough: () => true, busy: () => false });
  free.player.go(0); await waitFor(() => free.steps.at(-1) === 4);
});
test("Am Stück richtet sich nach der gewählten Stimme: Claude-Stimme am Limit ohne Ersatz läuft ohne Ton weiter (K3)", () => {
  const src = readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /listenThrough: \(\) => state\.settings\.listenThrough !== false && voice\.wanted\(\) !== "off"/);
});
test("Neue Lektion: Hinweis zum Anhang passt zu «am Stück»", () => {
  const src = readFileSync(new URL("../src/live-create.js", import.meta.url), "utf8");
  assert.match(src, /Er erscheint, sobald die Wiedergabe anhält\./);
  assert.doesNotMatch(src, /Er erscheint nach diesem Schritt/);
});
test("Neue Lektion am Stück gehört: kommt der Anhang währenddessen, bleibt am Schluss die Abschlusskarte stehen (W1)", async () => {
  const L = sampleLesson(); const outline = L.steps.map((x) => x.title);
  const TAIL = JSON.stringify({ terms: L.terms, cards: L.cards, next: [{ topic: "Windows 365", why: "Alternative." }] });
  let release = () => {}; let openTail; const tailGate = new Promise((r) => { openTail = r; });
  const sample = async (prompt, opts) => {
    if (/Alle Schritte gibt es schon/.test(prompt)) { await tailGate; return { text: TAIL, truncated: false }; }
    let text = `{"title":${JSON.stringify(L.title)},"topic":${JSON.stringify(L.topic)},"cloud":true,"outline":${JSON.stringify(outline)},"steps":[`;
    for (let i = 0; i < L.steps.length; i++) { text += (i ? "," : "") + JSON.stringify(L.steps[i]); opts?.onText?.({ text }); if (i < L.steps.length - 1) await new Promise((r) => { release = r; }); }
    return { text: text + "]}", truncated: false };
  };
  const a = await app({ sample, lessons: false, hang: false });
  a.$("#new-topic").value = "Azure Virtual Desktop"; a.$("#new-form").dispatchEvent(new a.win.Event("submit", { bubbles: true, cancelable: true })); await tick(60);
  for (let i = 0; i < 4; i++) { release(); await tick(30); }
  openTail(); await tick(60);
  const board = a.$("svg.board");
  let n = 0; while (a.synth.pending.length && n < 40) { const u = a.synth.pending.shift(); u.onend?.(); await tick(20); n++; }
  await tick(80);
  assert.notEqual(a.$("svg.board"), board, "die Ansicht wurde mit dem Anhang neu aufgebaut");
  assert.equal(a.$("#lesson-end")?.hidden, false, "Abschlusskarte sichtbar");
});
