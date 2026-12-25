// Dreizehnte Prüfung (25.12.2026), Teil A: Sicherheit und Kinderschutz.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { picoRound } from "../src/pico.js";
import { cardStep, waitingLesson } from "../src/pico-seen.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

test("A-2: gesperrt ist der Kasten «Aussagen» ausgeblendet (er täte nichts)", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rule = css.split("\n").find((l) => l.includes(":root.kids-locked #view > .frame:not(.lock-page):not(.pico) :is("));
  assert.match(rule, /[(,]\s*\.claims[,)]/);
});

const words = (i, k) => Array.from({ length: 40 }, (_, j) => `wort${i}q${k}q${j}`).join(" ");
const big = (n) => validateLesson({ ...sampleLesson(), id: `big${n}`, title: `Gross ${n}`, audience: "kids",
  steps: Array.from({ length: 16 }, (_, i) => ({ ...sampleLesson().steps[0], title: `Titel ${i}`, lines: Array.from({ length: 20 }, (_, j) => ({ text: words(i, j) })) })),
  cards: Array.from({ length: 60 }, (_, i) => ({ front: `Frage ${n} ${i} ${words(i + 100, 1)}`.slice(0, 300), back: `Antwort ${n} ${i} ${words(i + 200, 2)}`.slice(0, 300) })) }).lesson;

test("A-3: Pico bleibt auch bei präparierten Kinder-Lektionen flüssig (10 Lektionen an den Grenzen)", () => {
  const lessons = Array.from({ length: 10 }, (_, n) => big(n)), now = new Date("2026-12-25T10:00:00Z");
  const progress = Object.fromEntries(lessons.map((l) => [l.id, { seen: [0], lastVisit: "2026-12-24T09:00:00.000Z", cards: {} }]));
  const run = () => { const t = performance.now(); picoRound(lessons, progress, now, "9-12"); waitingLesson(lessons, progress, now); return performance.now() - t; };
  const best = Math.min(run(), run(), run()); // der schnellste Lauf: eine ausgelastete Maschine zählt nicht als langsamer Code
  assert.ok(best < 1000, `${Math.round(best)} ms`); // vorher rund 1500 ms
});

test("A-3: dieselbe Zuordnung wie vorher: genauer Wortlaut vor Wörtern, ganze Wörter, nicht Wortteile", () => {
  const l = { steps: [{ title: "Überblick", lines: ["Raupe und Puppe"] }, { title: "Katzen", lines: ["Viele cats schlafen"] },
    { title: "Falter", lines: ["Die Raupe verwandelt sich in der Puppe in einen Schmetterling"] }] };
  assert.equal(cardStep(l, { front: "Wort?", back: "cat" }), -1);
  assert.equal(cardStep(l, { front: "Was tut die Raupe?", back: "Sie verwandelt sich in einen bunten Schmetterling, die Raupe" }), 2);
  assert.equal(cardStep(l, { front: "Was?", back: "Raupe und Puppe" }), 0);
});
