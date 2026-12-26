// Unabhängige Prüfung PR 285, Stufe 2 (B2–B9): Gegenprüfung blind, ohne Schreibrecht auf Lektionen, sichtbar, mit neuen Versuchen.
import test from "node:test";
import assert from "node:assert/strict";
import { claimLevel, stepLevelOf, cleanClaims } from "../src/claims.js";
import { crossItems, claimsPrint, applyResult, cleanResult } from "../src/crosscheck-apply.js";
import { createCrossCheck, crossState, needsCheck } from "../src/crosscheck-run.js";
import { createStore } from "../src/store.js";
import { validateLesson, stepClaimLevel } from "../src/schema.js";
import { independentCount } from "../src/source-trust.js";
import { claimsPart } from "../src/claims-view.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";

const D = "2026-12-24", X = { cross: { at: D } };
const REVIEW = { url: "https://journal.example.org/review", kind: "science", grade: "review" };
const STUDY = { url: "https://a.example.org/s", kind: "science", grade: "study" };
const said = (s, k = 0) => s.lines[k]?.text ?? s.lines[0].text;
const raw = (over = {}) => { const l = sampleLesson();
  return { ...l, id: "l1", status: "researched", sourceType: "research", asOf: "2026-12-23", trust: 2,
    sources: [{ title: "Übersicht", ...REVIEW, supports: [1, 2] }, { title: "Studie", ...STUDY, supports: [2] }],
    steps: l.steps.map((s, i) => ({ ...s, claims: i === 0 ? [{ text: said(s), cites: [{ url: REVIEW.url, quote: "Stelle der Recherche A", firm: true }] }]
      : i === 1 ? [{ text: said(s), cites: [{ url: STUDY.url, quote: "Stelle der Recherche B" }] }] : [] })), ...over }; };
const entryFor = (l, items) => ({ lessonId: l.id, status: "done", print: claimsPrint(l), items: crossItems(l), result: { at: D, print: claimsPrint(l), items } });
const ok = (step, url, extra = {}) => ({ step, k: 0, verdict: "confirmed", cites: [{ url, quote: "Eigene Stelle von der Seite.", firm: true }], ...extra });

test("B2: Der Eintrag ist blind: nur Aussagen, Adressen, Einstufung; nie Zeilen, Titel oder Belegstelle der Recherche", () => {
  const items = crossItems(raw());
  assert.deepEqual(items.map((x) => [x.step, x.k]), [[0, 0], [1, 0]]);
  const json = JSON.stringify(items);
  assert.doesNotMatch(json, /Stelle der Recherche|"lines"|"title"/);
  assert.deepEqual(Object.keys(items[0]).sort(), ["cites", "k", "step", "tentative", "text"]);
  assert.deepEqual(items[0].cites, [{ url: REVIEW.url, firm: true, grade: "review" }]);
});

test("B2: Die App trägt das Ergebnis selbst ein: Prüfdatum, eigene Belegstelle, Zahlen gezählt; Text der Lektion unverändert", () => {
  const l = raw(), e = entryFor(l, [ok(0, REVIEW.url), { step: 1, k: 0, verdict: "notfound", cites: [{ url: STUDY.url, quote: "x", firm: false }] }]);
  const r = applyResult(l, e, D);
  assert.equal(r.open, 0);
  assert.equal(r.lesson.steps[0].claims[0].checked, D); assert.equal(r.lesson.steps[0].claims[0].cites[0].quote, "Eigene Stelle von der Seite.");
  assert.equal(r.lesson.steps[1].claims[0].cross, "notfound");
  assert.deepEqual(r.lesson.crossCheck, { at: D, checked: 2, confirmed: 1, weakened: 1, removed: 0 });
  assert.deepEqual(r.lesson.steps.map((s) => s.lines), l.steps.map((s) => s.lines), "gesprochene Zeilen bleiben (B3, B4)");
  const v = validateLesson(r.lesson).lesson;
  assert.equal(claimLevel(v.steps[1].claims[0], v.sources, X).why, "crossFail");
  assert.equal(stepClaimLevel(v, 1), "open"); assert.equal(stepClaimLevel(v, 0), "ok");
});

test("B2/B7: Ergebnis gilt nur zur selben Fassung, im Zeitfenster, für Aussagen aus dem Eintrag", () => {
  const l = raw(), e = entryFor(l, [ok(0, REVIEW.url)]);
  const changed = { ...l, steps: l.steps.map((s, i) => (i === 0 ? { ...s, claims: [{ ...s.claims[0], text: "Etwas anderes." }] } : s)) };
  assert.equal(applyResult(changed, e, D), null, "Aussage geändert: Ergebnis verfällt");
  assert.equal(applyResult({ ...l, asOf: D }, e, D), null, "neuer Stand der Recherche");
  assert.deepEqual(applyResult(l, { ...e, result: { ...e.result, at: "2026-12-30" } }, D), { invalid: true }, "Prüfdatum in der Zukunft");
  assert.deepEqual(applyResult(l, { ...e, result: { ...e.result, at: "2026-12-20" } }, D), { invalid: true }, "vor dem Stand der Recherche");
  assert.deepEqual(cleanResult({ at: D, items: [{ step: 5, k: 0, verdict: "confirmed" }, { step: 0, k: 0, verdict: "erfunden" }] }, e.items).items, []);
});

test("B3: «nicht erreichbar» ist kein Urteil: Aussage bleibt in Prüfung, nichts wird entfernt", () => {
  const l = raw(), r = applyResult(l, entryFor(l, [{ step: 0, k: 0, verdict: "unreachable", cites: [] }, ok(1, STUDY.url)]), D);
  const c = r.lesson.steps[0].claims[0];
  assert.equal(c.cross, "unreachable"); assert.equal("checked" in c, false); assert.equal(r.open, 1);
  assert.equal(c.cites[0].quote, "Stelle der Recherche A");
  const v = validateLesson(r.lesson).lesson;
  assert.deepEqual(claimLevel(v.steps[0].claims[0], v.sources, X), { level: "wait", why: "unreachable" });
  assert.deepEqual(crossItems(r.lesson).map((x) => x.step), [0], "beim nächsten Lauf nur diese Aussage");
});

test("B8: Einstufung nur nach unten: «firm», Art der Quelle, «erste Befunde», Widerspruch", () => {
  const l = raw(), r = applyResult(l, entryFor(l, [
    { step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: "Eigene Stelle von der Seite.", firm: false, grade: "study" }], tentative: true },
    { step: 1, k: 0, verdict: "confirmed", cites: [{ url: STUDY.url, quote: "Eigene Stelle von der Seite.", firm: true, grade: "review" }], contradicted: true }]), D);
  const [a, b] = [r.lesson.steps[0].claims[0], r.lesson.steps[1].claims[0]];
  assert.equal(a.cites[0].firm, undefined, "firm fällt weg"); assert.equal(a.tentative, true);
  assert.equal(r.lesson.sources[0].grade, "study", "Übersicht → Einzelstudie");
  assert.equal(r.lesson.sources[1].grade, "study", "nie hinauf"); assert.equal(b.cites[0].firm, undefined, "nie hinzugefügt"); assert.equal(b.contradicted, true);
  const v = validateLesson(r.lesson).lesson;
  assert.notEqual(stepClaimLevel(v, 0), "ok");
});

const fakeRun = async ({ lessons, task = "trig_crossAAAA11", storage, fail } = {}) => {
  const db = fakeDb(), calls = [];
  await db.doc("settings/crosscheck").set({ task: task || "", on: true });
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  let t = Date.parse("2026-12-24T08:00:00Z");
  // dieselbe Uhr wie die Gegenprüfung: mit der echten Uhr lag das Vormerken ab dem 25.12.2026 nach dem festen Prüfdatum
  const store = createStore(db, { now: () => new Date(t) });
  const m = storage ?? new Map([["wandtafel.crossTask", task]]), win = { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } };
  const cross = createCrossCheck({ mcp: { callTool: async (...a) => { calls.push(a); if (fail) throw fail; return {}; } }, store, win, now: () => t,
    lessons: () => lessons.map((l) => validateLesson(db.data.get(`lessons/${l.id}`) ?? l).lesson).filter((l) => db.data.has(`lessons/${l.id}`)) });
  return { db, store, calls, cross, m, tick: (ms) => { t += ms; } };
};

test("B5: Ergebnis wird eingetragen und der Eintrag entfernt; nicht erreichbar → ohne Ergebnis, sichtbar, bis «Jetzt prüfen»", async () => {
  const s = await fakeRun({ lessons: [raw()] });
  assert.equal(await s.cross.retry(), "started");
  const e = s.db.data.get("crosscheck/l1");
  s.db.data.set("crosscheck/l1", { ...e, status: "done", result: { at: "2026-12-24", print: e.print, items: [ok(0, REVIEW.url), { step: 1, k: 0, verdict: "unreachable", cites: [] }] } });
  s.tick(1000); await s.cross.update(false);
  assert.equal(s.db.data.get("lessons/l1").steps[0].claims[0].checked, "2026-12-24");
  assert.equal(s.db.data.get("crosscheck/l1").status, "gave_up"); assert.equal(s.calls.length, 1, "kein neuer Start von selbst");
  for (let i = 0; i < 2; i++) {
    assert.equal(await s.cross.retry(), "started"); assert.equal(s.db.data.get("crosscheck/l1").items.length, 1, "nur die nicht erreichbare Aussage");
    const x = s.db.data.get("crosscheck/l1");
    s.db.data.set("crosscheck/l1", { ...x, status: "done", result: { at: "2026-12-24", print: x.print, items: [{ step: 1, k: 0, verdict: "unreachable", cites: [] }] } });
    s.tick(1000); await s.cross.update(false);
  }
  assert.equal(s.db.data.get("crosscheck/l1").status, "gave_up"); assert.equal(s.cross.problems(), 1);
  await s.cross.retry();
  assert.equal(s.db.data.get("crosscheck/l1").status, "open", "«Jetzt prüfen» versucht es nochmals");
});

test("B5: gescheiterter Start und Fehler des Tasks: sichtbar, ohne neuen Start von selbst, auch nach dem Neuladen", async () => {
  const s = await fakeRun({ lessons: [raw()], fail: { code: "permission_denied" } });
  assert.equal(await s.cross.retry(), "failed"); assert.equal(s.calls.length, 1); assert.equal(s.cross.problems(), 1);
  const again = createCrossCheck({ mcp: { callTool: async () => { s.calls.push(1); } }, store: s.store, timers: { set: () => 0, clear() {} },
    win: { localStorage: { getItem: (k) => s.m.get(k) ?? null, setItem: (k, v) => s.m.set(k, v) } }, now: () => Date.parse("2026-12-24T08:00:05Z"), lessons: () => [validateLesson(raw()).lesson] });
  assert.equal(await again.update(false), "none"); assert.equal(s.calls.length, 1);
  assert.equal(await again.retry(), "started");
  s.db.data.set("crosscheck/l1", { ...s.db.data.get("crosscheck/l1"), status: "error", error: "x" });
  await again.update(false); assert.equal(s.db.data.get("crosscheck/l1").status, "gave_up"); assert.equal(s.calls.length, 2);
});

test("B5/B9: ohne Task sichtbar «nicht eingerichtet»; Eintrag ohne Lektion verschwindet; geänderte Lektion wartet neu", async () => {
  const s = await fakeRun({ lessons: [raw()], task: "" });
  assert.equal(await s.cross.retry(), "no_task"); await s.cross.update(false); assert.equal(crossState(), "off");
  const { h, doc } = mk(), part = claimsPart(h, validateLesson(raw({ crossCheck: undefined })).lesson, { today: D });
  doc.body.append(part.el); part.step(0);
  assert.match(part.el.textContent, /Gegenprüfung nicht eingerichtet/);
  s.db.data.set("crosscheck/weg", { lessonId: "weg", status: "open" });
  await s.cross.update(false); assert.equal(s.db.data.has("crosscheck/weg"), false);
  const t = await fakeRun({ lessons: [raw()] }); await t.cross.retry();
  const e = t.db.data.get("crosscheck/l1"), l = t.db.data.get("lessons/l1");
  t.db.data.set("lessons/l1", { ...l, asOf: D, steps: l.steps.map((st, i) => (i === 0 ? { ...st, claims: [{ ...st.claims[0], text: said(st, 1) }] } : st)) });
  t.db.data.set("crosscheck/l1", { ...e, status: "done", result: { at: D, print: e.print, items: [ok(0, REVIEW.url)] } });
  t.tick(1000); await t.cross.update(false);
  assert.equal(t.db.data.get("lessons/l1").steps[0].claims[0].checked, undefined, "nichts auf eine andere Fassung übertragen");
  assert.equal(t.db.data.has("crosscheck/l1"), false); await t.cross.retry();
  assert.equal(t.db.data.get("crosscheck/l1").print, claimsPrint(t.db.data.get("lessons/l1")), "neu vorgemerkt");
  assert.equal(needsCheck(validateLesson(t.db.data.get("lessons/l1")).lesson), true);
});

test("B9: Hinweis «noch nicht erwiesen» ohne Fehltreffer", () => {
  const pre = { url: "https://preprints.example.org/p", kind: "science", grade: "preprint" };
  const lv = (text) => claimLevel({ text, cites: [{ url: pre.url, quote: "Eine wörtliche Stelle." }], checked: D }, [pre], X).level;
  assert.equal(lv("Es ist nicht belegt, dass A schadet; B wirkt sicher."), "open");
  assert.equal(lv("Das ist nicht mehr vorläufig."), "open");
  assert.equal(lv("Eine erste Studie von 1950 bewies X."), "open");
  assert.equal(lv("This suggests X."), "open");
  assert.equal(lv("Eine erste Studie deutet auf X hin."), "new");
  assert.equal(lv("Early findings: X, not yet proven."), "new");
  assert.equal(lv("Die Daten sind vorläufig."), "new");
});

test("B9: Autoren gleich geschrieben erkannt; Steuer- und Tag-Zeichen fallen weg; «umstritten» sichtbar; Übersetzung vergleicht nicht mit den Zeilen", () => {
  const s = (a, u) => ({ url: u, kind: "science", authors: [a] });
  assert.equal(independentCount([s("Meier A", "https://a.org/1"), s("Meier, A.", "https://b.org/2")]), 1);
  assert.equal(independentCount([s("Müller, K.", "https://a.org/1"), s("Mueller, K.", "https://b.org/2")]), 1);
  assert.equal(independentCount([s("Müller, K.", "https://a.org/1"), s("Meier, K.", "https://b.org/2")]), 2);
  const c = cleanClaims([{ text: "A\u061cB\u180eC\u{E0041}D", cites: [] }], new Set())[0];
  assert.equal(c.text, "A B C D");
  const { h, doc } = mk(), l = validateLesson(raw({ contested: true })).lesson, part = claimsPart(h, l, { today: D });
  doc.body.append(part.el); part.step(0); assert.match(part.el.textContent, /Thema umstritten/);
  const en = (t) => lookup(new Map(EN), EN_PATTERNS, t);
  assert.equal(en("· Thema umstritten"), "· contested topic");
  assert.equal(en("2 von 3 Aussagen an der Quelle bestätigt. 1 Aussage nicht bestätigt (bei der Aussage vermerkt). 1 Aussage noch in Prüfung."),
    "2 of 3 claims confirmed at the source. 1 claim(s) not confirmed (noted at the claim). 1 claim(s) still being checked.");
  const said0 = { text: "Völlig andere Worte hier.", cites: [{ url: REVIEW.url, quote: "Eine wörtliche Stelle.", firm: true }], checked: D };
  assert.equal(stepLevelOf([said0], [REVIEW], { ...X, lines: "The user signs in." }), "unsure");
  const tr = validateLesson({ ...raw({ crossCheck: { at: D } }), language: "en", claimsLang: "de", original: { language: "de", texts: [] } }).lesson;
  assert.equal(tr.claimsLang, "de"); tr.steps[0].claims = [said0];
  assert.equal(stepClaimLevel(tr, 0), "unsure", "übersetzt: kein Vergleich mit den Zeilen, dafür höchstens unsicher (PR 287, W6)");
  assert.equal(stepClaimLevel({ ...tr, language: "de" }, 0), "unsure", "zurück in der Sprache der Recherche: wieder verglichen");
});

test("B9: Aufräumen nach der Recherche entfernt auch das Urteil der Gegenprüfung", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => new Date(`${D}T08:00:00Z`) });
  const l = raw(); l.steps[0].claims[0].cross = "notfound"; db.data.set("lessons/l1", l);
  db.data.set("queue/q1", { id: "q1", lessonId: "l1", type: "research", status: "done" });
  await store.tidyTaskLessons(await store.listQueue());
  assert.equal("cross" in db.data.get("lessons/l1").steps[0].claims[0], false);
});

function mk() { const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null && v !== false) n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  return { doc, h }; }
