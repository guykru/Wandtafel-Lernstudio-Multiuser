// «Sofort starten» und «Anhang auslagern» im Erzeuger (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { buildLessonPrompt, generateQuick } from "../src/generate.js";
import { sampleLesson } from "./helpers.js";

const args = { topic: "Azure Virtual Desktop", today: "2026-11-30" };
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
// Ein Sprachmodell zum Testen: antwortet je nach Auftrag und kann die Antwort in Stücken melden (onText, aufgelaufener Text).
function streamer({ body, tail, chunks = 6, tailDelay = 0, bodyDelay = 0 }) {
  const fn = async (prompt, opts) => {
    const isTail = /Alle Schritte gibt es schon/.test(prompt);
    fn.calls.push({ prompt, opts, isTail, at: fn.clock++ });
    if (isTail) { await tick(tailDelay); if (tail === null) throw { code: "failed" }; fn.tailDone = fn.clock++; return { text: tail, truncated: false }; }
    const size = Math.ceil(body.length / chunks);
    for (let i = size; i < body.length; i += size) { opts?.onText?.({ text: body.slice(0, i) }); await tick(bodyDelay); }
    opts?.onText?.({ text: body });
    fn.bodyDone = fn.clock++;
    return { text: body, truncated: false };
  };
  fn.calls = []; fn.clock = 0;
  return fn;
}
const L = sampleLesson();
const outline = L.steps.map((s) => s.title);
const BODY = JSON.stringify({ title: L.title, topic: L.topic, cloud: true, outline, steps: L.steps });
const TAIL = JSON.stringify({ terms: L.terms, cards: L.cards, next: [{ topic: "Windows 365", why: "Alternative." }] });

test("normale Lektion: ein Aufruf schreibt Plan und Schritte ohne Anhang, ein zweiter den Anhang", async () => {
  const sample = streamer({ body: BODY, tail: TAIL });
  const { lesson, incomplete } = await generateQuick(sample, args);
  assert.equal(sample.calls.length, 2);
  const [body, tail] = [sample.calls.find((c) => !c.isTail), sample.calls.find((c) => c.isTail)];
  assert.match(body.prompt, /"outline"/); assert.match(body.prompt, /Lass "terms", "cards", "next", "issues" und "practice" weg/);
  assert.doesNotMatch(body.prompt, /Karteikarten in "cards"/, "die Regeln zum Anhang fehlen im Schritt-Aufruf");
  assert.match(tail.prompt, /Karteikarten in "cards"/); assert.match(tail.prompt, new RegExp(outline[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.equal(lesson.steps.length, L.steps.length); assert.equal(lesson.cards.length, L.cards.length); assert.equal(lesson.next[0].topic, "Windows 365");
  assert.equal(incomplete, false);
});
test("der Anhang startet, sobald der Plan im Antwortstrom steht – noch während die Schritte geschrieben werden", async () => {
  const sample = streamer({ body: BODY, tail: TAIL, chunks: 12, bodyDelay: 3 });
  await generateQuick(sample, args);
  const tail = sample.calls.find((c) => c.isTail);
  assert.ok(tail.at < sample.bodyDone, "der Anhang-Aufruf beginnt vor dem Ende des Schritt-Aufrufs");
});
test("onDraft meldet jeden weiteren fertigen Schritt, zuerst Schritt 1, mit geprüfter Lektion und Plan", async () => {
  const drafts = [];
  const sample = streamer({ body: BODY, tail: TAIL, chunks: 40, bodyDelay: 1 });
  const { lesson } = await generateQuick(sample, { ...args, onDraft: (l, info) => drafts.push({ n: l.steps.length, title: l.title, status: l.status, outline: info.outline, cards: l.cards.length }) });
  assert.equal(drafts[0].n, 1); assert.equal(drafts[0].title, L.title); assert.equal(drafts[0].status, "quick");
  assert.deepEqual(drafts[0].outline, outline); assert.equal(drafts[0].cards, 0);
  assert.deepEqual(drafts.map((d) => d.n), drafts.map((d) => d.n).slice().sort((a, b) => a - b), "die Zahl der Schritte wächst nur");
  assert.equal(new Set(drafts.map((d) => d.n)).size, drafts.length, "jede Zahl wird einmal gemeldet");
  assert.ok(drafts.at(-1).n <= lesson.steps.length);
});
test("eine Antwort, die den Anhang schon enthält, braucht keinen zweiten Aufruf; ohne Antwortstrom meldet onDraft nichts", async () => {
  const drafts = []; const calls = [];
  const sample = async (prompt) => { calls.push(prompt); return { text: JSON.stringify(L), truncated: false }; };
  const { lesson } = await generateQuick(sample, { ...args, onDraft: (l) => drafts.push(l.steps.length) });
  assert.equal(calls.length, 1); assert.equal(lesson.cards.length, L.cards.length); assert.deepEqual(drafts, []);
});
test("ohne Antwortstrom kommt der Anhang nach den Schritten", async () => {
  const calls = [];
  const sample = async (prompt) => { calls.push(prompt); return { text: /Alle Schritte gibt es schon/.test(prompt) ? TAIL : BODY, truncated: false }; };
  const { lesson } = await generateQuick(sample, args);
  assert.equal(calls.length, 2); assert.equal(lesson.terms.length, L.terms.length);
});
test("scheitert der Anhang, bleibt die Lektion mit allen Schritten; ein Fehler in onDraft stört das Erzeugen nicht", async () => {
  const sample = streamer({ body: BODY, tail: null, chunks: 20 });
  const { lesson, incomplete } = await generateQuick(sample, { ...args, onDraft: () => { throw new Error("x"); } });
  assert.equal(lesson.steps.length, L.steps.length); assert.equal(lesson.cards.length, 0); assert.equal(incomplete, false);
});
test("der Anhang darf einmal scheitern: ein zweiter Versuch folgt nach den Schritten; fehlt er ganz, meldet das Ergebnis noAppendix", async () => {
  let tails = 0;
  const sample = async (prompt, opts) => {
    if (/Alle Schritte gibt es schon/.test(prompt)) { tails++; if (tails === 1) throw { code: "rate_limited" }; return { text: TAIL, truncated: false }; }
    opts?.onText?.({ text: BODY.slice(0, BODY.indexOf('"steps"')) }); return { text: BODY, truncated: false };
  };
  const ok = await generateQuick(sample, args);
  assert.equal(tails, 2); assert.equal(ok.lesson.cards.length, L.cards.length); assert.equal(ok.noAppendix, false);
  const none = await generateQuick(streamer({ body: BODY, tail: null }), args);
  assert.equal(none.noAppendix, true);
});
test("ein «]» in einem Titel des Plans beendet den Plan nicht: der Anhang startet trotzdem aus dem Antwortstrom", async () => {
  const o = ["Teil [A] zuerst", ...outline.slice(1)];
  const body = JSON.stringify({ title: L.title, topic: L.topic, cloud: true, outline: o, steps: L.steps });
  const sample = streamer({ body, tail: TAIL, chunks: 12, bodyDelay: 2 });
  const drafts = [];
  await generateQuick(sample, { ...args, onDraft: (l, info) => drafts.push(info.outline) });
  assert.ok(sample.calls.find((c) => c.isTail).at < sample.bodyDone);
  assert.deepEqual(drafts.at(-1), o);
});
test("aus einer eigenen Unterlage: auch der Anhang bekommt die Unterlage", async () => {
  const sample = streamer({ body: BODY, tail: TAIL });
  await generateQuick(sample, { ...args, sourceText: "Geheimwort Zitronenfalter" });
  assert.match(sample.calls.find((c) => c.isTail).prompt, /Zitronenfalter/);
});
test("lange Lektion: bleibt bei ihren Teilen, meldet aber fertige Schritte laufend", async () => {
  const drafts = [];
  const o = ["A", "B", "C", "D", "E", "F"];
  const st = (t) => ({ ...L.steps[0], title: t });
  const p1 = JSON.stringify({ title: "Lang", topic: "Lang", cloud: false, outline: o, steps: o.slice(0, 4).map(st) });
  const p2 = JSON.stringify({ steps: o.slice(4).map(st), terms: L.terms, cards: L.cards });
  const replies = [p1, p2];
  const sample = async (prompt, opts) => { const t = replies.shift(); opts?.onText?.({ text: t.slice(0, Math.floor(t.length / 2)) }); opts?.onText?.({ text: t }); return { text: t, truncated: false }; };
  const { lesson } = await generateQuick(sample, { ...args, length: "long", onDraft: (l) => drafts.push(l.steps.length) });
  assert.equal(lesson.steps.length, 6);
  assert.ok(drafts.includes(4) && drafts.includes(6), `gemeldet: ${drafts}`);
});
test("buildLessonPrompt mit part.body: Plan und alle Schritte, Produktnamen-Regel dabei, keine Anhang-Regeln", () => {
  const p = buildLessonPrompt({ ...args, part: { body: true } });
  assert.match(p, /Raster mit 6 Spalten/); assert.match(p, /Produktnamen/); assert.doesNotMatch(p, /"practice" beschreibt/);
  assert.match(p, /5 bis 8 Schritte/);
});
test("ein abgeschnittener oder leerer Anhang zählt als gescheitert und wird einmal wiederholt", async () => {
  let tails = 0;
  const sample = async (prompt) => {
    if (/Alle Schritte gibt es schon/.test(prompt)) { tails++; return tails === 1 ? { text: '{"terms": [', truncated: true } : { text: TAIL, truncated: false }; }
    return { text: BODY, truncated: false };
  };
  const { lesson, noAppendix } = await generateQuick(sample, args);
  assert.equal(tails, 2); assert.equal(lesson.cards.length, L.cards.length); assert.equal(noAppendix, false);
});
test("Prüfung 5: bricht der Schritt-Aufruf nach einigen Schritten ab, bleiben Schritte und Anhang (unvollständig), ohne weitere Aufrufe", async () => {
  const fn = async (prompt, opts) => {
    fn.calls++;
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: TAIL, truncated: false };
    const two = JSON.stringify({ title: L.title, topic: L.topic, cloud: true, outline, steps: L.steps.slice(0, 3) }).replace(/\]\}$/, ",");
    opts?.onText?.({ text: two });
    await tick(10);
    throw { code: "rate_limited" };
  };
  fn.calls = 0;
  const { lesson, incomplete } = await generateQuick(fn, args);
  assert.equal(lesson.steps.length, 3);
  assert.equal(lesson.cards.length, L.cards.length, "der Anhang bleibt");
  assert.equal(incomplete, true);
  assert.equal(fn.calls, 2, "kein weiterer Versuch nach dem Abbruch");
});
test("Prüfung 5: bricht der Schritt-Aufruf ab, bevor ein Schritt fertig ist, gilt der Fehler", async () => {
  const fn = async (prompt) => { if (/Alle Schritte gibt es schon/.test(prompt)) return { text: TAIL, truncated: false }; throw { code: "rate_limited" }; };
  await assert.rejects(generateQuick(fn, args), (e) => e.code === "rate_limited");
});
