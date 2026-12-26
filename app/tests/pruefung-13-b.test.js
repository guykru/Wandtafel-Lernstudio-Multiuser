// Dreizehnte Prüfung (25.12.2026), Teil B: Logik, Daten, Tempo.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as raw } from "../src/app.js";
import { validateLesson, coverage, blockedSource } from "../src/schema.js";
import { createStore } from "../src/store.js";
import { crossItems, claimsPrint, cleanResult } from "../src/crosscheck-apply.js";
import { createCrossCheck, needsCheck, unjudged } from "../src/crosscheck-run.js";
import { crossBox } from "../src/crosscheck-settings.js";
import { checkMark, researchedText, claimCount } from "../src/cross-live.js";
import { claimsPart, claimsFor } from "../src/claims-view.js";
import { nextOffers } from "../src/pico-more.js";
import { layoutMap } from "../src/map.js";
import { setOwnLists, withoutOwnBlock } from "../src/source-trust.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait, fakeAssets } from "./fakes.js";
import { sampleLesson, waitFor, startStepwise } from "./helpers.js";

const NOW = new Date("2026-12-24T10:30:00Z"), D = "2026-12-24", tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [2] };
const CLAIM = { text: "Der Benutzer meldet sich an.", cites: [{ url: SRC.url, quote: "Der Benutzer meldet sich am Portal an.", firm: true }] };
const lesson = () => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC], steps: [
    { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] },
    { ...l.steps[0], claims: [CLAIM] }, l.steps[1]] }).lesson; };
test("B-1: eigene Änderung aus einem Fenster mit altem Stand löscht das Urteil der Gegenprüfung nicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lesson()); db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(raw, { claude: { use: async (n) => ({ db, sample: fakeSample([]), assets: fakeAssets() })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $(".frame h2")); await tick(30);
  // Anderes Gerät: die Gegenprüfung trägt ihr Urteil ein (wie store.applyCrossNow: update von steps, sources, crossCheck)
  const now = structuredClone(db.data.get("lessons/l1"));
  now.steps[1].claims[0].checked = D; now.steps[1].claims[0].cites[0].quote = "Eigene Stelle der Gegenprüfung: Anmeldung am Portal.";
  now.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  db.data.set("lessons/l1", now); // ohne Snapshot: der Abgleich ist hier noch nicht angekommen
  // Dieses Fenster: Markierung im Bildschritt ändern und speichern
  for (let i = 0; i < 3 && $('[data-act="edit-spots"]')?.hidden !== false; i++) { $('[data-act="prev"]').click(); await tick(); }
  assert.equal($('[data-act="edit-spots"]').hidden, false, "Bildschritt steht da");
  $('[data-act="edit-spots"]').click(); await tick();
  const label = $("input.spot-label"); label.value = "Erstellen"; label.dispatchEvent(new win.Event("input", { bubbles: true }));
  $('[data-act="spots-save"]').click();
  await waitFor(() => db.data.get("lessons/l1").steps[0].image.spots[0].label === "Erstellen");
  const after = db.data.get("lessons/l1");
  assert.equal(after.steps[0].image.spots[0].label, "Erstellen", "die Änderung ist gespeichert");
  assert.equal(after.steps[1].claims[0].checked, D, "das Urteil der Gegenprüfung ist noch da");
  assert.equal(after.steps[1].claims[0].cites[0].quote, now.steps[1].claims[0].cites[0].quote); assert.deepEqual(after.crossCheck, now.crossCheck);
});

const h = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); }
  for (const c of kids.flat()) if (c) el.append(c); return el; };
const many = (n, extra = []) => { const l = lesson();
  return { ...l, steps: [{ ...l.steps[1], claims: [...Array.from({ length: n }, (_, i) => ({ ...CLAIM, text: `Der Benutzer meldet sich an, Teil ${i + 1}.` })), ...extra] }] }; };
const judge = (l, n = Infinity) => ({ ...l, crossCheck: { at: D, checked: 8, confirmed: 8, weakened: 0, removed: 0 },
  steps: l.steps.map((s) => ({ ...s, claims: s.claims.map((c, i) => (c && i < n ? { ...c, checked: D } : c)) })) });

test("B-1: beim Löschen eines Schritts wandern die Urteile mit; geänderte Aussagen bekommen kein fremdes Urteil", async () => {
  const db = fakeDb(), store = createStore(db, { now: () => NOW }), l = lesson(); db.data.set("lessons/l1", l);
  const done = structuredClone(l); done.steps[1].claims[0].checked = D; done.crossCheck = { at: D, checked: 1, confirmed: 1, weakened: 0, removed: 0 };
  db.data.set("lessons/l1", done);
  await store.saveEdit({ ...l, steps: l.steps.slice(1) }, { claims: (k) => (k === 0 ? null : k - 1) });
  let got = db.data.get("lessons/l1"); assert.equal(got.steps.length, 2); assert.equal(got.steps[0].claims[0].checked, D);
  db.data.set("lessons/l1", done);
  await store.saveEdit({ ...l, steps: l.steps.map((s, i) => (i === 1 ? { ...s, claims: [{ ...CLAIM, text: "Etwas ganz anderes." }] } : s)) });
  got = db.data.get("lessons/l1"); assert.equal(got.steps[1].claims[0].text, "Etwas ganz anderes."); assert.equal(got.steps[1].claims[0].checked, undefined);
});

test("B-2: Aussagen über der Grenze (neunte, ohne Text) halten die Lektion nicht für immer «in Prüfung»", () => {
  for (const l of [judge(many(9), 8), judge(many(8, [{ ...CLAIM, text: " " }]), 8), judge(many(8), 8),
    judge(many(8, [{ text: "Ohne Quelle.", cites: [] }]), 8), judge(many(8, [null]), 8)]) {
    assert.equal(crossItems(l).length, 0);
    assert.equal(needsCheck(l), false); assert.equal(unjudged(l), false); assert.equal(claimCount(l), 8);
    assert.equal(researchedText(l), "Recherchiert"); assert.equal(checkMark(l), ""); // N-1
  }
  assert.equal(needsCheck(many(9)), true); assert.equal(needsCheck(judge(many(8), 7)), true);
});

test("B-3: Wandtafel mit 300 Lektionen nach neuer Regel zeichnet flüssig", () => {
  const srcs = Array.from({ length: 8 }, (_, i) => ({ title: `Quelle ${i}`, url: `https://www.quelle${i}.example.org/seite/${i}`, kind: i % 2 ? "science" : "vendor", supports: [1, 2, 3] }));
  const base = sampleLesson(), list = Array.from({ length: 300 }, (_, n) => ({ ...base, id: `m${n}`, title: `Lektion ${n}`, status: "researched", sourceType: "research", asOf: D, trust: 2,
    sources: srcs, crossCheck: { at: D, checked: 24, confirmed: 24, weakened: 0, removed: 0 },
    steps: Array.from({ length: 6 }, (_, k) => ({ ...base.steps[0], title: `Schritt ${k}`, claims: Array.from({ length: 4 }, (_, j) => ({ text: `Aussage ${k}-${j} nennt den Benutzer.`, checked: D,
      cites: [0, 1].map((x) => ({ url: srcs[(k + j + x) % 8].url, quote: "Wörtliche Stelle der Quelle, lang genug." })) })) })) }));
  const run = () => { const t = performance.now(); layoutMap(list, [], {}); return performance.now() - t; };
  const best = Math.min(run(), run(), run());
  assert.ok(best < 1000, `${Math.round(best)} ms`); // vorher rund 1600 ms
});

test("B-3: die gemerkten Urteile über Adressen folgen der eigenen Liste «Nie verwenden» sofort", () => {
  const url = "https://www.beispiel-quelle.example/x";
  try {
    assert.equal(blockedSource(url), false);
    setOwnLists({ blockHosts: "beispiel-quelle.example" }, { confirm: true }); assert.equal(blockedSource(url), true);
    assert.equal(withoutOwnBlock(() => blockedSource(url)), false); assert.equal(blockedSource(url), true);
  } finally { setOwnLists({ blockHosts: "" }, { confirm: true }); }
  assert.equal(blockedSource(url), false); assert.equal(blockedSource("https://de.wikipedia.org/wiki/X"), true);
});

test("B-4: unmögliches Datum im Ergebnis zählt als ungültig statt zu werfen", () => {
  for (const at of ["2026-13-01", "2026-02-30", "2026-12-32", "gestern", null]) assert.equal(cleanResult({ at, items: [] }, []), null, String(at));
  assert.ok(cleanResult({ at: "2028-02-29", items: [] }, []));
});

test("B-4: ein unbrauchbares Ergebnis lässt nichts ewig warten: sofort sichtbar ohne Ergebnis", async () => {
  const db = fakeDb(), l = lesson(); db.data.set("lessons/l1", l); db.data.set("settings/crosscheck", { task: "trig_crossAAAA11", on: true });
  const m = new Map([["wandtafel.crossTask", "trig_crossAAAA11"]]), store = createStore(db, { now: () => NOW }); let t = NOW.getTime();
  const cross = createCrossCheck({ mcp: { callTool: async () => ({}) }, store, now: () => (t += 700000), lessons: () => [l],
    win: { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } } });
  for (let i = 0; i < 3; i++) { assert.equal(await cross.retry(), "started"); const e = db.data.get("crosscheck/l1");
    db.data.set("crosscheck/l1", { ...e, status: "done", result: { at: "2026-13-01", print: claimsPrint(l), items: [] } }); await cross.update(false); }
  assert.equal(db.data.get("crosscheck/l1").status, "gave_up"); assert.equal(cross.problems(), 1);
});

test("B-5: «Jetzt prüfen» während der Task arbeitet meldet keinen Fehlschlag", async () => {
  const doc = makeDom().document;
  for (const state of ["running", "started"]) {
    const el = crossBox(h(doc), { taskId: () => "trig_crossAAAA11", trusted: () => true, known: () => "", isOn: () => true, pending: () => 1, load: async () => "trig_crossAAAA11", retry: async () => state });
    const btn = el.querySelector('[data-act="cross-start"]'); btn.click(); await waitFor(() => btn.getAttribute("aria-disabled") !== "true");
    const text = el.querySelector("#set-cross-msg").textContent;
    assert.ok(text); assert.doesNotMatch(text, /nicht geklappt/);
    assert.ok(![null, text].includes(lookup(EN, EN_PATTERNS, text)), "englische Fassung");
  }
});

test("B-6: über Mitternacht offen: ein Ergebnis von heute gilt sofort", () => {
  const doc = makeDom().document; let today = "2026-12-23";
  const part = claimsPart(h(doc), validateLesson(judge(many(1))).lesson, { today: () => today });
  part.step(0); assert.match(part.el.querySelector(".claim").dataset.level, /wait/);
  today = D; part.step(0); assert.notEqual(part.el.querySelector(".claim").dataset.level, "wait");
});

test("B-6: auch in der Lektionsansicht (claimsFor) mit laufender Uhr", () => {
  const doc = makeDom().document, l = validateLesson({ ...judge(many(1)), asOf: "2026-12-23" }).lesson; let t = new Date("2026-12-23T23:55:00Z");
  const part = claimsFor(h(doc), { id: "l1" }, l, { stepLabel: (_, i) => String(i + 1), originalIndex: (_, i) => i, now: () => t });
  part.show(0); assert.equal(part.el.querySelector(".claim").dataset.level, "wait");
  t = new Date("2026-12-24T00:10:00Z"); part.show(0); assert.notEqual(part.el.querySelector(".claim").dataset.level, "wait");
});

test("B-7: eine fertig gesehene Kinder-Lektion bietet Pico nicht zum Fertigschauen an", () => {
  const s = sampleLesson().steps[0], kid = (steps) => ({ ...sampleLesson(), id: "k1", audience: "kids", next: [], steps });
  const seen = (n) => ({ k1: { lastVisit: "2026-12-24T09:00:00Z", seen: Array.from({ length: n }, (_, i) => i) } });
  assert.deepEqual(nextOffers([kid(Array(20).fill(s))], seen(16)), []);
  assert.deepEqual(nextOffers([kid([s, null, s])], seen(2)), []);
  assert.deepEqual(nextOffers([kid([])], seen(0)), []);
  assert.equal(nextOffers([kid([s, s, s])], seen(2))[0].id, "k1");
});

test("B-8: zwei Fenster melden gleichzeitig: beide Meldungen bleiben, im Protokoll und an der Aussage", async () => {
  const db = fakeDb(), l = many(2); db.data.set("lessons/l1", l);
  const [a, b] = [0, 1].map((k) => createStore(db, { now: () => new Date(NOW.getTime() + k * 1000) })), texts = l.steps[0].claims.map((c) => c.text);
  assert.deepEqual(await Promise.all([a.reportClaim("l1", { step: 0, text: texts[0], kind: "number" }), b.reportClaim("l1", { step: 0, text: texts[1], kind: "other" })]), ["sent", "sent"]);
  assert.equal(db.data.get("settings/reports").items.length, 2);
  assert.equal(db.data.get("lessons/l1").steps[0].claims.filter((c) => c.reported).length, 2);
});

test("B-8: zwei Fenster ändern gleichzeitig Aussagen derselben Lektion: beide Änderungen bleiben (Sperre auf der Lektion)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", many(2));
  const mark = (k) => (raw) => raw.steps.map((st) => ({ ...st, claims: st.claims.map((c, i) => (i === k ? { ...c, recheck: true } : c)) }));
  const [a, b] = [0, 1].map(() => createStore(db, { now: () => NOW }));
  assert.deepEqual(await Promise.all([a.editClaims("l1", mark(0)), b.editClaims("l1", mark(1))]), [true, true]);
  assert.deepEqual(db.data.get("lessons/l1").steps[0].claims.map((c) => c.recheck), [true, true]);
});

test("N-5: ein unbrauchbarer Wert als Task-ID schaltet die Gegenprüfung nicht aus", async () => {
  const db = fakeDb(), store = createStore(db); db.data.set("settings/crosscheck", { task: { toString: 1 }, on: true });
  assert.deepEqual(await store.getCross(), { task: "", on: true });
});

test("B-9: eine Abfrage-Runde liest den Schalter und die Task-ID höchstens zweimal", async () => {
  const db = fakeDb(), l = lesson(); db.data.set("lessons/l1", l); db.data.set("settings/crosscheck", { task: "trig_crossAAAA11", on: true });
  let reads = 0; const doc = db.doc.bind(db);
  db.doc = (p) => { const r = doc(p); return p === "settings/crosscheck" ? { ...r, get: () => { reads++; return r.get(); } } : r; };
  const store = createStore(db, { now: () => NOW }), cross = createCrossCheck({ mcp: { callTool: async () => ({}) }, store, now: () => NOW.getTime(), lessons: () => [l], win: {} });
  await store.markCrossCheck("l1"); db.data.get("crosscheck/l1").status = "working"; db.data.get("crosscheck/l1").startedAt = NOW.toISOString();
  reads = 0; assert.equal(await cross.update(false), "running"); assert.ok(reads <= 2, `${reads} Lesezugriffe`);
});

test("Tempo: coverage rechnet dasselbe wie vorher (Stufen je Schritt und Summe)", () => {
  const c = coverage(judge(many(3), 2)); assert.equal(c.claims.wait, 1); assert.equal(c.claims.ok + c.claims.one, 2); assert.equal(c.levels.length, 1); assert.equal(c.levels[0].wait, true);
});
