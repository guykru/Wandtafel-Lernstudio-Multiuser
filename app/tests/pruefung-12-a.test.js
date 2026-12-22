// Zwölfte Prüfung (22.12.2026), Prüfer A: A-3 (Sicherung einlesen gibt dem Browser Zeit) und A-4 («Stufen vergleichen» mit kaputten Lektionen).
// Die Sicherheitstests zu A-1 bis A-3 stehen in tests/sicherheit.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeDb } from "./fakes.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { createStore } from "../src/store.js";
import { compareBox } from "../src/tier-compare-view.js";
import { TASKS, nextTask, cleanCounts, compareLesson, COMPARE_KEY } from "../src/tier-compare.js";

const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const h = (doc) => (tag, props = {}, ...kids) => { const n = doc.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v)); }
  for (const c of kids) if (c) n.append(c); return n; };
const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });
const LESSON = { ...sampleLesson(), id: "l1", cards: [C("Was ist ein TTL?", "Wie lange ein Eintrag im Cache bleibt")] };
const MNEMO = JSON.stringify({ hint: "Bild", elements: [{ id: "a", type: "box", col: 0, row: 0, label: "Brief" }, { id: "b", type: "box", col: 1, row: 0, label: "Stempel" },
  { id: "c", type: "arrow", from: "a", to: "b" }] });
// Rohdaten, wie sie ein fehlgeleiteter Task oder eine alte Sicherung in der Datenbank hinterlässt
const JUNK = [{ id: "a", title: "T", steps: "kaputt", cards: [C("f", "b")] }, { id: "b", title: "U", steps: { 0: "x" }, cards: [null, 5, "x"] }, { id: "c", title: 7, steps: 3, cards: "abc" },
  { id: "d", title: "V", steps: [{ title: "x", lines: [{ text: "y" }], scene: { elements: [] } }], cards: [null, { front: null }, C("f", "b")] }, null, 5, "x", [], { id: "e" }];

test("A-3: Sicherung einlesen gibt dem Browser zwischen den Lektionen Zeit", async () => {
  const store = createStore(fakeDb(), { now: () => new Date("2026-12-22T10:00:00") });
  const lessons = Array.from({ length: 40 }, (_, i) => ({ ...sampleLesson(), id: `l${i}` }));
  let ticks = 0, stop = false, atFirst = -1;
  const tick = () => { if (stop) return; ticks++; setTimeout(tick, 0); };
  setTimeout(tick, 0);
  try {
    const res = await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons }, { onLesson: () => { if (atFirst < 0) atFirst = ticks; } });
    assert.equal(res.lessons, 40);
  } finally { stop = true; }
  assert.ok(atFirst >= 3, `vor dem ersten Schreiben kam der Browser ${atFirst}-mal zum Zug (40 Lektionen geprüft)`);
});

test("A-4: kaputte Lektionen aus der Datenbank werfen in keiner Aufgabe des Stufenvergleichs", () => {
  assert.doesNotThrow(() => nextTask(cleanCounts(null), JUNK));
  assert.equal(nextTask(cleanCounts(null), JUNK.slice(0, 3)), null, "ohne brauchbare Lektion keine Aufgabe");
  assert.equal(nextTask(cleanCounts(null), [...JUNK, LESSON]).id, "mnemonic");
  for (const t of TASKS) for (const ls of [JUNK, [...JUNK, LESSON], [JUNK[0], JUNK[0], JUNK[0]], [JUNK[3], JUNK[3], JUNK[3]]]) {
    assert.doesNotThrow(() => { if (!t.fits(ls)) return; for (const r of [0, 0.5, 0.99]) { const job = t.make(ls, () => r); job.show("{}"); job.show(null); } }, t.id);
  }
});

test("A-4: compareLesson gibt nur bereinigte Lektionen mit Schritten weiter", () => {
  for (const x of [...JUNK.slice(0, 3), ...JUNK.slice(4)]) assert.equal(compareLesson(x), null);
  const d = compareLesson(JUNK[3]);
  assert.ok(Array.isArray(d.steps) && d.steps.length === 1);
  assert.deepEqual(d.cards, [C("f", "b")], "Karten ohne Vorder- oder Rückseite fallen weg");
  const good = compareLesson(LESSON);
  assert.equal(good.id, "l1"); assert.equal(good.steps.length, LESSON.steps.length);
  assert.equal(compareLesson(LESSON), good, "dieselbe Lektion wird nur einmal geprüft");
  assert.equal(compareLesson({ ...LESSON, audience: "kids" }).audience, "kids", "die Zielgruppe bleibt (Kinder fallen im Kasten weg)");
  // die Einstellungen reichen nur solche Lektionen weiter
  assert.match(readFileSync(new URL("../src/settings-view.js", import.meta.url), "utf8"), /const compareLessons = \(\) => ctx\.allLessons\(\)\.map\(\(l\) => \[l, compareLesson\(l\)\]\)/);
});

test("A-4: «Nächstes Paar» arbeitet trotz kaputter Lektionen mit den brauchbaren", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document, st = memStorage();
  const box = compareBox({ h: h(doc), sample: async () => ({ text: MNEMO }), lessons: () => [...JUNK, LESSON], storage: st, rnd: () => 0.9 }); doc.body.append(box);
  box.querySelector('[data-act="cmp-next"]').click();
  await waitFor(() => box.querySelector('[data-act="cmp-a"]'));
  box.querySelector('[data-act="cmp-same"]').click();
  assert.deepEqual(JSON.parse(st.m.get(COMPARE_KEY)).mnemonic, { quick: 0, same: 1, default: 0 });
});

test("A-4: ein Fehler beim Vorbereiten des Paars wird gemeldet, der Knopf geht wieder", async () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  let bad = true, calls = 0;
  const lessons = () => { if (bad) throw new TypeError("(lesson.steps ?? []).map is not a function"); return [LESSON]; };
  const box = compareBox({ h: h(doc), sample: async () => { calls++; return { text: MNEMO }; }, lessons, storage: memStorage(), rnd: () => 0.9 }); doc.body.append(box);
  const go = box.querySelector('[data-act="cmp-next"]'), msg = box.querySelector(".msg");
  go.click();
  await waitFor(() => msg.textContent === "Das hat nicht geklappt. Versuch es nochmals.");
  assert.equal(calls, 0);
  assert.equal(go.hasAttribute("aria-disabled"), false);
  assert.equal(box.querySelector(".cmp-pair").childElementCount, 0);
  bad = false; go.click();
  await waitFor(() => box.querySelector('[data-act="cmp-a"]'));
  assert.equal(calls, 2);
});
