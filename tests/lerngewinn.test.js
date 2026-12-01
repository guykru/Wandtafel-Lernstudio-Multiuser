// Lerntest vom 1.12.2026: Verbesserungen mit grösstem Lerngewinn (ohne sichtbare neue Abläufe).
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson } from "../src/schema.js";
import { alignReveals } from "../src/reveal-align.js";
import { LESSON_RULES } from "../src/generate.js";

const els = [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" }, { type: "box", id: "p", col: 2, row: 2, label: "Profil-Container" }, { type: "label", id: "n", col: 0, row: 3, text: "Merke" },
  { type: "arrow", id: "a1", from: "u", to: "s" }];
test("alignReveals: ein Kasten erscheint im Satz, der ihn nennt", () => {
  const lines = [
    { text: "Der Benutzer meldet sich am Session Host an.", reveal: ["u"] },
    { text: "Dort wird etwas eingehängt.", reveal: ["s", "p", "a1"] },
    { text: "Das ist der Profil-Container.", reveal: [] }];
  const out = alignReveals(lines, els);
  assert.deepEqual(out.map((l) => l.reveal), [["u", "s"], ["a1"], ["p"]]);
});
test("alignReveals: bleibt, wenn kein Satz das Element nennt, wenn der eigene Satz es nennt oder wenn Fokus oder Animation es brauchen", () => {
  const lines = [
    { text: "Drei Dinge spielen zusammen.", reveal: ["u", "n"], focus: "u" },
    { text: "Der Benutzer ist einer davon.", reveal: [] },
    { text: "Und der Session Host.", reveal: ["s"], anim: { type: "state", el: "s", sub: "an" } },
    { text: "Mehr nicht.", reveal: ["p"] }];
  const out = alignReveals(lines, els);
  assert.deepEqual(out.map((l) => l.reveal), [["u", "n"], [], ["s"], ["p"]]);
});
test("validateLesson richtet die Sätze aus; die Regeln verlangen Namen und Pfeilbedeutung", () => {
  const l = validateLesson({ title: "T", topic: "T", steps: [{ title: "S", scene: { elements: els }, lines: [
    { text: "Am Anfang steht etwas.", reveal: ["u", "s", "a1"] }, { text: "Der Session Host nimmt den Benutzer auf.", reveal: [] }] }] }).lesson;
  assert.deepEqual(l.steps[0].lines.map((x) => x.reveal), [["a1"], ["u", "s"]]);
  assert.match(LESSON_RULES, /nennt jedes Element, das bei ihm erscheint, beim Namen/);
  assert.match(LESSON_RULES, /Jeder Pfeil trägt ein "label"/);
});
