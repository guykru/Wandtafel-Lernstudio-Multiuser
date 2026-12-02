// Prüfung 13 (2.12.2026): Befunde der unabhängigen Prüfung, je mit Test.
import test from "node:test";
import assert from "node:assert/strict";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { createNarrator } from "../src/narrate.js";
import { renderScene } from "../src/scene.js";

// --- Kreide (vier bekannte Befunde) ---
// Tafel mit a (Benutzer), b (Host Pool), Pfeil ab und c (Speicher, weit weg). Satz 0: a; Satz 1: b und Pfeil; Satz 2: zurück zu a; Satz 3: c.
function chalkBoard() {
  const raw = sampleLesson(); const st = raw.steps[0];
  st.scene.elements.push({ type: "box", id: "c", col: 5, row: 3, label: "Speicher" });
  st.lines.push({ text: "Der Benutzer wartet.", language: "de", reveal: [] }, { text: "Der Speicher liegt weit weg.", language: "de", reveal: ["c"] }, { text: "Der Benutzer ist fertig.", language: "de", reveal: [] });
  const win = makeDom(), svg = makeSvg(win);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story" });
  n.prepare(st, st.scene.elements);
  const ptr = () => svg.querySelector("g.pointer");
  const el = (id) => svg.querySelector(`[data-el="${id}"]`);
  const at = (id) => `translate(${el(id).getAttribute("data-tx")}px, ${el(id).getAttribute("data-ty")}px)`;
  const xy = () => /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ptr().style.transform).slice(1).map(Number);
  return { n, svg, win, st, ptr, el, at, xy };
}
// Uhr von Hand: Date.now() liefert, was der Test vorgibt.
function clock(t) {
  const real = Date.now; let now = 1_000_000;
  Date.now = () => now;
  t.after(() => { Date.now = real; });
  return { add: (ms) => { now += ms; } };
}
// Jedes Lesen des Layouts (wie es keepVisible tut) hält fest, was der Browser in diesem Moment als Stil der Kreide berechnen würde.
function watchLayout(b) {
  const reads = [];
  const body = b.win.document.body;
  Object.defineProperty(body, "scrollWidth", { configurable: true, get() { const p = b.ptr(); if (p) reads.push({ transform: p.style.transform, hop: p.style.getPropertyValue("--hop"), hidden: p.classList.contains("hidden") }); return 0; } });
  return reads;
}

test("Kreide 1: Das Layout wird erst gelesen, wenn die Dauer der Fahrt (--hop) zum neuen Ziel gesetzt ist (sonst springt die Kreide)", () => {
  const b = chalkBoard(); const reads = watchLayout(b);
  b.n.line(0); b.n.word(0, 1, 900); // erster Auftritt bei a: --hop 0
  b.n.line(1); b.n.line(2); // b und Pfeil stehen
  b.n.line(3); reads.length = 0;
  b.n.word(3, 1, 900); // c erscheint: weite Fahrt von a nach c
  const hop = b.ptr().style.getPropertyValue("--hop");
  assert.ok(Number.parseInt(hop, 10) >= 400, `Fahrt mit Dauer, ist ${hop}`);
  assert.equal(b.ptr().style.transform, b.at("c"));
  const early = reads.filter((r) => r.transform === b.at("c") && r.hop !== hop);
  assert.deepEqual(early, [], "kein Lesen des Layouts mit neuer Position und alter Dauer");
  assert.ok(reads.some((r) => r.transform === b.at("c")), "die Tafel rückt das Ziel weiterhin ins Bild");
  b.n.stop();
});
test("Kreide 1: Vor einem Pfeil steht die Kreide nie zuerst beim Zielkasten", () => {
  const b = chalkBoard(); const reads = watchLayout(b);
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); reads.length = 0;
  b.n.word(1, 4, 600); // b erscheint, die Kreide zieht den Pfeil nach
  const line = b.el("ab").querySelector("line");
  assert.equal(b.ptr().style.transform, `translate(${line.getAttribute("x1")}px, ${line.getAttribute("y1")}px)`);
  assert.deepEqual(reads.filter((r) => r.transform === b.at("b")), [], "kein Lesen des Layouts, während die Kreide beim Zielkasten steht");
  b.n.stop();
});

test("Kreide 2: Pause im Anflug zum Pfeilanfang hält die Kreide unterwegs an; danach fährt sie erst den Rest des Anflugs", async (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  const [ax, ay] = b.xy();
  b.n.line(1); b.n.word(1, 4, 600); // Anflug zum Pfeilanfang (220 ms)
  const line = b.el("ab").querySelector("line");
  const x1 = Number(line.getAttribute("x1")), y1 = Number(line.getAttribute("y1")), x2 = Number(line.getAttribute("x2"));
  assert.ok(Math.hypot(x1 - ax, y1 - ay) > 20, "der Anflug hat einen Weg");
  c.add(80);
  b.n.rest();
  const [px, py] = b.xy();
  assert.equal(b.ptr().style.transition, "none");
  assert.ok(Math.hypot(px - x1, py - y1) > 1, `die Kreide steht noch nicht am Pfeilanfang (${px}, ${py})`);
  assert.ok(Math.hypot(px - ax, py - ay) > 1, "sie ist schon losgefahren");
  assert.ok(Math.hypot(px - ax, py - ay) + Math.hypot(x1 - px, y1 - py) < Math.hypot(x1 - ax, y1 - ay) + 0.5, "sie steht auf dem Weg");
  b.n.resume();
  assert.deepEqual(b.xy(), [x1, y1], "weiter zum Pfeilanfang");
  const m = /transform (\d+)ms ease-out/.exec(b.ptr().style.transition);
  assert.ok(m, `Rest des Anflugs, kein Strich: ${b.ptr().style.transition}`);
  assert.ok(Number(m[1]) >= 130 && Number(m[1]) <= 150, `Rest rund 140 ms, ist ${m[1]}`); // so lange wartet auch der Strich noch (--draw-wait)
  await waitFor(() => /linear/.test(b.ptr().style.transition));
  assert.equal(b.xy()[0], x2, "danach zieht sie den Pfeil nach");
  b.n.stop();
});
test("Kreide 2: Pause im Anflug gleich nach dem ersten Auftritt (kein Weg): die Kreide wartet am Pfeilanfang den Rest ab", async (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.line(1); // a steht, b und Pfeil erscheinen ohne Wort am Satzanfang? nein: erst beim Wort
  b.n.word(1, 4, 600);
  const line = b.el("ab").querySelector("line");
  c.add(100); b.n.rest(); b.n.resume();
  assert.doesNotMatch(b.ptr().style.transition, /linear/, "der Strich wartet noch, die Kreide auch");
  await waitFor(() => /linear/.test(b.ptr().style.transition));
  assert.equal(b.xy()[0], Number(line.getAttribute("x2")));
  b.n.stop();
});

test("Kreide 3: Eine in der Pause angehaltene Fahrt gilt nach einem neuen Ziel nicht mehr (kein Sprung zurück zum alten Ziel)", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); // Fahrt von a nach c
  c.add(150); b.n.rest(); // Pause mitten in der Fahrt
  // Tempo, Stumm oder «Wiederholen»: der Satz beginnt neu, die Kreide bekommt ein neues Ziel (ohne «Wiedergabe»).
  b.n.line(4); b.n.word(4, 1, 900);
  assert.equal(b.ptr().style.transform, b.at("a"));
  b.n.resume(); // «Wiedergabe»
  assert.equal(b.ptr().style.transform, b.at("a"), "die Kreide bleibt beim neuen Ziel");
  b.n.stop();
});
test("Kreide 3: Auch ein neuer Schritt vergisst die angehaltene Fahrt", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); c.add(150); b.n.rest();
  b.n.prepare(b.st, b.st.scene.elements); // Schrittwechsel (hier derselbe Schritt nochmals)
  b.n.line(0); b.n.word(0, 1, 900);
  assert.equal(b.ptr().style.transform, b.at("a"));
  c.add(5000); b.n.rest(); b.n.resume();
  assert.equal(b.ptr().style.transform, b.at("a"));
  b.n.stop();
});
test("Kreide 3: Wird die Wiedergabe in der Pause von aussen beendet, ruht die Kreide am Ziel, nicht mitten im Weg", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); c.add(150); b.n.rest();
  assert.notEqual(b.ptr().style.transform, b.at("c"), "angehalten unterwegs");
  b.n.settle();
  assert.equal(b.ptr().style.transform, b.at("c"));
  assert.equal(b.ptr().style.transition, "");
  b.n.stop();
});

test("Kreide 4: Schmale Fenster – beim Nachziehen bleibt der Pfeil im Bild, nicht der Zielkasten", async () => {
  const b = chalkBoard(); const body = b.win.document.body; const seen = [];
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 390 });
  body.getBoundingClientRect = () => ({ left: 0, top: 0, width: 390, height: 300 });
  for (const id of ["a", "b", "ab", "c"]) b.el(id).getBoundingClientRect = () => { seen.push(id); return { left: 500, top: 0, width: 100, height: 40 }; };
  b.n.line(0); b.n.word(0, 1, 900);
  assert.equal(seen.at(-1), "a", "sonst das Element, auf das die Kreide zeigt");
  b.n.line(1); seen.length = 0;
  b.n.word(1, 4, 600);
  // der Rahmen folgt der Kreide, solange sie schreibt; am Schluss liegt der Pfeil im Bild
  await waitFor(() => seen.at(-1) === "ab");
  assert.equal(seen.includes("b"), false, `der Zielkasten wird nicht in die Mitte gerückt: ${seen.join(", ")}`);
  b.n.stop();
});

// --- Daten, Speicher und Erzeugen ---
import { startApp } from "../src/app.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { startStepwise } from "./helpers.js";
import { validateLesson, blockedSource, isProof } from "../src/schema.js";
import { createStore } from "../src/store.js";
import { renewPlan, renewNow } from "../src/renew-all.js";
import { stepMap } from "../src/sync.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(db, { sample = fakeSample([]) } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startApp, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const open = async (id = "l1") => { await waitFor(() => $(`svg.map [data-id="${id}"]`)); $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input")); };
  const idle = () => { $("#ask-input").value = ""; $("#ask-input").dispatchEvent(new win.Event("input", { bubbles: true })); };
  const branch = async (i = 0) => { $$("#steps button")[i].click(); await waitFor(() => $$("#steps button")[i].getAttribute("aria-current") === "step"); $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click(); await waitFor(() => $("#draft-bar")); $('[data-act="branch-keep"]').click(); };
  return { win, $, $$, open, idle, branch };
}
const bx = (id, col, row) => ({ type: "box", id, col, row, label: id.toUpperCase() });
const four = (pre, n = 4, extra = {}) => ({ ...validateLesson({ id: "l1", title: "AVD", topic: "AVD", ...extra, steps: Array.from({ length: n }, (_, i) => ({ title: pre + (i + 1), scene: { elements: [bx("a" + (i + 1), 0, 0)] }, lines: [{ text: "Satz " + (i + 1), reveal: ["a" + (i + 1)] }] })) }).lesson, id: "l1" });
const answer = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [bx("n1", 2, 2)] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
const seed = (lesson) => { const db = fakeDb(); db.data.set("lessons/l1", lesson); db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true }); return db; };
const titles = (db) => db.data.get("lessons/l1").steps.map((s) => s.title);

test("Daten W1: Ein Prüfergebnis, das nach einer wartenden neuen Fassung eintrifft, gehört beim Tausch dazu und geht beim nächsten Speichern nicht verloren", async () => {
  const db = seed(four("S"));
  const A = await boot(db, { sample: fakeSample([answer], { board: true }) });
  await A.open();
  A.$("#ask-input").value = "tippe"; // keine ruhige Stelle
  await db.doc("lessons/l1").set(four("N")); // Task: neue Fassung
  await waitFor(() => /neue Fassung ist da/.test(A.$("#lesson-msg")?.textContent ?? ""));
  await db.doc("lessons/l1").update({ issues: [{ title: "Bug KB123", text: "Abmeldung hängt" }], sources: [{ title: "MS", url: "https://learn.microsoft.com/x", date: "2026-11-01", kind: "vendor" }], checkedAt: "2026-12-01" });
  await sleep(30);
  A.idle();
  await waitFor(() => A.$$("#steps button")[0]?.textContent.includes("N1"));
  assert.ok(A.win.document.body.textContent.includes("Bug KB123"), "die Ansicht zeigt das Prüfergebnis");
  await A.branch(0);
  await waitFor(() => titles(db).includes("Antwort"));
  const l = db.data.get("lessons/l1");
  assert.equal(l.issues?.[0]?.title, "Bug KB123"); assert.equal(l.checkedAt, "2026-12-01"); assert.equal(l.sources.length, 1);
});

test("Daten W2: Eine Anleitung «In der Praxis» aus einem anderen Fenster übersteht das Speichern einer Abzweigung und erscheint in der Ansicht", async () => {
  const db = seed(four("S", 4, { practice: { requirements: ["Lizenz"], pitfalls: ["DNS"] } }));
  const A = await boot(db, { sample: fakeSample([answer], { board: true }) });
  await A.open();
  await createStore(db).saveGuide("l1", [{ title: "Portal öffnen", action: "Im Portal anmelden." }], "portal");
  const guide = db.data.get("lessons/l1").practice.guide;
  assert.ok(guide?.length, "Anleitung gespeichert");
  await waitFor(() => /Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt/.test(A.$("#lesson-msg")?.textContent ?? ""));
  await A.branch(0);
  await waitFor(() => titles(db).includes("Antwort"));
  assert.deepEqual(db.data.get("lessons/l1").practice.guide, guide);
});
test("Daten W2: saveEdit nimmt Anleitung und Prüfergebnis aus dem gespeicherten Stand, die Schritte aus der Änderung", async () => {
  const db = seed(four("S")); const s = createStore(db);
  const mine = { ...four("S"), editedAt: "x" }; mine.steps = mine.steps.slice(0, 2);
  await db.doc("lessons/l1").update({ practice: { requirements: [], pitfalls: [], guide: [{ title: "a", action: "b" }], guideVia: "cli" }, issues: [{ title: "I", text: "t" }], checkedAt: "2026-12-01" });
  const written = await s.saveEdit(mine);
  const l = db.data.get("lessons/l1");
  assert.equal(l.steps.length, 2); assert.equal(l.editedAt, "x");
  assert.equal(l.practice.guide[0].title, "a"); assert.equal(l.issues[0].title, "I"); assert.equal(l.checkedAt, "2026-12-01");
  assert.equal(written.practice.guide[0].title, "a");
});
test("Daten W2: «Alle erneuern» behält eine Anleitung, die während des Erzeugens entstand", async () => {
  const old = { ...four("S"), status: "quick", sourceType: "claude" };
  const now = { ...old, practice: { requirements: [], pitfalls: [], guide: [{ title: "neu", action: "tun" }], guideVia: "portal" } };
  let saved = null, n = 0;
  await renewNow([old], { fresh: async () => (n++ ? now : old), generate: async () => ({ lesson: four("N") }), save: async (l) => { saved = l; }, resetProgress: async () => {} });
  assert.equal(saved?.practice?.guide?.[0]?.title, "neu");
});

test("Daten W3: Hängt ein Fenster eine Abzweigung an, bleibt der Fortschritt eines anderen Fensters (umgerechnet) erhalten", async () => {
  const db = seed(four("S", 5));
  const B = await boot(db, { sample: fakeSample([answer], { board: true }) });
  await B.open();
  await createStore(db).setSeen("l1", [0, 1, 2, 3, 4]); // Fenster A hat inzwischen alles gesehen
  await B.branch(0);
  await waitFor(() => titles(db).includes("Antwort"));
  await waitFor(() => (db.data.get("progress/l1")?.seen ?? []).includes(5));
  const t = titles(db), seen = db.data.get("progress/l1").seen.map((i) => t[i]);
  for (const s of ["S1", "S2", "S3", "S4", "S5"]) assert.ok(seen.includes(s), `${s} bleibt gesehen: ${seen.join(", ")}`);
});
test("Daten W3: remapSeen rechnet den gespeicherten Stand um und vereinigt ihn mit dem eigenen", async () => {
  const db = fakeDb(); const s = createStore(db);
  await s.setSeen("l1", [0, 2, 3]);
  await s.remapSeen("l1", (i) => (i === 2 ? null : i > 2 ? i - 1 : i), [1, 9], 4); // Schritt 2 gelöscht
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
});

const foreign = (db) => { const o = structuredClone(db.data.get("lessons/l1")); o.steps.splice(1, 0, { title: "Fremd", builds: true, branch: { question: "Warum?", id: "abc" }, scene: { elements: [bx("z", 4, 2)] }, lines: [{ text: "Fremd Z.", reveal: ["z"] }] }); o.editedAt = "2026-12-01T12:00:05Z~other"; return o; };
test("Daten W4: Wartet eine Änderung aus einem anderen Fenster, zählt Gesehenes beim richtigen Schritt und die Lektion öffnet beim selben Schritt", async () => {
  const db = seed(four("S", 5));
  const A = await boot(db); await A.open();
  await waitFor(() => (db.data.get("progress/l1")?.seen ?? []).includes(0));
  A.$("#ask-input").value = "Ich tippe noch";
  await db.doc("lessons/l1").set(foreign(db));
  await waitFor(() => /anderen Fenster/.test(A.$("#lesson-msg")?.textContent ?? ""));
  A.$$("#steps button")[3].click(); // S4 in der alten Ansicht
  await waitFor(() => /S4/.test(A.$('#steps [aria-current="step"]')?.textContent ?? "") && A.$$("#steps button")[3].classList.contains("seen"));
  const t = titles(db);
  A.idle();
  await waitFor(() => A.$$("#steps button").length === 6);
  await waitFor(() => /S4/.test(A.$('#steps [aria-current="step"]')?.textContent ?? ""));
  await waitFor(() => (db.data.get("progress/l1")?.seen ?? []).map((i) => t[i]).includes("S4"));
  // Die Schreibvorgänge einer Lektion laufen nacheinander: stünde S3 fälschlich drin, wäre es vor S4 geschrieben worden.
  assert.deepEqual(db.data.get("progress/l1").seen.map((i) => t[i]).filter((x) => x === "S3"), [], "S3 gilt nicht als gesehen");
  // Nachprüfung: die neu geöffnete Ansicht zeigt den während des Wartens gesehenen Schritt als gesehen
  assert.ok(A.$$("#steps button").find((x) => /S4/.test(x.textContent)).classList.contains("seen"));
});
test("Daten W4: stepMap findet Schritte über Titel und Abzweigung; gleiche Titel der Reihe nach", () => {
  const s = (title, branch) => ({ title, ...(branch ? { branch } : {}) });
  assert.deepEqual(stepMap([s("A"), s("B"), s("C")], [s("A"), s("X", { id: "k" }), s("B"), s("C")]), [0, 2, 3]);
  assert.deepEqual(stepMap([s("A"), s("A"), s("B")], [s("A"), s("A")]), [0, 1, null]);
  assert.deepEqual(stepMap([s("T", { id: "k1", question: "q" }), s("T", { id: "k2", question: "q" })], [s("T", { id: "k2", question: "q" }), s("T", { id: "k1", question: "q" })]), [1, 0]);
  assert.deepEqual(stepMap(null, undefined), []);
});

test("Daten W5: «Alle Lektionen erneuern» lässt Lektionen mit eigenen Abzweigungen aus und sagt es", async () => {
  const l = { ...four("S"), status: "quick", sourceType: "claude", editedAt: "e" };
  l.steps.splice(1, 0, { ...l.steps[0], title: "Meine Frage", branch: { question: "Warum DNS?", id: "k1" } });
  const p = renewPlan([l, { ...four("S"), id: "l2", status: "quick", sourceType: "claude" }]);
  assert.deepEqual(p.now.map((x) => x.id), ["l2"]); assert.deepEqual(p.queued.map((x) => x.id), ["l2"]);
  assert.deepEqual(p.skippedBranches.map((x) => x.id), ["l1"]);
  // entsteht die Abzweigung während des Laufs, bleibt die Lektion ebenfalls
  const plain = { ...four("S"), status: "quick", sourceType: "claude", editedAt: "e" }; let saved = null;
  const r = await renewNow([plain], { fresh: async () => l, generate: async () => ({ lesson: four("N") }), save: async (x) => { saved = x; }, resetProgress: async () => {} });
  assert.equal(saved, null); assert.equal(r.skipped, 1);
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  for (const t of ["1 Lektion mit eigenen Abzweigungen bleibt, wie sie ist.", "3 Lektionen mit eigenen Abzweigungen bleiben, wie sie sind.", "Recherchierte Lektionen, eigene Unterlagen und Lektionen mit eigenen Bildern oder Abzweigungen bleiben, wie sie sind.", "Die Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt."]) { assert.ok(en(t) && en(t) !== t, t); assert.doesNotMatch(en(t), /[«»]/); }
});

test("Daten K1: Fehlt das Einstellungs-Dokument, überschreiben sich zwei Fenster nicht", async () => {
  for (let i = 0; i < 5; i++) {
    const db = fakeDb(); const A = createStore(db), B = createStore(db);
    await A.getSettings(); await B.getSettings();
    await Promise.all([A.patchSettings({ theme: "paper" }), B.patchSettings({ rate: 1.5 })]);
    const s = db.data.get("settings/main");
    assert.equal(s.theme, "paper"); assert.equal(s.rate, 1.5);
  }
});

test("Daten K2: Kurzadressen, Übersetzungs-Umleitungen und archivierte Kopien gesperrter Seiten zählen nicht als Beleg", () => {
  for (const u of ["https://w.wiki/7Xyz", "https://qr.ae/pGxyz", "https://web.archive.org/web/2024/https://en.wikipedia.org/wiki/FSLogix", "https://web.archive.org/web/20240101000000*/reddit.com/r/x", "https://en-m-wikipedia-org.translate.goog/wiki/FSLogix?_x_tr_sl=en", "https://www-reddit-com.translate.goog/r/x", "https://stackoverflow.co/teams/"]) {
    assert.equal(blockedSource(u), true, u); assert.equal(isProof({ url: u }), false, u);
  }
  for (const u of ["https://learn.microsoft.com/en-us/azure/", "https://web.archive.org/web/2024/https://learn.microsoft.com/x", "https://learn-microsoft-com.translate.goog/x", "https://docs.citrix.com/wikipedia.org"]) assert.equal(blockedSource(u), false, u);
  const l = validateLesson({ title: "T", status: "researched", sourceType: "research", sources: [{ title: "Wiki", url: "https://w.wiki/7Xyz", kind: "science" }], steps: [{ title: "a", scene: { elements: [] }, lines: [{ text: "x" }] }] }).lesson;
  assert.notEqual(l.status, "researched");
});

test("Daten K3: Die Test-Datenbank meldet eine Änderung nur der Sammlung, in der sie geschah", async () => {
  const db = fakeDb(); let lessons = 0, progress = 0;
  db.collection("lessons").onSnapshot(() => { lessons++; }); db.collection("progress").onSnapshot(() => { progress++; });
  await sleep(0); lessons = 0; progress = 0;
  await db.doc("progress/l1").set({ seen: [0] });
  assert.equal(lessons, 0); assert.equal(progress, 1);
});

// --- Lernen und Üben ---
import { readFileSync } from "node:fs";
import { renderReview } from "../src/cards.js";
import { renderSelftest } from "../src/selftest.js";
import { renderTrouble } from "../src/trouble.js";
import { renderIncident } from "../src/incident.js";
import { showRound } from "../src/round.js";
import { renderRebuild } from "../src/rebuild.js";
import { renderExplainBoard } from "../src/explain-board.js";
import { aidsPart } from "../src/aids-view.js";
import { showCards } from "../src/cards-view.js";
import { insertBranch } from "../src/branch-view.js";
import { cardKey } from "../src/review.js";
import { messageOf } from "../src/messages.js";

function page(html = '<!DOCTYPE html><body><div id="v"></div></body>') {
  const win = makeDom(html), doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const click = (b, detail = 1) => b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail }));
  const mount = () => { const el = doc.createElement("div"); doc.body.append(el); return el; };
  const firstVisible = (bar) => [...bar.querySelectorAll("button")].find((b) => !b.hidden);
  return { win, doc, h, click, mount, firstVisible };
}
const twoCards = [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }];
const incident2 = { step: 0, situation: "S", cause: "C", rounds: [
  { question: "Q1", options: [{ label: "Spur", el: "a", finding: "auffällig", verdict: "lead", explain: "e" }, { label: "Egal", el: "", finding: "", verdict: "ok", explain: "e" }] },
  { question: "Q2", options: [{ label: "Falsch", el: "b", finding: "ok", verdict: "ok", explain: "e" }, { label: "Ursache", el: "", finding: "", verdict: "cause", explain: "e" }] }] };
const incLesson = { id: "l1", title: "L", steps: [{ title: "T", scene: { elements: [bx("a", 0, 0), bx("b", 2, 0)] }, lines: [{ text: "x", reveal: ["a", "b"] }] }], practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } };

test("Üben W1: Störfall – der zweite Klick eines Doppelklicks wählt in der nächsten Runde nicht mit", () => {
  const p = page(), el = p.mount(); let done = null;
  renderIncident(el, { h: p.h, doc: p.doc }, incLesson, incident2, { onDone: (r) => { done = r; } });
  const opts = () => el.querySelector(".controls[translate='no']").querySelectorAll("button");
  p.click(opts()[0], 1); p.click(opts()[0], 2); // «Spur», der zweite Klick träfe «Falsch» der Runde 2
  assert.deepEqual([...opts()].filter((b) => b.disabled).map((b) => b.textContent), []);
  p.click(opts()[1], 1);
  assert.deepEqual(done, { wrong: 0 });
});
test("Üben W1: Runde – ein Doppelklick auf «Überspringen» überspringt eine Aufgabe, nicht zwei", () => {
  const p = page(); const v = p.doc.getElementById("v");
  const card = (t) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + t, card: { front: { text: "F" + t }, back: { text: "B" + t } } });
  showRound({ h: p.h, view: v, store: { rateCard: async () => {} }, now: () => new Date(), doc: p.doc }, [card(1), card(2), card(3), card(4)], { onExit() {} });
  p.doc.querySelector('[data-act="round-start"]').click();
  p.click(p.doc.querySelector('[data-act="round-skip"]'), 1); p.click(p.doc.querySelector('[data-act="round-skip"]'), 2);
  assert.match(p.doc.querySelector("#round .meta").textContent, /Karte 2 von 4/);
  // Tastatur (detail 0) überspringt weiter jedes Mal
  p.click(p.doc.querySelector('[data-act="round-skip"]'), 0);
  assert.match(p.doc.querySelector("#round .meta").textContent, /Karte 3 von 4/);
});
const flowLesson = () => validateLesson({ title: "L", steps: [{ title: "T", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 2, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 4, row: 0, label: "Host" }, { type: "arrow", id: "p1", from: "u", to: "g", label: "RDP" }, { type: "arrow", id: "p2", from: "g", to: "s", label: "Sitzung" }] },
  lines: [{ text: "Der Benutzer.", reveal: ["u"] }, { text: "Das Gateway.", reveal: ["g", "p1"] }, { text: "Der Host.", reveal: ["s", "p2"] }] }] }).lesson;
test("Üben W1/W2: Tafel erklären – Doppelklick auf «Fertig» verwirft die Rückmeldung nicht; der Fokus bleibt bei den Knöpfen und wird niemandem weggenommen", async () => {
  const p = page(), el = p.mount(); let release, asked = 0;
  const sample = () => { asked++; return new Promise((r) => { release = r; }); };
  renderExplainBoard(el, { h: p.h, doc: p.doc, sample }, flowLesson(), {});
  const input = el.querySelector("textarea"); input.value = "Der Benutzer geht über RDP zum Gateway"; input.dispatchEvent(new p.win.Event("input"));
  const fin = el.querySelector('[data-act="explain-board-done"]'); fin.focus(); p.click(fin, 1);
  assert.notEqual(p.doc.activeElement, p.doc.body, "Fokus nach «Fertig» nicht verloren");
  assert.ok(el.contains(p.doc.activeElement));
  p.click(el.querySelector(".controls button"), 2); // gleiche Stelle wie «Fertig»
  const other = p.doc.createElement("input"); p.doc.body.append(other); other.focus(); // inzwischen anderswo
  release({ text: JSON.stringify({ relations: [{ id: "p1", ok: true }], tip: "Mehr zum Host" }) });
  await waitFor(() => /Mehr zum Host/.test(el.textContent));
  assert.equal(asked, 1);
  assert.equal(p.doc.activeElement, other, "der Fokus bleibt, wo getippt wird");
});
test("Üben W2: Tafel aufbauen – nach «Vergleichen» und «Neu beginnen» liegt der Fokus auf einem Knopf", () => {
  const p = page(), el = p.mount();
  renderRebuild(el, { h: p.h, doc: p.doc }, flowLesson(), { rnd: () => 0 });
  for (let k = 0; k < 3; k++) el.querySelector(".rebuild-stack button").click();
  const cmp = el.querySelector('[data-act="rebuild-check"]'); cmp.focus(); cmp.click();
  assert.equal(p.doc.activeElement?.getAttribute("data-act"), "rebuild-play");
  const re = el.querySelector('[data-act="rebuild-reset"]'); re.focus(); re.click();
  assert.ok(el.querySelector(".rebuild-stack").contains(p.doc.activeElement), "Fokus auf dem ersten Kasten des Stapels");
});
test("Üben W2: Störfall – nach «Lage neu beginnen» und «Neuen Störfall erzeugen» geht der Fokus nicht verloren", async () => {
  const p = page(), el = p.mount();
  renderIncident(el, { h: p.h, doc: p.doc }, incLesson, incident2, {});
  el.querySelector(".controls[translate='no'] button:nth-child(2)").click(); // «Egal»
  const reset = el.querySelector('[data-act="incident-reset"]'); reset.focus(); reset.click();
  assert.equal(p.doc.activeElement?.textContent, "Spur");
  let extras = { quiz: [], notes: [], incident: incident2, incidentSig: "" }, release;
  const ctx = { h: p.h, doc: p.doc, aid: () => true, sample: () => new Promise((r) => { release = r; }), languageOf: () => "de", clearMode: () => false, messageOf: () => "Fehler", onLesson: () => true, extrasOf: () => extras,
    changeExtras: async (id, fn) => { extras = { ...extras, ...fn(extras) }; }, store: { ready: false }, state: { extras: {} }, signature: () => "s", allLessons: () => [incLesson], now: () => new Date() };
  const det = aidsPart(ctx, { id: "l1" }, incLesson).nodes.find((n) => n.id === "incident"); p.doc.body.append(det);
  det.open = true; det.dispatchEvent(new p.win.Event("toggle"));
  const nb = det.querySelector('[data-act="incident-new"]'); nb.focus(); nb.click();
  assert.ok(det.contains(p.doc.activeElement) && p.doc.activeElement !== p.doc.body, "während Claude schreibt: Fokus auf der Meldung");
  release({ text: JSON.stringify({ step: 0, situation: "Neu", cause: "C2", rounds: incident2.rounds }) });
  await waitFor(() => /Neu/.test(det.querySelector(".incident-lage")?.textContent ?? ""));
  await waitFor(() => p.doc.activeElement?.tagName === "BUTTON" && det.contains(p.doc.activeElement));
});

test("Üben K1: Der zweite Klick eines Doppelklicks deckt die nächste Antwort nicht auf (Wiederholen, Selbsttest, Fehlersuche, Runde)", () => {
  const p = page();
  let el = p.mount(); renderReview(el, twoCards, { due: [0, 1] });
  p.firstVisible(el.querySelector(".controls")).click();
  p.click(p.firstVisible(el.querySelector(".controls")), 1); p.click(p.firstVisible(el.querySelector(".controls")), 2);
  assert.doesNotMatch(el.querySelector(".card").textContent, /B2/, "Wiederholen: Rückseite der zweiten Karte bleibt zu");
  el = p.mount(); renderSelftest(el, twoCards, { picks: [0, 1], learn: true });
  el.querySelector('[data-act="selftest-show"]').click();
  p.click(p.firstVisible(el.querySelector(".controls")), 1); p.click(p.firstVisible(el.querySelector(".controls")), 2);
  assert.equal(el.querySelector(".selftest-a").hidden, true, "Selbsttest");
  el = p.mount(); renderTrouble(el, [{ symptom: "S1", cause: "C1" }, { symptom: "S2", cause: "C2" }], { rnd: () => 0 });
  el.querySelector('[data-act="trouble-show"]').click();
  p.click(p.firstVisible(el.querySelector(".controls")), 1); p.click(p.firstVisible(el.querySelector(".controls")), 2);
  assert.equal(el.querySelector(".trouble-solution").hidden, true, "Fehlersuche");
  // Tastatur und einzelner Klick decken weiter auf
  p.click(el.querySelector('[data-act="trouble-show"]'), 0);
  assert.equal(el.querySelector(".trouble-solution").hidden, false);
});

test("Üben K2: Während «Als Abzweigung anhängen» speichert, lässt sich die Antwort nicht mehr verwerfen", async () => {
  const db = seed(four("S", 3)); let slow = false; const orig = db.doc.bind(db);
  db.doc = (path) => { const d = orig(path); return path !== "lessons/l1" ? d : { ...d, async set(v) { if (slow) await sleep(120); return d.set(v); } }; };
  const A = await boot(db, { sample: fakeSample([answer], { board: true }) });
  await A.open();
  A.$("#ask-input").value = "Warum?"; A.$('[data-act="ask-send"]').click(); await waitFor(() => A.$("#draft-bar"));
  slow = true;
  A.$('[data-act="branch-keep"]').click();
  const drop = A.$('[data-act="branch-drop"]');
  assert.equal(drop.disabled, true);
  drop.click(); drop.dispatchEvent(new A.win.MouseEvent("click", { bubbles: true }));
  await sleep(20);
  assert.doesNotMatch(A.$("#lesson-msg")?.textContent ?? "", /verworfen/);
  await waitFor(() => titles(db).includes("Antwort"));
  await waitFor(() => A.$$("#steps button").length === 4);
});

test("Üben K3: Karteikarten bei offenem Entwurf – «Zu Schritt …» zählt nach der gespeicherten Lektion", async () => {
  const p = page(); p.win.location.hash = "#karten";
  const s = (t, words) => ({ title: t, scene: { elements: [] }, lines: [{ text: words }] });
  const saved = { id: "l1", title: "L", steps: [s("Eins", "Anmeldung Benutzer"), s("Zwei", "Gateway Verbindung"), s("Drei", "Profilcontainer FSLogix Speicher"), s("Vier", "Abmeldung Ende")] };
  const card = { front: { text: "Wo liegt der Profilcontainer?" }, back: { text: "FSLogix Speicher" } }; saved.cards = [card];
  const draft = insertBranch(saved, 2, [{ ...s("Antwort", "Gateway Erklärung"), branch: { question: "Warum?", id: "x" } }]);
  const cur = { id: "l1", lesson: draft, draft: { at: 2, base: 1, n: 1, question: "Warum?", original: saved } }; let opened = null;
  const progress = { l1: { lastVisit: "x", cards: { [cardKey(card)]: { box: 0, misses: 3, due: "2026-12-01T10:00:00Z" } } } };
  showCards({ baseCardsOf: (l) => l.cards, reviewLesson() {}, allLessons: () => [saved], reviewAll() {}, again() {}, aid: () => true, openLesson: (id, o) => { opened = o; }, cardsOf: (l) => l.cards ?? [],
    changeExtras: async () => {}, extrasOf: () => ({ notes: [], hidden: [], cards: [], edits: {} }), h: p.h, learnMode: () => true, messageOf: String, now: () => new Date("2026-12-02T10:00:00Z"),
    safe: async (fn, d) => { try { return await fn(); } catch { return d; } }, speechRate: () => 1, state: { current: cur }, stopCurrent() {}, store: { ready: true, listProgress: async () => progress }, view: p.doc.getElementById("v"), voice: { speak() {} }, win: p.win });
  await waitFor(() => p.doc.querySelector('[data-act="hard-step"]'));
  p.doc.querySelector('[data-act="hard-step"]').click();
  assert.equal(saved.steps[opened.startAt].title, "Drei");
  assert.match(p.doc.querySelector('[data-act="hard-step"]').textContent, /Zu Schritt 3$/);
});

test("Üben K4–K7: Meldung zum offenen Entwurf, englische Runde, Text der Abschlusskarte, englische Anführungszeichen", () => {
  const DRAFT = "Häng die Antwort an der Tafel zuerst an oder verwirf sie.";
  assert.equal(messageOf({ code: "draft", message: DRAFT }), DRAFT);
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  for (const t of [DRAFT, "Die Karte dieser Lektion ist jetzt in der Wiederholung.", "Die 3 Karten dieser Lektion sind jetzt in der Wiederholung.", "Soll die Karte dieser Lektion in die Wiederholung kommen? (Modus «Lernen»)", "Sollen die 3 Karten dieser Lektion in die Wiederholung kommen? (Modus «Lernen»)"]) { assert.ok(en(t) && en(t) !== t, t); assert.doesNotMatch(en(t), /[«»]/); }
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.match(src("app.js").split("\n").find((l) => l.includes("const mapCtx =")), /\btranslator\b/, "die Runde bekommt den Übersetzer");
  assert.doesNotMatch(src("lesson-end.js"), /ab morgen/, "neue Karten sind im Modus «Lernen» sofort fällig");
  assert.doesNotMatch(src("compare.js"), /Use «/);
});

// --- Lektion, Oberfläche und Kreide (Prüfer C) ---
import { endCard } from "../src/lesson-end.js";
import { setupNarr, tick as ntick } from "./narr-helpers.js";

test("Oberfläche 1/7: Lektionsende ohne «null»; Zahl und Nummern der Schritte wie im Inhalt", () => {
  const p = page();
  const lesson = { title: "L", steps: [{ title: "Eins" }, { title: "Zwei" }, { title: "Antwort", branch: { question: "Warum?", id: "k" } }, { title: "Drei" }] };
  const ctx = { h: p.h, doc: p.doc, learnMode: () => false, offerOn: () => false, state: { settings: { learnOffer: false } }, messageOf: String, keepSetting: async () => {}, translator: null };
  let end;
  try { end = endCard(ctx, { lesson, cards: () => [], onTest() {}, onNext() {} }); } catch (e) { assert.fail(`endCard: ${e.message}`); }
  end.show();
  assert.doesNotMatch(end.box.textContent, /null/);
  assert.match(end.box.textContent, /Das waren die 3 Schritte:/);
  assert.deepEqual([...end.box.querySelectorAll(".end-steps li")].map((li) => li.textContent), ["1. Eins", "2. Zwei", "2a. Antwort", "3. Drei"]);
});

test("Oberfläche 2: Bildschritt – nach «Weiter» auf einer Markierung geht der Fokus nicht verloren", async () => {
  const mutate = (raw) => { raw.steps[1] = { title: "Bild", image: { assetId: "a".repeat(8), alt: "Portal", spots: [{ id: "s1", x: 10, y: 10, w: 20, h: 20, label: "Menü", text: "Hier." }] }, lines: [{ text: "Das Portal.", language: "de" }] }; };
  const win = makeDom(); const imageEl = win.document.createElement("div"); win.document.body.appendChild(imageEl);
  let lost = 0;
  const { createPlayer } = await import("../src/player.js"); const { createVoice } = await import("../src/voice.js"); const { fakeTimer } = await import("./fakes.js");
  const raw = sampleLesson(); mutate(raw); const { lesson } = validateLesson(raw);
  assert.ok(lesson.steps[1].image, "Bildschritt gültig");
  const svg = makeSvg(win), textEl = win.document.createElement("div"), demoEl = win.document.createElement("div"); win.document.body.append(textEl, demoEl);
  const player = createPlayer({ lesson, svg, textEl, demoEl, imageEl, imageUrl: () => "x.png", voice: createVoice({ mode: "off", wait: () => new Promise(() => {}), timer: fakeTimer() }), wait: noWait, narration: () => "classic", onSeen() {}, onFocusLost: () => { lost++; } });
  player.show(1);
  const nextSpot = imageEl.querySelector("button.next, [data-act='image-next'], button");
  assert.ok(nextSpot, "Markierung oder «Weiter» im Bild");
  nextSpot.focus(); assert.ok(imageEl.contains(win.document.activeElement));
  player.show(2);
  assert.equal(lost, 1, "der Fokus geht zum Schritttitel");
});

test("Oberfläche 3: Schmale Fenster – der Rahmen folgt der Kreide und rollt nicht sofort zum Ziel", async () => {
  const b = chalkBoard(); const body = b.win.document.body;
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 390 });
  body.getBoundingClientRect = () => ({ left: 0, right: 390, top: 0, bottom: 300, width: 390, height: 300 });
  const rect = (left, w = 80) => () => ({ left: left() - body.scrollLeft, right: left() + w - body.scrollLeft, top: 0, bottom: 40, width: w, height: 40 });
  b.el("a").getBoundingClientRect = rect(() => 20); b.el("c").getBoundingClientRect = rect(() => 700); b.el("b").getBoundingClientRect = rect(() => 250); b.el("ab").getBoundingClientRect = rect(() => 120);
  b.n.line(0); b.n.word(0, 1, 900); // erster Auftritt: sofort im Bild
  let chalkAt = 700; b.ptr().getBoundingClientRect = rect(() => chalkAt, 30);
  b.n.line(1); b.n.line(2); b.n.line(3); b.n.word(3, 1, 900);
  await waitFor(() => body.scrollLeft > 300); // der Rahmen ist der Kreide zu c gefolgt
  const start = body.scrollLeft;
  // Die Uhr steht, solange die Kreide «unterwegs» ist (Uebergabe, «Wackliger Test»): Das Folgen endet nach der Dauer der Fahrt und zeigt dann
  // das Ziel – im Browser ist die Kreide dann angekommen. Hier hält der Test sie künstlich fest; unter Last verstrich die Fahrzeit schon
  // während der paar Bilder (gemessen: 483 ms bei 400 ms Fahrt), und der Rahmen rollte zu Recht zum Ziel.
  const realNow = Date.now, frozen = realNow(); Date.now = () => frozen;
  try {
    b.n.line(4); b.n.word(4, 1, 900); // Erwähnung: weite Fahrt von c zurück zu a; die Kreide steht noch bei c
    assert.equal(b.ptr().style.transform, b.at("a"));
    const frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? b.win.requestAnimationFrame(f) : r()); f(); });
    await frames(4); // der Folger hat mehrmals nachgesehen
    assert.equal(body.scrollLeft, start, "solange die Kreide noch im Bild ist, rollt nichts");
    chalkAt = 300; await waitFor(() => body.scrollLeft < start && body.scrollLeft > 0); // unterwegs: der Rahmen geht mit
    assert.ok(chalkAt - body.scrollLeft >= 40, "die Kreide bleibt mit Rand im Bild");
  } finally { Date.now = realNow; }
  chalkAt = 20; await waitFor(() => body.scrollLeft === 0); // angekommen: das Ziel steht im Bild
  b.n.stop();
});
test("Oberfläche 3: hineingezoomt rollt die Tafel nicht", () => {
  const b = chalkBoard(); const body = b.win.document.body;
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1300 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 1000 });
  body.getBoundingClientRect = () => ({ left: 0, right: 1000, top: 0, bottom: 300, width: 1000, height: 300 });
  for (const id of ["a", "b", "c", "ab"]) b.el(id).getBoundingClientRect = () => ({ left: 850, right: 930, top: 0, bottom: 40, width: 80, height: 40 }); // rechts der Mitte: ohne die Zoom-Abfrage rollte die Tafel
  b.svg.classList.add("zoomed"); body.scrollLeft = 0;
  b.n.line(0); b.n.word(0, 1, 900); b.n.line(1); b.n.word(1, 4, 600);
  assert.equal(body.scrollLeft, 0);
  b.n.stop();
});

test("Oberfläche 4: Pause mitten in einer Fahrt – die Kreide hält unterwegs und fährt danach den Rest mit Übergang", async (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900); b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900);
  const hop = Number.parseInt(b.ptr().style.getPropertyValue("--hop"), 10);
  c.add(300); b.n.rest();
  assert.notEqual(b.ptr().style.transform, b.at("c"));
  b.n.resume();
  assert.equal(b.ptr().style.transform, b.at("c"));
  const m = /^transform (\d+)ms cubic-bezier/.exec(b.ptr().style.transition);
  assert.ok(m && Math.abs(Number(m[1]) - (hop - 300)) <= 2, `Rest ${hop - 300} ms: ${b.ptr().style.transition}`);
  b.n.stop();
});

test("Oberfläche 5: Zifferntasten springen zur Nummer im Inhalt, auch mit Abzweigungen", async () => {
  const l = four("S", 5); l.steps.splice(2, 0, { ...l.steps[0], title: "Antwort", builds: true, branch: { question: "Warum?", id: "k1" }, scene: { elements: [bx("n1", 2, 2)] }, lines: [{ text: "Darum.", reveal: ["n1"] }] });
  const db = seed({ ...validateLesson(l).lesson, id: "l1" });
  const A = await boot(db); await A.open();
  const press = (key) => A.win.document.dispatchEvent(new A.win.KeyboardEvent("keydown", { key, bubbles: true }));
  press("3"); await waitFor(() => /S3/.test(A.$('#steps [aria-current="step"]')?.textContent ?? ""));
  press("5"); await waitFor(() => /S5/.test(A.$('#steps [aria-current="step"]')?.textContent ?? ""));
  press("2"); await waitFor(() => /S2/.test(A.$('#steps [aria-current="step"]')?.textContent ?? ""));
});

test("Oberfläche 6: Hineingezoomt geht die Kreide nicht zu Erwähnungen ausserhalb des Ausschnitts", () => {
  const b = chalkBoard(); const body = b.win.document.body;
  body.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 });
  b.el("a").getBoundingClientRect = () => ({ left: 900, right: 980, top: 0, bottom: 40, width: 80, height: 40 }); // ausserhalb
  b.n.line(0); b.n.word(0, 1, 900); b.n.line(1); b.n.word(1, 4, 600);
  const before = b.ptr().style.transform;
  b.svg.classList.add("zoomed");
  b.n.line(2); b.n.word(2, 1, 600); // «Benutzer» wird erwähnt, liegt aber ausserhalb
  assert.equal(b.ptr().style.transform, before);
  b.svg.classList.remove("zoomed");
  b.n.line(4); b.n.word(4, 1, 600);
  assert.equal(b.ptr().style.transform, b.at("a"), "ohne Zoom wie bisher");
  b.n.stop();
});

// --- Nachprüfung ---
test("Nachprüfung W1: In der Pause folgt der Rahmen der Kreide nicht (die Tafel lässt sich von Hand rollen); «Wiedergabe» nimmt das Folgen wieder auf", async () => {
  const b = chalkBoard(); const body = b.win.document.body;
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 390 });
  body.getBoundingClientRect = () => ({ left: 0, right: 390, top: 0, bottom: 300, width: 390, height: 300 });
  const rect = (left, w = 80) => () => ({ left: left() - body.scrollLeft, right: left() + w - body.scrollLeft, top: 0, bottom: 40, width: w, height: 40 });
  for (const [id, x] of [["a", 20], ["b", 250], ["ab", 120], ["c", 700]]) b.el(id).getBoundingClientRect = rect(() => x);
  const frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? b.win.requestAnimationFrame(f) : r()); f(); });
  b.n.line(0); b.n.word(0, 1, 900);
  let chalkAt = 20; b.ptr().getBoundingClientRect = rect(() => chalkAt, 30);
  b.n.line(1); b.n.word(1, 4, 600); // die Kreide zieht den Pfeil nach (Klasse writing)
  await frames(2);
  b.n.rest(); // Pause
  await frames(2);
  body.scrollLeft = 400; // von Hand gerollt
  await frames(6);
  assert.equal(body.scrollLeft, 400, "der Rahmen bleibt, wo der Mensch ihn hinrollt");
  body.scrollLeft = 0; chalkAt = 600;
  b.n.resume();
  await waitFor(() => body.scrollLeft > 200); // das Folgen läuft wieder
  // von Hand gerollt, während die Kreide fährt: das Folgen hört auf
  body.scrollLeft = 50; await frames(6);
  assert.equal(body.scrollLeft, 50);
  b.n.stop();
});
test("Nachprüfung W2: Die Markierung des angetippten Kastens übersteht eine lange Pause und endet erst nach ihrer Restzeit", (t) => {
  const c = clock(t); const b = chalkBoard();
  // Zeitgeber der Seite von Hand: fällige laufen erst, wenn der Test sie auslöst.
  const timers = new Map(); let seq = 0;
  b.win.setTimeout = (fn, ms) => { timers.set(++seq, { fn, ms }); return seq; };
  b.win.clearTimeout = (id) => { timers.delete(id); };
  const fire = (min) => { for (const [id, x] of [...timers]) if (x.ms >= min) { timers.delete(id); x.fn(); } };
  b.n.line(0); b.n.word(0, 1, 900); b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); // Fahrt zu c, das Aufleuchten wartet die Fahrt ab
  const hop = Number.parseInt(b.ptr().style.getPropertyValue("--hop"), 10);
  assert.ok(b.el("c").classList.contains("tapped"));
  c.add(100); b.n.rest();
  c.add(60000); fire(1000); // eine Minute Pause: was noch offen ist, läuft ab
  assert.ok(b.el("c").classList.contains("tapped"), "in der Pause bleibt die Markierung");
  b.n.resume();
  assert.ok(b.el("c").classList.contains("tapped"));
  const left = [...timers.values()].map((x) => x.ms).filter((ms) => ms >= 1000);
  assert.deepEqual(left, [hop + 900], "nach «Wiedergabe» läuft die Restzeit");
  fire(1000);
  assert.equal(b.el("c").classList.contains("tapped"), false);
  b.n.stop();
});
