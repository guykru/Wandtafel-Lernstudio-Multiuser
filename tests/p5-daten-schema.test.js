// Fünfte Prüfung (6.12.2026), Teil Daten: Schema und Karte. F3 (Titel nur aus Steuerzeichen), E3 (Sprache älterer Lektionen), L4 (Anordnen ohne gespeicherte Plätze).
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { layoutMap } from "../src/map.js";
import { sampleLesson } from "./helpers.js";

test("F3: «Echt ansehen» und veraltete Stellen ohne lesbaren Text (nur Steuerzeichen) fallen weg", () => {
  const raw = { ...sampleLesson(), status: "researched", sourceType: "research", sources: [{ title: "Q", url: "https://learn.microsoft.com/a", kind: "vendor" }],
    watch: [{ title: "​‮\u0007", url: "https://learn.microsoft.com/v", kind: "video" }, { title: "Echtes Video", url: "https://learn.microsoft.com/w", kind: "video" }],
    outdated: [{ step: 1, find: "a", now: "b", note: "​‎ ", url: "https://learn.microsoft.com/x" }, { step: 2, find: "a", now: "b", note: "Neu seit 2026", url: "https://learn.microsoft.com/y" }] };
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.watch.map((w) => w.title), ["Echtes Video"]);
  assert.deepEqual(lesson.outdated.map((o) => o.note), ["Neu seit 2026"]);
});

test("E3: ohne Sprache an der Lektion gilt die Sprache der ersten Zeile (ältere englische Lektionen); sonst Deutsch", () => {
  const en = sampleLesson(); delete en.language;
  for (const st of en.steps) for (const l of st.lines) l.language = "en";
  en.cards = [{ front: { text: "Host pool?" }, back: { text: "A group of session hosts" } }];
  const a = validateLesson(en).lesson;
  assert.equal(a.language, "en");
  assert.equal(a.cards[0].front.language, "en"); // Kartenseiten ohne eigene Sprache folgen der Lektion
  const de = sampleLesson(); delete de.language;
  assert.equal(validateLesson(de).lesson.language, "de");
  const none = sampleLesson(); delete none.language; for (const st of none.steps) for (const l of st.lines) delete l.language;
  assert.equal(validateLesson(none).lesson.language, "de");
  const bad = sampleLesson(); delete bad.language; bad.steps[0].lines[0].language = "<script>";
  assert.equal(validateLesson(bad).lesson.language, "de");
  const own = { ...sampleLesson(), language: "de" }; own.steps[0].lines[0].language = "en"; // die Angabe an der Lektion geht vor
  assert.equal(validateLesson(own).lesson.language, "de");
  for (const junk of [{ steps: null }, { steps: [null] }, { steps: [{ lines: "x" }] }, { steps: [{ lines: [null] }] }, { steps: [{ lines: [{ language: 5 }] }] }]) assert.equal(validateLesson({ title: "T", ...junk }).lesson.language, "de");
});

// Die Anordnung muss gleich bleiben: Fingerabdrücke der Ergebnisse des bisherigen Verfahrens (jeder neue Punkt gegen alle gesetzten geprüft), vor der Änderung gerechnet.
const world = (n, fan) => ({ lessons: Array.from({ length: n }, (_, i) => ({ id: `l${i}`, title: `L ${i}`, steps: [] })), edges: Array.from({ length: n - 1 }, (_, i) => ({ from: `l${Math.floor(i / fan)}`, to: `l${i + 1}`, term: "x" })) });
const hash = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); } return (x >>> 0).toString(36); };

test("L4: die Anordnung ohne gespeicherte Plätze ist dieselbe wie bisher (Baum, Kette, breite Fächer, nur Hauptthemen, Kreis, 700 Lektionen; teils gespeichert und überlappend)", () => {
  const ring = world(40, 3); ring.edges.push({ from: "l39", to: "l0", term: "x" }, { from: "l5", to: "l2", term: "y" });
  const cases = [world(60, 4), world(150, 1), world(120, 12), { lessons: world(80, 3).lessons, edges: [] }, ring, world(700, 5)];
  const got = cases.map((w, k) => {
    const fixed = k === 0 ? { l3: { x: 500, y: 300 }, l4: { x: 510, y: 310 }, l9: { x: 0, y: 0 }, l10: { x: 3000.4, y: 2000.6 }, l11: { x: -5, y: NaN } } : {};
    const lay = layoutMap(w.lessons, w.edges, fixed);
    return hash(JSON.stringify([lay.nodes.map((n) => [n.id, n.x, n.y]), lay.links, lay.w, lay.h]));
  });
  assert.deepEqual(got, ["2mcuab", "hhrw3v", "1h7t2sf", "18087cy", "c9vs5e", "15ghxqu"]);
});

test("L4: 2000 Lektionen ohne gespeicherte Plätze sind zügig angeordnet (vorher rund 2,5 Sekunden)", () => {
  const w = world(2000, 4), t = performance.now();
  const lay = layoutMap(w.lessons, w.edges);
  const ms = performance.now() - t;
  assert.equal(lay.nodes.length, 2000);
  assert.ok(ms < 800, `${Math.round(ms)} ms`);
});

test("Nachprüfung E3: eine Lektion ohne Sprache mit erster Zeile in einer dritten Sprache oder gemischten Zeilen bleibt deutsch", () => {
  const mk = (lines) => validateLesson({ ...sampleLesson(), language: undefined, steps: [{ ...sampleLesson().steps[0], lines }, ...sampleLesson().steps.slice(1)] }).lesson;
  const it = mk([{ text: "Buongiorno!", language: "it" }, { text: "Das heisst guten Tag." }]);
  assert.equal(it.language, "de");
  assert.equal(it.steps[0].lines[1].language, "de");
  assert.equal(mk([{ text: "Hello", language: "en" }, { text: "Hallo", language: "de" }]).language, "de");
});
