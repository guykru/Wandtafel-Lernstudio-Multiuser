import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, parseLessonText, normalizeTitle, GRID, ICON_NAMES } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

test("gültige Lektion bleibt unverändert", () => {
  const { lesson, problems } = validateLesson(sampleLesson());
  assert.equal(problems.length, 0);
  assert.equal(lesson.steps.length, 5);
  assert.equal(lesson.steps[0].scene.elements.length, 3);
});
test("Schritt mit kaputter Szene wird Textschritt", () => {
  const raw = sampleLesson(); raw.steps[1].scene = "kaputt";
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(lesson.steps[1].scene.elements, []);
  assert.ok(lesson.steps[1].lines.length >= 1);
  assert.equal(problems.length, 1);
});
test("Element ausserhalb des Rasters wird entfernt, Pfeil ohne Ziel auch", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "box", id: "z", col: 9, row: 0, label: "x" });
  raw.steps[0].scene.elements.push({ type: "arrow", id: "ax", from: "a", to: "x" });
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].scene.elements.map((e) => e.id), ["a", "b", "ab"]);
  assert.equal(problems.length, 2);
});
test("Spans über den Rasterrand werden entfernt", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "group", id: "g", col: 4, row: 3, colSpan: 3, rowSpan: 2, label: "g" });
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].scene.elements.find((e) => e.id === "g"), undefined);
  assert.equal(GRID.cols, 6); assert.equal(GRID.rows, 4);
});
test("reveal-Ids, die es nicht gibt, werden gestrichen", () => {
  const raw = sampleLesson(); raw.steps[0].lines[0].reveal = ["a", "gibtsnicht"];
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].lines[0].reveal, ["a"]);
});
test("fehlende language wird 'de'", () => {
  const raw = sampleLesson(); delete raw.steps[0].lines[0].language; delete raw.cards[0].front.language;
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].lines[0].language, "de");
  assert.equal(lesson.cards[0].front.language, "de");
});
test("völlig unbrauchbare Eingabe ergibt 1 Textschritt mit Hinweis", () => {
  const { lesson } = validateLesson(null);
  assert.equal(lesson.steps.length, 1);
  assert.match(lesson.steps[0].lines[0].text, /konnte nicht dargestellt werden/);
  assert.equal(lesson.schemaVersion, 1);
});
test("abgeschnittenes JSON: parseLessonText gibt null", () => {
  assert.equal(parseLessonText('{"title":"AVD","steps":[{"ti'), null);
});
test("parseLessonText findet JSON in Zäunen und mit Vortext", () => {
  assert.deepEqual(parseLessonText('Hier:\n```json\n{"title":"A {x}"}\n```\nFertig'), { title: "A {x}" });
  assert.equal(parseLessonText("kein json"), null);
});
test("mehr als 8 Schritte werden auf 8 gekürzt", () => {
  const raw = sampleLesson(); raw.steps = [...raw.steps, ...raw.steps];
  assert.equal(validateLesson(raw).lesson.steps.length, 8);
});
test("unbekannter Demo-Typ wird null", () => {
  const raw = sampleLesson(); raw.steps[0].demo = { type: "quiz" };
  assert.equal(validateLesson(raw).lesson.steps[0].demo, null);
});
test("gültige toggle- und window-Demo bleiben erhalten", () => {
  const raw = sampleLesson();
  raw.steps[0].demo = { type: "toggle", prompt: "p", switches: [{ id: "s", label: "L", on: false }],
    outcomes: [{ when: { s: true }, text: "t", highlight: ["a", "nix"] }], fallback: "f" };
  raw.steps[1].demo = { type: "window", title: "Host Pool", start: "s1",
    screens: [{ id: "s1", heading: "h", fields: [{ label: "l", value: "v" }], buttons: [{ label: "Weiter", goto: null, note: "n" }] }] };
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.steps[0].demo.type, "toggle");
  assert.deepEqual(lesson.steps[0].demo.outcomes[0].highlight, ["a"]);
  assert.equal(lesson.steps[1].demo.screens.length, 1);
});
test("weniger als 5 Schritte ist erlaubt, wird aber gemeldet", () => {
  const raw = sampleLesson(); raw.steps = raw.steps.slice(0, 2);
  const { lesson, problems } = validateLesson(raw);
  assert.equal(lesson.steps.length, 2); assert.equal(problems.length, 1);
});
test("Quellen ohne https werden entfernt, Titel bleibt Text", () => {
  const raw = sampleLesson();
  raw.sources = [{ title: "ok", url: "https://learn.microsoft.com/x" }, { title: "bad", url: "javascript:alert(1)" }];
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.sources, [{ title: "ok", url: "https://learn.microsoft.com/x" }, { title: "bad", url: "" }]);
});
test("normalizeTitle", () => {
  assert.equal(normalizeTitle("  Scaling   Plan "), "scaling plan");
  assert.equal(normalizeTitle("Übersicht"), "übersicht");
});
test("Symbol an einem Kasten bleibt erhalten; unbekanntes Symbol fällt weg, der Kasten bleibt", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements[0].icon = "user";
  raw.steps[0].scene.elements[1].icon = "raumschiff";
  const { lesson, problems } = validateLesson(raw);
  assert.equal(lesson.steps[0].scene.elements[0].icon, "user");
  assert.equal("icon" in lesson.steps[0].scene.elements[1], false);
  assert.equal(lesson.steps[0].scene.elements.length, 3);
  assert.equal(problems.length, 0);
});
test("freistehendes Symbol: gültig bleibt es, mit unbekanntem Namen wird es ein Kasten", () => {
  const raw = sampleLesson();
  raw.steps[0].scene.elements.push({ type: "icon", id: "c", col: 4, row: 2, icon: "cloud", label: "Azure" });
  raw.steps[0].scene.elements.push({ type: "icon", id: "d", col: 5, row: 2, icon: "ufo", label: "Etwas" });
  raw.steps[0].scene.elements.push({ type: "arrow", id: "bc", from: "b", to: "c" });
  const els = validateLesson(raw).lesson.steps[0].scene.elements;
  const c = els.find((e) => e.id === "c"), d = els.find((e) => e.id === "d");
  assert.deepEqual([c.type, c.icon, c.label], ["icon", "cloud", "Azure"]);
  assert.deepEqual([d.type, d.label, d.icon], ["box", "Etwas", undefined]);
  assert.ok(els.find((e) => e.id === "bc"), "Pfeil auf ein Symbol ist erlaubt");
  assert.ok(ICON_NAMES.includes("server") && ICON_NAMES.length >= 20);
});
test("next: Tipps bleiben erhalten, höchstens 5, Leeres fällt weg", () => {
  const raw = sampleLesson();
  raw.next = [{ topic: " Windows 365 ", why: "Alternative zu AVD" }, { topic: "" }, "kaputt", ...Array.from({ length: 6 }, (_, i) => ({ topic: "T" + i }))];
  const { lesson } = validateLesson(raw);
  assert.equal(lesson.next.length, 5);
  assert.deepEqual(lesson.next[0], { topic: "Windows 365", why: "Alternative zu AVD" });
  assert.deepEqual(lesson.next[1], { topic: "T0", why: "" });
  assert.deepEqual(validateLesson(sampleLesson()).lesson.next, []);
});
