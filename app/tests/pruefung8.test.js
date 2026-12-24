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

async function app({ settings, hang = true, auto = false, sample, lessons = true, prepare } = {}) {
  const synth = fakeSynth(); synth.auto = auto;
  const db = fakeDb(); if (lessons) { db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite", topic: "Zweite" }); }
  db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true, ...settings }); prepare?.(db);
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
  // Natürliche Stimme ist verfügbar, gewählt ist aber die eingebaute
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
  assert.equal(a.$("#set-pause-demo").disabled, false, "seit Prüfung 9 nie gesperrt, ein Hinweis erklärt es");
  assert.match(a.$("#play-note").textContent, /ohne Ton/);
});
test("Schmal: der Schrittzähler bleibt sichtbar, solange «Inhalt» zu ist (W7)", async () => {
  const a = await app();
  await a.open("l1");
  const root = a.win.document.documentElement;
  assert.ok(root.classList.contains("toc-closed"));
  a.$('[data-act="toc"]').click(); await tick();
  assert.equal(root.classList.contains("toc-closed"), false);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /:root:not\(\.focus-mode\):not\(\.toc-closed\) \.frame > \.playbar \.pb-status > \.count \{ position: absolute/);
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
test("Am Stück richtet sich nach der gewählten Stimme: Natürliche Stimme am Limit ohne Ersatz läuft ohne Ton weiter (K3)", () => {
  const src = readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /listenThrough: \(\) => state\.settings\.listenThrough !== false && voice\.wanted\(\) !== "off" && \(voice\.mode\(\) !== "off" \|\| !!voice\.blocked\(\)\)/);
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

// ---------- Warteschlange, Wandtafel ----------
import { createStore } from "../src/store.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { runText } from "../src/queue-run.js";
import { lookup } from "../src/i18n.js";
test("«Nochmals versuchen» ändert nur einen Eintrag mit Fehler (K4)", async () => {
  const db = fakeDb(); const store = createStore(db);
  db.data.set("queue/q1", { id: "q1", type: "research", status: "working", startedAt: "2026-12-01T08:50:00Z", topic: "x" });
  await store.retryQueue("q1");
  assert.equal(db.data.get("queue/q1").status, "working"); assert.equal(db.data.get("queue/q1").startedAt, "2026-12-01T08:50:00Z");
  db.data.set("queue/q2", { id: "q2", type: "research", status: "error", error: "x", topic: "x" });
  await store.retryQueue("q2");
  assert.equal(db.data.get("queue/q2").status, "open");
});
test("Vorrang für eine Lektion, die schon wartet: der Klick setzt first am bestehenden Eintrag und startet (W1)", async () => {
  const a = await app({ settings: { voice: "off" }, prepare: (db) => db.data.set("queue/q1", { id: "q1", type: "research", status: "open", lessonId: "l1", topic: "AVD", createdAt: "2026-12-01T08:00:00Z" }) });
  await a.open("l1"); await tick(10);
  const b = a.$('[data-act="research"]');
  assert.equal(b.textContent, "Jetzt starten"); assert.equal(b.getAttribute("aria-disabled"), "false", "klickbar: Vorrang geben"); // Prüfung 12: die Beschriftung sagt, dass der Klick startet
  b.click();
  await waitFor(() => a.db.data.get("queue/q1").first === true);
  await waitFor(() => /Jetzt starten/.test(b.textContent)); // Start ohne Task scheitert; «Nur von Hand»: nochmals startbar (Prüfung 11)
  assert.equal([...a.db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1, "kein zweiter Eintrag");
  assert.equal(b.getAttribute("aria-disabled"), "false");
});
test("Englisch: jede Meldung nach «Gründlich recherchieren» und «Nur prüfen» ist übersetzt (K7)", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  const tr = (t) => lookup(EN, pats, t);
  const CHECK = "Geprüft werden nur «Aktuelle Probleme» und «In der Praxis»; Schritte, Bilder und dein Fortschritt bleiben.";
  for (const st of ["started", "queued", "recent", "task_changed", "no_task", "no_mcp", "not_connected", "needs_approval", "unclear", "failed"]) for (const next of ["", "kurz nach 16:00"]) {
    for (const pre of ["Der Auftrag steht in der Warteschlange.", CHECK, "Der Auftrag hat jetzt Vorrang."]) { const t = `${pre} ${runText(st, next)}`; assert.ok(tr(t), t); }
  }
  assert.ok(tr("Lektion enthält eigene Bilder und wird nicht ersetzt."));
});
test("Schmale Fenster: die Mindestbreite der Karte richtet sich nach der gezeigten Breite, «ganze Karte» schrumpft nicht mit (K6)", async () => {
  const a = await app({ settings: { voice: "off" } });
  a.db.data.set("map/l1", { x: 2600, y: 300 }); a.win.location.hash = "#profil"; await waitFor(() => a.$("#set-voice")); a.win.location.hash = "#karte"; await waitFor(() => a.$("svg.map"));
  assert.equal(a.$("svg.map").style.width, "100%");
  assert.equal(a.$("svg.map").style.getPropertyValue("--zoom"), "1");
});
test("Hängender Eintrag: nach 45 Minuten zeigt die Wandtafel ihn von selbst wieder als offen, «Jetzt abarbeiten» erscheint (W2)", async () => {
  const real = globalThis.setTimeout; const minute = [];
  globalThis.setTimeout = (fn, ms, ...r) => (ms === 60000 ? (minute.push(fn), { unref() {} }) : real(fn, ms, ...r));
  try {
    let t = new Date("2026-12-01T09:00:00Z");
    const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off" });
    db.data.set("queue/q1", { id: "q1", type: "research", status: "working", startedAt: "2026-12-01T08:58:00Z", lessonId: "l1", topic: "AVD", createdAt: "2026-12-01T08:00:00Z" });
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
    await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => t, wait: noWait, shrink: async (f) => f });
    await tick(); await tick(); await tick(10);
    assert.match(win.document.body.textContent, /AVD – In Arbeit/);
    assert.ok(minute.length > 0, "eine Uhr läuft, solange etwas «in Arbeit» ist");
    t = new Date("2026-12-01T10:00:00Z");
    for (const fn of minute.splice(0)) fn();
    await tick();
    assert.doesNotMatch(win.document.body.textContent, /AVD – In Arbeit/);
    assert.match(win.document.body.textContent, /AVD – Wartet/);
  } finally { globalThis.setTimeout = real; }
});

// ---------- Sicherheit: Obergrenzen und Kennzeichnung ----------
import { planStep } from "../src/narrate.js";
test("validateLesson begrenzt eine überfüllte Lektion (W7): Elemente, Zeilen, Textlängen, Begriffe, Karten, Quellen, Thema", () => {
  const raw = sampleLesson();
  const st = raw.steps[0];
  for (let i = 0; i < 500; i++) st.scene.elements.push({ type: "box", id: "x" + i, col: i % 6, row: i % 4, label: "L" + i });
  for (let i = 0; i < 200; i++) st.lines.push({ text: "Satz " + i + ".", language: "de", reveal: [] });
  st.lines[0].text = "a".repeat(50000);
  st.scene.elements.push({ type: "box", id: "y".repeat(5000), col: 5, row: 3, label: "Z" });
  raw.terms = Array.from({ length: 500 }, (_, i) => ({ term: "T" + i, hint: "h".repeat(9000) }));
  raw.cards = Array.from({ length: 500 }, (_, i) => ({ front: "F" + i, back: "B" }));
  raw.sources = Array.from({ length: 500 }, (_, i) => ({ title: "S" + i, url: "https://example.org/" + i }));
  raw.topic = "t".repeat(50000);
  const { lesson } = validateLesson(raw);
  const s0 = lesson.steps[0];
  assert.ok(s0.scene.elements.length <= 60, `Elemente ${s0.scene.elements.length}`);
  assert.ok(s0.lines.length <= 20, `Zeilen ${s0.lines.length}`);
  assert.ok(s0.lines[0].text.length <= 1500);
  assert.ok(s0.scene.elements.every((e) => e.id.length <= 64));
  assert.ok(lesson.terms.length <= 30); assert.ok(lesson.terms[0].hint.length <= 1000);
  assert.ok(lesson.cards.length <= 60); assert.ok(lesson.sources.length <= 30);
  assert.ok(lesson.topic.length <= 200);
  const t0 = Date.now(); planStep(s0, s0.scene.elements); assert.ok(Date.now() - t0 < 500);
});
test("«Nicht belegt» ist nie zugleich «Recherchiert» (K5)", () => {
  const raw = { ...sampleLesson(), status: "researched", unverified: true, watch: [{ title: "V", url: "https://example.org/v", kind: "video" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.status, "quick"); assert.deepEqual(lesson.watch ?? [], []);
});
test("Element-ids wie «constructor» oder «__proto__» stören den Plan nicht (K6)", () => {
  const st = { lines: [{ text: "Der Benutzer kommt.", reveal: ["constructor"] }, { text: "Dann nichts.", reveal: [] }] };
  const plan = planStep(st, [{ type: "box", id: "constructor", label: "Benutzer" }, { type: "box", id: "b", label: "Anderes" }]);
  assert.equal("b" in plan.lines[0].at, false);
  assert.equal("toString" in plan.lines[1].at, false);
  assert.equal("constructor" in plan.lines[0].at, true);
});
test("Aufträge: das Thema ist auf 200 Zeichen begrenzt (W5)", async () => {
  const db = fakeDb(); const store = createStore(db);
  const id = await store.enqueue({ type: "research", topic: "x".repeat(5000) });
  assert.equal(db.data.get("queue/" + id).topic.length, 200);
});
test("Abarbeiten: ein hängender Eintrag wird auch dann neu gestartet, wenn sich unterwegs anderes geändert hat (K1)", async () => {
  const { createDrain } = await import("../src/queue-drain.js");
  let t = 0; const timers = []; const MIN = 60000;
  const items = [{ id: "a", st: "open" }, { id: "b", st: "open" }];
  const fires = [];
  const counts = () => ({ open: items.filter((x) => x.st === "open").length, working: items.filter((x) => x.st === "working").length, error: 0, openIds: items.filter((x) => x.st === "open").map((x) => x.id) });
  const d = createDrain({ fire: async () => { fires.push(t); return "started"; }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: () => {} });
  const step = async (ms) => { t += ms; for (const x of timers.splice(0).filter((y) => y.at <= t || (timers.push(y), false))) x.fn(); d.update(); await tick(); };
  await d.start(); items[0].st = "working"; d.update();
  for (let i = 0; i < 20; i++) await step(MIN);
  items.push({ id: "c", st: "open" }); d.update();               // bei Minute 20 kommt ein neuer Auftrag dazu
  for (let i = 0; i < 25; i++) await step(MIN);
  items[0].st = "open"; d.update();                               // nach 45 Minuten gilt a wieder als offen
  for (let i = 0; i < 5; i++) await step(MIN);
  assert.equal(d.active(), true); assert.equal(fires.length, 2);
});

// ---------- Nachprüfung ----------
test("Demo bedient, Wiedergabe hielt: Hinweis erscheint, «Wiedergabe» geht zum nächsten Schritt statt den Schritt zu wiederholen (N-W3)", async () => {
  const held = [];
  const u = unit({ listenThrough: () => true, busy: () => true, onHold: (i) => held.push(i) });
  u.player.go(0); await waitFor(() => !u.player.state().playing);
  assert.deepEqual(held, [0]);
  u.player.play(); await tick(); await tick();
  assert.equal(u.steps.at(-1), 1);
});
test("Am Stück ohne jede verfügbare Stimme läuft nicht stumm durch, auch wenn «Claude» gewählt ist (N-W2)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "claude", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]'));
  await tick(20);
  assert.match($(".count").textContent, /Schritt 1 \/ 5/);
});
test("Pause ohne laufende Wiedergabe friert nichts ein (N-K1)", async () => {
  const s = setupNarr();
  s.player.show(0); await tick();
  s.player.pause();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
});
test("Ein neues Element hat Vorrang vor einer nachgeholten Erwähnung (N-K2)", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "box", id: "c", col: 4, row: 2, label: "Profil" });
  raw.steps[0].lines.push({ text: "Der Benutzer lädt sein Profil nun.", language: "de", reveal: ["c"] });
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  const st = raw.steps[0];
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story" });
  n.prepare(st, st.scene.elements);
  n.line(0); n.word(0, 4, 100); n.line(1); n.word(1, 4, 100); n.line(2);
  n.word(2, 0, 900); n.word(2, 4, 400); // «Benutzer» (Wort 1) übersprungen; bei «Profil» erscheint c
  const at = (id) => `translate(${el(svg, id).getAttribute("data-tx")}px, ${el(svg, id).getAttribute("data-ty")}px)`;
  assert.equal(ptr(svg).style.transform, at("c"));
  n.word(2, 5, 200);
  assert.equal(ptr(svg).style.transform, at("c"), "die Kreide springt nicht zurück zum Benutzer");
  n.stop();
});
test("Gekürzte Lektion: das Abschneiden wird gemeldet (N-K3)", () => {
  const raw = sampleLesson();
  for (let i = 0; i < 200; i++) raw.steps[0].lines.push({ text: "Satz " + i + ".", language: "de", reveal: [] });
  const { problems } = validateLesson(raw);
  assert.ok(problems.some((p) => /gekürzt/.test(p)), problems.join(" | "));
});
test("Task-Text: unbelegte Lektion, Fehlerfälle und check stehen eindeutig; Uhrzeit vor jedem Eintrag (N-W1, N-K6)", async () => {
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(text, /erwähnt die fehlende Quelle in keiner Zeile \(die App zeigt es an\)\. Schreibe darin nur, was du sicher weisst\. Der Eintrag endet dann normal mit status "done"\. Drei Ausnahmen/);
  assert.match(text, /Findest du bei type "check" keine vertrauenswürdige Quelle/);
  assert.match(text, /zu Beginn und ein zweites Mal vor finishedAt/); // seit 4.12.2026: ein Auftrag pro Lauf
});
