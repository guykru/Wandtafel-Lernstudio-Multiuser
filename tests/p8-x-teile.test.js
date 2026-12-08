// Achte Prüfung: Erzeugen in Teilen (f-1, f-3) und Markierungen entfernen (c-4: neues unmark gleich wie das alte).
import test from "node:test";
import assert from "node:assert/strict";
import { generateQuick } from "../src/generate.js";
import { unmark } from "../src/explain.js";
import { sampleLesson } from "./helpers.js";

const base = sampleLesson();
const mkStep = (t, text = "Satz zu " + t) => ({ ...JSON.parse(JSON.stringify(base.steps[0])), title: t, lines: [{ ...base.steps[0].lines[0], text }] });
const tail = { text: JSON.stringify({ terms: base.terms, cards: base.cards, next: [], issues: [] }), truncated: false };

test("f-1: Folge-Teil beginnt wieder bei Schritt 1 mit ausgeschriebenen Titeln: kein Schritt steht doppelt, die fehlenden kommen", async () => {
  const outline = [1, 2, 3, 4, 5, 6].map((n) => `Schritt ${n}`);
  const all = outline.map((t, i) => mkStep(`${t}: Thema ${"ABCDEF"[i]}`));
  const sample = async (prompt) => {
    if (/Liefere nur \{"terms"/.test(prompt)) return tail;
    if (/gibt es schon/.test(prompt)) return { text: JSON.stringify({ steps: all }), truncated: false }; // alle sechs statt 4 bis 6
    const full = JSON.stringify({ title: "T", topic: "T", cloud: false, outline, steps: all });
    return { text: full.slice(0, full.indexOf('{"title":"Schritt 4') + 30), truncated: true };
  };
  const r = await generateQuick(sample, { topic: "T", today: "2026-12-07" });
  const titles = r.lesson.steps.map((s) => s.title);
  assert.equal(new Set(titles).size, titles.length, `doppelte Schritte: ${JSON.stringify(titles)}`);
  assert.deepEqual(titles, all.map((s) => s.title));
});

test("f-1 (Netz): steht ein Schritt trotzdem doppelt da (gleicher Titel, gleicher erster Satz), fällt er weg und die Lektion gilt als unvollständig", async () => {
  const outline = ["A", "B", "C", "D"];
  const a = mkStep("A"), b = mkStep("B");
  const sample = async (prompt) => {
    if (/Liefere nur \{"terms"/.test(prompt)) return tail;
    if (/gibt es schon/.test(prompt)) return { text: JSON.stringify({ steps: [mkStep("A"), mkStep("B")] }), truncated: false }; // statt C und D dieselben noch einmal, Titel wie der Plan für C/D? nein: wie A/B
    const full = JSON.stringify({ title: "T", topic: "T", cloud: false, outline, steps: [a, b, mkStep("C")] });
    return { text: full.slice(0, full.indexOf('{"title":"C') + 12), truncated: true };
  };
  const r = await generateQuick(sample, { topic: "T", today: "2026-12-07" });
  const titles = r.lesson.steps.map((s) => s.title);
  assert.equal(new Set(titles).size, titles.length, JSON.stringify(titles));
  assert.equal(r.incomplete, true);
});

test("f-3: vollständige Antwort mit weniger Schritten als ihr eigener Plan: der Rest wird nachgeholt", async () => {
  const outline = [1, 2, 3, 4, 5, 6, 7].map((n) => `Schritt ${n}`);
  const calls = [];
  const sample = async (prompt) => {
    calls.push(prompt);
    if (/Liefere nur \{"terms"/.test(prompt)) return tail;
    if (/gibt es schon/.test(prompt)) return { text: JSON.stringify({ steps: outline.slice(3).map((t) => mkStep(t)) }), truncated: false };
    return { text: JSON.stringify({ title: "T", topic: "T", cloud: false, outline, steps: outline.slice(0, 3).map((t) => mkStep(t)) }), truncated: false };
  };
  const r = await generateQuick(sample, { topic: "T", today: "2026-12-07" });
  assert.deepEqual(r.lesson.steps.map((s) => s.title), outline);
  assert.equal(r.incomplete, false);
});

test("f-3: kommt der Rest nicht, gilt die Lektion als unvollständig", async () => {
  const outline = [1, 2, 3, 4, 5, 6, 7].map((n) => `Schritt ${n}`);
  const sample = async (prompt) => (/Liefere nur \{"terms"/.test(prompt) ? tail : /gibt es schon/.test(prompt) ? { text: JSON.stringify({ steps: [] }), truncated: false }
    : { text: JSON.stringify({ title: "T", topic: "T", cloud: false, outline, steps: outline.slice(0, 3).map((t) => mkStep(t)) }), truncated: false });
  const r = await generateQuick(sample, { topic: "T", today: "2026-12-07" });
  assert.equal(r.lesson.steps.length, 3);
  assert.equal(r.incomplete, true, "3 von 7 geplanten Schritten: nicht als vollständig melden");
});

// Die bisherige Fassung (bis Prüfung 7): wiederholt, bis nichts mehr zu entfernen ist.
const oldUnmark = (v) => { let s = typeof v === "string" ? v : v == null ? "" : String(v), before, passes = 0; do { before = s; s = s.replace(/<{2,}|>{2,}/g, ""); passes++; } while (s !== before); return { s, passes }; };

test("c-4: unmark liefert für gewöhnliche Texte dasselbe wie bisher, und nie eine Markierung", () => {
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const alphabet = ["<", ">", "a", " ", "\n", "<<", ">>", "x"];
  const samples = ["", "Hallo Welt", "a << b >> c", "<<<unterlage>>>", "><<<>>", "Vektor<T> und List<List<int>>", "x >>= 2; y <<= 1", null, undefined, 42, "<<a<<b>>c>>"];
  for (let i = 0; i < 4000; i++) samples.push(Array.from({ length: 1 + Math.floor(rnd() * 40) }, () => alphabet[Math.floor(rnd() * alphabet.length)]).join(""));
  let compared = 0;
  for (const v of samples) {
    const now = unmark(v), old = oldUnmark(v);
    assert.doesNotMatch(now, /<<|>>/, JSON.stringify(v));
    if (old.passes <= 8) { assert.equal(now, old.s, JSON.stringify(v)); compared++; }
  }
  assert.ok(compared > 3900, `verglichen: ${compared}`);
});
