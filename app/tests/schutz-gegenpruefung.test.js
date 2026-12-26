// Drei Schutz-Änderungen aus der dreizehnten Prüfung (Entscheid Guy, 25.12.2026, «Alle drei bauen»):
// A-1 Sicherung wartet auf «Jetzt prüfen», A-4 Kinder sehen keine wörtlichen Stellen fremder Seiten, A-5 einmal bestätigen je Gerät.
import test from "node:test";
import assert from "node:assert/strict";
import { createCrossCheck, needsCheck, heldBack, crossState, CROSS_KEY, CONFIRM_NOTICE } from "../src/crosscheck-run.js";
import { crossBox, heldText, CROSS_TEXTS } from "../src/crosscheck-settings.js";
import { REPORT_TEXTS } from "../src/report-view.js";
import { claimsFor, claimsPart, WHY } from "../src/claims-view.js";
import { researchedText } from "../src/cross-live.js";
import { isTrustOn, setTrustOn } from "../src/renew-policy.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const D = "2026-12-25", NOW = new Date("2026-12-25T10:00:00Z"), ID = "trig_crossAAAA11", QUOTE = "Bis zu 400 mg am Tag gelten als unbedenklich.", OTHER = "Fremder Wortlaut der zweiten Seite.";
const SRC = [{ title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1] },
  { title: "Uni", url: "https://www.uni.example.edu/x", kind: "science", grade: "study", supports: [1] }];
const lesson = (id = "l1", over = {}) => { const l = sampleLesson();
  return validateLesson({ ...l, id, title: id, status: "researched", sourceType: "research", asOf: D, trust: 2, sources: SRC, steps: l.steps.map((s, i) => (i ? s
    : { ...s, claims: [{ text: `Das Amt nennt 400 mg (${id}).`, cites: [{ url: SRC[0].url, quote: QUOTE, firm: true }], differs: [{ url: SRC[1].url, quote: OTHER }] }] })), ...over }).lesson; };
const dump = (...lessons) => ({ app: "wandtafel-lernstudio", version: 2, lessons, edges: [], map: [], progress: [], extras: [], queue: [], queueText: [] });
const mem = (id) => { const m = new Map(id ? [[CROSS_KEY, id]] : []); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const world = (db = fakeDb(), { storage = mem(ID), noStorage = false, mcp } = {}) => {
  const store = createStore(db, { now: () => NOW, later: () => {} }), calls = [], notices = []; let list = null, t = NOW.getTime();
  const read = () => [...db.data].filter(([k]) => k.startsWith("lessons/")).map(([, v]) => ({ ...validateLesson(v).lesson, editedAt: v.editedAt }));
  const cross = createCrossCheck({ mcp: mcp === undefined ? { callTool: async (...a) => { calls.push(a); return {}; } } : mcp, store, win: noStorage ? {} : { localStorage: storage },
    now: () => (t += 60000), lessons: () => (list ??= read()), onChange() {}, notice: (x) => notices.push(x), timers: { set: () => 0, clear() {} } });
  return { db, store, cross, calls, notices, storage, reload: () => { list = null; } };
};
const on = (db, task = ID) => db.data.set("settings/crosscheck", { task, on: true });
const h = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); }
  for (const c of kids.flat()) if (c) el.append(c); return el; };
const dom = () => { const win = makeDom("<!DOCTYPE html><body></body>"); return { doc: win.document, win, h: h(win.document) }; };

test("A-1: eine eingelesene Lektion startet nichts, auch nach dem Neuladen und in einem zweiten Fenster; eigene Lektionen laufen weiter", async () => {
  const a = world(); on(a.db);
  const r = await a.store.importAll(dump(lesson("datei")));
  assert.equal(r.held, 1); assert.equal(a.db.data.get("lessons/datei").crossHold, true);
  assert.equal(await a.cross.update(false), "none"); assert.equal(a.calls.length, 0); assert.equal(a.db.data.has("crosscheck/datei"), false);
  const b = world(a.db); assert.equal(await b.cross.update(false), "none", "neu geladen oder zweites Fenster"); assert.equal(b.calls.length, 0);
  a.db.data.set("lessons/eigen", lesson("eigen")); b.reload();
  assert.equal(await b.cross.check("eigen"), "started"); assert.ok(a.db.data.has("crosscheck/eigen")); assert.equal(a.db.data.has("crosscheck/datei"), false);
  assert.equal(b.cross.pending(), 0); assert.equal(b.cross.held(), 1);
});

test("A-1: der Vermerk hält auch gegen ein Fenster mit altem Stand, einen alten Eintrag und eine Meldung", async () => {
  const { db, store, cross, calls } = world(); on(db); db.data.set("lessons/l1", lesson()); db.data.set("crosscheck/l1", { lessonId: "l1", status: "open", items: [], tries: 0 });
  cross.pending(); // dieses Fenster kennt noch die Fassung von vor dem Einlesen
  await store.importAll(dump(lesson("l1", { title: "aus der Datei" })));
  assert.equal(db.data.has("crosscheck/l1"), false, "der Eintrag der ersetzten Lektion geht mit");
  assert.equal(await cross.update(false), "none"); assert.equal(calls.length, 0); assert.equal(db.data.has("crosscheck/l1"), false);
  for (const status of ["done", "error", "gave_up"]) { db.data.set("crosscheck/l1", { lessonId: "l1", status, items: [], tries: 0, print: "x", result: { at: D, items: [] } });
    await cross.update(false); assert.equal(db.data.has("crosscheck/l1"), false, status); }
  assert.equal(await cross.report("l1", { step: 0, text: "Das Amt nennt 400 mg (l1).", kind: "number", note: "" }), "held");
  assert.equal(calls.length, 0); assert.equal(db.data.has("crosscheck/l1"), false);
  // Eine eigene Änderung aus einem Fenster, das den Vermerk nicht kennt, hebt ihn nicht auf – und eine mit altem Vermerk setzt ihn nicht neu
  const { crossHold: _, ...old } = db.data.get("lessons/l1"); await store.saveEdit(old); assert.equal(db.data.get("lessons/l1").crossHold, true);
  db.data.set("lessons/l1", old); await store.saveEdit({ ...old, crossHold: true }); assert.equal(heldBack(db.data.get("lessons/l1")), false);
});

test("A-1: «Jetzt prüfen» gibt frei und startet; ohne bestätigte ID, ohne Connector oder ausgeschaltet bleibt der Vermerk", async () => {
  const { db, store, cross, calls, reload } = world(); on(db); await store.importAll(dump(lesson("datei"))); await cross.update(false);
  assert.equal(await cross.retry(), "started"); assert.equal(calls.length, 1);
  assert.equal(heldBack(db.data.get("lessons/datei")), false); assert.ok(db.data.has("crosscheck/datei")); assert.equal(cross.held(), 0);
  await store.importAll(dump(lesson("datei"))); reload(); assert.equal(cross.held(), 1, "nochmals eingelesen: wartet wieder");
  for (const o of [{ storage: mem() }, { mcp: null }]) { const w = world(db, o); await w.cross.retry(); assert.equal(heldBack(db.data.get("lessons/datei")), true); }
  db.data.set("settings/crosscheck", { task: ID, on: false }); assert.equal(await cross.retry(), "off"); assert.equal(heldBack(db.data.get("lessons/datei")), true);
  // inzwischen in einem anderen Fenster nochmals eingelesen: freigegeben wird nur, was dieses Fenster kannte
  on(db); db.data.get("lessons/datei").editedAt = "anderes"; await cross.retry(); assert.equal(heldBack(db.data.get("lessons/datei")), true);
});

test("A-1: nur Lektionen nach neuer Regel; der Vermerk übersteht das Bereinigen, alles andere als true zählt nicht", async () => {
  const { store, db } = world(); const r = await store.importAll(dump({ ...sampleLesson(), id: "alt", crossHold: true }));
  assert.equal(r.held, undefined); assert.equal("crossHold" in db.data.get("lessons/alt"), false);
  assert.equal(validateLesson({ ...lesson(), crossHold: true }).lesson.crossHold, true); assert.equal("crossHold" in validateLesson({ ...lesson(), crossHold: "ja" }).lesson, false);
  assert.equal(needsCheck({ ...lesson(), crossHold: true }), false); assert.equal(needsCheck(lesson()), true);
});

test("A-1: Lektion und Einstellungen sagen, dass und warum gewartet wird", async () => {
  const { db, store, cross } = world(); on(db); await store.importAll(dump(lesson("d1"), lesson("d2"))); await cross.update(false);
  const { h, doc } = dom(), l = validateLesson(db.data.get("lessons/d1")).lesson;
  assert.equal(crossState(l), "held"); assert.equal(researchedText(l), "Recherchiert · nicht gegengeprüft");
  const part = claimsPart(h, l, { today: D }); part.step(0);
  assert.match(part.el.textContent, /nicht geprüft · aus einer Sicherung eingelesen, wartet auf «Jetzt prüfen» \(Einstellungen → Gegenprüfung\)/);
  const box = crossBox(h, cross); doc.body.append(box); await waitFor(() => box.querySelector("#set-cross-parts").hidden === false);
  const held = box.querySelector("#set-cross-held"), btn = box.querySelector('[data-act="cross-start"]');
  assert.equal(box.querySelector("#set-cross-count").textContent, "", "kein «0 Lektionen warten» daneben");
  assert.equal(held.hidden, false); assert.match(held.textContent, /2 Lektionen aus einer Sicherung warten auf dein «Jetzt prüfen»\./); assert.match(held.textContent, /Texte und Adressen aus der Datei/);
  assert.equal(btn.getAttribute("aria-describedby"), "set-cross-held");
  btn.focus(); btn.click(); await waitFor(() => /gestartet/.test(box.querySelector("#set-cross-msg").textContent));
  assert.equal(held.hidden, true); assert.equal(doc.activeElement, btn, "der Fokus bleibt");
});

test("A-4: im Modus «Kinder» steht keine wörtliche Stelle, nur Aussage, Stufe und Name der Quelle; Erwachsene sehen sie weiter", () => {
  const { h } = dom(), show = (settings, l) => { const p = claimsFor(h, { draft: null }, l, { stepLabel: (_, i) => String(i + 1), originalIndex: (_, i) => i, now: () => NOW, state: { settings } }); p.show(0); return p.el; };
  const base = lesson(), weak = structuredClone(base); Object.assign(weak.steps[0].claims[0], { cross: "weak", crossAt: D });
  const done = structuredClone(base); done.steps[0].claims[0].checked = D; done.crossCheck = { at: D, checked: 1, confirmed: 1 };
  for (const l of [base, weak, done]) for (const audience of [undefined, "kids"]) {
    const el = show({ kidsOn: true, purpose: "kids", kidsAge: "6-8" }, { ...l, audience });
    assert.doesNotMatch(el.outerHTML.replace("«Jetzt prüfen»", ""), /400 mg am Tag|unbedenklich|Fremder Wortlaut|«/, "auch nicht in title oder aria-label");
    assert.match(el.textContent, /Das Amt nennt 400 mg/); assert.match(el.textContent, /Amt \(www\.bag\.admin\.ch\)/); assert.match(el.textContent, /Uni \(www\.uni\.example\.edu\)/);
    assert.match(el.textContent, /Eine andere Quelle nennt etwas anderes/); assert.ok(el.querySelector(".claim-why").textContent);
    assert.equal(el.querySelector(".claim-src"), null, "keine leere Klappe"); assert.doesNotMatch(el.textContent, /Belegstelle/);
  }
  for (const settings of [{ kidsOn: false, purpose: "work" }, { kidsOn: true, purpose: "work" }]) { const el = show(settings, base);
    assert.match(el.textContent, /unbedenklich/); assert.match(el.textContent, /Fremder Wortlaut/); }
});

test("A-4: ein Wechsel in den Modus «Kinder» gilt beim nächsten Zeichnen", () => {
  const { h } = dom(), state = { settings: { kidsOn: false } };
  const p = claimsFor(h, { draft: null }, lesson(), { stepLabel: () => "1", originalIndex: (_, i) => i, now: () => NOW, state });
  p.show(0); assert.match(p.el.textContent, /unbedenklich/);
  state.settings = { kidsOn: true, purpose: "kids" }; p.show(0); assert.doesNotMatch(p.el.outerHTML, /unbedenklich/);
});

test("A-5: neues Gerät übernimmt Task-ID und Schalter nicht still; nach einmal Bestätigen startet es und fragt nie mehr", async () => {
  const w = world(undefined, { storage: mem() }); on(w.db); w.db.data.set("lessons/l1", lesson());
  assert.equal(await w.cross.update(false), "none"); assert.equal(w.calls.length, 0); assert.equal(w.storage.getItem(CROSS_KEY), null, "nichts still gemerkt");
  assert.equal(isTrustOn(), false); assert.equal(crossState(lesson()), "confirm"); assert.deepEqual(w.notices.at(-1), CONFIRM_NOTICE);
  const q = () => [...w.db.data].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
  await w.store.enqueue({ type: "research", topic: "Vorher" }); assert.equal(q().find((x) => x.topic === "Vorher").trust, undefined);
  assert.equal(await w.cross.retry(), "unconfirmed"); assert.equal(w.calls.length, 0);
  assert.equal(await w.cross.report("l1", { step: 0, text: "Das Amt nennt 400 mg (l1).", kind: "number", note: "" }), "confirm");
  w.cross.confirm(ID); assert.equal(await w.cross.retry(), "started"); assert.equal(isTrustOn(), true); assert.equal(w.notices.at(-1), null, "der Hinweis verschwindet");
  await w.store.enqueue({ type: "research", topic: "Nachher" }); assert.equal(q().find((x) => x.topic === "Nachher").trust, 2);
  const again = world(w.db, { storage: w.storage }); await again.cross.update(false); assert.equal(again.cross.asks(), "", "bestätigt bleibt bestätigt"); assert.equal(again.notices.filter(Boolean).length, 0);
  setTrustOn(false);
});

test("A-5: ein Gerät, das die ID schon gemerkt hat, wird nicht gefragt; eine geänderte ID schon", async () => {
  const w = world(); on(w.db); w.db.data.set("lessons/l1", lesson()); assert.equal(await w.cross.retry(), "started"); assert.equal(w.cross.asks(), "");
  on(w.db, "trig_fremdeIDx99"); assert.equal(await w.cross.retry(), "task_changed"); assert.equal(w.calls.length, 1); assert.equal(w.cross.asks(), "changed");
  setTrustOn(false);
});

test("A-5: ohne Browser-Speicher gilt die Bestätigung für diese Sitzung; ID selbst eintragen oder selbst einschalten zählt als Bestätigung", async () => {
  const w = world(undefined, { noStorage: true }); on(w.db); w.db.data.set("lessons/l1", lesson());
  assert.equal(await w.cross.retry(), "unconfirmed"); w.cross.confirm(ID); assert.equal(await w.cross.retry(), "started");
  const s = world(undefined, { storage: mem() }); s.db.data.set("lessons/l1", lesson()); await s.cross.setOn(true); assert.equal(isTrustOn(), true); assert.equal(s.cross.asks(), "");
  await s.cross.save(ID); assert.equal(await s.cross.retry(), "started");
  const x = world(undefined, { storage: mem() }); on(x.db, ""); await x.cross.update(false); assert.equal(isTrustOn(), false, "Schalter ohne ID: auch nicht still"); assert.equal(x.cross.asks(), "new");
  x.cross.confirm(""); assert.equal(isTrustOn(), true); assert.equal(x.cross.asks(), "");
  setTrustOn(false);
});

test("A-5: Einstellungen zeigen Grund, ID und «Bestätigen»; der Fokus bleibt in der Gruppe", async () => {
  const w = world(undefined, { storage: mem() }); on(w.db); w.db.data.set("lessons/l1", lesson());
  const { h, doc } = dom(), box = crossBox(h, w.cross); doc.body.append(box);
  await waitFor(() => box.querySelector('[data-act="confirm-cross"]')); const note = box.querySelector("#set-cross-confirm");
  assert.match(note.textContent, /auf diesem Gerät noch nicht bestätigt/); assert.match(note.textContent, /neue Recherchen laufen ohne sie/); assert.match(note.textContent, new RegExp(ID));
  assert.doesNotMatch(note.textContent, /wurde geändert|Bisher/);
  box.querySelector('[data-act="cross-start"]').click(); await waitFor(() => /Bestätige/.test(box.querySelector("#set-cross-msg").textContent)); assert.equal(w.calls.length, 0);
  box.querySelector('[data-act="confirm-cross"]').click(); assert.equal(note.hidden, true); assert.equal(doc.activeElement, box.querySelector("#set-cross-task"));
  box.querySelector('[data-act="cross-start"]').click(); await waitFor(() => w.calls.length === 1); setTrustOn(false);
});

test("Neue Texte: Englisch vorhanden, anbieter-neutral, Schweizer Schreibweise", () => {
  const texts = [...CROSS_TEXTS, ...CONFIRM_NOTICE, WHY.held, WHY.confirm, "1 Lektion aus einer Sicherung wartet auf dein «Jetzt prüfen».", "3 Lektionen aus einer Sicherung warten auf dein «Jetzt prüfen».",
    heldText(1), heldText(3), "Quelle:", "Quellen:", "Task-ID:", ...REPORT_TEXTS];
  for (const t of texts) { assert.ok(![null, undefined, t].includes(lookup(EN, EN_PATTERNS, t)), `Englisch fehlt: ${t}`); assert.doesNotMatch(t, /ß|Claude/, t); }
});

// Befunde des unabhängigen Prüfers (Fable 5.2, 25.12.2026)
const claimText = (id) => `Das Amt nennt 400 mg (${id}).`;
const fileReport = (lessonId) => ({ id: "r1", lessonId, title: lessonId, claim: claimText(lessonId), step: 0, kind: "number", urls: [SRC[0].url], state: "open", at: "2026-12-24T08:00:00.000Z" });

test("Prüfer S-1: das Fehlerprotokoll einer Sicherung lässt keine eigene Lektion mitprüfen", async () => {
  const judged = (id) => { const l = lesson(id); for (const s of l.steps) for (const c of s.claims ?? []) c.checked = D; return { ...l, crossCheck: { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 } }; };
  for (const file of [lesson("datei"), lesson("datei", { trust: 1 })]) {
    const w = world(); on(w.db); w.db.data.set("lessons/eigen", judged("eigen")); assert.equal(await w.cross.update(false), "none");
    await w.store.importAll({ ...dump(file), reports: [fileReport("datei")] }); w.reload();
    assert.equal(await w.cross.update(false), "none"); assert.equal(w.calls.length, 0); assert.equal(w.db.data.has("crosscheck/eigen"), false);
  }
  // Selbst gemeldet in der eingelesenen Lektion: die Mitprüfung wartet, bis «Jetzt prüfen» die Lektion freigibt
  const w = world(); on(w.db); w.db.data.set("lessons/eigen", judged("eigen")); await w.store.importAll(dump(lesson("datei"))); w.reload();
  assert.equal(await w.cross.report("datei", { step: 0, text: claimText("datei"), kind: "number", note: "" }), "held"); w.reload();
  await w.cross.update(false); assert.equal(w.calls.length, 0);
  assert.equal(await w.cross.retry(), "started"); w.reload(); await w.cross.update(false); w.reload(); await w.cross.retry(); assert.ok(w.db.data.has("crosscheck/eigen"));
});

test("Prüfer S-2: «Jetzt prüfen» sagt, warum eine eingelesene Lektion noch wartet", async () => {
  const a = world(fakeDb(), { mcp: null }); on(a.db); await a.store.importAll(dump(lesson("datei"))); a.reload(); assert.equal(await a.cross.retry(), "no_mcp");
  const b = world(); on(b.db); await b.store.importAll(dump(lesson("datei"))); b.reload(); b.cross.held(); b.db.data.get("lessons/datei").editedAt = "anderes";
  assert.equal(await b.cross.retry(), "held"); assert.equal(b.calls.length, 0); assert.equal(heldBack(b.db.data.get("lessons/datei")), true);
  b.reload(); assert.equal(await b.cross.retry(), "started");
});

test("Prüfer S-3: der Hinweis folgt dem Wechsel zwischen «Kinder» und den anderen Modi", async () => {
  const kids = { kidsOn: true, purpose: "kids", kidsAge: "6-8" }, state = { settings: kids }, bands = [], db = fakeDb(); on(db); db.data.set("lessons/l1", lesson());
  const cross = createCrossCheck({ mcp: null, store: createStore(db, { now: () => NOW, later: () => {} }), win: { localStorage: mem() }, now: () => 1e12, state,
    lessons: () => [lesson()], onChange() {}, band: (_, t) => bands.push(t ? "Band" : null), timers: { set: () => 0, clear() {} } });
  await cross.update(false); assert.ok(!bands.includes("Band"));
  state.settings = {}; cross.sayNotice(); assert.equal(bands.at(-1), "Band");
  state.settings = kids; cross.sayNotice(); assert.equal(bands.at(-1), null);
  state.settings = {}; cross.sayNotice(); const n = bands.length; cross.sayNotice(); assert.equal(bands.length, n, "nicht doppelt");
});

test("Prüfer S-6: ein Auftrag vor dem ersten Laden folgt der neuen Regel auf dem bestätigten Gerät, auf dem neuen nicht", async () => {
  for (const [storage, want] of [[mem(ID), 2], [mem(), undefined]]) { const w = world(fakeDb(), { storage }); on(w.db);
    await w.store.enqueue({ type: "research", topic: "Koffein" }); assert.equal([...w.db.data].find(([k]) => k.startsWith("queue/"))[1].trust, want); }
});

test("Prüfer S-7: eine neue Recherche hebt den Vermerk auf, auch wenn der Task ihn mitschreibt", async () => {
  const { db, store } = world(); db.data.set("lessons/l1", lesson("l1", { crossHold: true })); db.data.set("queue/l1", { id: "l1", type: "research", topic: "Koffein", status: "done", lessonId: "l1" });
  await store.tidyTaskLessons([{ id: "l1", ...db.data.get("queue/l1") }]); assert.equal(heldBack(db.data.get("lessons/l1")), false);
});

// In der ganzen App
const boot = async (db, id, first = 'svg.map [data-id="l1"]') => { const { startApp } = await import("../src/app.js"), { noWait } = await import("./fakes.js");
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }), calls = []; if (id) win.localStorage.setItem(CROSS_KEY, id);
  await startApp({ claude: { use: async (n) => ({ db, mcp: { callTool: async (...a) => { calls.push(a); return {}; } } })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (q) => win.document.querySelector(q); await waitFor(() => $(first)); return { win, $, calls, db,
    open: async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("details.claims")); } }; };
const main = (over = {}) => ({ autoPlay: false, voice: "off", autoChosen: true, lastBackup: "2026-12-24", ...over });

test("App, A-5: neues Gerät zeigt oben den Hinweis und startet nichts; ein bestätigtes zeigt keinen; im Modus «Kinder» kein Hinweis", async () => {
  const db = fakeDb(); on(db); db.data.set("lessons/l1", lesson()); db.data.set("settings/main", main());
  const a = await boot(db); await waitFor(() => a.$("#cross-band")); assert.match(a.$("#cross-band").textContent, /auf diesem Gerät noch nicht bestätigt/); assert.equal(a.calls.length, 0);
  await a.open(); await waitFor(() => /Gegenprüfung auf diesem Gerät noch nicht bestätigt/.test(a.$("details.claims").textContent));
  const b = await boot(db, ID); await new Promise((r) => setTimeout(r, 30)); assert.equal(b.calls.length, 0, "startet nur mit einem Klick"); assert.equal(b.$("#cross-band"), null);
  const kid = fakeDb(); on(kid); kid.data.set("lessons/l1", { ...lesson(), audience: "kids" }); kid.data.set("settings/main", main({ kidsOn: true, purpose: "kids", kidsAge: "6-8" }));
  const c = await boot(kid, null, "#app"); await new Promise((r) => setTimeout(r, 60)); assert.equal(c.$("#cross-band"), null); assert.equal(c.calls.length, 0);
});

test("App, A-1: «Jetzt prüfen» in einem anderen Fenster führt die offene Lektion nach, ohne «neue Fassung»", async () => {
  const db = fakeDb(); on(db); await createStore(db, { now: () => NOW }).importAll(dump(lesson())); db.data.set("settings/main", main());
  const a = await boot(db, ID); await a.open(); await waitFor(() => /aus einer Sicherung eingelesen/.test(a.$("details.claims").textContent)); assert.equal(a.calls.length, 0);
  const other = createStore(db, { now: () => NOW }); assert.equal(await other.releaseCross("l1", db.data.get("lessons/l1").editedAt), true);
  await waitFor(() => /wartet auf «Jetzt prüfen»Belegstelle/.test(a.$("details.claims").textContent)); assert.doesNotMatch(a.$("#lesson-msg")?.textContent ?? "", /Fassung/);
});
