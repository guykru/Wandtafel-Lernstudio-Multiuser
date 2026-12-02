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

test("Kreide 4: Schmale Fenster – beim Nachziehen bleibt der Pfeil im Bild, nicht der Zielkasten", () => {
  const b = chalkBoard(); const body = b.win.document.body; const seen = [];
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 390 });
  body.getBoundingClientRect = () => ({ left: 0, top: 0, width: 390, height: 300 });
  for (const id of ["a", "b", "ab", "c"]) b.el(id).getBoundingClientRect = () => { seen.push(id); return { left: 500, top: 0, width: 100, height: 40 }; };
  b.n.line(0); b.n.word(0, 1, 900);
  assert.equal(seen.at(-1), "a", "sonst das Element, auf das die Kreide zeigt");
  b.n.line(1); seen.length = 0;
  b.n.word(1, 4, 600);
  assert.equal(seen.at(-1), "ab", `zuletzt ins Bild gerückt: ${seen.join(", ")}`);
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
  const branch = async (i = 0) => { $$("#steps button")[i].click(); await sleep(30); $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click(); await waitFor(() => $("#draft-bar")); $('[data-act="branch-keep"]').click(); };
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
  await sleep(120);
  const t = titles(db);
  assert.deepEqual((db.data.get("progress/l1")?.seen ?? []).map((i) => t[i]).filter((x) => x === "S3"), [], "S3 gilt nicht als gesehen");
  A.idle();
  await waitFor(() => A.$$("#steps button").length === 6);
  await waitFor(() => /S4/.test(A.$('#steps [aria-current="step"]')?.textContent ?? ""));
  await waitFor(() => (db.data.get("progress/l1")?.seen ?? []).map((i) => t[i]).includes("S4"));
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
