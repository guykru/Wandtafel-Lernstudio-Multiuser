import test from "node:test";
import assert from "node:assert/strict";
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { noWait } from "./fakes.js";

const tick = () => new Promise((r) => setTimeout(r, 5));
function setup({ autoPlay = false, wait = noWait, mutate } = {}) {
  const raw = sampleLesson(); if (mutate) mutate(raw);
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win);
  const textEl = win.document.createElement("div"), demoEl = win.document.createElement("div"), imageEl = win.document.createElement("div");
  const steps = [], seen = [], states = [];
  const voice = createVoice({ mode: "off", wait });
  const player = createPlayer({ lesson, svg, textEl, demoEl, imageEl, imageUrl: (id) => "/_blob/" + id, voice, autoPlay, wait: noWait,
    onStep: (i) => steps.push(i), onSeen: (i) => seen.push(i), onState: (st) => states.push(st.playing) });
  return { player, svg, textEl, demoEl, imageEl, steps, seen, lesson, voice, states };
}
const hang = () => new Promise(() => {});

test("go(0) zeigt reveal-Elemente in Zeilenreihenfolge", async () => {
  let release; const gate = () => new Promise((r) => { release = r; });
  const { player, svg, textEl } = setup({ wait: gate });
  player.go(0); await tick();
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("hidden"), false);
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("hidden"), true);
  assert.equal(textEl.querySelector(".now").textContent, "Der Benutzer meldet sich an.");
  release(); await tick();
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("hidden"), false);
  assert.equal(textEl.querySelector(".now").textContent, "Er landet im Host Pool.");
});
test("ohne Auto-Play bleibt der Player nach dem Sprechen stehen, alles sichtbar", async () => {
  const { player, svg, steps } = setup();
  player.go(0); await tick();
  assert.deepEqual(steps, [0]);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
  assert.equal(player.state().playing, false);
});
test("Auto-Play läuft bis zum letzten Schritt und nicht darüber hinaus", async () => {
  const { player, steps, seen } = setup({ autoPlay: true });
  player.go(0); await tick(); await tick();
  assert.deepEqual(steps, [0, 1, 2, 3, 4]);
  assert.deepEqual(seen, [0, 1, 2, 3, 4]);
  assert.deepEqual(player.state(), { index: 4, playing: false });
});
test("Auto-Play wartet auf einem Schritt mit Demo", async () => {
  const { player, steps, demoEl } = setup({ autoPlay: true, mutate: (raw) => {
    raw.steps[1].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }], outcomes: [], fallback: "f" }; } });
  player.go(0); await tick(); await tick();
  assert.deepEqual(steps, [0, 1]);
  assert.ok(demoEl.querySelector("input[type=checkbox]"));
});
test("next() während des Sprechens springt und meldet den alten Schritt nicht als gesehen", async () => {
  const { player, steps, seen } = setup({ wait: hang });
  player.go(0); await tick();
  player.next(); await tick();
  assert.deepEqual(steps, [0, 1]); assert.deepEqual(seen, []);
  assert.equal(player.state().index, 1);
});
test("prev() am Anfang und next() am Ende bleiben stehen", async () => {
  const { player } = setup();
  player.go(0); await tick(); player.prev(); await tick();
  assert.equal(player.state().index, 0);
  player.go(4); await tick(); player.next(); await tick();
  assert.equal(player.state().index, 4);
});
test("onSeen wird pro Schritt genau einmal gemeldet", async () => {
  const { player, seen } = setup();
  player.go(0); await tick(); player.go(0); await tick();
  assert.deepEqual(seen, [0]);
});
test("pause() hält Auto-Play an, play() setzt fort", async () => {
  let release; const gate = () => new Promise((r) => { release = r; });
  const { player, steps } = setup({ autoPlay: true, wait: gate });
  player.go(0); await tick();
  player.pause();
  assert.equal(player.state().playing, false);
  release(); await tick();
  assert.deepEqual(steps, [0]);
  player.play(); await tick();
  assert.equal(player.state().playing, true);
});
test("Zeilentext mit Markup erscheint wörtlich", async () => {
  const { player, textEl } = setup({ mutate: (raw) => { raw.steps[0].lines[0].text = "<b>fett</b> & mehr"; } });
  player.go(0); await tick();
  assert.equal(textEl.querySelector("b"), null);
  assert.equal(textEl.querySelector("p").textContent, "<b>fett</b> & mehr");
});
test("show(i) zeigt den Schritt vollständig, ohne zu sprechen", async () => {
  const { player, svg, steps, seen } = setup({ wait: hang });
  player.show(2); await tick();
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
  assert.deepEqual(player.state(), { index: 2, playing: false });
  assert.deepEqual(steps, [2]); assert.deepEqual(seen, []);
});
test("fremdes speak() unterbricht den Schritt; play() startet ihn danach neu", async () => {
  const { player, steps, voice } = setup({ wait: hang });
  player.go(1); await tick();
  player.pause();
  voice.speak([{ text: "Antwort", language: "de" }], {}); await tick();
  assert.equal(player.state().playing, false);
  player.play(); await tick();
  assert.deepEqual(steps, [1, 1]);
  assert.equal(player.state().playing, true);
});
test("onState meldet am Ende eines Schritts playing=false", async () => {
  const { player, states } = setup();
  player.go(0); await tick();
  assert.equal(states.at(-1), false);
  assert.equal(states[0], true);
});
const withImage = (raw) => { raw.steps[1] = { title: "Portal", image: { assetId: "abc123", alt: "Portal", spots: [
  { id: "s1", x: 10, y: 10, w: 10, h: 10, label: "A", text: "a", next: false }, { id: "s2", x: 50, y: 50, w: 10, h: 10, label: "Weiter", text: "", next: true }] },
  lines: [{ text: "Schau auf A.", language: "de", reveal: ["s1"] }, { text: "Dann weiter.", language: "de", reveal: ["s2"] }] }; };
test("Bildschritt: Tafel ist versteckt, das Bild sichtbar, danach wieder die Tafel", async () => {
  const { player, svg, imageEl } = setup({ mutate: withImage });
  player.show(1); await tick();
  assert.equal(svg.style.display, "none"); assert.equal(imageEl.hidden, false);
  assert.equal(imageEl.querySelector("img").getAttribute("src"), "/_blob/abc123");
  player.show(2); await tick();
  assert.equal(svg.style.display, ""); assert.equal(imageEl.hidden, true); assert.equal(imageEl.querySelector("img"), null);
});
test("Bildschritt: beim Sprechen blinken die genannten Markierungen", async () => {
  let release; const gate = () => new Promise((r) => { release = r; });
  const { player, imageEl } = setup({ mutate: withImage, wait: gate });
  player.go(1); await tick();
  assert.equal(imageEl.querySelector('[data-spot="s1"]').classList.contains("pulse"), true);
  release(); await tick();
  assert.equal(imageEl.querySelector('[data-spot="s2"]').classList.contains("pulse"), true);
  assert.equal(imageEl.querySelector('[data-spot="s1"]').classList.contains("pulse"), false);
});
test("Bildschritt: Auto-Play wartet, die Hauptstelle führt weiter", async () => {
  const { player, steps, imageEl } = setup({ mutate: withImage, autoPlay: true });
  player.go(0); await tick(); await tick();
  assert.deepEqual(steps, [0, 1]);
  imageEl.querySelector('[data-spot="s2"]').click(); await tick(); await tick();
  assert.equal(steps[2], 2);
});
test("beim Sprechen wird auf das Element des Satzes gezeigt: focus, sonst das zuletzt erschienene", async () => {
  let release; const gate = () => new Promise((r) => { release = r; });
  const { player, svg } = setup({ wait: gate, mutate: (raw) => { raw.steps[0].lines[1].focus = "a"; } });
  player.go(0); await tick();
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("focus"), true, "Zeile 1 hat kein focus: zuletzt erschienenes Element");
  release(); await tick();
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("focus"), true, "Zeile 2 zeigt ausdrücklich auf a");
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("focus"), false);
});
test("nach dem Schritt ist der Zeiger weg", async () => {
  const { player, svg } = setup();
  player.go(0); await tick();
  assert.equal(svg.querySelectorAll(".focus").length, 0);
});
test("ein Schritt mit Ablauf spielt ihn nach dem Sprechen ab und lässt ihn wiederholen", async () => {
  const flows = [];
  const { player } = setup({ mutate: (raw) => { raw.steps[0].flow = ["a", "b"]; } });
  player.onFlow = (ids) => flows.push(ids);
  player.go(0); await tick();
  assert.equal(player.hasFlow(), true);
  assert.equal(await player.replayFlow(), "done");
  player.show(1); await tick();
  assert.equal(player.hasFlow(), false);
});
test("Pause in der Lücke vor dem nächsten Schritt: Wiedergabe geht zum nächsten Schritt, nicht nochmals durch denselben", async () => {
  let releaseGap; const voiceWait = noWait;
  const raw = sampleLesson(); const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win);
  const textEl = win.document.createElement("div"), demoEl = win.document.createElement("div"); const steps = [];
  const voice = createVoice({ mode: "off", wait: voiceWait });
  const player = createPlayer({ lesson, svg, textEl, demoEl, voice, autoPlay: true, wait: () => new Promise((r) => { releaseGap = r; }), onStep: (i) => steps.push(i) });
  player.go(0); await tick();
  player.pause(); releaseGap(); await tick();
  assert.deepEqual(steps, [0]);
  player.play(); await tick();
  assert.deepEqual(steps, [0, 1]);
});
test("ein Bildschritt ohne Markierungen wartet bei Auto-Play ebenfalls", async () => {
  const { player, steps } = setup({ autoPlay: true, mutate: (raw) => { raw.steps[1] = { title: "Bild", image: { assetId: "abc123", alt: "", spots: [] }, lines: [{ text: "x", language: "de", reveal: [] }] }; } });
  player.go(0); await tick(); await tick();
  assert.deepEqual(steps, [0, 1]);
});

// ---------- Wachsendes Tafelbild, Tempo ----------
const grow = (raw) => { raw.steps[1] = { title: "Wächst", builds: true,
  scene: { elements: [{ type: "box", id: "c", col: 4, row: 0, label: "Profil" }, { type: "arrow", id: "bc", from: "b", to: "c" }] },
  lines: [{ text: "Vorweg.", language: "de", reveal: [] }, { text: "Dazu kommt das Profil.", language: "de", reveal: ["c", "bc"] }], demo: null }; };
test("aufbauender Schritt: das Bisherige steht sofort und ohne Zeichen-Animation, Neues erscheint erst mit seiner Zeile", async () => {
  let release; const gate = () => new Promise((r) => { release = r; });
  const { player, svg } = setup({ wait: gate, mutate: grow });
  player.go(1); await tick();
  for (const id of ["a", "b", "ab"]) {
    assert.equal(svg.querySelector(`[data-el="${id}"]`).classList.contains("hidden"), false, id);
    assert.equal(svg.querySelector(`[data-el="${id}"]`).classList.contains("draw"), false, id);
  }
  assert.equal(svg.querySelector('[data-el="c"]').classList.contains("hidden"), true);
  release(); await tick();
  assert.equal(svg.querySelector('[data-el="c"]').classList.contains("hidden"), false);
  assert.equal(svg.querySelector('[data-el="c"]').classList.contains("draw"), true);
});
test("show() auf einem aufbauenden Schritt zeigt das ganze Bild", () => {
  const { player, svg } = setup({ mutate: grow });
  player.show(1);
  assert.equal(svg.querySelectorAll("[data-el]").length, 5);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
});
test("das Tempo geht bei jedem Schritt an die Stimme", async () => {
  const raw = sampleLesson(); const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win);
  const d = () => win.document.createElement("div");
  const rates = []; let rate = 1.15;
  const voice = { speak: async (_l, o) => { rates.push(o.rate); return "done"; }, stop() {}, pause() {}, resume() {} };
  const player = createPlayer({ lesson, svg, textEl: d(), demoEl: d(), imageEl: d(), voice, wait: noWait, rate: () => rate });
  player.go(0); await tick(); rate = 0.85; player.go(1); await tick();
  assert.deepEqual(rates, [1.15, 0.85]);
});

// ---------- Spulen innerhalb eines Schritts ----------
test("seek(1): die Tafel zeigt den Stand vor Satz 2, gesprochen wird ab Satz 2, onLine meldet die Stelle", async () => {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const d = () => win.document.createElement("div");
  const spoken = [], marks = [];
  const voice = { speak: async (lines, o) => { spoken.push(lines.map((l) => l.text)); o.onLine(0); return "done"; }, stop() {}, pause() {}, resume() {} };
  const player = createPlayer({ lesson, svg, textEl: d(), demoEl: d(), imageEl: d(), voice, wait: noWait, onLine: (i, k, n) => marks.push([i, k, n]) });
  player.seek(1); await tick();
  assert.deepEqual(spoken, [["Er landet im Host Pool."]]);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("draw"), false, "Früheres steht ohne Animation");
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
  assert.deepEqual(marks.filter((m) => m[1] >= 0)[0], [0, 1, 2]);
});
test("go() meldet über onLine zuerst -1 und dann jeden Satz; seek ausserhalb wird begrenzt", async () => {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const d = () => win.document.createElement("div");
  const marks = [];
  const voice = createVoice({ mode: "off", wait: noWait });
  const player = createPlayer({ lesson, svg, textEl: d(), demoEl: d(), imageEl: d(), voice, wait: noWait, onLine: (i, k, n) => marks.push([i, k, n]) });
  player.go(0); await tick();
  assert.deepEqual(marks.slice(0, 3), [[0, -1, 2], [0, 0, 2], [0, 1, 2]]);
  marks.length = 0;
  player.seek(99); await tick();
  assert.deepEqual(marks.filter((m) => m[1] >= 0), [[0, 1, 2]]);
});

test("Begriffe im gesprochenen Text sind anklickbar und melden sich über onTerm", async () => {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const textEl = win.document.createElement("div"); const d = () => win.document.createElement("div");
  const picked = [];
  const player = createPlayer({ lesson, svg, textEl, demoEl: d(), imageEl: d(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait,
    terms: ["Host Pool", "host"], onTerm: (t) => picked.push(t) });
  player.show(0);
  const btns = [...textEl.querySelectorAll("button.term")];
  assert.deepEqual(btns.map((b) => b.textContent), ["Host Pool"]);
  assert.equal(textEl.querySelectorAll("p")[1].textContent, "Er landet im Host Pool.");
  btns[0].click();
  assert.deepEqual(picked, ["Host Pool"]);
});

test("nach einer Unterbrechung macht play() beim unterbrochenen Satz weiter, nicht am Anfang des Schritts", async () => {
  const { lesson } = validateLesson(sampleLesson());
  const win = makeDom(); const svg = makeSvg(win);
  const d = () => win.document.createElement("div");
  const spoken = []; let mode = "stop";
  const voice = { speak: async (lines, o) => { spoken.push(lines.map((l) => l.text)); o.onLine(0); if (mode === "stop") { o.onLine(1); return "stopped"; } return "done"; }, stop() {}, pause() {}, resume() {} };
  const player = createPlayer({ lesson, svg, textEl: d(), demoEl: d(), imageEl: d(), voice, wait: noWait });
  player.go(0); await tick();
  mode = "done";
  player.play(); await tick();
  assert.deepEqual(spoken[1], ["Er landet im Host Pool."]);
});
test("Spulen lässt eine Demo unangetastet", async () => {
  const { player, demoEl } = setup({ mutate: (raw) => { raw.steps[0].demo = { type: "toggle", prompt: "?", switches: [{ id: "s", label: "S", on: false }], outcomes: [{ when: { s: true }, text: "an" }], fallback: "aus" }; } });
  player.show(0);
  const box = demoEl.querySelector("input"); box.checked = true; box.dispatchEvent(new (demoEl.ownerDocument.defaultView.Event)("change"));
  player.seek(1); await tick();
  assert.equal(demoEl.querySelector("input").checked, true);
});

test("position() nennt Schritt und aktuellen Satz", async () => {
  const { player } = setup();
  player.show(0);
  assert.deepEqual(player.position(), { index: 0, line: 1 });
});

test("gesprochene Zeilen tragen immer ihre Sprache, auch wenn die Seite in einer anderen Sprache ist", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/player.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /language !== "de"\) p\.lang/);
});
test("mit ausgeschaltetem Warten läuft Auto-Play auch über einen Schritt mit Demo weiter", async () => {
  const win = makeDom(); const svg = makeSvg(win);
  const textEl = win.document.createElement("div"), demoEl = win.document.createElement("div");
  const raw = sampleLesson();
  raw.steps[1].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }], outcomes: [], fallback: "f" };
  const lesson = validateLesson(raw).lesson, steps = [];
  let waitAtDemo = false;
  const player = createPlayer({ lesson, svg, textEl, demoEl, voice: createVoice({ mode: "off", wait: noWait }), autoPlay: true, wait: noWait, pauseAtDemo: () => waitAtDemo, onStep: (i) => steps.push(i) });
  player.go(0); await tick(); await tick(); await tick();
  assert.ok(steps.includes(2), "Schritte: " + steps.join(","));
  waitAtDemo = true; steps.length = 0;            // die Einstellung gilt sofort, ohne die Lektion neu zu öffnen
  player.go(0); await tick(); await tick(); await tick();
  assert.deepEqual(steps, [0, 1]);
});

// ---------- Pause nach dem letzten Satz (Ablauf läuft noch) ----------
let flowHeld = () => false;
function flowSetup() {
  const waits = [];
  const raw = sampleLesson(); raw.steps[0].flow = ["a", "b"]; const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win);
  const textEl = win.document.createElement("div"), demoEl = win.document.createElement("div"); const steps = [], states = [];
  const voice = createVoice({ mode: "off", wait: noWait });
  const player = createPlayer({ lesson, svg, textEl, demoEl, voice, autoPlay: true, pauseAtDemo: () => false, wait: () => new Promise((r) => { waits.push(r); }), onStep: (i) => steps.push(i), onState: (st) => states.push(st.playing) });
  const release = async () => { for (let i = 0; i < 12; i++) { waits.splice(0).forEach((r) => r()); await tick(); } };
  flowHeld = () => !!svg.querySelector(".flowdot");
  return { player, steps, states, waits, release };
}
test("Pause während der Ablauf am Schluss eines Schritts läuft: «Wiedergabe» beginnt den Schritt nicht von vorn, sondern macht weiter", async () => {
  const { player, steps, waits, release } = flowSetup();
  player.go(0); await tick(); await tick();
  assert.ok(waits.length > 0, "der Ablauf läuft (wartet zwischen zwei Stationen)");
  player.pause();
  player.play(); await tick();
  assert.deepEqual(steps, [0], "kein Neustart des Schritts");
  assert.equal(player.state().playing, true);
  await release();
  assert.deepEqual(steps.slice(0, 2), [0, 1], "nach dem Ablauf geht es zum nächsten Schritt");
});
test("Paket offene Punkte, Punkt 6: Pause hält den Ablauf an der nächsten Station an (wie die Kreide); «Wiedergabe» setzt ihn fort und geht danach zum nächsten Schritt", async () => {
  const { player, steps, release } = flowSetup();
  player.go(0); await tick(); await tick();
  player.pause();
  await release();
  assert.deepEqual(steps, [0]); assert.equal(player.state().playing, false);
  assert.ok(flowHeld(), "der Punkt steht noch auf der Tafel (der Ablauf wartet)");
  player.play(); await tick();
  assert.deepEqual(steps, [0], "zuerst läuft der Ablauf zu Ende");
  await release();
  assert.deepEqual(steps.slice(0, 2), [0, 1]);
});

test("P15-C5: «Ablauf abspielen» während des Ablaufs am Schrittende: «Wiedergabe» geht danach zum nächsten Schritt", async () => {
  const { player, steps, release } = flowSetup();
  player.go(0); await tick(); await tick();
  const manual = player.replayFlow(); // von Hand neu gestartet: der laufende Ablauf endet mit «stopped»
  await release(); await manual;
  assert.deepEqual(steps, [0]); assert.equal(player.state().playing, false);
  player.play(); await tick();
  assert.deepEqual(steps.slice(0, 2), [0, 1], "nicht nochmals Satz 1 desselben Schritts");
});

test("P15-N3: ohne Weiterlaufen (Autoplay und «am Stück» aus) wiederholt «Wiedergabe» auch nach «Ablauf abspielen» den Schritt", async () => {
  const waits = [];
  const raw = sampleLesson(); raw.steps[0].flow = ["a", "b"]; const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const steps = [];
  const player = createPlayer({ lesson, svg, textEl: win.document.createElement("div"), demoEl: win.document.createElement("div"), voice: createVoice({ mode: "off", wait: noWait }), autoPlay: false, listenThrough: () => false,
    pauseAtDemo: () => false, wait: () => new Promise((r) => { waits.push(r); }), onStep: (i) => steps.push(i) });
  const release = async () => { for (let i = 0; i < 12; i++) { waits.splice(0).forEach((r) => r()); await tick(); } };
  player.go(0); await tick(); await tick();
  const manual = player.replayFlow();
  await release(); await manual;
  player.play(); await tick();
  assert.deepEqual(steps.slice(0, 2), [0, 0], "wie bei einem gewöhnlichen Schrittende ohne Weiterlaufen");
});

// ---------- Animationen ----------
const animScene = { elements: [{ type: "box", id: "a", col: 0, row: 1, label: "A" }, { type: "box", id: "b", col: 2, row: 1, label: "B" }, { type: "arrow", id: "p", from: "a", to: "b" }] };
function animSetup(steps) {
  const raw = sampleLesson(); raw.steps = steps;
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const d = () => win.document.createElement("div");
  let release; const gate = () => new Promise((r) => { release = r; });
  const player = createPlayer({ lesson, svg, textEl: d(), demoEl: d(), imageEl: d(), voice: createVoice({ mode: "off", wait: gate }), wait: noWait });
  return { player, svg, next: async () => { release(); await tick(); } };
}
test("die Animation einer Zeile startet mit ihrem Satz, mit Bewegung", async () => {
  const { player, svg, next } = animSetup([{ title: "S", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"] }, { text: "Zwei.", reveal: [], anim: { type: "state", el: "b", sub: "offen" } }] }]);
  player.go(0); await tick();
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("state-on"), false);
  await next();
  assert.ok(svg.querySelector('[data-el="b"]').classList.contains("state-pulse"));
});
test("beim Spulen gilt der Endzustand früherer Animationen, ohne Bewegung", async () => {
  const { player, svg } = animSetup([{ title: "S", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"], anim: { type: "state", el: "b", sub: "offen" } }, { text: "Zwei.", reveal: [] }, { text: "Drei.", reveal: [] }] }]);
  player.go(0, 2); await tick();
  const b = svg.querySelector('[data-el="b"]');
  assert.ok(b.classList.contains("state-on")); assert.equal(b.classList.contains("state-pulse"), false);
});
test("ein weiterzeichnender Schritt übernimmt den Endzustand; ein Zoom endet mit dem Schritt", async () => {
  const { player, svg } = animSetup([
    { title: "A", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"], anim: { type: "count", el: "a", to: 5, max: 10 } }, { text: "Zwei.", reveal: [], anim: { type: "zoom", el: "b" } }] },
    { title: "B", builds: true, scene: { elements: [{ type: "box", id: "c", col: 4, row: 1, label: "C" }] }, lines: [{ text: "Drei.", reveal: ["c"] }] }]);
  player.go(0, 1); await tick();
  assert.ok(svg.classList.contains("zoomed"));
  player.go(1); await tick();
  assert.equal(svg.classList.contains("zoomed"), false);
  assert.ok(svg.querySelector('[data-el="a"] rect.countbar'));
  assert.equal(svg.querySelector('[data-el="a"] rect.countbar').classList.contains("grow"), false);
});
test("show() zeigt einen Schritt fertig, mit dem Endzustand seiner Animationen", () => {
  const { player, svg } = animSetup([{ title: "S", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"], anim: { type: "swap", hide: ["p"], show: [] } }] }]);
  player.show(0);
  assert.ok(svg.querySelector('[data-el="p"]').classList.contains("gone"));
});
test("beim Spulen steht wieder da, was nach einem Verblassen in einer späteren Zeile neu erscheint", async () => {
  const { player, svg } = animSetup([{ title: "S", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"], anim: { type: "swap", hide: ["b"], show: [] } }, { text: "Zwei.", reveal: ["b"] }, { text: "Drei.", reveal: [] }] }]);
  player.go(0, 2); await tick();
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("gone"), false);
  player.show(0);
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("gone"), false);
});

test("geerbte Tafel im Player: Zeigen und Verblassen der Schritte davor in ihrer Reihenfolge", async () => {
  const { player, svg } = animSetup([
    { title: "A", scene: animScene, lines: [{ text: "Eins.", reveal: ["a", "b", "p"], anim: { type: "swap", hide: ["b"], show: [] } }, { text: "Zwei.", reveal: ["b"] }] },
    { title: "B", builds: true, scene: { elements: [{ type: "box", id: "c", col: 4, row: 1, label: "C" }] }, lines: [{ text: "Drei.", reveal: ["c"] }] }]);
  player.go(1); await tick();
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("gone"), false);
});

// ---------- wachsende Lektion (30.11.2026) ----------
test("wachsende Lektion: kommt ein Schritt dazu, lässt er sich anspringen; war die Wiedergabe von selbst am Ende, läuft sie mit more() weiter", async () => {
  const extra = [];
  const { player, lesson, steps } = setup({ autoPlay: true, mutate: (raw) => { for (const st of raw.steps) delete st.demo; extra.push(...raw.steps.splice(2)); } });
  const n = lesson.steps.length; assert.equal(n, 2);
  player.go(0); await tick(); await tick(); await tick();
  assert.equal(player.state().index, 1); assert.equal(player.state().playing, false);
  const more = validateLesson({ ...sampleLesson(), steps: extra.map((st) => { const c = { ...st }; delete c.demo; return c; }) }).lesson.steps;
  lesson.steps.push(more[0]);
  player.more(); await tick();
  assert.equal(steps.at(-1), 2, "läuft in den neuen Schritt weiter");
});
test("wachsende Lektion: nach Pause oder Stopp am Ende läuft mit more() nichts von selbst weiter", async () => {
  for (const how of ["pause", "stop"]) {
    const extra = [];
    const { player, lesson } = setup({ autoPlay: true, mutate: (raw) => { for (const st of raw.steps) delete st.demo; extra.push(...raw.steps.splice(1)); } });
    player.go(0); await tick(); await tick();
    assert.equal(player.state().playing, false);
    player[how]();
    lesson.steps.push(validateLesson({ ...sampleLesson(), steps: extra }).lesson.steps[0]);
    player.more(); await tick();
    assert.equal(player.state().index, 0, how);
  }
});
test("wachsende Lektion: more() tut nichts, wenn von Hand pausiert wurde oder ohne Auto-Play", async () => {
  const extra = [];
  const { player, lesson } = setup({ autoPlay: false, mutate: (raw) => { for (const st of raw.steps) delete st.demo; extra.push(...raw.steps.splice(1)); } });
  player.go(0); await tick(); await tick();
  lesson.steps.push(validateLesson({ ...sampleLesson(), steps: extra }).lesson.steps[0]);
  player.more(); await tick();
  assert.equal(player.state().index, 0);
  player.next(); await tick();
  assert.equal(player.state().index, 1, "«Weiter» erreicht den neuen Schritt");
});
test("wachsende Lektion: «Am Stück anhören» läuft in neue Schritte weiter, auch ohne Auto-Play", async () => {
  const extra = [];
  const { player, lesson, steps } = setup({ autoPlay: false, mutate: (raw) => { for (const st of raw.steps) delete st.demo; extra.push(...raw.steps.splice(2)); } });
  player.listenAll(); await tick(); await tick(); await tick();
  assert.equal(player.state().index, 1);
  const more = validateLesson({ ...sampleLesson(), steps: extra.map((st) => { const c = { ...st }; delete c.demo; return c; }) }).lesson.steps;
  lesson.steps.push(more[0], more[1]);
  player.more(); await tick(); await tick(); await tick();
  assert.equal(steps.at(-1), 3, "läuft durch beide neuen Schritte");
});
test("Bildschritt: nach «Stopp» blinkt keine Markierung weiter (Prüfung Animationen)", async () => {
  const { player, imageEl } = setup({ mutate: withImage, wait: hang });
  player.go(1); await tick();
  assert.equal(imageEl.querySelector('[data-spot="s1"]').classList.contains("pulse"), true);
  player.stop(); await tick();
  assert.equal(imageEl.querySelectorAll(".spot.pulse").length, 0);
});
test("stop(): Kreidezeiger weg und ein laufender Ablauf hält an (Nachprüfung)", async () => {
  const { player, svg } = setup({ wait: hang });
  player.go(0); await tick();
  player.stop(); await tick();
  assert.equal(svg.querySelectorAll(".focus").length, 0);
  assert.equal(svg.querySelector(".flowdot"), null);
});

test("Paket offene Punkte, Punkt 6: «Ablauf abspielen» während eines angehaltenen Ablaufs beendet den alten («stopped»), nichts hängt", async () => {
  const { player, steps, release } = flowSetup();
  player.go(0); await tick(); await tick();
  player.pause(); await release();
  const manual = player.replayFlow();
  await release(); await manual;
  player.play(); await tick(); await release();
  assert.deepEqual(steps.slice(0, 2), [0, 1], "danach geht es normal weiter");
});
test("Hinweis «nicht belegt» am Schritt: steht unter dem Text, wird nie vorgelesen (Guy, 24.12.2026); auch in der geteilten Datei", async () => {
  const { shareHtml } = await import("../src/share.js"), WARN = "Hinweis: Eine Aussage in diesem Schritt trägt ihre Quelle laut Gegenprüfung nicht.";
  const { lesson } = validateLesson(sampleLesson()), win = makeDom(), svg = makeSvg(win), mk = () => win.document.createElement("div");
  const warned = { ...lesson, steps: lesson.steps.map((s, i) => (i ? s : { ...s, warn: WARN, warnLang: "de" })) }, said = [], textEl = mk();
  const voice = { speak: async (lines, { onLine }) => { lines.forEach((l, i) => { said.push(l.text); onLine?.(i); }); return "done"; }, stop() {}, mode: () => "system" };
  const player = createPlayer({ lesson: warned, svg, textEl, demoEl: mk(), imageEl: mk(), imageUrl: (id) => id, voice, autoPlay: false, wait: noWait,
    onStep() {}, onSeen() {}, onState() {} });
  player.go(0); await tick();
  assert.deepEqual(said, lesson.steps[0].lines.map((l) => l.text));
  assert.equal(textEl.lastElementChild.textContent, WARN); assert.ok(textEl.lastElementChild.classList.contains("step-warn"));
  const doc = makeDom(shareHtml({ lesson: warned })).document, sec = doc.querySelector(".sx-step");
  assert.equal(sec.querySelector(".sx-warn").textContent, WARN);
  assert.equal(sec.querySelectorAll(".sx-text p").length, lesson.steps[0].lines.length, "der Player der Datei liest nur .sx-text");
});
