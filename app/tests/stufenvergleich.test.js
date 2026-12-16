// Vierte Ideenrunde, Idee 8 (16.12.2026): Blindvergleich der Modellstufen «quick» und «default» (Einstellungen → Verbrauch).
import test from "node:test";
import assert from "node:assert/strict";
import { compareBox } from "../src/tier-compare-view.js";
import { suggestion, readCounts, addVote, nextTask, COMPARE_KEY, TASKS } from "../src/tier-compare.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";

const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const h = (doc) => (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v)); } for (const c of kids) if (c) n.append(c); return n; };
const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
const LESSON = { ...sampleLesson(), id: "l1", cards: [C("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt")] };
const MNEMO = (hint) => JSON.stringify({ hint, elements: [{ id: "a", type: "box", col: 0, row: 0, label: "Brief" }, { id: "b", type: "box", col: 1, row: 0, label: "Stempel" }, { id: "c", type: "arrow", from: "a", to: "b" }] });

test("Vorschlag: unter 10 Paaren keiner; schnell reicht, wenn «Standard besser» höchstens jedes fünfte Mal", () => {
  assert.equal(suggestion({ quick: 1, same: 2, default: 1 }), "noch 6 Paare");
  assert.equal(suggestion({ quick: 1, same: 7, default: 2 }), "schnelle Stufe");
  assert.equal(suggestion({ quick: 0, same: 4, default: 6 }), "so lassen");
  assert.equal(suggestion({ quick: 0, same: 7, default: 3 }), "so lassen");
});
test("Zählung: nur Zahlen je Aufgabe, kaputter Speicher ergibt Null; die nächste Aufgabe ist die mit den wenigsten Paaren", () => {
  const st = memStorage(); st.setItem(COMPARE_KEY, '{"mnemonic":{"quick":"x","same":-3,"default":2},"fremd":{"quick":9}}');
  const c = readCounts(st);
  assert.deepEqual(c.mnemonic, { quick: 0, same: 0, default: 2 });
  assert.equal(c.fremd, undefined);
  let k = readCounts(memStorage());
  for (let i = 0; i < 10; i++) k = addVote(k, "mnemonic", "same");
  assert.equal(nextTask(k, [LESSON]).id, "quiz", "Merkbild hat 10 Paare; Lernpfad braucht 3 Lektionen, Störfall eine Tafel mit Fehlern");
  assert.ok(TASKS.every((t) => typeof t.fits === "function"));
});
test("Paar: beide Stufen mit demselben Auftrag, Seiten zufällig, Stufe bis zur Wahl unsichtbar; gespeichert wird nur die Zählung", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document, st = memStorage(), calls = [];
  const sample = async (prompt, opts) => { calls.push({ prompt, opts }); return { text: MNEMO(opts.modelTier === "quick" ? "Schnelles Bild" : "Standard-Bild") }; };
  const box = compareBox({ h: h(doc), sample, lessons: () => [LESSON], storage: st, rnd: () => 0.9 }); doc.body.append(box);
  box.querySelector('[data-act="cmp-next"]').click();
  await waitFor(() => box.querySelector('[data-act="cmp-a"]'));
  assert.deepEqual(calls.map((c) => c.opts.modelTier).sort(), ["default", "quick"]);
  assert.equal(calls[0].prompt, calls[1].prompt);
  assert.ok(calls.every((c) => c.opts.usage === "Stufenvergleich"));
  assert.match(box.querySelector('[data-side="A"]').textContent, /Schnelles Bild/, "rnd 0.9: A ist die schnelle Stufe");
  assert.doesNotMatch(box.textContent, /quick|default|schnell besser/);
  box.querySelector('[data-act="cmp-a"]').click();
  assert.deepEqual(JSON.parse(st.m.get(COMPARE_KEY)).mnemonic, { quick: 1, same: 0, default: 0 });
  assert.doesNotMatch(st.m.get(COMPARE_KEY), /Bild/, "kein Inhalt im Speicher");
  assert.match(box.querySelector(".cmp-table").textContent, /Merkbild.*noch 9 Paare/);
  assert.equal(doc.activeElement, box.querySelector('[data-act="cmp-next"]'));
});
test("Paar: eine unbrauchbare Antwort wird als solche gezeigt; ohne Lektionen ein Hinweis statt Aufrufen", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  const box = compareBox({ h: h(doc), sample: async (p, o) => ({ text: o.modelTier === "quick" ? "kein JSON" : MNEMO("Gut") }), lessons: () => [LESSON], storage: memStorage(), rnd: () => 0.1 });
  doc.body.append(box);
  box.querySelector('[data-act="cmp-next"]').click();
  await waitFor(() => box.querySelector('[data-act="cmp-a"]'));
  assert.match(box.querySelector('[data-side="B"]').textContent, /Keine brauchbare Antwort/);
  let n = 0;
  const kids = { ...LESSON, audience: "kids" }; // Lektionen für Kinder kommen nie in den Vergleich
  const empty = compareBox({ h: h(doc), sample: async () => { n++; return { text: "" }; }, lessons: () => [kids], storage: memStorage() }); doc.body.append(empty);
  empty.querySelector('[data-act="cmp-next"]').click();
  await waitFor(() => /zuerst Lektionen/.test(empty.textContent));
  assert.equal(n, 0);
});
