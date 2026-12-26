// Unabhängige Prüfung der neuen Vertrauenslogik (PR 285, 24.12.2026, Fable 5.2), Stufe A: ein Test je Befund.
// Massstab Guy: In einer Lektion darf nichts Falsches stehen; noch nicht Erwiesenes nur klar so bezeichnet.
import test from "node:test";
import assert from "node:assert/strict";
import { claimLevel, stepLevelOf, claimOpts, cleanClaims, MAX_CLAIMS } from "../src/claims.js";
import { independentCount } from "../src/source-trust.js";
import { validateLesson, coverage, stepClaimLevel } from "../src/schema.js";
import { answerCheckOf } from "../src/section-research.js";
import { sourcesPart } from "../src/lesson-links.js";
import { claimsPart } from "../src/claims-view.js";
import { needsCheck } from "../src/crosscheck-run.js";
import { renewRewrites, TRUST_TASK } from "../src/renew-policy.js";
import { createStore } from "../src/store.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";
import { startApp as startAppRaw } from "../src/app.js";
import { makeDom } from "./dom.js";

const D = "2026-12-24", X = { cross: { at: D } };
const REVIEW = { url: "https://journal.example.org/review", kind: "science", grade: "review" };
const STUDY = { url: "https://a.example.org/s", kind: "science", grade: "study", authors: ["Huber, A."] };
const STUDY2 = { url: "https://b.example.net/s", kind: "science", grade: "study", authors: ["Meier, B."] };
const PRE = { url: "https://preprints.example.org/p", kind: "science", grade: "preprint" };
const BLOG = { url: "https://blog.example.com/x", kind: "expert" };
const cite = (s, quote = "Eine wörtliche Stelle.") => ({ url: s.url, quote, ...(s.grade === "review" ? { firm: true } : {}) });
const level = (claim, src, o = {}) => claimLevel({ checked: D, ...claim }, src, { ...X, ...o }).level;
const said = (s, k = 0) => s.lines[k]?.text ?? s.lines[0].text;
const lesson = (over = {}) => { const l = sampleLesson();
  return { ...l, id: "l1", status: "researched", sourceType: "research", asOf: D, trust: 2, crossCheck: { at: D, checked: 9, confirmed: 9, weakened: 4, removed: 1 },
    sources: [{ title: "Übersicht", ...REVIEW, supports: [1, 2] }, { title: "Studie", ...STUDY, supports: [2] }],
    steps: l.steps.map((s, i) => ({ ...s, claims: i < 2 ? [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")], checked: D }] : [] })), ...over }; };

test("A1: Preprint plus Studie oder zwei Einzelstudien sind nie «belegt»", () => {
  assert.notEqual(level({ text: "X, noch nicht erwiesen.", cites: [cite(STUDY), cite(PRE)] }, [STUDY, PRE]), "ok");
  assert.equal(level({ text: "X, noch nicht erwiesen.", cites: [cite(STUDY), cite(PRE)] }, [STUDY, PRE]), "new");
  assert.equal(level({ text: "X ist so.", cites: [cite(STUDY), cite(STUDY2)] }, [STUDY, STUDY2]), "one", "zwei Einzelstudien: Angabe dieser Studien");
  assert.equal(level({ text: "X ist so.", cites: [cite(STUDY), cite(BLOG)] }, [STUDY, BLOG]), "ok", "Studie und unabhängiger Fachblog: Weg (c)");
});

test("A2: Prüfdatum gilt nur mit Gegenprüfung der Lektion, zwischen Stand und Prüfung, nie in der Zukunft", () => {
  const c = { text: "X ist so.", cites: [cite(REVIEW)] };
  assert.equal(claimLevel({ ...c, checked: D }, [REVIEW]).level, "wait", "ohne crossCheck: nicht geglaubt");
  assert.equal(claimLevel({ ...c, checked: D }, [REVIEW], { cross: { at: D, asOf: D, today: D } }).level, "ok");
  assert.equal(claimLevel({ ...c, checked: "2026-12-20" }, [REVIEW], { cross: { at: D, asOf: "2026-12-22", today: D } }).level, "wait", "vor dem Stand der Recherche");
  assert.equal(claimLevel({ ...c, checked: D }, [REVIEW], { cross: { at: "2026-12-23", asOf: "2026-12-20", today: D } }).level, "wait", "nach der Gegenprüfung");
  assert.equal(claimLevel({ ...c, checked: "2026-12-30" }, [REVIEW], { cross: { at: "2026-12-30", today: D } }).level, "wait", "in der Zukunft");
  assert.deepEqual(claimOpts({ crossCheck: { at: D }, asOf: "2026-12-20" }, D).cross, { at: D, asOf: "2026-12-20", today: D });
  assert.equal(claimOpts({}, D).cross, null);
});

test("A2: Zahlen der Gegenprüfung aus den Aussagen gezählt, nicht aus den Angaben des Tasks", () => {
  const l = validateLesson(lesson()).lesson, cov = coverage(l);
  assert.deepEqual({ ...cov.cross }, { at: D, checked: 2, confirmed: 2, weakened: 0, removed: 1, wait: 0 });
  const { h } = mk(), box = sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l });
  assert.match(box.textContent, /2 von 2 Aussagen an der Quelle bestätigt/);
  assert.doesNotMatch(box.textContent, /9 von 9|abgeschwächt/);
});

test("A2: Aufräumen nach der Recherche entfernt Prüfdaten, die die Lektion selbst mitbringt", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => new Date(`${D}T08:00:00Z`) });
  const l = lesson(); l.steps[0].claims[0].weakened = true;
  db.data.set("lessons/l1", l);
  db.data.set("queue/q1", { id: "q1", lessonId: "l1", type: "research", status: "done" });
  await store.tidyTaskLessons(await store.listQueue());
  const after = db.data.get("lessons/l1");
  assert.equal(db.data.get("queue/q1").tidied, true);
  assert.equal(after.crossCheck, null);
  for (const st of after.steps) for (const c of st.claims ?? []) { assert.equal("checked" in c, false); assert.equal("weakened" in c, false); }
  assert.equal(after.steps[0].claims[0].cites[0].quote, "Stelle im Text A", "Aussage und Belegstelle bleiben");
});

test("A3: Ein Schritt nur mit «noch nicht erwiesen» ist nicht grün", () => {
  const nw = { text: "Eine neue Arbeit deutet auf X hin, erwiesen ist das noch nicht.", cites: [cite(PRE)], checked: D };
  assert.equal(stepLevelOf([nw], [PRE], X), "unsure");
  assert.equal(stepLevelOf([{ text: "Y.", cites: [cite(REVIEW)], checked: D }, nw], [REVIEW, PRE], X), "ok", "neben Belegtem bleibt es klar bezeichnet");
});

test("A4: Aussage muss in den gesprochenen Zeilen stehen; der Hinweis zählt nur dort; abgeschnittene Aussagen machen «unsicher»", () => {
  const ok = { text: "Der Benutzer meldet sich an.", cites: [cite(REVIEW)], checked: D };
  const lines = "Der Benutzer meldet sich an. Er landet im Host Pool.";
  assert.equal(stepLevelOf([ok], [REVIEW], { ...X, lines }), "ok");
  assert.equal(stepLevelOf([{ ...ok, text: "Etwas ganz anderes wird behauptet." }], [REVIEW], { ...X, lines }), "unsure", "steht nicht im gesprochenen Text");
  const pre = { text: "X wirkt, noch nicht erwiesen.", cites: [cite(PRE)], checked: D };
  assert.equal(claimLevel(pre, [PRE], { ...X, lines: "X wirkt." }).level, "open", "Hinweis fehlt im gesprochenen Satz");
  assert.equal(claimLevel(pre, [PRE], { ...X, lines: "X wirkt, noch nicht erwiesen." }).level, "new");
  assert.equal(stepLevelOf([ok], [REVIEW], { ...X, lines, more: true }), "unsure", "mehr als 8 Aussagen: abgeschnitten");
  const raw = lesson(); raw.steps[0].claims = Array.from({ length: MAX_CLAIMS + 2 }, () => ({ text: said(raw.steps[0]), cites: [cite(REVIEW, "Stelle im Text A")], checked: D }));
  const v = validateLesson(raw).lesson;
  assert.equal(v.steps[0].claims.length, MAX_CLAIMS); assert.equal(v.steps[0].claimsMore, true);
  assert.equal(validateLesson(v).lesson.steps[0].claimsMore, true, "bleibt beim nächsten Einlesen");
  assert.equal(stepClaimLevel(v, 0), "unsure"); assert.equal(stepClaimLevel(v, 1), "ok");
  assert.equal(cleanClaims(raw.steps[0].claims, new Set([REVIEW.url]), 3).length, 3);
});

test("A5: admin.ch zählt bei alten Lektionen wie bisher als ein Herausgeber; Portal plus Amt nie doppelt; umstritten: Ämter als eines", () => {
  const bag = { url: "https://www.bag.admin.ch/a", kind: "vendor" }, bfs = { url: "https://www.bfs.admin.ch/b", kind: "vendor" }, portal = { url: "https://www.admin.ch/c", kind: "vendor" };
  assert.equal(independentCount([bag, bfs]), 1);
  assert.equal(independentCount([bag, bfs], { offices: true }), 2);
  assert.equal(independentCount([portal, bag], { offices: true }), 1);
  const c = { text: "Die Ämter nennen X.", cites: [cite(bag), cite(bfs)] };
  assert.equal(level(c, [bag, bfs]), "ok");
  assert.equal(level(c, [bag, bfs], { contested: true }), "one");
});

test("A6: Unterlektion und Quellenliste rechnen nach neuer Regel; wartende Schritte eigens aufgeführt", () => {
  const sub = (claims) => ({ ...lesson({ answerCheck: { verdict: "confirmed", note: "Stimmt." } }), steps: lesson().steps.map((s, i) => ({ ...s, claims: i === 0 ? claims(s) : [] })) });
  assert.equal(answerCheckOf(sub((s) => [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")], checked: D }])).verdict, "confirmed");
  const waiting = answerCheckOf(sub((s) => [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")] }]));
  assert.equal(waiting.verdict, "partly"); assert.equal(waiting.single, true);
  const l = validateLesson(lesson({ steps: lesson().steps.map((s, i) => ({ ...s, claims: i < 2 ? [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")], ...(i ? {} : { checked: D }) }] : [] })) })).lesson;
  const { h } = mk(), box = sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l });
  assert.match(box.textContent, /Nicht geprüft: Schritt 2/);
  assert.doesNotMatch(box.textContent, /nur einer Quelle: Schritt 2/);
});

test("A7: Belegstelle braucht einen Satz, nicht ein Zeichen", () => {
  assert.equal(level({ text: "X.", cites: [cite(REVIEW, "a")] }, [REVIEW]), "open");
  assert.equal(claimLevel({ text: "X.", cites: [cite(REVIEW, "kurz")] }, [REVIEW], X).why, "noquote");
});

test("A7: englische Texte greifen trotz Leerzeichen am Rand; Stufen für Vorleseprogramme; «belegt» heisst einheitlich “supported”", () => {
  const en = (t) => lookup(new Map(EN), EN_PATTERNS, t);
  assert.equal(en("· nicht gegengeprüft"), "· not cross-checked");
  assert.equal(en("· Stand vom 01.11.2026"), "· as of 01/11/2026");
  assert.equal(en("2 von 3 Aussagen an der Quelle bestätigt."), "2 of 3 claims confirmed at the source.");
  assert.equal(en("Aussagen in Schritt 2:"), "Claims in step 2:");
  for (const [de, want] of [["belegt:", "supported:"], ["eine Quelle:", "single source:"], ["noch nicht erwiesen:", "not yet proven:"], ["in Prüfung:", "being checked:"], ["nicht belegt:", "not supported:"]])
    assert.equal(en(de), want, de);
  assert.equal(en("belegt"), "supported"); assert.equal(en("3 von 5 Aussagen belegt"), "3 of 5 claims supported");
  assert.equal(en("In Prüfung: Schritt 2, 3"), "Being checked: step 2, 3");
  assert.equal(en("Noch nicht ganz belegt: Schritt 4"), "Not fully supported yet: step 4");
});

test("A7/B5: «wartet auf Gegenprüfung» nach den Aussagen; «Auf Stand bringen» schreibt erst mit neuem Auftrag neu", () => {
  const l = validateLesson(lesson({ crossCheck: undefined, steps: lesson().steps.map((s, i) => ({ ...s, claims: i ? [] : [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")] }] })) })).lesson;
  assert.equal(needsCheck(l), true);
  assert.equal(needsCheck({ ...l, crossCheck: { at: D } }), true, "massgebend sind die Aussagen ohne Urteil (B5)");
  assert.equal(TRUST_TASK, true, "Stufe 2: neuer Auftrag");
  const old = validateLesson({ ...sampleLesson(), status: "researched", sourceType: "research", sources: [
    { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 2, 3, 4, 5] }, { title: "B", url: "https://www.nist.gov/x", kind: "vendor", supports: [1, 2, 3, 4, 5] }] }).lesson;
  assert.equal(renewRewrites(old, false), false); assert.equal(renewRewrites(old, true), true);
  assert.equal(renewRewrites(old), false, "Schalter «Gegenprüfung» aus (Standard): wie bisher");
});

test("A7: Anzeige der Aussage nutzt Prüfdatum nur, wenn es gilt", () => {
  const { h, doc } = mk(), l = validateLesson(lesson({ crossCheck: undefined })).lesson;
  const part = claimsPart(h, l, { today: D }); doc.body.append(part.el); part.step(0);
  assert.doesNotMatch(part.el.textContent, /gegengeprüft am/);
  assert.match(part.el.textContent, /nicht gegengeprüft/);
});

test("B1: Die Gegenprüfung trägt Prüfdaten ein, ohne den Lernstand zu löschen; eine echte neue Fassung setzt ihn weiterhin zurück", async () => {
  const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
  const db = fakeDb(), l = validateLesson(lesson({ crossCheck: undefined, steps: lesson().steps.map((s, i) => ({ ...s, claims: i < 2 ? [{ text: said(s), cites: [cite(REVIEW, "Stelle im Text A")] }] : [] })) })).lesson;
  db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, voice: "off" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-12-24T07:00:00.000Z" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(`${D}T08:00:00Z`), wait: noWait });
  await tick(60);
  const checked = { ...l, crossCheck: { at: D, checked: 2, confirmed: 2 }, steps: l.steps.map((s) => (s.claims ? { ...s, claims: s.claims.map((c) => ({ ...c, checked: D })) } : s)) };
  await db.doc("lessons/l1").set(checked); await tick(100);
  assert.deepEqual(db.data.get("progress/l1").seen.slice(0, 3), [0, 1, 2], "Gegenprüfung ist keine neue Fassung");
  await db.doc("lessons/l1").set({ ...checked, steps: [...checked.steps].reverse() }); await tick(100);
  await waitFor(() => (db.data.get("progress/l1")?.seen ?? []).length === 0);
});

test("Stufe 2: Abschnitt «Gegenprüfung» in den Einstellungen sichtbar, sobald der Task den neuen Auftrag hat", async () => {
  const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
  const db = fakeDb(); db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(`${D}T08:00:00Z`), wait: noWait });
  await waitFor(() => win.document.querySelector("#set-task"));
  await tick(30);
  assert.equal(TRUST_TASK, true);
  await waitFor(() => win.document.querySelector("#set-cross"));
});

function mk() { const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null && v !== false) n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  return { doc, h }; }
