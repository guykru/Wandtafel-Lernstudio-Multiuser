// Zwölfte Prüfung, Prüfer B (22.12.2026, Fable 5.2): Logikbefunde B-1, B-2, B-4, B-5, B-6.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { cleanExtras } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { validateLesson } from "../src/schema.js";
import { weekSummary } from "../src/week.js";
import { coverage } from "../src/goal.js";
import { translateAndSave } from "../src/lesson-translate.js";
import * as i4 from "../src/ideen4.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeAssets, noWait } from "./fakes.js";

const AT = new Date("2026-12-20T09:00:00.000Z");
const ERR = (q, extra = {}) => ({ src: "mc", q, mine: "Falsch", right: "Richtig", step: 0, n: 1, at: "2026-12-15T09:00:00.000Z", ...extra });

// ---------- B-1 ----------
test("B-1: eine neue Fassung entfernt den Vorwissens-Stand und löst Fehler von ihren Schritten; der Rest bleibt", async () => {
  const db = fakeDb(), store = createStore(db);
  await store.saveLesson({ ...sampleLesson(), id: "L1" });
  await store.markSeen("L1", 0);
  const key = "c_0000abcd";
  await store.changeExtras("L1", (x) => i4.setMemo(i4.addError(i4.setPrior(x, { known: [0, 1], cards: [key] }, AT), ERR("Frage?", { step: 2 }), AT), key, "image", "Becken", AT));
  await store.resetProgress("L1");
  const l4 = i4.learn4Of(await store.getExtras("L1"));
  assert.deepEqual([l4.prior?.known ?? [], l4.prior?.qs], [[], undefined], "kein Vorwissens-Stand mehr (nur der Vermerk der Karten, N-3)");
  assert.deepEqual([...i4.knownSteps({ learn4: l4 })], []);
  assert.equal(l4.errors.length, 1, "der Fehler selbst bleibt im Heft");
  assert.equal(l4.errors[0].step, -1, "ohne Schritt: «Zum Schritt N» erscheint nicht");
  assert.equal(l4.memo[key].text, "Becken", "die Merkhilfe hängt an der Karte und bleibt");
  assert.equal(i4.priorWanted({ settings: { priorCheck: true }, learn: true, lesson: { steps: [1, 2, 3, 4] }, seen: 0, l4 }), true, "der Check läuft für die neue Fassung wieder");
});
test("B-1: trägt der Fortschritt schon die Kennung der neuen Fassung, bleibt der Vorwissens-Stand", async () => {
  const db = fakeDb(), store = createStore(db);
  await store.saveLesson({ ...sampleLesson(), id: "L1" });
  db.data.set("progress/L1", { lessonId: "L1", seen: [0], lastVisit: "", ver: "v2" });
  await store.changeExtras("L1", (x) => i4.addError(i4.setPrior(x, { known: [1] }, AT), ERR("Frage?", { step: 2 }), AT));
  await store.resetProgress("L1", { version: "v2" });
  const l4 = i4.learn4Of(await store.getExtras("L1"));
  assert.deepEqual(l4.prior.known, [1]);
  assert.equal(l4.errors[0].step, 2);
});
test("B-1: verschobene Schritte nehmen Vorwissens-Marken, Fragen und Fehler-Schritte mit; ein gelöschter Schritt verliert sie", () => {
  const qs = [1, 2, 3].map((step) => ({ q: `Frage ${step}?`, options: ["a", "b", "c"], correct: 0, step }));
  let x = i4.setPrior({}, { known: [1, 3], qs }, AT);
  x = i4.addError(i4.addError(x, ERR("Bleibt?", { step: 3 }), AT), ERR("Weg?", { step: 1 }), AT);
  const del = (k) => (k === 1 ? null : k > 1 ? k - 1 : k); // Schritt 1 gelöscht
  assert.equal(i4.learn4Moves(x, del), true);
  assert.equal(i4.learn4Moves(x, (k) => k), false, "gleiche Nummern: nichts zu schreiben");
  assert.equal(i4.learn4Moves({}, del), false);
  const l4 = i4.learn4Of(i4.moveLearn4Steps(x, del));
  assert.deepEqual(l4.prior.known, [2]);
  assert.deepEqual(l4.prior.qs.map((q) => q.step), [1, 2]);
  assert.deepEqual(Object.fromEntries(l4.errors.map((e) => [e.q, e.step])), { "Bleibt?": 2, "Weg?": -1 });
  const ins = i4.learn4Of(i4.moveLearn4Steps(x, (k) => (k >= 1 ? k + 2 : k))); // Abzweigung mit zwei Schritten vor Schritt 1
  assert.deepEqual(ins.prior.known, [3, 5]);
  assert.deepEqual(ins.errors.map((e) => e.step).sort(), [3, 5]);
});
test("B-1: Bildschritt löschen in der Lektion rechnet Vorwissens-Marke und Fehler-Schritt um", async () => {
  const db = fakeDb(), base = sampleLesson();
  const shot = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] },
    lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  db.data.set("lessons/l1", { ...base, id: "l1", steps: [shot, ...base.steps.slice(0, 3)] });
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false });
  db.data.set("extras/l1", { lessonId: "l1", learn4: { prior: { at: AT.toISOString(), known: [0, 2] }, errors: [ERR("Frage?", { step: 3 })] } });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, assets: fakeAssets() })[n] ?? null }, document: win.document, now: () => AT, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="edit-spots"]'));
  win.location.hash = "#lektion";
  await waitFor(() => { if ($('[data-act="edit-spots"]')?.hidden) $('[data-act="prev"]')?.click(); return $('[data-act="edit-spots"]')?.hidden === false; });
  $('[data-act="edit-spots"]').click();
  await waitFor(() => $('[data-act="step-delete"]'));
  $('[data-act="step-delete"]').click();
  await waitFor(() => $('[data-act="step-delete-confirm"]'));
  $('[data-act="step-delete-confirm"]').click();
  await waitFor(() => db.data.get("lessons/l1").steps.length === 3);
  await waitFor(() => i4.learn4Of(cleanExtras(db.data.get("extras/l1"))).errors?.[0]?.step === 2);
  assert.deepEqual(i4.learn4Of(cleanExtras(db.data.get("extras/l1"))).prior.known, [1], "Schritt 0 ist weg, Schritt 2 heisst jetzt 1");
});

// ---------- B-2 ----------
const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
test("B-2: eine nur vom Vorwissens-Check eingestufte Karte zählt nicht als wiederholt und nicht als «wackelig»", () => {
  const cards = [C("Was ist ein Host Pool?", "Gruppe"), C("Was ist ein TTL?", "Dauer")], [k0, k1] = cards.map(cardKey);
  const lessons = [{ ...sampleLesson(), id: "L1", cards }];
  const st = (rated) => ({ box: 1, due: "2026-12-21T09:00:00.000Z", rated, misses: 0 });
  const progress = { L1: { cards: { [k0]: st("2026-12-20T09:00:01.000Z"), [k1]: st("2026-12-20T09:00:01.000Z") } } };
  const extras = { L1: i4.setPrior({}, { known: [0], cards: [k0] }, AT) }; // k0 kam vom Check, k1 wurde wirklich abgerufen
  const now = new Date("2026-12-20T12:00:00.000Z"), goal = { title: "P", date: "2027-03-01", topics: [{ title: "T", lessons: ["L1"] }] };
  assert.equal(weekSummary(lessons, progress, [], now, extras).reviewed, 1);
  const t = coverage(goal, lessons, progress, now, extras).topics[0];
  assert.deepEqual([t.shaky, t.open], [0.5, 0.5]);
  // ohne Extras (alte Aufrufer) wie bisher
  assert.equal(weekSummary(lessons, progress, [], now).reviewed, 2);
  assert.equal(coverage(goal, lessons, progress, now).topics[0].shaky, 1);
  // später wirklich abgerufen: zählt
  const later = { L1: { cards: { ...progress.L1.cards, [k0]: { box: 2, due: "2026-12-24T09:00:00.000Z", rated: "2026-12-21T09:00:00.000Z", misses: 0 } } } };
  const now2 = new Date("2026-12-21T12:00:00.000Z");
  assert.equal(weekSummary(lessons, later, [], now2, extras).reviewed, 2);
  assert.equal(coverage(goal, lessons, later, now2, extras).topics[0].shaky, 1);
  // «anders gefragt» (D-6) hängt an derselben Regel
  assert.equal(i4.reviewed(k0, progress.L1.cards[k0], i4.learn4Of(extras.L1)), false);
  assert.equal(i4.reviewed(k0, later.L1.cards[k0], i4.learn4Of(extras.L1)), true);
});

// ---------- B-4 ----------
test("B-4: Sicherung einlesen: eigene Fehlerheft-Einträge fallen nie weg, auch wenn die Datei neuere hat", () => {
  const mk = (p, n, day) => Array.from({ length: n }, (_, i) => ERR(`${p}${i}`, { at: new Date(Date.UTC(2026, 11, day, 0, i)).toISOString() }));
  const m = i4.mergeLearn4({ errors: mk("eigen", 20, 1) }, { errors: mk("datei", 45, 10) });
  assert.equal(m.errors.length, i4.MAX_ERRORS);
  assert.equal(m.errors.filter((e) => e.q.startsWith("eigen")).length, 20);
  assert.deepEqual(m.errors.map((e) => e.at), m.errors.map((e) => e.at).sort().reverse(), "jüngste zuerst");
});

// ---------- B-5 ----------
const textsOf = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
test("B-5: Übersetzen zieht Merkhilfe, Fehlerheft und Vorwissens-Karten zum neuen Kartenschlüssel, zurück ebenso", async () => {
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "de" }).lesson, id: "l1" };
  const de = lesson.cards[0], kDe = cardKey(de);
  let x = i4.setMemo({}, kDe, "image", "Schwimmbecken", AT);
  x = i4.addError(x, { src: "card", q: de.front.text, right: de.back.text, key: kDe }, AT);
  x = i4.setVariants(i4.setPrior(x, { known: [0], cards: [kDe] }, AT), { [kDe]: ["Anders gefragt?"] }, "1.a");
  const state = { local: new Map([["l1", lesson]]), lessons: [lesson], extras: { l1: cleanExtras(x) }, signatures: new Map(), settings: {} };
  const sample = async (p) => ({ text: JSON.stringify({ t: Object.fromEntries(textsOf(p).map((s, i) => [i + 1, `EN:${s}`])) }) });
  const changeExtras = async (id, fn) => { state.extras[id] = cleanExtras(fn(state.extras[id] ?? {})); };
  const ctx = { store: { ready: false }, state, sample, signature: (l) => JSON.stringify(l.steps), pendingFor: () => null, changeExtras, where: () => "#lektion", openLesson: () => {} };
  const en = (await translateAndSave(ctx, "l1", "en")).lesson.cards[0], kEn = cardKey(en);
  assert.notEqual(kEn, kDe);
  let l4 = i4.learn4Of(state.extras.l1);
  assert.equal(i4.memoOf(state.extras.l1, kEn)?.text, "Schwimmbecken");
  assert.equal(i4.memoOf(state.extras.l1, kDe), null);
  assert.deepEqual(l4.errors.map((e) => [e.key, e.q, e.right]), [[kEn, en.front.text, en.back.text]], "Eintrag zeigt die übersetzte Karte");
  assert.deepEqual(l4.prior.cards, [kEn]);
  assert.equal(l4.variants, undefined, "Fassungen in der alten Sprache fallen weg");
  assert.equal(i4.errorsOf(i4.clearCardError(state.extras.l1, kEn)).length, 0, "«Gewusst» an der übersetzten Karte räumt den Eintrag");
  await translateAndSave(ctx, "l1", "de");
  l4 = i4.learn4Of(state.extras.l1);
  assert.equal(l4.memo[kDe]?.text, "Schwimmbecken");
  assert.deepEqual(l4.errors.map((e) => [e.key, e.q]), [[kDe, de.front.text]]);
  assert.deepEqual(l4.prior.cards, [kDe]);
});
test("B-5: mehrere Schlüssel ziehen gleichzeitig um (auch über Kreuz); Fremdes und Unbeteiligtes bleibt", () => {
  const [a, b, c] = ["c_0000000a", "c_0000000b", "c_0000000c"];
  let x = i4.setMemo(i4.setMemo(i4.setMemo({}, a, "link", "A", AT), b, "link", "B", AT), c, "link", "C", AT);
  x = i4.allowOwnVariants(i4.addError(x, ERR("MC?", { step: 1 }), AT), a, true);
  const l4 = i4.learn4Of(i4.moveLearn4Keys(x, [[a, b], [b, a], ["nicht-gültig", c]]));
  assert.deepEqual([l4.memo[a].text, l4.memo[b].text, l4.memo[c].text], ["B", "A", "C"]);
  assert.deepEqual(l4.varOwn, [b]);
  assert.deepEqual(l4.errors.map((e) => [e.src, e.q, e.step]), [["mc", "MC?", 1]]);
});

// ---------- B-6 ----------
test("B-6a: das Trennzeichen gilt nach Mehrheit der ersten Zeilen, nicht wegen einer einzelnen", () => {
  const r = i4.parseCardList("Hauptstadt der Schweiz,Bern\nWas bedeutet a; b?,Folge\nFarbe des Himmels,blau");
  assert.equal(r.sep, ",");
  assert.deepEqual(r.cards.map((c) => c.front), ["Hauptstadt der Schweiz", "Was bedeutet a; b?", "Farbe des Himmels"]);
  // Gleichstand: Reihenfolge wie bisher (Tabulator, Semikolon, Komma)
  assert.equal(i4.detectSeparator("Was ist a, b?;Antwort, lang\nZwei, drei;vier, fünf"), ";");
  assert.equal(i4.detectSeparator("a, b\tc; d\ne, f\tg; h"), "\t");
  assert.equal(i4.detectSeparator("#separator:tab\nFrage;Antwort\nFrage 2;Antwort 2"), ";", "Anki-Kopfzeilen zählen nicht");
  assert.equal(i4.detectSeparator("nur ein Feld"), "\t");
});
test("B-6b: Anführungszeichen gelten nur als CSV-Zitat, wenn danach Trennzeichen oder Zeilenende folgt", () => {
  const one = (t, o) => i4.parseCardList(t, o).rows.map((r) => [r.front, r.back]);
  assert.deepEqual(one('"Guten Tag" auf Englisch?;Good day'), [['"Guten Tag" auf Englisch?', "Good day"]]);
  assert.deepEqual(one('Frage;"Ja" oder "Nein"\nZwei;Drei'), [["Frage", '"Ja" oder "Nein"'], ["Zwei", "Drei"]]);
  assert.deepEqual(one('"offen bis zur nächsten Zeile;Antwort\n"Zwei" x;Drei'), [['"offen bis zur nächsten Zeile', "Antwort"], ['"Zwei" x', "Drei"]]);
  // echte CSV-Zitate wie bisher
  assert.deepEqual(one('"a; b";c'), [["a; b", "c"]]);
  assert.deepEqual(one('"Er sagt ""hallo""";x\n"Zeile 1\nZeile 2";y', { sep: ";" }), [['Er sagt "hallo"', "x"], ["Zeile 1 Zeile 2", "y"]]);
  assert.deepEqual(one('Frage\t"Antwort"\r\nZwei\t"Drei"'), [["Frage", "Antwort"], ["Zwei", "Drei"]]);
  assert.deepEqual(one('Frage;"Antwort"'), [["Frage", "Antwort"]], "Zitat am Ende des Textes");
});
test("B-6: Ausgeben und wieder einlesen ergibt dieselben Karten, auch mit Zitaten am Anfang", () => {
  const cards = [['"Guten Tag" auf Englisch?', "Good day"], ['"Ganz in Zeichen"', '"so"'], ["#Raute", "a; b, c"], ['Er sagt "x"', '"" leer'], ['"a";"b"', '"']];
  const back = i4.parseCardList(i4.cardListText(cards.map(([f, b]) => ({ front: f, back: b }))));
  assert.deepEqual(back.cards.map((c) => [c.front, c.back]), cards);
});
test("B-6: viele unpassende Anführungszeichen kosten keine Zeit (linear)", () => {
  const t = '"a" b;"c" d\n'.repeat(400) + '"' + "x;".repeat(200000);
  const t0 = Date.now();
  i4.parseCardList(t, { sep: ";" });
  i4.parseCardList('"x" '.repeat(250000), { sep: ";" });
  assert.ok(Date.now() - t0 < 1500);
});

// B-2, Aufrufer: die Ansichten reichen die Extras durch, sonst zählt der Vorwissens-Check in der App weiter als Wiederholung.
test("Prüfung 12, B-2: Wochenrückblick und Prüfungsziel geben die Extras an die Zählung", async () => {
  const { readFileSync } = await import("node:fs");
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.match(src("map-view.js"), /weekSummary\(lessons, state\.progress, paths, now\(\), state\.extras\)/);
  assert.equal(src("goal-view.js").match(/coverage\(goal, lessons, state\.progress, t, state\.extras\)/g)?.length, 2);
  assert.doesNotMatch(src("goal-view.js"), /coverage\(goal, lessons, state\.progress, t\)/);
});
