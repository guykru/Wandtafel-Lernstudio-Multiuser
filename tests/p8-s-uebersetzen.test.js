// Prüfung 8, f-2: Momente, eigene Striche und Übungsergebnisse bleiben nach dem Übersetzen beim selben Schritt (hin und zurück).
// f-5: das Ergebnis von «Alle übersetzen» ist Satz für Satz übersetzbar.
import test from "node:test";
import assert from "node:assert/strict";
import { translateAndSave, translateNote, translateAllBox } from "../src/lesson-translate.js";
import { validateLesson } from "../src/schema.js";
import { addMoment, momentStep, stepSig, setInk, inkOf, drillFor, cleanExtras, followSteps } from "../src/extras.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";

const textsOf = (p) => JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>")));
const sample = async (p) => ({ text: JSON.stringify({ t: Object.fromEntries(Object.entries(textsOf(p)).map(([k, x]) => [k, `EN ${x}`.slice(0, 28)])) }) });

function setup() {
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "de" }).lesson, id: "l1" };
  const sig = stepSig(lesson, 0), line = lesson.steps[0].lines[0].text;
  let x = addMoment({}, { step: 0, line: 0, text: line, stepTitle: lesson.steps[0].title, sig }, new Date("2026-12-07T08:00:00Z")).extras;
  x = setInk(x, sig, [{ t: "pen", p: [[10, 10], [50, 50]] }]);
  x = cleanExtras({ ...x, drill: { rebuild: { 0: { hits: 3, total: 4, at: "2026-12-07T08:00:00.000Z", sig } }, explain: { 0: { hits: 1, total: 2, at: "2026-12-07T08:00:00.000Z", sig } } } });
  const state = { local: new Map([["l1", lesson]]), lessons: [lesson], extras: { l1: x }, signatures: new Map(), settings: {} };
  let changed = 0;
  const ctx = { store: { ready: false }, state, sample, signature: (l) => JSON.stringify(l.steps), pendingFor: () => null,
    changeExtras: async (id, fn) => { changed++; state.extras[id] = fn(state.extras[id]); }, where: () => "#karte" };
  return { lesson, sig, state, ctx, calls: () => changed };
}
const found = (lesson, x) => ({ moment: momentStep(lesson, x.moments[0]), ink: inkOf(x, stepSig(lesson, 0)).length, rebuild: !!drillFor(x.drill, "rebuild", lesson, 0), explain: !!drillFor(x.drill, "explain", lesson, 0) });

test("f-2: nach dem Übersetzen finden Moment, Striche und Übungsergebnisse ihren Schritt", async () => {
  const { lesson, sig, state, ctx } = setup();
  assert.deepEqual(found(lesson, state.extras.l1), { moment: 0, ink: 1, rebuild: true, explain: true });
  const { lesson: en } = await translateAndSave(ctx, "l1", "en");
  const out = validateLesson(en).lesson, after = state.extras.l1;
  assert.notEqual(stepSig(out, 0), sig, "der Fingerabdruck ist ein anderer");
  assert.deepEqual(found(out, after), { moment: 0, ink: 1, rebuild: true, explain: true });
  assert.equal(after.moments[0].text, out.steps[0].lines[0].text.trim(), "der Moment zeigt den Satz in der neuen Sprache");
  assert.equal(after.moments[0].stepTitle, out.steps[0].title);
  assert.equal(after.moments[0].at, "2026-12-07T08:00:00.000Z");
});

test("f-2: zurückübersetzt (aufbewahrter Wortlaut) stehen sie wieder beim deutschen Schritt", async () => {
  const { lesson, state, ctx } = setup();
  await translateAndSave(ctx, "l1", "en");
  const { lesson: de, restored } = await translateAndSave(ctx, "l1", "de");
  assert.equal(restored, true);
  const out = validateLesson(de).lesson;
  assert.deepEqual(found(out, state.extras.l1), { moment: 0, ink: 1, rebuild: true, explain: true });
  assert.equal(state.extras.l1.moments[0].text, lesson.steps[0].lines[0].text.trim());
});

test("f-2: ohne Momente, Striche und Übungen schreibt das Übersetzen keine Extras; ungleiche Schrittfolgen ziehen nichts um", async () => {
  const { lesson, state, ctx, calls } = setup();
  state.extras.l1 = cleanExtras({});
  await translateAndSave(ctx, "l1", "en");
  assert.equal(calls(), 0);
  assert.equal(followSteps({ moments: [{ id: "m1", step: 0, line: 0, text: "x", sig: "1.a" }] }, lesson, { ...lesson, steps: lesson.steps.slice(1) }), null);
  assert.equal(followSteps(null, lesson, lesson), null);
});

const ERR = { limit: "Claude hat gerade sein Limit erreicht. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.", failed: "Die Übersetzung hat nicht geklappt. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.",
  running: "Für diese Lektion läuft schon eine Arbeit. Warte, bis sie fertig ist.", changed: "Die Lektion wurde inzwischen geändert. Die Übersetzung wird nicht gespeichert.", gone: "Die Lektion gibt es nicht mehr.",
  pending: "Für diese Lektion wartet ein Auftrag in der Warteschlange. Übersetze sie, wenn er fertig ist.", building: "Die Lektion entsteht noch. Übersetze sie, wenn sie fertig ist." };

test("f-5: jeder Satz des Ergebnisses von «Alle übersetzen» ist in jeder Kombination ganz englisch", () => {
  const bad = [];
  for (const [name, lastError] of Object.entries(ERR)) for (const failed of [1, 2]) for (const rest of [0, 1, 3]) for (const lost of [false, true]) for (const stop of [false, true]) for (const done of [1, 2]) {
    for (const s of translateNote({ stop, done, failed, lastError, rest, lost })) {
      const en = lookup(EN, EN_PATTERNS, s);
      if (en === null || /[äöü]| (wurde|bleibt|nicht mehr|Lektion|wartet) /.test(en)) bad.push(`${name} rest=${rest} lost=${lost} stop=${stop}: ${s} → ${en}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("f-5: die Einstellungen zeigen das Ergebnis mit einem Element je Satz", () => {
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v); }
    for (const c of kids) if (c) el.append(c); return el; };
  const note = translateNote({ stop: false, done: 2, failed: 2, lastError: ERR.limit, rest: 3, lost: true });
  const state = { settings: {}, translateNote: note };
  const { box } = translateAllBox({ h, sample: async () => ({}), contentLanguage: () => "en", allLessons: () => [], messageOf: (e) => String(e?.message ?? e), store: { ready: false }, state });
  const spans = [...box.querySelectorAll(".msg span")].map((s) => s.textContent);
  assert.deepEqual(spans, note);
  assert.equal(spans.length, 4);
  assert.equal(box.querySelector(".msg").textContent, note.join(" "));
  assert.equal(state.translateNote, "");
});
