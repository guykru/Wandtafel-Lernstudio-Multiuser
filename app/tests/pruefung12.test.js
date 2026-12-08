// Prüfung 12 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, sceneOf } from "../src/schema.js";
import { parseBoardAnswer } from "../src/board-answer.js";
import { insertBranch, branchAt } from "../src/branch-view.js";
import { createLessonSync } from "../src/sync.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const box = (id, col, row, label = id) => ({ type: "box", id, col, row, label });
const st = (t, els, extra = {}) => ({ title: t, scene: { elements: els }, lines: [{ text: t + " " + els.map((e) => e.label).join(" "), reveal: els.map((e) => e.id) }], ...extra });
const ans = (lbl) => JSON.stringify({ steps: [{ title: "Antwort " + lbl, scene: { elements: [box("q1", 0, 3, lbl)] }, lines: [{ text: "Hier " + lbl, reveal: ["q1"] }] }] });

test("P12-D1: eine zweite Frage beim selben Schritt kommt nach der ersten Abzweigung und baut auf dem Schritt selbst auf", () => {
  let lesson = validateLesson({ title: "T", steps: [st("1", [box("a", 0, 0)]), st("2", [box("b", 1, 0)], { builds: true }), st("3", [box("c", 2, 0)])] }).lesson;
  let { at, base } = branchAt(lesson, 1);
  lesson = validateLesson(insertBranch(lesson, at, parseBoardAnswer(ans("Erste"), lesson, base, "Warum?"))).lesson;
  ({ at, base } = branchAt(lesson, 1)); // wieder bei Schritt 2
  assert.deepEqual({ at, base }, { at: 3, base: 1 });
  const v = validateLesson(insertBranch(lesson, at, parseBoardAnswer(ans("Zweite"), lesson, base, "Wieso?")));
  assert.deepEqual(v.problems, []);
  assert.deepEqual(v.lesson.steps.map((s) => s.title), ["1", "2", "Antwort Erste", "Antwort Zweite", "3"]);
  assert.deepEqual(sceneOf(v.lesson, 3).elements.map((e) => e.label), ["a", "b", "Zweite"]); // nicht auf der ersten Antwort
  // auch von der Abzweigung aus gefragt: die neue Frage gehört zum Schritt 2
  assert.deepEqual(branchAt(v.lesson, 2), { at: 4, base: 1 });
});

test("P12-D2: ein Schritt nach einer Abzweigung überspringt auch frühere Abzweigungen, wenn eine spätere darauf weiterzeichnet", () => {
  const raw = { title: "T", steps: [
    st("1", [box("a", 0, 0)]), st("2", [box("b", 1, 0)], { builds: true }),
    st("2a", [box("x", 2, 0)], { builds: true, branch: { question: "Warum?" } }),
    st("3", [box("c", 3, 0)], { builds: true }),
    st("3a", [box("x", 4, 0)], { builds: true, branch: { question: "Und dann?" } }),
  ] };
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(problems, []);
  assert.deepEqual(sceneOf(lesson, 4).elements.map((e) => e.id), ["a", "b", "c", "x"]);
  // zwei Abzweigungen derselben Frage zeichnen aufeinander weiter
  const two = validateLesson({ title: "T", steps: [st("1", [box("a", 0, 0)]), st("1a", [box("x", 1, 0)], { builds: true, branch: { question: "W?" } }), st("1b", [box("y", 2, 0)], { builds: true, branch: { question: "W?" } }), st("1c", [box("z", 3, 0)], { builds: true, branch: { question: "Andere?" } })] }).lesson;
  assert.deepEqual(sceneOf(two, 2).elements.map((e) => e.id), ["a", "x", "y"]);
  assert.deepEqual(sceneOf(two, 3).elements.map((e) => e.id), ["a", "z"]);
});

function syncWith({ canRefresh = () => false, resets = [], opened = [] } = {}) {
  const state = { lessons: [], signatures: new Map(), edits: new Map(), local: new Map(), current: null };
  const win = { location: { hash: "#lektion" } };
  const sync = createLessonSync({ state, store: { resetProgress: async (id) => { resets.push(id); return true; } }, live: { skip: () => false, other: () => null }, win, validateLesson,
    signature: (l) => JSON.stringify(l.steps), sideOf: () => "", stopCurrent() {}, showLesson() {}, showCards() {}, openLesson: (id, o) => opened.push([id, o.flash]), mapView: { active: () => false, refresh() {} } });
  return { state, sync, resets, opened, canRefresh };
}

test("P12-D3: eine Bearbeitung aus einem anderen Fenster wartet, solange jemand zuhört oder tippt", () => {
  const { state, sync, opened } = syncWith();
  const v1 = { id: "A", title: "A", steps: [{ title: "s1" }], editedAt: "" };
  sync([v1]);
  const notes = [];
  const cur = { id: "A", lesson: v1, canRefresh: () => false, tryIdle() {}, notice: (t) => notes.push(t) };
  state.current = cur;
  sync([{ ...v1, steps: [{ title: "s1" }, { title: "Bild" }], editedAt: "2026-12-02T10:00:00Z" }]);
  assert.deepEqual(opened, [], "nicht sofort neu geöffnet");
  assert.ok(typeof cur.onIdle === "function", "wartet auf eine ruhige Stelle");
  assert.match(notes.join(" "), /anderen Fenster/);
  cur.onIdle();
  assert.deepEqual(opened.map((o) => o[0]), ["A"]);
});

test("P12-D5: wartet eine neue Fassung und wechselt man die Lektion, beginnt ihr Fortschritt trotzdem neu", async () => {
  const { state, sync, resets } = syncWith();
  const v1 = { id: "A", title: "A", steps: [{ title: "s1" }] }, v2 = { id: "A", title: "A", steps: [{ title: "neu" }] };
  sync([v1]);
  state.current = { id: "A", lesson: v1, canRefresh: () => false, tryIdle() {}, notice() {} };
  sync([v2]);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(resets, ["A"], "der Fortschritt der alten Fassung gehört nicht zur neuen");
});

test("P12-D4: eine Sicherung ohne Kartenstand löscht den Kartenstand nicht", async () => {
  const db = fakeDb(); const store = createStore(db);
  const l = { ...sampleLesson(), id: "L1" };
  await store.saveLesson(l);
  await store.rateCardNow("L1", "c_0123abcd", true);
  const dump = await store.exportAll();
  dump.progress = [{ id: "L1", lessonId: "L1", seen: [0, 1], lastVisit: "2026-11-01T00:00:00.000Z" }];
  await store.importAll(dump);
  const p = db.data.get("progress/L1");
  assert.deepEqual(p.seen, [0, 1]);
  assert.ok(p.cards?.c_0123abcd, "Kartenstand bleibt");
});

test("P12-D8: eine kaputte Lektion in der Sicherung ersetzt die eigene nicht durch einen Platzhalter", async () => {
  const db = fakeDb(); const store = createStore(db);
  const l = { ...sampleLesson(), id: "L1" };
  await store.saveLesson(l);
  const dump = await store.exportAll();
  dump.lessons = [{ id: "L1", title: "kaputt", steps: [] }];
  const r = await store.importAll(dump);
  assert.equal(db.data.get("lessons/L1").steps.length, l.steps.length);
  assert.ok((r?.skipped ?? 0) >= 1);
});

test("P12-D9: Einstellungen ändern überschreibt nicht, was ein anderes Fenster gleichzeitig geändert hat", async () => {
  const db = fakeDb(); const A = createStore(db), B = createStore(db);
  await A.patchSettings({ voice: "x" });
  const orig = db.doc.bind(db);
  // B liest einen alten Stand, A schreibt dazwischen
  let once = true;
  db.doc = (p) => { const d = orig(p); if (p !== "settings/main" || !once) return d; return { ...d, get: async () => { const v = await d.get(); if (once) { once = false; await A.patchSettings({ theme: "dark" }); } return v; } }; };
  await B.patchSettings({ speed: 1.5 });
  db.doc = orig;
  const s = db.data.get("settings/main");
  assert.equal(s.theme, "dark");
  assert.equal(s.speed, 1.5);
});

test("P12-D9b: die Prüfung «Aktuelle Probleme» überschreibt keine gleichzeitige Änderung der Lektion (z. B. ein neues Bild)", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-11-28T11:00:00Z") });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { checkedAt: "2026-11-28", issues: [], requirements: [], pitfalls: [], sources: [{ title: "Neu", url: "https://learn.microsoft.com/b" }] } });
  const orig = db.doc.bind(db); let once = true;
  db.doc = (p) => { const d = orig(p); if (p !== "lessons/l1" || !once) return d; return { ...d, get: async () => { const v = await d.get(); once = false; const now = structuredClone(db.data.get("lessons/l1")); now.editedAt = "2026-11-28T11:00:01Z~x"; now.marked = true; db.data.set("lessons/l1", now); return v; } }; };
  await s.applyChecks();
  db.doc = orig;
  const l = db.data.get("lessons/l1");
  assert.equal(l.marked, true, "die Änderung aus dem anderen Fenster bleibt");
  assert.equal(l.checkedAt, "2026-11-28");
});

test("P12-D6: «Alle erneuern» meldet hängengebliebene Entwürfe statt sie still zu übergehen", async () => {
  const { renewPlan } = await import("../src/renew-all.js");
  const l = { id: "A", title: "A", sourceType: "claude", status: "quick", building: true, buildingAt: "2026-11-29T10:00:00.000Z", steps: [{ title: "s1", scene: { elements: [] }, lines: [] }], terms: [], cards: [] };
  const p = renewPlan([l], { now: () => Date.parse("2026-12-02T10:00:00Z") });
  assert.equal(p.now.length, 1, "ein drei Tage alter Entwurf wird erneuert");
  const fresh = renewPlan([{ ...l, buildingAt: "2026-12-02T09:59:00.000Z" }], { now: () => Date.parse("2026-12-02T10:00:00Z") });
  assert.equal(fresh.now.length + fresh.queued.length, 0, "ein eben entstehender nicht");
});

test("P12-D7: wird eine entstehende Lektion in einem anderen Fenster gelöscht, entsteht sie hier nicht wieder", async () => {
  const { createLive } = await import("../src/live-create.js");
  const db = fakeDb(); const A = createStore(db), B = createStore(db);
  const live = createLive({ state: { current: null }, keepLesson: (l) => A.saveLesson(l), exists: async (id) => !!(await A.getLesson(id)), openLesson: async () => {}, signature: (l) => JSON.stringify(l.steps), stopCurrent() {}, showLesson() {}, onLessonView: () => false, hasStore: () => true });
  const s = live.start({ mayOpen: () => false });
  const L = sampleLesson();
  await s.draft({ ...L, steps: L.steps.slice(0, 1) });
  const id = [...db.data.keys()].find((k) => k.startsWith("lessons/")).split("/")[1];
  await B.deleteLesson(id);
  await s.draft({ ...L, steps: L.steps.slice(0, 2) });
  await s.finish(L);
  assert.equal(db.data.has(`lessons/${id}`), false);
});

test("P12-D10: Bilder über der Grenze heissen «zu gross», nicht «nicht lesbar»; die Grenze passt zur Einlese-Grenze", async () => {
  const { collectImages, backupSentences, MAX_TOTAL } = await import("../src/backup.js");
  assert.ok(Math.ceil(MAX_TOTAL / 3) * 4 <= 120 * 1024 * 1024, "Base64 der Bilder lässt Platz für die Lektionen (Einlesen bis 150 MiB)");
  const lessons = [{ ...sampleLesson(), id: "a", steps: [{ title: "B", image: { assetId: "img1", alt: "x" }, lines: [{ text: "t", reveal: [] }] }, { title: "C", image: { assetId: "img2", alt: "y" }, lines: [{ text: "t", reveal: [] }] }] }];
  const r = await collectImages(lessons, async () => new Blob([new Uint8Array(60)], { type: "image/png" }), 100);
  assert.equal(r.images.length, 1); assert.equal(r.missing, 0); assert.equal(r.tooBig, 1);
  assert.match(backupSentences({ lessons: 1, images: 1, tooBig: 1, ids: ["a"] }).join(" "), /zu gross/);
});

// ---- Lernen und Üben
import { makeDom } from "./dom.js";
const dbl = (win, b) => b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 2 }));
const visible = (el) => [...el.querySelectorAll("button")].find((b) => !b.hidden);

test("P12-L2: der zweite Klick eines Doppelklicks auf «Antwort zeigen» bewertet nicht und überspringt keine Lösung", async () => {
  const { renderReview } = await import("../src/cards.js");
  const { renderSelftest } = await import("../src/selftest.js");
  const { renderTrouble } = await import("../src/trouble.js");
  const win = makeDom(); const doc = win.document;
  const cards = [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }];
  const a = doc.createElement("div"); doc.body.append(a); const r1 = [];
  renderReview(a, cards, { due: [0, 1], onRate: (i, k) => r1.push([i, k]) });
  visible(a.querySelector(".controls")).click(); dbl(win, visible(a.querySelector(".controls")));
  assert.deepEqual(r1, []);
  const b = doc.createElement("div"); doc.body.append(b); const r2 = [];
  renderSelftest(b, cards, { picks: [0, 1], learn: true, onRate: (i, k) => r2.push([i, k]) });
  b.querySelector('[data-act="selftest-show"]').click(); dbl(win, b.querySelector('[data-act="selftest-known"]'));
  assert.deepEqual(r2, []);
  const c = doc.createElement("div"); doc.body.append(c);
  renderTrouble(c, [{ symptom: "S1", cause: "C1" }, { symptom: "S2", cause: "C2" }], { rnd: () => 0 });
  c.querySelector('[data-act="trouble-show"]').click(); dbl(win, c.querySelector('[data-act="trouble-next"]'));
  assert.equal(c.querySelector(".trouble-solution").hidden, false, "die Lösung bleibt sichtbar");
});

test("P12-L3: Fünf-Minuten-Runde: zweimal «Gewusst» bewertet einmal und überspringt keine Karte", async () => {
  const { showRound } = await import("../src/round.js");
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const calls = [];
  const store = { rateCard: async (...a) => { calls.push(a); await new Promise((r) => setTimeout(r, 20)); } };
  const card = (t) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + t, card: { front: { text: "F" + t }, back: { text: "B" + t } } });
  showRound({ h, view: doc.getElementById("v"), store, now: () => new Date(), doc }, [card(1), card(2), card(3)], { onExit() {} });
  doc.querySelector('[data-act="round-start"]').click();
  doc.querySelector('[data-act="round-flip"]').click();
  const k = doc.querySelector('[data-act="round-known"]'); k.click(); k.click();
  await waitFor(() => /Karte 2 von 3/.test(doc.querySelector("#round .meta").textContent));
  assert.equal(calls.length, 1);
  assert.match(doc.querySelector("#round .meta").textContent, /Karte 2 von 3/);
});

test("P12-L10: Fälligkeit in Kalendertagen (Sommerzeit)", async () => {
  const { rate } = await import("../src/review.js");
  // Ortszeit-Rechnung: 1 Tag später zur selben Uhrzeit
  const now = new Date(2026, 9, 25, 0, 30);
  const due = new Date(rate({ box: 0 }, true, now).due);
  assert.deepEqual([due.getDate(), due.getHours(), due.getMinutes()], [26, 0, 30]);
});

test("P12-L1: der Selbsttest bewertet eine Karte nur, wenn sie fällig ist (sonst stiege sie an einem Tag bis Fach 5)", async () => {
  const { selftestRating } = await import("../src/lesson-parts.js");
  const now = new Date("2026-11-29T11:00:00Z");
  assert.equal(selftestRating(undefined, true, now), true, "neue Karte zählt");
  assert.equal(selftestRating({ box: 1, due: "2026-11-30T11:00:00.000Z" }, true, now), false, "morgen fällig: «Gewusst» zählt nicht");
  assert.equal(selftestRating({ box: 1, due: "2026-11-30T11:00:00.000Z" }, false, now), true, "«Nochmals» zählt immer");
  assert.equal(selftestRating({ box: 1, due: "2026-11-29T08:00:00.000Z" }, true, now), true, "heute fällig zählt");
});

test("P12-L5/L6: eine Notiz springt nach einer Abzweigung zum richtigen Schritt und nennt ihn wie im Inhalt", async () => {
  const { notesPart } = await import("../src/notes-view.js");
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const base = sampleLesson(); base.steps.forEach((s, i) => (s.title = "Titel " + (i + 1)));
  const lesson = insertBranch(base, 2, [{ ...base.steps[1], title: "Abzweigung", branch: { question: "?" } }]);
  let jumped = null;
  const { box } = notesPart({ h, extrasOf: () => ({ notes: [{ id: "n1", step: 3, stepTitle: "Titel 4", question: "F", answer: "A" }, { id: "n2", step: 2, stepTitle: "Abzweigung", question: "F", answer: "A" }] }), changeExtras: async () => {}, messageOf: String, now: () => new Date(), onLesson: () => true }, { id: "l1" }, lesson, { goStep: (i) => (jumped = i) });
  const chips = box.querySelectorAll('[data-act="note-step"]');
  chips[0].click();
  assert.equal(lesson.steps[jumped].title, "Titel 4");
  assert.match(chips[0].textContent, /^Schritt 4 /);
  assert.match(chips[1].textContent, /^Schritt 2a /);
});

test("P12-L7/L8/L9/L11: Störfall alter Fassung nicht in der Runde, unbrauchbare Route, Kürzung an Satzgrenze, Übersetzungen", async () => {
  const { planRound } = await import("../src/round.js");
  const { cleanRoute } = await import("../src/route.js");
  const { addCard } = await import("../src/extras.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { lookup } = await import("../src/i18n.js");
  const l = { ...sampleLesson(), id: "l1", practice: { pitfalls: [] } };
  const inc = { step: 0, situation: "S", rounds: [{ question: "Q", options: [{ text: "a", el: "", ok: true }] }], cause: "C" };
  const extras = { l1: { incident: inc, incidentSig: "alt" } };
  const tasks = planRound({ lessons: [l], progress: { l1: { seen: [0], lastVisit: "x" } }, extras, now: new Date("2026-12-02T10:00:00Z"), rnd: () => 0, signature: () => "neu" });
  assert.ok(!tasks.some((t) => t.kind === "incident"), "kein Störfall der alten Fassung");
  const lessons = [{ id: "a", title: "A" }, { id: "b", title: "B" }];
  assert.equal(cleanRoute({ error: "overloaded" }, lessons, "a", "b"), null);
  assert.equal(cleanRoute({}, lessons, "a", "b"), null);
  assert.notEqual(cleanRoute({ route: [{ id: "a" }, { id: "b" }] }, lessons, "a", "b"), null);
  const back = "A".repeat(290) + ". Nimm «FSLogix», wenn ein zentraler Speicherort für alle Profile reicht und Container gewünscht sind. Nimm «Roaming», wenn kein Speicher da ist.";
  const x = addCard({}, [], "Frage?", back);
  assert.ok(/[.!?…]$/.test(x.cards[0].back), "endet an einer Satzgrenze: " + x.cards[0].back.slice(-20));
  for (const k of ["Genannt: 1 von 3.", "Was prüfst du zuerst?", "Zu Schritt 4a", "Schritt 2a nochmals ansehen"]) assert.notEqual(lookup(EN, EN_PATTERNS, k), null, k);
});

// ---- Lektion und Oberfläche
import { startApp as rawApp } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
import { fakeSample, noWait } from "./fakes.js";
const NOW12 = new Date("2026-11-28T11:00:00Z");
async function boot12(caps, hash = "") {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => NOW12, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("svg.map [data-id]"));
  return { win, $: (s) => win.document.querySelector(s) };
}

test("P12-O1: ein wartender Auftrag («Nur von Hand»): der Knopf sagt, dass er den Task jetzt startet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" });
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "open", createdAt: NOW12.toISOString() });
  const { win, $ } = await boot12({ db, sample: fakeSample([]), mcp: { callTool: async () => ({ payload: {} }) } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]'));
  const b = $('[data-act="research"]');
  assert.equal(b.textContent, "Jetzt starten");
  assert.match(b.title, /startet den Task jetzt.*Kontingent/i);
});

test("P12-O4: nach «Erzählmodus einschalten» bleibt der Fokus in der Lektion (auf der Wiedergabe)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", autoPlay: false, calm: true });
  const { win, $ } = await boot12({ db, sample: fakeSample([]) });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="narration-on"]'));
  $('[data-act="narration-on"]').focus(); $('[data-act="narration-on"]').click();
  await waitFor(() => !$('[data-act="narration-on"]'));
  await waitFor(() => win.document.activeElement?.getAttribute("data-act") === "play");
});

const Ldl = () => validateLesson({ id: "l1", title: "AVD", topic: "AVD", steps: [
  { title: "Weg", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "s", col: 2, row: 0, label: "Host" }] }, lines: [{ text: "Der Benutzer kommt auf den Host.", reveal: ["u", "s"] }] },
  { title: "Weiter", builds: true, scene: { elements: [{ type: "box", id: "x", col: 4, row: 0, label: "Speicher" }] }, lines: [{ text: "Speicher.", reveal: ["x"] }] },
  { title: "Drei", scene: { elements: [{ type: "box", id: "k", col: 0, row: 0, label: "K" }] }, lines: [{ text: "K." }] },
] }).lesson;
const answerDl = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
test("P12-N1: fremde Änderung bleibt nach «Anhängen» eines Entwurfs aus der Wartezeit", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...Ldl(), id: "l1", cards: sampleLesson().cards });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const sample = fakeSample([answerDl], { board: true });
  await rawApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("#ask-input"));
  $("#steps button").click();
  $("#ask-input").value = "Warum?"; // tippt: keine ruhige Stelle
  // anderes Fenster: neuer Schritt «Fremd» mit eigenem editedAt
  const other = structuredClone(db.data.get("lessons/l1")); other.steps.push({ title: "Fremd", scene: { elements: [] }, lines: [{ text: "Fremd." }] }); other.editedAt = "2026-12-01T12:00:05Z~other";
  await db.doc("lessons/l1").set(other);
  await new Promise((r) => setTimeout(r, 50)); // der Abgleich liest im Hintergrund nach und zeigt beim Tippen nichts an: kein Ergebnis, auf das sich warten liesse
  $('[data-act="ask-send"]').click();
  await waitFor(() => $("#draft-bar"));
  $('[data-act="branch-keep"]').click();
  await new Promise((r) => setTimeout(r, 200)); // Gegenprobe: auch nach dem Speichern bleibt «Fremd»; kein sichtbares Ende, auf das sich warten liesse
  const titles = db.data.get("lessons/l1").steps.map((s) => s.title);
  assert.ok(titles.includes("Fremd"), "die Änderung des anderen Fensters ist verloren");
});

test("P12-N2: zweimal dieselbe Frage beim selben Schritt ergibt zwei eigene Abzweigungen", () => {
  let lesson = validateLesson({ title: "T", steps: [st("1", [box("a", 0, 0)]), st("2", [box("b", 2, 0)], { builds: true }), st("3", [box("c", 4, 0)], { builds: true })] }).lesson;
  for (const lbl of ["X", "Y"]) {
    const { at, base } = branchAt(lesson, 1);
    const v = validateLesson(insertBranch(lesson, at, parseBoardAnswer(ans(lbl), lesson, base, "Warum?")));
    assert.deepEqual(v.problems.filter((p) => !p.startsWith("Nur ")), []); lesson = v.lesson;
  }
  assert.deepEqual(sceneOf(lesson, 3).elements.map((e) => e.label), ["a", "b", "Y"]);
});

test("P12-N3: Fünf-Minuten-Runde: Doppelklick auf «Umdrehen» bewertet nicht", async () => {
  const { showRound } = await import("../src/round.js");
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  const calls = []; const store = { rateCard: async (...a) => { calls.push(a); } };
  const card = (t) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + t, card: { front: { text: "F" + t }, back: { text: "B" + t } } });
  showRound({ h, view: doc.getElementById("v"), store, now: () => new Date(), doc }, [card(1), card(2)], { onExit() {} });
  doc.querySelector('[data-act="round-start"]').click();
  doc.querySelector('[data-act="round-flip"]').click();
  dbl(win, doc.querySelector('[data-act="round-known"]')); // bewertet würde im Klick selbst (calls.push vor dem ersten await)
  assert.equal(calls.length, 0);
});
