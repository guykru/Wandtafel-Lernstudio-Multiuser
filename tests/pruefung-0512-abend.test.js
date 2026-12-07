// Prüfung 5.12.2026 Abend: Befunde M2 bis M9 und kleine Befunde, je mit einem Test, der den Fehler zuerst zeigte.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { docLesson, NOW } from "./verify-helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));

// M2: Während einer laufenden Unterlagen-Prüfung (verify) verschiebt eine Abzweigung die Schritte; der Task liefert Nummern nach alter Zählung.
test("M2: während einer laufenden Unterlagen-Prüfung lässt sich keine Abzweigung anhängen; die Schritte bleiben", async () => {
  const answer = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
  const db = fakeDb(); db.data.set("lessons/l1", docLesson());
  db.data.set("queue/v1", { id: "v1", type: "verify", lessonId: "l1", terms: ["AVD"], status: "working", createdAt: NOW.toISOString(), startedAt: NOW.toISOString() });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([answer], { board: true }) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  const n = db.data.get("lessons/l1").steps.length;
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input"));
  $$("#steps button")[0].click(); await tick(30);
  $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#draft-bar"));
  $('[data-act="branch-keep"]').click(); await tick(40);
  assert.equal(db.data.get("lessons/l1").steps.length, n, "nichts gespeichert");
  assert.match(win.document.body.textContent, /Prüfung/);
  assert.ok($("#draft-bar"), "der Entwurf bleibt offen (als Notiz speichern geht)");
});

// M3: Die gespeicherte Lektion hat einen kaputten Schritt (null). saveEdit schreibt bereinigte Schritte; die Belege und veralteten
// Stellen aus dem frischen Stand zählen noch roh und verrutschten um einen Schritt.
test("M3: saveEdit bei einem kaputten gespeicherten Schritt: Belege und veraltete Stellen bleiben an ihrem Schritt", async () => {
  const { validateLesson, moveSupports } = await import("../src/schema.js");
  const { moveOutdated } = await import("../src/verify.js");
  const step = (t) => ({ title: t, scene: { elements: [{ type: "box", id: "a" + t, col: 0, row: 0, label: t }] }, lines: [{ text: "Satz " + t }] });
  const SRC = "https://learn.microsoft.com/a";
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  // roh: A, null, C, D, E, F – belegt sind C und D (roh 3, 4), veraltet D (roh 4)
  db.data.set("lessons/L", { id: "L", title: "T", topic: "T", status: "quick", sourceType: "document", asOf: "2026-12-01", verifiedAt: "2026-12-03",
    outdated: [{ step: 4, find: "Satz D", now: "neu", note: "alt", url: SRC }], sources: [{ title: "MS", url: SRC, kind: "vendor", check: true, supports: [3, 4] }],
    steps: [step("A"), null, step("C"), step("D"), step("E"), step("F")] });
  const names = (raw) => { const v = validateLesson(raw).lesson; return { belegt: v.sources[0].supports.map((n) => v.steps[n - 1].title), veraltet: v.outdated.map((o) => v.steps[o.step - 1].title) }; };
  assert.deepEqual(names(db.data.get("lessons/L")), { belegt: ["C", "D"], veraltet: ["D"] });
  const lesson = validateLesson(db.data.get("lessons/L")).lesson, id = (i) => i;
  await store.saveEdit({ ...lesson, id: "L", editedAt: "e" }, { outdated: (l) => moveOutdated(l, id), supports: (l) => moveSupports(l, id) });
  assert.deepEqual(names(db.data.get("lessons/L")), { belegt: ["C", "D"], veraltet: ["D"] });
});

// M5: Eine PDF-/Website-Lektion wird geöffnet, bevor das Aufräumen "sourceType" nachträgt; eine eigene Änderung danach schrieb sie ohne zurück.
test("M5: saveEdit übernimmt sourceType, status und unverified aus dem frischen Stand", async () => {
  const { validateLesson } = await import("../src/schema.js");
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  const base = { ...sampleLesson(), id: "q1", status: "quick" };
  db.data.set("lessons/q1", base);
  const open = { ...validateLesson(base).lesson, id: "q1" };
  db.data.set("lessons/q1", { ...base, sourceType: "pdf", unverified: true });
  await store.saveEdit({ ...open, editedAt: "e" }, {});
  const after = db.data.get("lessons/q1");
  assert.equal(after.sourceType, "pdf"); assert.equal(after.unverified, true);
});

// M4: Sicherung einlesen, während «Lektionen werden gelöscht …» läuft: das Löschen nahm die eingelesenen Lektionen wieder mit.
test("M4: solange Lektionen gelöscht werden, liest die App keine Sicherung ein", async () => {
  const db = fakeDb();
  for (const id of ["l1", "l2"]) db.data.set(`lessons/${id}`, { ...sampleLesson(), id, title: "T " + id, topic: "T " + id });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  let release; const gate = new Promise((r) => { release = r; });
  const doc0 = db.doc.bind(db); db.doc = (p) => { const d = doc0(p); if (!p.startsWith("lessons/")) return d; return { ...d, get: d.get.bind(d), set: d.set.bind(d), update: d.update.bind(d), delete: async () => { await gate; return d.delete(); } }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q);
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "neu", title: "Neu", topic: "Neu" }] });
  await waitFor(() => $('[data-act="tidy"]'));
  $('[data-act="tidy"]').click(); await tick();
  for (const id of ["l1", "l2"]) { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(20); }
  $('[data-act="delete-picked"]').click(); await tick(); $('[data-act="delete-confirm"]').click(); await tick();
  assert.match($("#map-delete-box").textContent, /werden gelöscht/);
  win.location.hash = "#profil"; await waitFor(() => $("#backup-file"));
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [new win.File([dump], "s.json", { type: "application/json" })], configurable: true });
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60);
  assert.match($("#backup-msg").textContent, /gelöscht/);
  assert.equal(db.data.has("lessons/neu"), false, "nichts eingelesen");
  release(); await waitFor(() => !db.data.has("lessons/l2"));
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await waitFor(() => db.data.has("lessons/neu"));
});

// M6: Eine Lektion aus «research»/«refresh» gab sich als geprüfte eigene Unterlage aus (sourceType document, verifiedAt, outdated).
test("M6: nach research und refresh gilt die Lektion als recherchiert, nie als geprüfte eigene Unterlage", async () => {
  const { isVerifiedDoc } = await import("../src/schema.js");
  const bad = (id) => ({ ...sampleLesson(), id, status: "researched", sourceType: "document", verifiedAt: "2026-12-04", verifyTerms: ["X"], outdated: [{ step: 1, find: "a", now: "b", note: "c", url: "https://learn.microsoft.com/a" }],
    sources: [{ title: "MS", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }] });
  for (const [type, q] of [["research", { id: "q1", type: "research", topic: "T", status: "done" }], ["refresh", { id: "q2", type: "refresh", lessonId: "L2", topic: "T", status: "done" }]]) {
    const db = fakeDb(), store = createStore(db, { now: () => NOW });
    const lid = q.lessonId ?? q.id;
    db.data.set(`lessons/${lid}`, bad(lid)); db.data.set(`queue/${q.id}`, q);
    await store.tidyTaskLessons(await store.listQueue()); await store.pruneQueue();
    const l = db.data.get(`lessons/${lid}`);
    assert.equal(l.sourceType, "research", type); assert.equal(isVerifiedDoc(l), false, type);
    assert.deepEqual(l.outdated, [], type); assert.equal(l.verifiedAt, "", type);
    assert.equal(l.status, "researched", `${type}: recherchiert bleibt`); assert.deepEqual(l.sources[0].supports, [1], `${type}: Belege bleiben`);
  }
});

// M7: Task-ID unter «Automatisch» geleert und dieselbe wieder eingetragen: die App zeigte «Nur von Hand», der Task lief weiter automatisch,
// und «Nur von Hand» anklicken bewirkte nichts.
test("M7: dieselbe Task-ID wieder eingetragen: «Automatisch» gilt wieder, der Hinweis verschwindet, «Nur von Hand» stellt den Task um", async () => {
  const { startStepwise } = await import("./helpers.js");
  const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: ID, taskAuto: true });
  const tools = []; const mcp = { callTool: async (s, t, a) => { tools.push(`${t}:${a.cron_expression ?? ""}`); return { payload: {} }; } };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
  await startStepwise(startApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#set-queue-task"));
  const submit = async () => { $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40); };
  $("#set-queue-task").value = ""; await submit();
  assert.equal(db.data.get("settings/main").taskAuto, false);
  $("#set-queue-task").value = ID; await submit();
  assert.equal(db.data.get("settings/main").taskAuto, true, "derselbe Task läuft weiter automatisch: so steht es auch in der App");
  await waitFor(() => $("#set-task-auto").checked);
  assert.equal($("#set-queue-task-old").hidden, true, "kein Hinweis auf einen «bisherigen» Task");
  $("#set-task-manual").checked = true; $("#set-task-manual").dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => tools.length >= 1);
  assert.match(tools[0], /29 2/, "der Task wird wirklich auf «Nur von Hand» umgestellt");
});

// M8: Ein fehlerhafter Schritt (ohne scene, Satz null, Element null) legte im Modus «Lernen» Weiterlernen, Lernpfade und Runde lahm.
test("M8: ein fehlerhafter Schritt einer begonnenen Lektion legt die Wandtafel im Modus «Lernen» nicht lahm", async () => {
  const { planRound } = await import("../src/round.js");
  const { rebuildOrder } = await import("../src/rebuild.js");
  const s = sampleLesson();
  const variants = [
    s.steps.map((st, i) => (i === 3 ? (({ scene, ...r }) => r)(st) : st)),
    s.steps.map((st, i) => (i === 3 ? { ...st, lines: [...st.lines, null] } : st)),
    s.steps.map((st, i) => (i === 3 ? { ...st, scene: { elements: [...st.scene.elements, null] } } : st)),
  ];
  for (const steps of variants) {
    const l = { ...s, id: "k", steps };
    assert.doesNotThrow(() => planRound({ lessons: [l], progress: { k: { seen: [0, 1], lastVisit: "2026-12-04T10:00:00Z" } }, now: NOW, rnd: () => 0 }));
    for (let i = 0; i < steps.length; i++) assert.doesNotThrow(() => rebuildOrder(l, i), `rebuildOrder ${i}`);
    const db = fakeDb(); db.data.set("progress/k", { seen: [0, 1], lastVisit: "2026-12-04T10:00:00Z" });
    db.data.set("lessons/k", { ...l, title: "Kaputt", topic: "Kaputt" }); db.data.set("lessons/a", { ...s, id: "a", title: "Andere", topic: "Andere" });
    db.data.set("edges/k__a", { from: "k", to: "a", term: "Andere" }); db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off", autoChosen: true });
    const errs = []; const on = (e) => errs.push(e); process.on("unhandledRejection", on);
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
    await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
    await tick(150); process.off("unhandledRejection", on);
    assert.deepEqual(errs.map(String), []);
    assert.ok(win.document.querySelector("#paths") && !win.document.querySelector("#paths").hidden, "Lernpfade sichtbar");
  }
});

// M9: Schnellsuche (Strg/Cmd+K) aus einer offenen Lektion, andere Lektion gewählt: der Fokus fiel auf die Seite.
test("M9: Schnellsuche aus einer offenen Lektion: nach dem Öffnen liegt der Fokus in der Ansicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Zweite Lektion", topic: "Zwei" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (q) => win.document.querySelector(q), doc = win.document;
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="next"]'));
  $('[data-act="next"]').focus();
  doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })); await tick(10);
  const inp = $("#quick-input"); inp.value = "Zweite"; inp.dispatchEvent(new win.Event("input", { bubbles: true })); await tick(10);
  inp.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await waitFor(() => $("#view h2")?.textContent === "Zweite Lektion"); await tick(40);
  assert.ok(doc.activeElement && doc.activeElement !== doc.body && $("#view").contains(doc.activeElement) || doc.activeElement === $("#view"), `Fokus: ${doc.activeElement?.tagName}`);
});

// Klein: Das Mikrofon stoppte eine vorgelesene Antwort nicht (eingebaute Stimme).
test("Klein: das Mikrofon unter «Fragen» bringt eine vorgelesene Antwort zum Schweigen", async () => {
  const { fakeSynth, FakeUtterance, fakeDictation } = await import("./fakes.js");
  const synth = fakeSynth(); synth.auto = false; synth.voices = [{ name: "Anna", lang: "de-DE", voiceURI: "x" }];
  const dictation = fakeDictation();
  const sample = fakeSample(['{"answer":"Der Host Pool verteilt die Sitzungen. Das ist die lange Antwort, die vorgelesen wird."}']);
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "system", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance;
  await startApp({ claude: { use: async (n) => ({ db, sample, dictation })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input"));
  $("#ask-input").value = "Was macht der Host Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => synth.spoken.some((u) => /Host Pool verteilt/.test(u.text)));
  const c = synth.cancelled;
  $('[data-act="mic"]').click(); await tick(30);
  assert.equal(dictation.started, 1);
  assert.ok(synth.cancelled > c, "die Antwort verstummt");
});

// Klein: «Vorlesen» verstummte nicht über die beiden Kartenkästen hinweg (Wiederholung und «Alle Karten» nebeneinander).
test("Klein: Vorlesen im einen Kartenkasten verstummt beim Aufdecken oder Blättern im anderen", async () => {
  const { renderReview, renderCards } = await import("../src/cards.js");
  const win = makeDom('<!DOCTYPE html><body><div id="a"></div><div id="b"></div></body>'); const doc = win.document;
  const cards = [{ front: { text: "F1" }, back: { text: "B1" } }, { front: { text: "F2" }, back: { text: "B2" } }];
  let speaking = false; const speak = () => { speaking = true; }, hush = () => { speaking = false; };
  renderReview(doc.getElementById("a"), cards, { due: [0, 1], speak, hush, onRate: () => "" });
  renderCards(doc.getElementById("b"), cards, { speak: () => { speaking = true; }, hush: () => { speaking = false; } });
  const by = (id, t) => [...doc.getElementById(id).querySelectorAll("button")].find((b) => b.textContent === t);
  by("b", "Vorlesen").click(); by("a", "Antwort zeigen").click();
  assert.equal(speaking, false, "Vorlesen unter «Alle Karten», Aufdecken in der Wiederholung");
  by("a", "Vorlesen").click(); by("b", "Weiter").click();
  assert.equal(speaking, false, "Vorlesen in der Wiederholung, Blättern unter «Alle Karten»");
});

// Klein (Runde): gescheitertes Speichern, gesperrte Knöpfe beim Speichern. Der Zähler wächst nach «Nochmals» um 1 (Punkt 7c, PR 135, so gewollt).
test("Klein: Runde – «Nochmals» wie gewollt (Zähler +1), gescheitertes Speichern zählt nicht als erledigt, Bewerten gesperrt", async () => {
  const { showRound } = await import("../src/round.js");
  const im = () => new Promise((r) => setImmediate(r));
  const setup = (n, fail = false) => {
    const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'); const doc = win.document;
    const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } e.append(...kids.filter((x) => x != null && x !== "")); return e; };
    const release = [];
    const tasks = Array.from({ length: n }, (_, k) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + (k + 1), card: { front: { text: "F" + (k + 1) }, back: { text: "B" + (k + 1) } } }));
    showRound({ h, view: doc.getElementById("v"), store: { rateCard: () => new Promise((res, rej) => { release.push(fail ? rej : res); }) }, now: () => new Date(0), doc }, tasks, { onExit() {} });
    const $ = (q) => doc.querySelector(q);
    return { $, rel: async () => { release.splice(0).forEach((r) => r(new Error("x"))); await im(); }, where: () => $("#round .meta").textContent, big: () => $("#round .round-big")?.textContent };
  };
  const a = setup(3); a.$('[data-act="round-start"]').click(); a.$('[data-act="round-flip"]').click(); a.$('[data-act="round-again"]').click();
  assert.equal(a.$('[data-act="round-known"]').getAttribute("aria-disabled"), "true"); assert.equal(a.$('[data-act="round-again"]').getAttribute("aria-disabled"), "true");
  await a.rel();
  assert.match(a.where(), /^Karte 2 von 4/);
  const b = setup(2, true); b.$('[data-act="round-start"]').click(); b.$('[data-act="round-flip"]').click(); b.$('[data-act="round-known"]').click(); await b.rel();
  assert.match(b.$("#round .msg").textContent, /nicht gespeichert/);
  b.$('[data-act="round-end"]').click();
  assert.match(b.big(), /0 von 2 erledigt/);
});

// Klein: Das Modell konnte weiter eine Abzweigung setzen (Entwurf einer langen Lektion, Bild-Lektion, Bildschritt).
test("Klein: keine Abzweigung vom Modell – Entwurf, Lektion aus Bildern und Bildschritt", async () => {
  const { generateQuick, generateFromImages, generateImageStep } = await import("../src/generate.js");
  const step = (t, extra = {}) => ({ title: t, scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 1, row: 0, label: "B" }] }, lines: [{ text: "Satz zu A und B.", reveal: ["a", "b"] }], ...extra });
  const BR = { branch: { question: "Vom Modell erfunden" } };
  const partial = '{"title":"T","outline":["S1","S2","S3"],"steps":[' + JSON.stringify(step("S1", BR)) + ',{"title":"S2","sce';
  const drafts = [];
  await generateQuick(async (p, o) => { o.onText?.({ text: partial }); throw { code: "rate_limited", message: "Limit" }; }, { topic: "T", today: "2026-12-05", length: "long", onDraft: (l) => drafts.push(l) }).catch(() => {});
  assert.ok(drafts.length >= 1); assert.equal(drafts.some((l) => l.steps.some((st) => st.branch)), false, "Entwurf");
  const r = await generateFromImages(async () => ({ text: JSON.stringify({ title: "Bild", steps: [{ title: "B", image: { index: 0, alt: "a", spots: [] }, lines: [{ text: "x", reveal: [] }] }, step("S2", BR)], terms: [], cards: [] }) }), { topic: "T", today: "2026-12-05", images: [{ assetId: "asset_abcdefgh12345678", blob: {}, send: true }] });
  assert.equal(r.lesson.steps.some((st) => st.branch), false, "Bild-Lektion");
  const one = await generateImageStep(async () => ({ text: JSON.stringify({ title: "B", image: { alt: "a", spots: [] }, lines: [{ text: "x" }], branch: { question: "Q?" } }) }), { lesson: { title: "T", steps: [step("S1")] }, stepIndex: 0, image: { assetId: "asset_abcdefgh12345678", blob: {}, send: true } });
  assert.equal(one.branch, undefined, "Bildschritt");
});

// Klein (Warteschlange): «Ein Lauf wurde eben gestartet», obwohl der erste Start scheiterte; Folgestarts neben «Jetzt abarbeiten».
test("Klein: gezielter Start – scheitert der erste Start, meldet der zweite Auftrag das; neben «Jetzt abarbeiten» keine Folgestarts", async () => {
  const { createQueueRunner } = await import("../src/queue-run.js");
  const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((x) => setImmediate(x)); };
  { let t = 0; const rejects = []; const timers = [];
    const mcp = { callTool: () => new Promise((_, rej) => rejects.push(() => rej({ code: "approval_required" }))) };
    const r = createQueueRunner({ mcp, task: { server: "s", tool: "t" }, taskId: () => "trig_x", now: () => t, later: (fn, ms) => timers.push({ fn, ms }), beforeMs: 1 });
    const p1 = r.soon(); await flush(); t = 3000; const p2 = r.soon(); await flush(); t = 5000; rejects.shift()(); await flush();
    assert.equal(await p1, "needs_approval"); assert.equal(await p2, "needs_approval"); assert.equal(timers.length, 0, "kein Folgestart geplant"); }
  { let t = 0, calls = 0, draining = false; const timers = [];
    const mcp = { callTool: async () => { calls++; return {}; } };
    const r = createQueueRunner({ mcp, task: { server: "s", tool: "t" }, taskId: () => "trig_x", now: () => t, later: (fn, ms) => timers.push({ fn, ms }), beforeMs: 1, quiet: () => draining });
    assert.equal(await r.soon(), "started"); t = 1000; assert.equal(await r.soon(), "queued");
    draining = true; t = 200000; await timers.shift().fn(); await flush();
    assert.equal(calls, 1, "während «Jetzt abarbeiten» kein Folgestart"); }
});

// Klein: Die Antwort eines Sofortstarts (Warteschlange) leerte das Themenfeld einer inzwischen laufenden Erzeugung.
test("Klein: die späte Antwort eines Sofortstarts lässt Thema und Meldung einer laufenden Erzeugung stehen", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" });
  let releaseStart; const mcp = { callTool: () => new Promise((r) => { releaseStart = () => r({ payload: {} }); }) };
  const sample = async () => new Promise(() => {}); // die Erzeugung läuft und läuft
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample, mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (q) => win.document.querySelector(q);
  await waitFor(() => $("#new-url"));
  $("#new-url").value = "https://learn.microsoft.com/azure/virtual-desktop/";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => [...db.data.keys()].some((k) => k.startsWith("queue/")));
  win.location.hash = "#profil"; await tick(40); win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  $("#new-topic").value = "Thema X";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  releaseStart?.(); await tick(60);
  assert.equal($("#new-topic").value, "Thema X", "Thema der laufenden Erzeugung bleibt");
});

// Klein: Geht die Geräteuhr stark vor, galt ein frisch gestarteter Eintrag nach kurzer Zeit als liegengeblieben («Stillstand»).
test("Klein: Geräteuhr 30 Minuten vor – ein Eintrag 20 Minuten in Arbeit bleibt «working»", async () => {
  const { effectiveStatus } = await import("../src/queue.js");
  const T = Date.parse("2026-12-05T10:00:00Z"), ahead = 30 * 60000;
  const item = { status: "working", createdAt: new Date(T + ahead - 60000).toISOString(), startedAt: new Date(T).toISOString() }; // erstellt 1 Min vor dem Start (Gerätezeit), gestartet zur Zeit des Tasks
  assert.equal(effectiveStatus(item, new Date(T + 20 * 60000 + ahead)), "working");
  assert.equal(effectiveStatus(item, new Date(T + 50 * 60000 + ahead)), "open", "wirklich zu lange: wieder offen");
  assert.equal(effectiveStatus({ status: "working", startedAt: new Date(T).toISOString() }, new Date(T + 50 * 60000)), "open", "ohne createdAt wie bisher");
});

// Klein: Der Task-Text nannte queueText unter «Schreibe nur in …» und verbot das Schreiben dort im selben Absatz.
test("Klein: Task-Text – queueText steht nicht unter den Collections, in die der Task schreibt", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  const only = text.match(/Schreibe nur in die Collections ([^:]*):/)?.[1] ?? "";
  assert.doesNotMatch(only.replace(/\(in queueText nur löschen[^)]*\)/, ""), /queueText/);
  assert.match(text, /in queueText schreibst du nie/);
});

// Klein (Tipps): Neuzeichnen von aussen nahm den Fokus aus Merkliste und Tipps; eine Fehlermeldung von «Lektion erstellen» ging beim Ansichtswechsel verloren.
test("Klein: Tipps und Merkliste – Fokus bleibt beim Neuzeichnen, verpasste Fehlermeldung erscheint danach", async () => {
  const { createMapTips } = await import("../src/map-tips.js");
  const win = makeDom('<!DOCTYPE html><body></body>'); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } e.append(...kids.filter((x) => x != null && x !== "")); return e; };
  const mkParts = () => { const p = { laterBox: h("div"), laterList: h("div"), moreTips: h("button"), tipsBox: h("div"), tipsList: h("div"), tipsMsg: h("p"), topic: h("input") }; doc.body.replaceChildren(p.laterBox, p.laterList, p.tipsBox, p.tipsList, p.tipsMsg, p.topic); return p; };
  let cur = mkParts(); let fail;
  const lessons = [{ ...sampleLesson(), id: "l1", next: [{ topic: "Neues Thema", why: "weil" }] }];
  const ctx = { INCOMPLETE: "", messageOf: (e) => e.message, allLessons: () => lessons, clearMode: () => false, contentLanguage: () => "de", getLater: () => ["Merk A", "Merk B"], h, changeLater: async () => {}, keepLesson: async () => "x", lessonLength: () => "normal", openLesson: async () => {}, profile: () => "", safe: async (f, d) => d, sample: () => new Promise((_, rej) => { fail = rej; }), state: { tips: [], lessons, local: new Map() }, store: { ready: false }, today: () => "2026-12-05" };
  const tips = createMapTips(ctx, () => cur);
  tips.refreshTips();
  const b = [...cur.laterList.querySelectorAll('[data-act="later-create"]')][1]; b.focus();
  tips.refreshTips();
  assert.equal(doc.activeElement?.textContent, "Merk B", "Fokus auf demselben Eintrag der Merkliste");
  const make = cur.tipsList.querySelector("button"); make.focus(); tips.refreshTips();
  assert.equal(doc.activeElement?.getAttribute("aria-label"), "Lektion erstellen: Neues Thema", "Fokus auf demselben Tipp");
  const run = tips.createTip({ topic: "Neues Thema", why: "", from: null });
  const saved = cur; cur = null; // andere Ansicht
  await tick(); fail({ code: "rate_limited", message: "Limit erreicht." }); await run;
  cur = mkParts(); tips.refreshTips();
  assert.match(cur.tipsMsg.textContent, /Limit|Kontingent|später|nicht/i, "verpasste Meldung erscheint");
  void saved;
});

// Klein (Daten): Aufräumen nach Schreibfehler, liegengebliebene Abzeichen, «Hinweis ausblenden» trifft den falschen,
// outdated [null] blockiert das Speichern, «herabgestuft» und watch überleben, Profil eingelesener Aufträge.
test("Klein: Aufräumen – Schreibfehler zählt nicht als erledigt; Grund, Begriffe und Prüf-Merkmale der Quellen fallen weg", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  db.data.set("lessons/qp", { ...sampleLesson(), id: "qp", changedReason: { at: "2026-12-01", changed: [] }, verifyTerms: ["X"], sources: [{ title: "S", url: "https://learn.microsoft.com/a", kind: "vendor", check: true }] });
  db.data.set("queue/qp", { id: "qp", type: "pdf", status: "done" });
  const doc0 = db.doc.bind(db); let broken = true;
  db.doc = (p) => { const d = doc0(p); return p === "lessons/qp" ? { ...d, get: d.get.bind(d), set: d.set.bind(d), delete: d.delete.bind(d), update: (v) => (broken ? Promise.reject(new Error("weg")) : d.update(v)) } : d; };
  await store.tidyTaskLessons(await store.listQueue());
  assert.notEqual(db.data.get("queue/qp").tidied, true, "nicht als aufgeräumt markiert");
  broken = false; await store.tidyTaskLessons(await store.listQueue());
  const l = db.data.get("lessons/qp");
  assert.equal(db.data.get("queue/qp").tidied, true);
  assert.equal(l.changedReason, null); assert.deepEqual(l.verifyTerms, []);
  assert.deepEqual(l.sources, [{ title: "S", url: "https://learn.microsoft.com/a" }]);
});
test("Klein: «Hinweis ausblenden» trifft den angezeigten Eintrag, auch wenn davor ein verworfener steht; outdated [null] blockiert kein Speichern", async () => {
  const { moveOutdated } = await import("../src/verify.js");
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  const A = { step: 1, find: "", note: "Erster", url: "https://learn.microsoft.com/a" }, B = { step: 2, find: "", note: "Zweiter", url: "https://learn.microsoft.com/b" };
  db.data.set("lessons/d", docLesson({ id: "d", outdated: [{ step: 1, note: "" /* verworfen */ }, A, B] }));
  assert.equal(await store.setOutdatedHidden("d", 0, true), true); // angezeigt: [A, B] → A
  const raw = db.data.get("lessons/d").outdated;
  assert.equal(raw[1].hidden, true, "A ausgeblendet"); assert.equal(raw[2].hidden, undefined, "B nicht");
  assert.doesNotThrow(() => moveOutdated([null, A], (i) => i));
});
test("Klein: herabgestuft und watch überleben eine zweite Prüfung (validateLesson zweimal)", async () => {
  const { validateLesson } = await import("../src/schema.js");
  const raw = { ...sampleLesson(), id: "lc", title: "Gamma", status: "researched", sourceType: "claude", sources: [{ title: "W", url: "https://en.wikipedia.org/wiki/X" }], watch: [{ title: "V", url: "https://youtube.com/x", kind: "video" }] };
  const once = validateLesson(raw).lesson, twice = validateLesson(JSON.parse(JSON.stringify(once))).lesson;
  assert.equal(once.downgraded, true);
  assert.equal(twice.downgraded, true); assert.equal(twice.status, "quick"); assert.deepEqual(twice.watch, once.watch);
});
test("Klein: eingelesene Aufträge tragen das Profil, das nach dem Einlesen gilt", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => NOW });
  db.data.set("settings/main", { profile: "Altes Profil", profileOn: true });
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], settings: { profile: "Neues Profil", profileOn: true },
    queue: [{ id: "q1", type: "research", topic: "T", status: "open", createdAt: NOW.toISOString(), profile: "aus der Datei" }] });
  assert.equal(db.data.get("queue/q1").profile, "Neues Profil");
});

// Klein (Sperrliste, Entscheid Guy: nur falsch gesperrte Fälle beheben): Umfrage von Stack Overflow, HTTPS:// gross, Suchseiten mit q=.
test("Klein: Sperrliste – falsch gesperrte Adressen zählen wieder als Beleg, die gesperrten bleiben gesperrt", async () => {
  const { isProof, blockedSource } = await import("../src/schema.js");
  for (const u of ["https://survey.stackoverflow.co/2024/", "HTTPS://learn.microsoft.com/x", "https://learn.microsoft.com/en-us/search/?q=wikipedia.org", "https://docs.vendor.com/search?q=reddit.com"])
    assert.equal(isProof({ url: u }), true, u);
  for (const u of ["https://stackoverflow.co/x", "https://en.wikipedia.org/wiki/X", "HTTPS://EN.WIKIPEDIA.ORG/wiki/X", "https://www.google.com/url?q=https://en.wikipedia.org/wiki/X", "https://en.wikipedia.org.ezproxy.uzh.ch/wiki/X", "https://reddit.com.translate.goog/r/x", "https://webcache.googleusercontent.com/search?q=cache:en.wikipedia.org/wiki/X"])
    assert.equal(blockedSource(u), true, u);
});

// Klein (Ansichten): Neuaufbau mit Fokus auf einem Knopf im Menü «Mehr» (danach zugeklappt): Fokus auf dessen Kopf; Hash #constructor.
test("Klein: Neuaufbau mit Fokus im Menü «Mehr» – der Fokus kommt auf den Kopf des Menüs; #constructor zeigt die Wandtafel", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#lesson-more"));
  const more = $("#lesson-more"); more.open = true;
  const inner = more.querySelector('[data-act="sheet"]'); assert.ok(inner, "ein Knopf im Menü"); inner.focus();
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", title: "Azure Virtual Desktop (neu)", status: "researched", sources: [{ title: "A", url: "https://learn.microsoft.com/a" }] });
  await waitFor(() => !inner.isConnected); await tick(20);
  const a = win.document.activeElement;
  assert.ok(a?.matches?.("#lesson-more > summary"), `Fokus auf dem Kopf des zugeklappten Menüs (ein Knopf darin ist im Browser nicht fokussierbar): ${a?.outerHTML?.slice(0, 80)}`);
  win.location.hash = "#constructor"; await tick(60);
  assert.ok($("svg.map"), "die Wandtafel statt «Lade …»");
});

// Klein (Englisch): drei aria-label von Tafelbildern und «fehlt noch» blieben deutsch; neue Texte dieses Pakets sind übersetzt.
test("Klein: Englisch – aria-label der Tafelbilder und «fehlt noch» übersetzt, neue Texte im Wörterbuch", async () => {
  const { createTranslator } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { VERIFY_BUSY } = await import("../src/branch-view.js");
  const win = makeDom('<!DOCTYPE html><body><div id="r"></div></body>'); const doc = win.document, root = doc.getElementById("r");
  const tr = createTranslator(root, EN, EN_PATTERNS); tr.start?.(); tr.set?.(true); tr.enable?.(true);
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Gesamtbild der Lektion"); svg.setAttribute("translate", "no"); svg.setAttribute("data-ui-label", "");
  const t = doc.createElementNS("http://www.w3.org/2000/svg", "text"); t.textContent = "Host Pool"; svg.appendChild(t);
  const li = doc.createElement("li"); const nm = doc.createElement("span"); nm.setAttribute("translate", "no"); nm.textContent = "! A → B: "; const fm = doc.createElement("span"); fm.textContent = "fehlt noch"; li.append(nm, fm);
  root.append(svg, li); await tick(20);
  assert.equal(svg.getAttribute("aria-label"), "Overview of the lesson"); assert.equal(t.textContent, "Host Pool", "Inhalt bleibt");
  assert.equal(fm.textContent, "still missing"); assert.equal(nm.textContent, "! A → B: ");
  for (const k of [VERIFY_BUSY, "Es werden gerade Lektionen gelöscht. Lies die Sicherung ein, sobald das fertig ist.", "Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig.", "Tafelbild der Lektion", "Skizze zur Antwort", "Nochmals"]) assert.ok(EN.has(k), k);
});

test("Klein: viele gleiche Rahmen – kein Rahmen schrumpft unter 30 px, die Beschriftung weicht", async () => {
  const { layoutScene } = await import("../src/scene.js");
  const fuzz = {"elements":[{"type":"group","id":"e0","col":0,"row":0,"colSpan":4,"rowSpan":2,"label":"Scaling-Plan-Konfiguration"},{"type":"group","id":"e1","col":2,"row":2,"colSpan":1,"rowSpan":1,"label":"Gateway und Broker"},{"type":"group","id":"e2","col":2,"row":2,"colSpan":2,"rowSpan":1,"label":"Host Pool"},{"type":"icon","id":"e3","col":4,"row":3,"colSpan":2,"rowSpan":1,"icon":"app","label":"DB"},{"type":"group","id":"e4","col":2,"row":2,"colSpan":2,"rowSpan":1,"label":"Sehr langer Name eines Dienstes der Plattform"},{"type":"group","id":"e5","col":2,"row":2,"colSpan":1,"rowSpan":1,"label":"Gateway und Broker"},{"type":"group","id":"e6","col":2,"row":2,"colSpan":1,"rowSpan":2,"label":"Gateway und Broker"},{"type":"group","id":"e7","col":1,"row":3,"colSpan":5,"rowSpan":1,"label":"Scaling-Plan-Konfiguration"},{"type":"group","id":"e8","col":3,"row":3,"colSpan":1,"rowSpan":1,"label":"Host Pool"},{"type":"group","id":"e9","col":3,"row":2,"colSpan":2,"rowSpan":1,"label":"DB"}]};
  assert.deepEqual(layoutScene(fuzz).boxes.filter((b) => b.h < 30).map((b) => `${b.id}:${b.h}`), [], "Fuzz-Fall");
  for (const n of [8, 12, 20]) {
    const els = [...Array.from({ length: n }, (_, k) => ({ type: "group", id: "g" + k, col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "Rahmen " + k })), { type: "box", id: "x", col: 0, row: 0, label: "Kasten", sub: "unten" }];
    const L = layoutScene({ elements: els });
    const small = L.boxes.filter((b) => b.h < 30).map((b) => `${b.type}:${b.h.toFixed(1)}`);
    assert.deepEqual(small, [], `${n} Rahmen: ${small.join(" ")}`);
  }
});

test("Klar (Entscheid Guy): Eingabefelder und Auswahllisten haben einen feinen Rand in --line", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rule = css.split("\n").find((l) => /data-theme="paper"\][^)]*\) :is\(input, textarea, select\)/.test(l));
  assert.ok(rule, "Klar-Regel für Felder fehlt");
  assert.match(rule, /border: 1px solid var\(--line\)/);
  assert.doesNotMatch(rule, /transparent|transition/);
  assert.match(css, /data-theme="paper"\][^)]*\) #new-form > \.row > select \{ border: 1px solid var\(--line\)/, "Auswahl «Länge» in «Neue Lektion»");
});

// ---------- Nachbefunde des unabhängigen Prüfers ----------
test("Prüfer 1: «Hinweis ausblenden» trifft bei zwei gleichlautenden Einträgen den angezeigten", async () => {
  const { docLesson, NOW: N } = await import("./verify-helpers.js");
  const { validateLesson } = await import("../src/schema.js");
  const db = fakeDb(), store = createStore(db, { now: () => N });
  const base = docLesson({ id: "d" });
  const w = (i) => base.steps[i].lines[0].text.split(" ").slice(0, 2).join(" "), U = "https://learn.microsoft.com/a";
  db.data.set("lessons/d", { ...base, outdated: [null, { step: 1, find: w(0), now: "Neu", note: "Umbenannt 2024.", url: U }, { step: 3, find: w(2), now: "Neu", note: "Umbenannt 2024.", url: U }] });
  assert.equal(validateLesson(db.data.get("lessons/d")).lesson.outdated.length, 2);
  assert.equal(await store.setOutdatedHidden("d", 1, true), true);
  assert.deepEqual(db.data.get("lessons/d").outdated.map((x) => (x ? `${x.step}:${!!x.hidden}` : null)), [null, "1:false", "3:true"]);
});
test("Prüfer 3: pruneQueue behält den Auftrag, wenn das Aufräumen nicht gespeichert wurde", async () => {
  const { sampleLesson } = await import("./helpers.js");
  const db = fakeDb(), store = createStore(db, { now: () => new Date("2026-12-05T10:00:00Z") });
  db.data.set("lessons/qp", { ...sampleLesson(), id: "qp", sourceType: "document", status: "researched", verifiedAt: "2026-12-01", sources: [{ title: "S", url: "https://learn.microsoft.com/a", kind: "vendor" }] });
  db.data.set("queue/qp", { id: "qp", type: "pdf", status: "done" });
  const doc0 = db.doc.bind(db);
  db.doc = (p) => { const d = doc0(p); return p === "lessons/qp" ? { ...d, get: d.get.bind(d), set: d.set.bind(d), delete: d.delete.bind(d), update: () => Promise.reject(new Error("Schreibfehler")) } : d; };
  await store.pruneQueue();
  assert.equal(db.data.has("queue/qp"), true, "der Auftrag bleibt für den nächsten Versuch");
});
test("Prüfer 4: die Sperre fürs Einlesen bleibt, solange ein hängendes Löschen noch läuft", async () => {
  const { createBulkDelete } = await import("../src/bulk-delete.js");
  const win = makeDom('<!DOCTYPE html><body><div id="b"></div></body>'), doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
  let release; const hung = new Promise((r) => { release = r; }); let deleting = false;
  const bulk = createBulkDelete({ h, box: doc.getElementById("b"), remove: (id) => (id === "x" ? hung : Promise.resolve()), onBusy: (on) => { deleting = on; },
    limit: () => { let t; return Object.assign(new Promise((r) => { t = setTimeout(r, 20); }), { cancel: () => clearTimeout(t) }); } });
  bulk.toggle("x");
  doc.querySelector('[data-act="delete-picked"]').click(); await new Promise((r) => setTimeout(r, 15));
  doc.querySelector('[data-act="delete-confirm"]').click();
  await waitFor(() => /markiert/.test(doc.getElementById("b").textContent)); // das Zeitlimit ist abgelaufen, die Auswahl wieder da
  assert.equal(deleting, true, "Löschen von x läuft noch");
  release(); await waitFor(() => deleting === false);
});
test("Prüfer 2 (M7): dieselbe Task-ID nach Neuladen wieder eingetragen – sie läuft noch automatisch", async () => {
  const { sampleLesson, startStepwise } = await import("./helpers.js");
  const { fakeSample, noWait } = await import("./fakes.js");
  const ID = "trig_01SsHqvTyHF6WwJgvdBoimss";
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: ID, taskAuto: true });
  const mcp = { callTool: async () => ({ payload: {} }) };
  const boot = async () => { const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
    await startStepwise(startApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => new Date("2026-12-03T11:00:00Z"), wait: noWait });
    const $ = (s) => win.document.querySelector(s); await waitFor(() => $("#set-queue-task"));
    return { $, submit: () => $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })) }; };
  const a = await boot();
  a.$("#set-queue-task").value = ""; a.submit(); await waitFor(() => db.data.get("settings/main").taskAuto === false && db.data.get("settings/main").queueTask === "");
  const b = await boot();
  b.$("#set-queue-task").value = ID; b.submit();
  await waitFor(() => db.data.get("settings/main").queueTask === ID);
  await waitFor(() => db.data.get("settings/main").taskAuto === true);
});
test("Prüfer (Sperrliste): Sprung auf den ersten Treffer und Wurzel-Adressen mit q= bleiben gesperrt", async () => {
  const { isProof } = await import("../src/schema.js");
  for (const u of ["https://www.google.com/search?btnI=1&q=en.wikipedia.org/wiki/X", "https://duckduckgo.com/?q=!ducky+en.wikipedia.org/wiki/X", "https://example.com/?q=en.wikipedia.org/wiki/X"].concat([]))
    assert.equal(isProof({ url: u }), false, u);
  for (const u of ["https://learn.microsoft.com/en-us/search/?q=wikipedia.org", "https://docs.vendor.com/search?q=reddit.com"]) assert.equal(isProof({ url: u }), true, u);
});
