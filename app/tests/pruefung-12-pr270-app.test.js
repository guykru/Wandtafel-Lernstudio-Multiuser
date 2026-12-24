// Unabhängige Prüfung von PR 270 (16.12.2026, Fable 5.2): Befunde in den Ansichten (Fehlerheft, Einprägehilfe, Vorwissens-Check,
// Wochenblick, Karten einlesen, Stufenvergleich).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { cardKey } from "../src/review.js";
import { memoNode, priorCard, weekBox } from "../src/ideen4-view.js";
import { compareBox } from "../src/tier-compare-view.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const NOW = new Date("2026-12-16T09:00:00");
const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
const CARDS = [C("Was fragt ein Client zuerst?", "Den eigenen DNS-Cache"), C("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt")];
const ERR = (q, extra = {}) => ({ src: "mc", q, mine: "Falsch", right: "Richtig", step: 0, n: 1, at: "2026-12-15T09:00:00.000Z", ...extra });
function seed(db, { settings = {}, cards = {}, extras = null } = {}) {
  db.data.set("lessons/l1", { ...sampleLesson(), cards: CARDS });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-12-10T10:00:00.000Z", cards });
  if (extras) db.data.set("extras/l1", { lessonId: "l1", ...extras });
  db.data.set("settings/main", { voice: "off", purpose: "learn", autoPlay: false, autoChosen: true, listenThrough: false, mode: "normal", ...settings });
}
async function boot(db, sample = fakeSample([]), caps = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, doc: win.document, $, $$, sample };
}
async function openCards(t) {
  t.$('svg.map [data-id="l1"]').dispatchEvent(new t.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => t.win.location.hash === "#lektion");
  t.win.location.hash = "#karten";
  await waitFor(() => t.$('[data-act="review-reveal"]'));
}
const due = (box) => ({ box, due: "2026-12-15T09:00:00.000Z", rated: "2026-12-12T09:00:00.000Z" });
// Schreiben in einen Pfad scheitert, solange der Schalter an ist
function breakable(db, prefix) {
  const doc = db.doc.bind(db), sw = { on: false };
  db.doc = (p) => { const d = doc(p); if (sw.on && p.startsWith(prefix)) d.set = d.update = d.delete = async () => { throw { code: "unavailable", message: "x" }; }; return d; };
  return sw;
}
const mkH = (doc) => (tag, props = {}, ...kids) => { const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids.flat()) if (c) n.append(c); return n; };

test("D-7/B-5: «Nochmals versuchen» meldet den Eintrag nicht als weg, wenn das Speichern scheitert", async () => {
  const db = fakeDb(); seed(db, { extras: { learn4: { errors: [ERR("Frage eins?")] } } });
  const sw = breakable(db, "extras/");
  const t = await boot(db);
  await waitFor(() => t.$("#errors-all") && !t.$("#errors-all").hidden);
  t.$('#errors-all [data-act="error-again"]').click();
  sw.on = true;
  t.$$("#errors-all .confuse-pair button").find((b) => b.textContent === "Richtig").click();
  await waitFor(() => t.$('#errors-all [data-act="error-next"]'));
  assert.match(t.$("#errors-all .msg").textContent, /nicht speichern, der Eintrag bleibt/);
  assert.equal(db.data.get("extras/l1").learn4.errors.length, 1);
  assert.equal(t.$("#errors-all").getAttribute("aria-labelledby"), "errors-all-head");
});
test("B-13/B-14: beim Versuch bleibt die Überschrift (aria-labelledby), ein Doppelklick zählt einmal und der Fokus bleibt im Kasten", async () => {
  const db = fakeDb(); seed(db, { extras: { learn4: { errors: [ERR("Frage eins?")] } } });
  const t = await boot(db);
  await waitFor(() => t.$("#errors-all") && !t.$("#errors-all").hidden);
  t.$('#errors-all [data-act="error-again"]').click();
  assert.ok(t.$("#errors-all-head"), "Überschrift steht auch beim Versuch");
  const wrong = t.$$("#errors-all .confuse-pair button").find((b) => b.textContent === "Falsch");
  wrong.click(); wrong.click();
  await waitFor(() => t.$('#errors-all [data-act="error-next"]'));
  assert.equal(wrong.disabled, false); assert.equal(wrong.getAttribute("aria-disabled"), "true");
  assert.equal(t.$$('#errors-all [data-act="error-next"]').length, 1);
  assert.equal(t.doc.activeElement, t.$('#errors-all [data-act="error-next"]'));
});
test("B-4: nach dem letzten Eintrag geht der Fokus nicht verloren; im Reiter «Üben» steht der Leertext", async () => {
  const db = fakeDb(); seed(db, { extras: { learn4: { errors: [ERR("Frage eins?")] } } });
  const t = await boot(db);
  await waitFor(() => t.$("#errors-all") && !t.$("#errors-all").hidden);
  t.$('#errors-all [data-act="error-again"]').click();
  t.$$("#errors-all .confuse-pair button").find((b) => b.textContent === "Richtig").click();
  await waitFor(() => t.$('#errors-all [data-act="error-next"]'));
  t.$('#errors-all [data-act="error-next"]').click();
  await waitFor(() => t.$("#errors-all").hidden);
  assert.notEqual(t.doc.activeElement, t.doc.body); assert.ok(t.doc.activeElement?.isConnected);
  // Reiter «Üben»
  const db2 = fakeDb(); seed(db2, { extras: { learn4: { errors: [ERR("Frage zwei?")] } } });
  const u = await boot(db2);
  u.$('svg.map [data-id="l1"]').dispatchEvent(new u.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => u.$("#errors"));
  u.$("#errors").open = true; u.$("#errors").dispatchEvent(new u.win.Event("toggle"));
  await waitFor(() => u.$("#errors .errors-item"));
  u.$('#errors [data-act="error-again"]').click();
  u.$$("#errors .confuse-pair button").find((b) => b.textContent === "Richtig").click();
  await waitFor(() => u.$('#errors [data-act="error-next"]'));
  u.$('#errors [data-act="error-next"]').click();
  await waitFor(() => u.$("#errors .empty") && !u.$("#errors .empty").hidden);
  assert.equal(u.doc.activeElement, u.$("#errors summary"));
});
test("D-7: scheitert das Speichern der Bewertung, bleibt der Fehler-Eintrag der Karte im Heft", async () => {
  const k = cardKey(CARDS[0]);
  const db = fakeDb(); seed(db, { settings: { aidMemo: false }, cards: { [k]: due(1) },
    extras: { learn4: { errors: [{ src: "card", q: CARDS[0].front.text, right: CARDS[0].back.text, key: k, step: -1, n: 1, at: "2026-12-15T09:00:00.000Z" }] } } });
  const sw = breakable(db, "progress/");
  const t = await boot(db);
  await openCards(t);
  sw.on = true;
  t.$('[data-act="review-reveal"]').click(); t.$('[data-act="review-known"]').click();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(db.data.get("extras/l1").learn4.errors.length, 1, "Bewertung nicht gespeichert: der Eintrag bleibt");
  sw.on = false;
});
test("D-4: Vorderseite einer eigenen Karte ändern – die Merkhilfe zieht mit; Löschen räumt sie weg", async () => {
  const own = { front: "Eigene Frage?", back: "Eigene Antwort" }, k = cardKey({ front: own.front });
  const db = fakeDb(); seed(db, { extras: { cards: [own], learn4: { memo: { [k]: { how: "image", text: "Mein Bild" } }, varOwn: [k] } } });
  const t = await boot(db);
  await openCards(t);
  t.$("#card-edit").open = true;
  const row = t.$$("#card-edit [data-act='card-edit']").at(-1); row.click();
  const inputs = t.$$("#card-edit input, #card-edit textarea").filter((x) => x.value === "Eigene Frage?");
  inputs[0].value = "Neue eigene Frage?";
  t.$('#card-edit [data-act="card-save"]').click();
  const k2 = cardKey({ front: "Neue eigene Frage?" });
  await waitFor(() => db.data.get("extras/l1")?.learn4?.memo?.[k2]);
  const l4 = db.data.get("extras/l1").learn4;
  assert.equal(l4.memo[k2].text, "Mein Bild"); assert.equal(l4.memo[k], undefined); assert.deepEqual(l4.varOwn, [k2]);
});

test("B-9/B-10: der Entwurf der Merkhilfe übersteht das Umdrehen der Karte; nach dem Speichern steht keine alte Fehlermeldung", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document, h = mkH(doc);
  let extras = {}, fail = true;
  const ctx = { h, doc, aid: () => true, extrasOf: () => extras, messageOf: () => "Das hat nicht geklappt. Versuch es nochmals.",
    changeExtras: async (id, fn) => { if (fail) throw new Error("x"); extras = fn(extras); } };
  const round = { asked: new Set(), skip: new Set(), draft: new Map() };
  const a = memoNode(ctx, "l1", CARDS[0], undefined, round); doc.body.append(a);
  a.querySelector('[data-way="image"]').click();
  a.querySelector("textarea").value = "Ein Brief mit Stempel"; a.querySelector("textarea").dispatchEvent(new win.Event("input"));
  a.remove();
  const b = memoNode(ctx, "l1", CARDS[0], undefined, round); doc.body.append(b); // Karte umgedreht: neuer Kasten
  assert.equal(b.querySelector("textarea").value, "Ein Brief mit Stempel");
  assert.equal(b.querySelector('[data-way="image"]').getAttribute("aria-pressed"), "true");
  b.querySelector('[data-act="memo-save"]').click();
  await waitFor(() => /nicht geklappt/.test(b.querySelector(".msg").textContent));
  fail = false;
  b.querySelector('[data-act="memo-save"]').click();
  await waitFor(() => b.querySelector(".memo-own"));
  assert.equal(b.querySelector(".msg").textContent, "");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.memo-box button\[aria-pressed="true"\]\s*\{[^}]*font-weight/, "B-2: gewählter Weg sichtbar, nicht nur über Farbe");
});

test("D-5/B-3/B-11: Vorwissens-Fragen kosten je geöffneter Lektion einen Aufruf; Fokus bleibt; Fehlerfall mit «Lektion beginnen»", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document, h = mkH(doc), lesson = sampleLesson();
  let calls = 0, release, extras = {};
  const gate = new Promise((r) => { release = r; });
  const PRIOR = JSON.stringify({ qs: [{ step: 0, q: "Eins?", options: ["A", "B", "C"], correct: 0 }, { step: 1, q: "Zwei?", options: ["A", "B", "C"], correct: 1 }] });
  const ctx = { h, doc, extrasOf: () => extras, languageOf: () => "de", now: () => NOW, messageOf: () => "Fehler",
    changeExtras: async (id, fn) => { extras = fn(extras); }, sample: async () => { calls++; await gate; return { text: PRIOR }; } };
  const cur = { id: "l1" };
  const one = priorCard(ctx, cur, lesson); doc.body.append(one.box); one.show();
  await waitFor(() => calls === 1);
  assert.equal(doc.activeElement, doc.getElementById("prior-head"));
  one.box.remove();
  const two = priorCard(ctx, cur, lesson); doc.body.append(two.box); two.show(); // die Ansicht wurde neu aufgebaut
  release();
  await waitFor(() => two.box.querySelectorAll(".prior-q").length === 2);
  assert.equal(calls, 1, "derselbe Aufruf wird wiederverwendet");
  assert.equal(doc.activeElement, doc.getElementById("prior-head"), "nach dem Eintreffen der Fragen liegt der Fokus nicht auf body");
  two.box.querySelector('[data-act="prior-opt"]').click();
  two.box.remove();
  const three = priorCard(ctx, cur, lesson); doc.body.append(three.box); three.show();
  await waitFor(() => three.box.querySelectorAll(".prior-q").length === 2);
  assert.equal(three.box.querySelectorAll('[data-act="prior-opt"][disabled]').length, 3, "die gegebene Antwort ist noch da");
  three.box.remove();
  // Fehlerfall
  let started = null; extras = {};
  const bad = priorCard({ ...ctx, sample: async () => { throw new Error("x"); } }, { id: "l1" }, lesson, { start: (i) => { started = i; } });
  doc.body.append(bad.box); bad.show();
  await waitFor(() => /konnten nicht geschrieben werden/.test(bad.box.textContent));
  assert.doesNotMatch(bad.box.textContent, /beginnt normal/);
  assert.equal(doc.activeElement, bad.box.querySelector("#prior-head"), "auch im Fehlerfall liegt der Fokus nicht auf body");
  const go = bad.box.querySelector('[data-act="prior-skip"]'); assert.equal(go.textContent, "Lektion beginnen");
  go.click();
  await waitFor(() => started === 0);
  assert.ok(extras.learn4.prior.at, "gemerkt: beim nächsten Öffnen kein neuer Aufruf");
});

test("S-10/B-13: Wochenblick bei gemeinsamem Lernstand nur mit Hinweis; Überschriftenebene wählbar; Inhalte mit translate=no", () => {
  const win = makeDom("<!DOCTYPE html><body></body>"), h = mkH(win.document);
  const week = { days: 2, cards: 5, sure: ["DNS"], ask: { topic: "Namen finden", lesson: "DNS", topicLang: "de", q: "Was ist DNS?", a: "Namensdienst", lang: "de", aLang: "de" } };
  const shared = weekBox(h, week, { shared: true });
  assert.match(shared.textContent, /eigenen Lernstand des Kindes/); assert.doesNotMatch(shared.textContent, /geübt|Lass dir/);
  const own = weekBox(h, week, { level: 3 });
  assert.equal(own.querySelector("h3").id, "pico-week-h"); assert.equal(weekBox(h, week).querySelector("h4").textContent, "Diese Woche");
  assert.equal(own.querySelector(".week-ask [lang]").getAttribute("translate"), "no");
  assert.doesNotMatch(own.textContent, /Erzählen festigt/, "Satz ohne Beleg gestrichen");
  for (const f of ["pico-view.js", "kids-lock-view.js"]) assert.match(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /weekBox\([^\n]*shared: !/);
});

test("B-12/S-1: leere Datei, Nicht-Text-Datei und zu grosse eingefügte Liste werden gemeldet", async () => {
  const db = fakeDb(); seed(db);
  const t = await boot(db);
  await openCards(t);
  const file = t.$("#port-file"), give = async (text) => {
    Object.defineProperty(file, "files", { configurable: true, value: [{ size: text.length, text: async () => text }] });
    file.dispatchEvent(new t.win.Event("change")); await new Promise((r) => setTimeout(r, 10)); };
  await give("  \n");
  assert.equal(t.$("#port-msg").textContent, "Die Datei ist leer.");
  await give("\u0089PNG\u0000\u0001\u0002\u0003\u0004\u0005\u0006\u0007\u0008\u000e\u000f���");
  assert.match(t.$("#port-msg").textContent, /keine Kartenliste/); assert.equal(t.$("#port-text").value, "");
  await give("F\tA");
  assert.equal(t.$("#port-msg").textContent, ""); assert.equal(t.$$(".port-table tbody tr").length, 1);
  assert.equal(t.$$('.port-table th[scope="col"]').length, 3); assert.ok(t.$(".port-table caption"));
  t.$("#port-text").value = "x".repeat(1024 * 1024 + 5); t.$("#port-text").dispatchEvent(new t.win.Event("input", { bubbles: true }));
  assert.match(t.$("#port-msg").textContent, /zu gross/); assert.equal(t.$(".port-table"), null);
});

test("B-6/B-7: Stufenvergleich meldet eine nicht gespeicherte Zählung und nimmt den Fokus nicht aus einem fremden Feld", async () => {
  const win = makeDom("<!DOCTYPE html><body><input id=other></body>", { url: "https://x.test/" }), doc = win.document;
  const lesson = { ...sampleLesson(), id: "l1", cards: [C("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt")] };
  const MN = JSON.stringify({ hint: "Bild", elements: [{ id: "a", type: "box", col: 0, row: 0, label: "Brief" }, { id: "b", type: "box", col: 1, row: 0, label: "Stempel" }, { id: "c", type: "arrow", from: "a", to: "b" }] });
  const storage = { getItem: () => null, setItem: () => { throw new Error("voll"); } };
  const box = compareBox({ h: mkH(doc), sample: async () => ({ text: MN }), lessons: () => [lesson], storage, rnd: () => 0.9 }); doc.body.append(box);
  box.querySelector('[data-act="cmp-next"]').click();
  doc.getElementById("other").focus(); // tippt inzwischen woanders
  await waitFor(() => box.querySelector('[data-act="cmp-a"]'));
  assert.equal(doc.activeElement, doc.getElementById("other"));
  assert.equal(box.querySelector('[data-side="A"]').getAttribute("role"), "group"); assert.ok(box.querySelector('.controls[role="group"][aria-label]'));
  box.querySelector('[data-act="cmp-a"]').click();
  assert.match(box.querySelector(".msg").textContent, /nicht speichern/);
  const none = compareBox({ h: mkH(doc), sample: async () => ({ text: MN }), lessons: () => [lesson], storage: null, rnd: () => 0.9 }); doc.body.append(none);
  none.querySelector('[data-act="cmp-next"]').click();
  await waitFor(() => none.querySelector('[data-act="cmp-same"]'));
  none.querySelector('[data-act="cmp-same"]').click();
  assert.match(none.querySelector(".msg").textContent, /nicht speichern/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /#usage \.cmp-table th, #usage \.cmp-table td \{[^}]*white-space: normal/, "B-1: die Tabelle bricht bei 390 px um");
});
