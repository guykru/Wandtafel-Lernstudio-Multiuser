// Unabhängige Prüfung PR 287 (Stufe 2): K1–K6, W1–W6, W8. Gegenbeispiele aus /mnt/project-files/pruefungen/pr287/befunde.md als Tests.
import test from "node:test";
import assert from "node:assert/strict";
import { claimLevel, cleanClaims } from "../src/claims.js";
import { crossItems, claimsPrint, applyResult } from "../src/crosscheck-apply.js";
import { createCrossCheck, crossState, needsCheck, unjudged } from "../src/crosscheck-run.js";
import { createStore } from "../src/store.js";
import { validateLesson, stepClaimLevel } from "../src/schema.js";
import { claimsPart } from "../src/claims-view.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";

const D = "2026-12-24", X = { cross: { at: D } };
const REVIEW = { url: "https://journal.example.org/review", kind: "science", grade: "review" };
const S1 = { url: "https://a.example.org/1", kind: "press" }, S2 = { url: "https://b.example.net/2", kind: "expert" };
const said = (s) => s.lines[0].text;
const base = (claims0, sources, over = {}) => { const l = sampleLesson();
  return { ...l, id: "l1", status: "researched", sourceType: "research", asOf: "2026-12-23", trust: 2, sources,
    steps: l.steps.map((s, i) => ({ ...s, claims: i === 0 ? claims0(s) : [] })), ...over }; };
const entry = (l, items, over = {}) => ({ lessonId: l.id, status: "done", createdAt: "2026-12-23T10:00:00Z", print: claimsPrint(l), items: crossItems(l),
  result: { at: D, print: claimsPrint(l), items }, ...over });
const Q = "Eigene Stelle von der Seite.";
const level = (l) => { const v = validateLesson(l).lesson; return claimLevel(v.steps[0].claims[0], v.sources, X); };

test("K1: «bestätigt» zählt je Adresse; ohne eigene Belegstelle kein Urteil, firm fällt weg", () => {
  const one = base((s) => [{ text: said(s), cites: [{ url: REVIEW.url, quote: "Stelle der Recherche A", firm: true }] }], [{ title: "R", ...REVIEW }]);
  for (const cites of [undefined, [], [{ url: REVIEW.url, quote: "", firm: true }]]) {
    const r = applyResult(one, entry(one, [{ step: 0, k: 0, verdict: "confirmed", ...(cites ? { cites } : {}) }]), D);
    const c = r.lesson.steps[0].claims[0];
    assert.equal(c.cross, "unreachable"); assert.equal("checked" in c, false); assert.equal(level(r.lesson).level, "wait");
  }
  const two = base((s) => [{ text: said(s), cites: [{ url: S1.url, quote: "Stelle der Recherche 1" }, { url: S2.url, quote: "Stelle der Recherche 2" }] }],
    [{ title: "1", ...S1 }, { title: "2", ...S2 }]);
  const r = applyResult(two, entry(two, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: S1.url, quote: Q }] }]), D);
  const c = r.lesson.steps[0].claims[0];
  assert.equal(c.checked, D); assert.equal(c.cites[1].quote, "", "S2 nie gelesen: die Stelle der Recherche zählt nicht mehr");
  assert.deepEqual(level(r.lesson), { level: "one", why: "single" }, "nur eine geprüfte Adresse: nie «zwei unabhängige»");
  const firm = applyResult(one, entry(one, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }]), D);
  assert.equal(firm.lesson.steps[0].claims[0].cites[0].firm, undefined, "firm nur, wenn der Task es für diese Adresse bestätigt");
});

test("K2: Der Task bekommt dieselben Adressen, die beim Einlesen zählen", () => {
  const l = base((s) => [{ text: said(s), cites: ["https://x.example.org/1", "https://x.example.org/2", S1.url, S1.url, "https://x.example.org/3", S2.url]
    .map((url) => ({ url, quote: "Stelle der Recherche" })) }], [{ title: "1", ...S1 }, { title: "2", ...S2 }]);
  const kept = cleanClaims(l.steps[0].claims, new Set([S1.url, S2.url]))[0].cites.map((x) => x.url);
  assert.deepEqual(crossItems(l)[0].cites.map((x) => x.url), kept);
  assert.deepEqual(kept, [S1.url, S2.url]);
  const frag = base((s) => [{ text: said(s), cites: [{ url: `${S1.url}#:~:text=Stelle`, quote: "Stelle der Recherche" }] }], [{ title: "1", ...S1, url: `${S1.url}#:~:text=Stelle` }]);
  assert.equal(crossItems(frag)[0].cites[0].url, S1.url, "ohne Text-Fragment (Kl. 5)");
});

test("K3: Einstufung nie hinauf: Einzelstudie oder Preprint wird nie «ohne Art»; Quelle ohne Art lässt sich senken", () => {
  const st = [{ url: "https://a.example.org/s1", kind: "science", grade: "study", title: "a" }, { url: "https://b.example.net/s2", kind: "science", grade: "study", title: "b" }];
  const l = base((s) => [{ text: said(s), cites: st.map((x) => ({ url: x.url, quote: "Stelle der Recherche" })) }], st);
  const r = applyResult(l, entry(l, [{ step: 0, k: 0, verdict: "confirmed", cites: st.map((x) => ({ url: x.url, quote: Q, grade: "" })) }]), D);
  assert.deepEqual(r.lesson.sources.map((x) => x.grade), ["study", "study"]);
  assert.notEqual(level(r.lesson).level, "ok");
  const none = [{ url: "https://a.example.org/s1", kind: "science", title: "a" }, { url: "https://b.example.net/s2", kind: "science", title: "b" }];
  const n = base((s) => [{ text: said(s), cites: none.map((x) => ({ url: x.url, quote: "Stelle der Recherche" })) }], none);
  const rn = applyResult(n, entry(n, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: none[0].url, quote: Q, grade: "preprint" }, { url: none[1].url, quote: Q, grade: "study" }] }]), D);
  assert.deepEqual(rn.lesson.sources.map((x) => x.grade), ["preprint", "study"]);
  assert.notEqual(level(rn.lesson).level, "ok");
});

test("K4: «nicht belegt» setzt kein Prüfdatum: Code ohne das Feld cross zeigt «in Prüfung», nie «belegt»", () => {
  const l = base((s) => [{ text: said(s), cites: [{ url: REVIEW.url, quote: "Stelle der Recherche A", firm: true }] }], [{ title: "R", ...REVIEW }]);
  for (const verdict of ["weak", "notfound"]) {
    const r = applyResult(l, entry(l, [{ step: 0, k: 0, verdict, cites: [{ url: REVIEW.url, quote: Q }] }]), D), c = r.lesson.steps[0].claims[0];
    assert.equal("checked" in c, false); assert.equal(c.crossAt, D); assert.equal(r.open, 0, "gilt als erledigt");
    const { cross: _, crossAt: __, ...old } = c; // was älterer Code von der Aussage kennt
    assert.equal(claimLevel(old, [REVIEW], X).level, "wait");
    assert.equal(level(r.lesson).why, verdict === "weak" ? "tooStrong" : "crossFail");
    assert.equal(needsCheck(validateLesson(r.lesson).lesson), false);
    assert.equal(r.lesson.crossCheck.weakened, 1);
  }
});

const fakeRun = async ({ lessons, task = "trig_crossAAAA11", fail, idle } = {}) => {
  const db = fakeDb(), store = createStore(db, { now: () => new Date(t) }), calls = [];
  await db.doc("settings/crosscheck").set({ task: task || "", on: true });
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  let t = Date.parse("2026-12-24T08:00:00Z");
  const m = new Map([["wandtafel.crossTask", task]]), win = { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } };
  const list = { value: null };
  const cross = createCrossCheck({ mcp: { callTool: async (...a) => { calls.push(a); if (fail) throw fail; idle?.(db); return {}; } }, store, win, now: () => t,
    lessons: () => list.value ?? lessons.map((l) => validateLesson(db.data.get(`lessons/${l.id}`) ?? l).lesson).filter((l) => db.data.has(`lessons/${l.id}`)) });
  return { db, store, calls, cross, list, tick: (ms) => { t += ms; } };
};
const plain = () => base((s) => [{ text: said(s), cites: [{ url: REVIEW.url, quote: "Stelle der Recherche A", firm: true }] }], [{ title: "R", ...REVIEW }]);

test("W1: ungültiges Ergebnis zählt als Versuch und endet nach MAX_TRIES", async () => {
  const s = await fakeRun({ lessons: [plain()] });
  await s.cross.update(false);
  for (const at of ["24.12.2026", "2026-12-24T08:05:00Z", undefined]) {
    const e = s.db.data.get("crosscheck/l1");
    if (!e) break;
    s.db.data.set("crosscheck/l1", { ...e, status: "done", result: { ...(at ? { at } : {}), print: e.print, items: [] } });
    s.tick(11 * 60000); await s.cross.update(false);
  }
  assert.equal(s.db.data.get("crosscheck/l1").status, "gave_up"); assert.equal(s.cross.problems(), 1);
  assert.equal(crossState({ id: "l1" }), "gaveUp");
});

test("W2: neunte Aussage, Fehler ohne Offenes und null in claims laufen nicht endlos; Task ohne Fortschritt wird nach 3 Starts angehalten", async () => {
  const nine = base((s) => Array.from({ length: 9 }, (_, i) => ({ text: `${said(s)} ${i}`, cites: [{ url: REVIEW.url, quote: "Stelle der Recherche A" }] })), [{ title: "R", ...REVIEW }]);
  const items = crossItems(nine);
  assert.equal(items.length, 8);
  const r = applyResult(nine, entry(nine, items.map((x) => ({ step: 0, k: x.k, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }))), D);
  assert.equal(r.open, 0, "die neunte Aussage zählt nicht als offen");
  const withNull = plain(); withNull.steps[0].claims.push(null);
  assert.doesNotThrow(() => applyResult(withNull, entry(withNull, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }]), D));
  const s = await fakeRun({ lessons: [plain()] });
  await s.cross.update(false);
  const l = s.db.data.get("lessons/l1"); l.steps[0].claims[0].checked = D; s.db.data.set("lessons/l1", { ...l, crossCheck: { at: D } });
  s.db.data.set("crosscheck/l1", { ...s.db.data.get("crosscheck/l1"), status: "error" });
  s.tick(11 * 60000); await s.cross.update(false);
  assert.equal(s.db.data.has("crosscheck/l1"), false, "Fehler, aber nichts mehr offen: Eintrag weg");
  const t = await fakeRun({ lessons: [plain()] });
  for (let i = 0; i < 6; i++) { await t.cross.update(false); t.tick(11 * 60000); }
  assert.equal(t.calls.length, 3, "höchstens 3 Starts ohne Fortschritt");
  assert.equal(t.cross.status(), "failed"); assert.equal(crossState(), "failed");
  await t.cross.retry(); assert.equal(t.calls.length, 4, "«Jetzt prüfen» startet trotzdem");
});

test("W2: Eintrag «working» und jünger als 45 Minuten: kein neuer Start", async () => {
  const s = await fakeRun({ lessons: [plain()] });
  await s.cross.update(false); assert.equal(s.calls.length, 1);
  s.db.data.set("crosscheck/l1", { ...s.db.data.get("crosscheck/l1"), status: "working", startedAt: new Date(Date.parse("2026-12-24T08:00:00Z")).toISOString() });
  s.tick(20 * 60000); assert.equal(await s.cross.update(false), "running"); assert.equal(s.calls.length, 1);
  s.tick(30 * 60000); await s.cross.update(false); assert.equal(s.calls.length, 2, "liegen geblieben: neuer Start");
});

test("W3: Datum in UTC wie der Task, mit einem Tag Toleranz; Untergrenze auch ohne Tagesdatum in asOf", async () => {
  const l = plain(), e = entry(l, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }]);
  assert.ok(applyResult(l, e, D).lesson);
  const odd = { ...plain(), asOf: "12/2026" }, eo = entry(odd, [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }]);
  assert.deepEqual(applyResult(odd, { ...eo, result: { ...eo.result, at: "2020-01-01" } }, D), { invalid: true });
  const s = await fakeRun({ lessons: [plain()] }); await s.cross.update(false);
  const x = s.db.data.get("crosscheck/l1");
  s.db.data.set("crosscheck/l1", { ...x, status: "done", result: { at: "2026-12-25", print: x.print, items: [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }] } });
  s.tick(17 * 3600000); await s.cross.update(false); // 2026-12-25T01:00Z
  assert.equal(s.db.data.get("lessons/l1").steps[0].claims[0].checked, "2026-12-25");
});

test("W4: leere Lektionsliste löscht keine Ergebnisse; Änderung kurz vor dem Schreiben wird nicht überschrieben; Ergebnis braucht den Fingerabdruck", async () => {
  const s = await fakeRun({ lessons: [plain()] }); await s.cross.update(false);
  const e = s.db.data.get("crosscheck/l1");
  s.db.data.set("crosscheck/l1", { ...e, status: "done", result: { at: D, print: e.print, items: [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }] } });
  s.list.value = []; s.tick(1000); await s.cross.update(false);
  assert.equal(s.db.data.get("crosscheck/l1").status, "done", "Laden gescheitert: Eintrag bleibt");
  const l = plain(), ok = [{ step: 0, k: 0, verdict: "confirmed", cites: [{ url: REVIEW.url, quote: Q }] }];
  assert.deepEqual(applyResult(l, { ...entry(l, ok), result: { at: D, items: ok } }, D), { invalid: true }, "ohne print");
  const db = fakeDb(), store = createStore(db); db.data.set("lessons/l1", l); db.data.set("crosscheck/l1", entry(l, ok));
  const one = db.doc.bind(db); let reads = 0;
  db.doc = (path) => { const d = one(path); if (path !== "lessons/l1") return d;
    return { ...d, get: async () => { const got = await d.get(); if (++reads === 1) db.data.set("lessons/l1", { ...l, editedAt: "anders" }); return got; } }; };
  const r = await store.applyCrossCheck("l1", D);
  assert.deepEqual(r, { changed: true }); assert.equal(db.data.get("lessons/l1").steps[0].claims[0].checked, undefined);
});

test("W5: ehrlicher Zustand an der Aussage: aufgegeben, Start gescheitert; neu recherchiert nach Aufgeben wird neu vorgemerkt", async () => {
  const s = await fakeRun({ lessons: [plain()], fail: { code: "x" } });
  await s.cross.update(false); assert.equal(crossState(), "failed");
  const { h, doc } = mk(), part = claimsPart(h, validateLesson(plain()).lesson, { today: D }); doc.body.append(part.el); part.step(0);
  assert.match(part.el.textContent, /Gegenprüfung startet nicht/);
  s.db.data.set("crosscheck/l1", { ...s.db.data.get("crosscheck/l1"), status: "gave_up" });
  s.tick(11 * 60000); await s.cross.update(false);
  part.step(0); assert.match(part.el.textContent, /nach 3 Versuchen nicht geprüft/);
  const l = s.db.data.get("lessons/l1"); s.db.data.set("lessons/l1", { ...l, asOf: D });
  s.tick(11 * 60000); await s.cross.update(false);
  assert.equal(s.db.data.get("crosscheck/l1").status, "open"); assert.equal(s.db.data.get("crosscheck/l1").asOf, D);
});

test("W6: Sprache der Aussagen gilt nur mit übersetztem Original und fällt bei einer neuen Recherche weg", async () => {
  const l = { ...plain(), language: "de", claimsLang: "en" };
  assert.equal(validateLesson(l).lesson.claimsLang, undefined);
  const db = fakeDb(), store = createStore(db, { now: () => new Date(`${D}T08:00:00Z`) });
  db.data.set("lessons/l1", { ...l, original: { language: "en", texts: [] } }); db.data.set("queue/q1", { id: "q1", lessonId: "l1", type: "research", status: "done" });
  await store.tidyTaskLessons(await store.listQueue());
  assert.equal(db.data.get("lessons/l1").claimsLang ?? null, null);
  const k = plain(); k.steps[0].claims[0] = { ...k.steps[0].claims[0], cross: "notfound", crossAt: D }; db.data.set("lessons/l2", { ...k, id: "l2" });
  db.data.set("queue/q2", { id: "q2", lessonId: "l2", type: "research", status: "done" });
  await store.tidyTaskLessons(await store.listQueue());
  assert.equal("crossAt" in db.data.get("lessons/l2").steps[0].claims[0], false);
});

test("W6/W2: übersetzte Lektion höchstens «unsicher»", () => {
  const c = { text: "Völlig andere Worte hier.", cites: [{ url: REVIEW.url, quote: "Eine wörtliche Stelle.", firm: true }], checked: D };
  const tr = validateLesson({ ...plain(), crossCheck: { at: D }, language: "en", claimsLang: "de", original: { language: "de", texts: [] } }).lesson;
  tr.steps[0].claims = [c];
  assert.equal(stepClaimLevel(tr, 0), "unsure");
});

test("W8: Standardsätze «noch nicht erwiesen» zählen; Fehltreffer nicht", () => {
  const pre = { url: "https://preprints.example.org/p", kind: "science", grade: "preprint" };
  const lv = (text) => claimLevel({ text, cites: [{ url: pre.url, quote: "Eine wörtliche Stelle." }], checked: D }, [pre], X).level;
  for (const t of ["Es ist noch nicht erwiesen, dass Kaffee vor Demenz schützt.", "Noch nicht belegt, dass X wirkt.", "Eine erste Studie fand einen Zusammenhang.",
    "Das ist unbestätigt.", "This is unconfirmed.", "Die Ergebnisse sind vorläufig.", "Preliminary results show X."]) assert.equal(lv(t), "new", t);
  for (const t of ["Das ist nicht nur erwiesen, sondern Lehrbuchwissen.", "Die vorläufige Festnahme dauerte.", "X is no longer preliminary.",
    "The preliminary injunction holds."]) assert.equal(lv(t), "open", t);
});

function mk() { const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null && v !== false) n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  return { doc, h }; }

test("K6: «Aktualisieren» einer alten Lektion sichert vorher die heutige Fassung; danach lässt sie sich zurückholen", async () => {
  const { startApp } = await import("../src/app.js");
  const { fakeSample, noWait } = await import("./fakes.js");
  const { waitFor } = await import("./helpers.js");
  const { W_NEW, W_NEW_TEXT } = await import("../src/whole-research.js");
  const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
  const l0 = sampleLesson(), old = { ...l0, id: "l1", topic: "Thema", status: "researched", sourceType: "research", asOf: "2026-12-01",
    sources: [{ title: "Amt", url: "https://www.bag.admin.ch/a", kind: "vendor", date: "2026-11-01", supports: [1] }] };
  const db = fakeDb(); db.data.set("lessons/l1", old); db.data.set("settings/main", { autoPlay: false, voice: "off", tocShown: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(`${D}T09:00:00Z`), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="research"]'));
  $('[data-act="research"]').click();
  await waitFor(() => [...db.data.keys()].some((k) => k.startsWith("queue/")));
  assert.deepEqual(db.data.get("former/l1").lesson.steps, old.steps, "heutige Fassung gesichert");
  const job = [...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1];
  assert.equal(job.ifChanged, undefined, "ganz neu geschrieben");
  // Der Task schreibt die Neufassung: «Neu recherchiert» mit «Frühere Fassung zurückholen»
  db.data.delete(`queue/${job.id}`);
  db.data.set("lessons/l1", { ...old, asOf: D, trust: 2, steps: old.steps.map((s, i) => (i === 0 ? { ...s, title: "Neu" } : s)) });
  const w2 = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'), $2 = (q) => w2.document.querySelector(q); // neues Fenster
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: w2.document, now: () => new Date(`${D}T10:00:00Z`), wait: noWait, shrink: async (f) => f });
  await waitFor(() => $2('svg.map [data-id="l1"]'));
  $2('svg.map [data-id="l1"]').dispatchEvent(new w2.MouseEvent("click", { bubbles: true }));
  await tick(30);
  await waitFor(() => $2("#whole-done"));
  assert.match($2("#whole-done").textContent, new RegExp(W_NEW));
  assert.match($2("#whole-done").textContent, new RegExp(W_NEW_TEXT.replace(/\./g, "\\.")));
  assert.ok($2('[data-act="whole-back"]'));
});

test("W7: Karten zu nicht Belegtem pausieren (Lernstand bleibt), unsichere bekommen einen Hinweis; Hinweis am Schritt nur zum Lesen", async () => {
  const { pauseCards, warnedLesson, refutedClaims, DOUBT_TEXT } = await import("../src/refuted.js");
  const { renderSelftest } = await import("../src/selftest.js");
  const l = base((s) => [{ text: "Kaffee senkt das Demenzrisiko um dreissig Prozent.", cites: [{ url: REVIEW.url, quote: "Stelle" }], cross: "notfound", crossAt: D }],
    [{ title: "R", ...REVIEW }]);
  const v = validateLesson(l).lesson;
  assert.equal(refutedClaims(v).length, 1);
  const cards = [{ front: { text: "Um wie viel senkt Kaffee das Demenzrisiko?" }, back: { text: "Um dreissig Prozent." } },
    { front: { text: "Was senkt Kaffee?" }, back: { text: "Das Risiko für Kopfweh." } }, { front: { text: "Was ist ein Router?" }, back: { text: "Ein Gerät." } }];
  const { kept, paused } = pauseCards(cards, v);
  assert.equal(paused.length, 1); assert.equal(kept.length, 2);
  assert.equal(kept[0].doubt, true, "teilweise passend: Hinweis statt raten"); assert.equal(kept[1].doubt, undefined);
  const tr = { ...v, language: "en", claimsLang: "de" };
  assert.ok(pauseCards(cards, tr).kept.every((c) => c.doubt === true), "übersetzt: kein Wortvergleich möglich, alle mit Hinweis");
  const w = warnedLesson(v);
  assert.match(w.steps[0].warn, /trägt ihre Quelle laut Gegenprüfung nicht/);
  assert.deepEqual(w.steps[0].lines, v.steps[0].lines, "nie eine gesprochene Zeile (Guy, 24.12.2026)"); assert.equal(v.steps[0].warn, undefined, "gespeicherte Lektion unverändert");
  assert.match(warnedLesson({ ...v, language: "en" }).steps[0].warn, /does not support/);
  const fine = validateLesson(plain()).lesson; assert.equal(warnedLesson(fine), fine, "ohne nicht Belegtes unverändert");
  const { doc } = mk(), el = doc.createElement("div"); renderSelftest(el, [{ ...cards[1], doubt: true }], { picks: [0] });
  assert.match(el.textContent, new RegExp(DOUBT_TEXT.slice(0, 40)));
});

test("W7: in der App fehlen pausierte Karten beim Wiederholen; die Karteikarten zeigen den Grund", async () => {
  const { startApp } = await import("../src/app.js");
  const { fakeSample, noWait } = await import("./fakes.js");
  const { waitFor } = await import("./helpers.js");
  const l = { ...base((s) => [{ text: "Kaffee senkt das Demenzrisiko um dreissig Prozent.", cites: [{ url: REVIEW.url, quote: "Stelle" }], cross: "notfound", crossAt: D }],
    [{ title: "R", ...REVIEW }]), cards: [{ front: "Um wie viel senkt Kaffee das Demenzrisiko?", back: "Um dreissig Prozent." }, { front: "Was ist ein Router?", back: "Ein Gerät." }] };
  const db = fakeDb(); db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, voice: "off", tocShown: true });
  db.data.set("progress/l1", { cards: { x: { box: 2 } } });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(`${D}T09:00:00Z`), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion");
  win.location.hash = "#karten";
  await waitFor(() => $(".cards-paused"));
  assert.match($(".cards-paused").textContent, /1 Karte ist pausiert/);
  assert.match($(".cards-frame").textContent, /Karte 1 von 1/);
  assert.deepEqual(db.data.get("progress/l1").cards, { x: { box: 2 } }, "Lernstand unverändert");
});

test("W10: eine eingelesene Sicherung bringt kein «bestätigt» mit", async () => {
  const db = fakeDb(), store = createStore(db);
  const l = plain(); l.steps[0].claims[0].checked = D; l.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [l] });
  const got = db.data.get("lessons/l1");
  assert.equal(got.crossCheck, undefined); assert.equal(got.steps[0].claims[0].checked, undefined);
  assert.equal(unjudged(validateLesson(got).lesson), true); assert.equal(got.crossHold, true, "geprüft wird erst nach «Jetzt prüfen» (dreizehnte Prüfung, A-1)");
});

test("Nachprüfung W8: der Hinweis muss im Satzteil der Aussage stehen", () => {
  const pre = { url: "https://preprints.example.org/p", kind: "science", grade: "preprint" };
  const lv = (text, lines) => claimLevel({ text, cites: [{ url: pre.url, quote: "Eine wörtliche Stelle." }], checked: D }, [pre], { ...X, lines }).level;
  assert.equal(lv("X heilt Krebs.", "Y ist nicht sicher belegt; X dagegen heilt Krebs."), "open");
  assert.equal(lv("Heute heilt X sicher.", "Erste Hinweise gab es 1950; heute heilt X sicher."), "open");
  assert.equal(lv("Kaffee schützt vor Demenz.", "Es ist noch nicht erwiesen, dass Kaffee vor Demenz schützt."), "new");
});

test("W7 im Browser: Hinweis auf der Karte hat eigenen Abstand, Satz zu pausierten Karten ohne Bezugsfehler", async () => {
  const fs = await import("node:fs");
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.flashcard \.card-doubt \{[^}]*margin/);
  const { PAUSED_MORE } = await import("../src/refuted.js");
  assert.equal(PAUSED_MORE, "Der Lernstand bleibt. Nach neuer Recherche ist alles wieder da.");
});
