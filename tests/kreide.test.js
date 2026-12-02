// Aktive Kreide, «Am Stück» als Standard (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { waitFor, sampleLesson } from "./helpers.js";
import { planStep } from "../src/narrate.js";
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { makeDom, makeSvg } from "./dom.js";
import { noWait } from "./fakes.js";

const ptr = (svg) => svg.querySelector("g.pointer");
const at = (svg, id) => `translate(${el(svg, id).getAttribute("data-tx")}px, ${el(svg, id).getAttribute("data-ty")}px)`;
const third = (raw) => { raw.steps[0].lines.push({ text: "Der Benutzer arbeitet nun.", language: "de", reveal: [] }); };

test("Plan: Wörter, die ein schon gezeigtes Element nennen, sind Erwähnungen", () => {
  const raw = sampleLesson(); third(raw);
  const plan = planStep(raw.steps[0], raw.steps[0].scene.elements);
  assert.deepEqual(plan.lines[2].mentions, [{ id: "a", at: 1, len: 1 }]);
  assert.deepEqual(plan.lines[0].mentions, [], "was im Satz selbst erscheint, ist keine Erwähnung");
});
test("Kreide fliegt beim Wort zum erwähnten Element und tippt es an", async () => {
  const { svg, player, timer, next } = setupNarr({ mutate: third });
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(1500);
  assert.notEqual(ptr(svg).style.transform, at(svg, "a"), "nach Satz 2 ist die Kreide beim Pfeil");
  await next(); timer.advance(400);
  assert.equal(ptr(svg).style.transform, at(svg, "a"), "«Benutzer» gesprochen: Kreide beim Benutzer");
  assert.ok(el(svg, "a").classList.contains("focus"));
  assert.ok(ptr(svg).classList.contains("tap"));
  assert.ok(el(svg, "a").classList.contains("tapped"));
  assert.ok(svg.querySelector("g.pointer g.hand rect.chalk"));
});
test("Pause hält das Nachziehen sofort an (kein Gleiten in der Pause)", async () => {
  const { svg, player, timer, next } = setupNarr();
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(900);
  assert.ok(ptr(svg).classList.contains("writing"));
  player.pause();
  assert.ok(svg.classList.contains("narr-paused"));
  assert.equal(ptr(svg).style.transition, "none");
});
test("Erwähnungen: nur ganze Wörter und Namen ab 4 Zeichen; nicht in Sätzen mit eigenem Zeigeziel (Prüfer K1, K2)", async () => {
  const raw = sampleLesson(); const st = raw.steps[0];
  st.scene.elements.push({ type: "box", id: "c", col: 4, row: 0, label: "Host" }, { type: "box", id: "d", col: 4, row: 1, label: "Ein" });
  st.lines.push({ text: "Ein Hostname steht dort.", language: "de", reveal: [] });
  assert.deepEqual(planStep(st, st.scene.elements).lines[2].mentions, []);
  const { svg, player, timer, next } = setupNarr({ mutate: (r) => { third(r); r.steps[0].lines[2].focus = "b"; } });
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(1500); await next(); timer.advance(400);
  assert.equal(el(svg, "a").classList.contains("tapped"), false);
  assert.ok(el(svg, "b").classList.contains("focus"));
});
test("Ruhig: die Kreide folgt keinen Erwähnungen", async () => {
  const { svg, player, timer, next } = setupNarr({ mode: "calm", mutate: third });
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(1500); await next(); timer.advance(400);
  assert.equal(el(svg, "a").classList.contains("tapped"), false);
  assert.equal(ptr(svg)?.classList.contains("tap") ?? false, false);
});
test("Kreide zieht den Pfeil nach: vom Anfang zum Ende, über die Dauer des Strichs", async () => {
  const { svg, player, timer, next } = setupNarr();
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(900);
  const line = el(svg, "ab").querySelector("line");
  assert.ok(ptr(svg).classList.contains("writing"));
  assert.equal(ptr(svg).style.transform, `translate(${line.getAttribute("x1")}px, ${line.getAttribute("y1")}px)`, "zuerst an den Anfang");
  await waitFor(() => ptr(svg).style.transform === `translate(${line.getAttribute("x2")}px, ${line.getAttribute("y2")}px)`);
  assert.match(ptr(svg).style.transition, /linear/);
  await waitFor(() => !ptr(svg).classList.contains("writing")); // Strich fertig: die Kreide schreibt nicht mehr (Prüfer W2)
  await next(); // Schritt zu Ende
  assert.equal(ptr(svg).classList.contains("writing"), false);
  assert.equal(ptr(svg).style.transition, "");
});
test("Stil: Tippen und Schreiben der Kreide nur mit Bewegung (nicht ruhig, nicht bei «Bewegung reduzieren»)", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  for (const name of ["chalk-tap", "chalk-write", "chalk-mark"]) {
    assert.match(css, new RegExp(`@keyframes ${name}`));
    for (const l of css.split("\n").filter((x) => x.includes(`animation: ${name}`))) assert.match(l, /prefers-reduced-motion: no-preference.*:root:not\(\.calm\).*data-narr="story"/, l);
    assert.ok(css.split("\n").some((x) => x.includes(`animation: ${name}`)), name);
  }
});

function setupPlay(opts) {
  const raw = sampleLesson(); raw.steps[1].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }], outcomes: [], fallback: "f" };
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win);
  const mk = () => win.document.createElement("div");
  const steps = [];
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, onStep: (i) => steps.push(i), ...opts });
  return { player, steps, demo: !!lesson.steps[1].demo };
}
test("«Am Stück» als Standard: Wiedergabe läuft bis zum Schluss, auch über Demos und ohne Auto-Play", async () => {
  const { player, steps, demo } = setupPlay({ autoPlay: false, listenThrough: () => true });
  assert.ok(demo);
  player.go(0); await waitFor(() => steps.at(-1) === 4);
  await waitFor(() => !player.state().playing);
});
test("isThrough() gilt auch mit dem Standard (kein «Weiter mit →»-Hinweis, Prüfer W1)", () => {
  assert.equal(setupPlay({ listenThrough: () => true }).player.isThrough(), true);
  assert.equal(setupPlay({ listenThrough: () => false }).player.isThrough(), false);
});
test("«Am Stück» ausgeschaltet: wie bisher (hält nach dem Schritt)", async () => {
  const { player, steps } = setupPlay({ autoPlay: false, listenThrough: () => false });
  player.go(0); await tick(); await tick(); await tick();
  assert.equal(steps.at(-1), 0);
});

// ---------- Einstellung in der App ----------
import { startApp } from "../src/app.js";
import { fakeDb } from "./fakes.js";
async function boot(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); if (settings) db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick(); await tick();
  return { win, db, $: (s) => win.document.querySelector(s) };
}
test("Einstellung «am Stück abspielen»: Standard ein (auch bei bestehenden Einstellungen), abschaltbar und gespeichert", async () => {
  const { win, db, $ } = await boot({ autoPlay: false, autoChosen: true, voice: "off" });
  win.location.hash = "#profil"; await waitFor(() => $("#set-listen-through"));
  assert.equal($("#set-listen-through").checked, true);
  $("#set-listen-through").checked = false;
  $("#set-listen-through").closest("form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => db.data.get("settings/main").listenThrough === false);
});
test("App: ohne Stimme (aus oder stumm) läuft nichts von selbst durch – eigenes Lesetempo (Prüfer W3)", async () => {
  const { win, $ } = await boot({ autoPlay: false, autoChosen: true, voice: "off" });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]'));
  $('[data-act="next"]').click(); await tick(); await tick(); await tick(); await tick();
  assert.match(win.document.body.textContent, /Schritt 2 \/ 5/);
});

// ---------- Stumm-Knopf ----------
import { lessonAction } from "../src/keys.js";
import { fakeSynth } from "./fakes.js";
test("Stumm: ein Knopf in der Bedienleiste schaltet die Stimme aus und wieder auf die vorherige; Taste M", async () => {
  const synth = fakeSynth();
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "system", listenThrough: false, autoPlay: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="mute"]'));
  const b = $('[data-act="mute"]');
  assert.ok($(".playbar").contains(b)); assert.equal(b.closest("#lesson-more"), null);
  assert.equal($("#voice-mode").value, "system"); assert.equal(b.getAttribute("aria-pressed"), "false");
  b.click(); await tick();
  assert.equal($("#voice-mode").value, "off"); assert.equal(b.getAttribute("aria-pressed"), "true");
  b.click(); await tick();
  assert.equal($("#voice-mode").value, "system"); assert.equal(b.getAttribute("aria-pressed"), "false");
  // die Auswahl im Menü «Mehr» hält den Knopf aktuell
  $("#voice-mode").value = "off"; $("#voice-mode").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(b.getAttribute("aria-pressed"), "true");
  assert.equal(lessonAction({ key: "m", target: win.document.body }), "mute");
  assert.equal(lessonAction({ key: "M", target: win.document.body, repeat: true }), null);
});
test("App: mit Stimme läuft «Wiedergabe» bis zum Schluss durch, ohne Auto-Play; «Weiter» unterwegs hält sie nicht auf", async () => {
  const synth = fakeSynth();
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]'));
  await waitFor(() => /Schritt 5 \/ 5/.test(win.document.body.textContent));
  assert.doesNotMatch($("#next-up")?.textContent ?? "", /Weiter mit →/);
});

// ---------- Anleitung passt zum neuen Standard ----------
import { introBox } from "../src/intro.js";
import { EN } from "../src/i18n-en.js";
test("Anleitung: beschreibt am Stück, Stumm und den Recherche-Knopf im Kopf; jeder Satz hat eine englische Fassung", () => {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (typeof v !== "function") n.setAttribute(k, v); } for (const c of kids.flat()) n.append(c); return n; };
  const box = introBox(h, { onClose: () => {} });
  const text = box.textContent;
  assert.match(text, /läuft die Lektion bis zum Schluss/);
  assert.match(text, /«Stumm»/);
  assert.match(text, /«Gründlich recherchieren» oben in der Lektion/);
  assert.doesNotMatch(text, /«Mehr» → «Gründlich recherchieren»|automatisches Weiterlaufen/);
  for (const li of box.querySelectorAll("li")) assert.ok(EN.has(li.textContent), li.textContent);
});

test("«Gründlich recherchieren» in der Lektion legt den Auftrag mit Vorrang an (first: true)", async () => {
  const { win, db, $ } = await boot({ voice: "off", autoPlay: false });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]'));
  $('[data-act="research"]').click();
  await waitFor(() => [...db.data.keys()].some((k) => k.startsWith("queue/")));
  const q = db.data.get([...db.data.keys()].find((k) => k.startsWith("queue/")));
  assert.equal(q.first, true); assert.equal(q.type, "research");
  await waitFor(() => /Jetzt starten/.test($('[data-act="research"]').textContent)); // ohne Task kein Start; «Nur von Hand»: der Knopf startet nochmals (Prüfung 11)
});

// ---------- Stumm gilt sofort ----------
async function speaking() {
  const synth = fakeSynth(); synth.auto = false; // der Satz wird «gerade gesprochen»
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "system", listenThrough: false, autoPlay: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: () => new Promise(() => {}) /* ohne Ton dauert ein Satz «ewig»: er bleibt im Gang */, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="mute"]'));
  await waitFor(() => synth.spoken.length > 0);
  return { synth, $, win };
}
test("Stumm gilt sofort: der laufende Satz verstummt, die Lektion läuft ohne Ton weiter (Wunsch 1.12.2026)", async () => {
  const { synth, $ } = await speaking();
  const cancelled = synth.cancelled, spoken = synth.spoken.length;
  $('[data-act="mute"]').click(); await tick(); await tick();
  assert.ok(synth.cancelled > cancelled, "die Stimme wurde abgebrochen");
  assert.equal(synth.spoken.length, spoken, "nichts Neues gesprochen");
  assert.match($('[data-act="play"]').textContent, /Pause/, "die Wiedergabe läuft weiter");
});
test("Ton wieder ein gilt sofort: der laufende Satz wird wieder gesprochen", async () => {
  const { synth, $ } = await speaking();
  $('[data-act="mute"]').click(); await tick(); await tick();
  const spoken = synth.spoken.length;
  $('[data-act="mute"]').click();
  await waitFor(() => synth.spoken.length > spoken);
});
test("Stumm in der Pause: «Wiedergabe» setzt danach ohne Ton fort", async () => {
  const { synth, $ } = await speaking();
  $('[data-act="play"]').click(); await tick();            // Pause
  const cancelled = synth.cancelled;
  $('[data-act="mute"]').click(); await tick();
  assert.ok(synth.cancelled > cancelled, "die angehaltene Lesung wird abgebrochen, nicht fortgesetzt");
  const spoken = synth.spoken.length;
  $('[data-act="play"]').click(); await tick(); await tick();
  assert.equal(synth.spoken.length, spoken);
  assert.match($('[data-act="play"]').textContent, /Pause/);
});

test("Pause und «Wiedergabe»: springt die Ersatzstimme von selbst ein (Limit), beginnt der Satz nicht neu (Prüfer 3)", async () => {
  const raw = sampleLesson(); const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const mk = () => win.document.createElement("div");
  let eff = "claude", speaks = 0, resumes = 0;
  const voice = { mode: () => eff, wanted: () => "claude", speak: () => { speaks++; return new Promise(() => {}); }, pause() {}, resume() { resumes++; }, stop() {}, setRate: () => true };
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice, wait: noWait });
  player.go(0); await tick();
  player.pause(); eff = "system";           // inzwischen gilt die Ersatzstimme, gewählt bleibt Claude
  player.play(); await tick();
  assert.equal(speaks, 1, "keine neue Lesung"); assert.equal(resumes, 1);
});
test("Stumm mitten in einer am Stück laufenden Lektion: Hinweis, dass sie am Ende des Schritts hält (Prüfer 5)", async () => {
  const synth = fakeSynth(); synth.auto = false;
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "system", autoPlay: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: () => new Promise(() => {}), shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="mute"]'));
  await waitFor(() => synth.spoken.length > 0);
  $('[data-act="mute"]').click(); await tick();
  assert.match(win.document.body.textContent, /Ohne Ton hält die Wiedergabe am Ende des Schritts/);
});
test("Kreide verdeckt die Beschriftung nicht: beim Pfeil liegt sie hinter der Spitze, schräg nach unten (Rückmeldung Guy 1.12.2026)", async () => {
  const { svg, player, timer, next } = setupNarr({ mutate: third });
  player.go(0); await tick(); timer.advance(1700); await next(); timer.advance(900);
  const chalk = () => svg.querySelector("g.pointer rect.chalk").getAttribute("transform");
  assert.equal(chalk(), "rotate(145)", "Pfeil von links nach rechts: Kreide zeigt nach links unten, weg vom Zielkasten");
  timer.advance(1500); await next(); timer.advance(400); // «Benutzer» gesprochen: die Kreide tippt den Kasten an
  assert.equal(chalk(), "rotate(40)", "beim Antippen eines Kastens wie bisher nach rechts unten, aus dem Kasten heraus");
});
