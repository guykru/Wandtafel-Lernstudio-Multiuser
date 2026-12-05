// Vertiefte Prüfung vom 5.12.2026 (Nachmittag), Abschnitt «Klein»: je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

// ---------- K1: veraltete Stellen wandern mit, wenn ein kaputter Schritt wegfällt ----------
test("K1: «outdated» wandert beim Wegfall eines kaputten Schritts mit; Schrittnummern ausserhalb fallen weg", () => {
  const l = sampleLesson();
  const raw = { ...l, sourceType: "document", steps: [l.steps[0], "kaputt", ...l.steps.slice(1, 5)],
    outdated: [{ step: 3, note: "Alt", url: "https://learn.microsoft.com/a" }, { step: 2, note: "Weg", url: "https://learn.microsoft.com/b" }, { step: 99, note: "Zu hoch", url: "https://learn.microsoft.com/c" }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps.length, 5);
  assert.deepEqual(lesson.outdated.map((x) => [x.step, x.note]), [[2, "Alt"]]);
});
