import test from "node:test";
import assert from "node:assert/strict";
import { buildTasks, renderQuiz } from "../src/quiz.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";

const three = { elements: [
  { type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "b", col: 2, row: 0, label: "Workspace" },
  { type: "box", id: "c", col: 4, row: 0, label: "Host Pool" }, { type: "arrow", id: "ab", from: "a", to: "b", label: "öffnet" },
  { type: "box", id: "d", col: 0, row: 2, label: "Benutzer" }, { type: "group", id: "g", col: 0, row: 0, colSpan: 6, rowSpan: 3, label: "Rahmen" } ] };
const lesson = () => { const raw = sampleLesson();
  raw.steps[0].scene = three;
  raw.steps[1] = { title: "Portal", image: { assetId: "abc123", alt: "Portal", spots: [
    { id: "s1", x: 10, y: 10, w: 10, h: 10, label: "Create", text: "", next: false }, { id: "s2", x: 50, y: 50, w: 10, h: 10, label: "Refresh", text: "", next: false },
    { id: "s3", x: 70, y: 70, w: 10, h: 10, label: "", text: "", next: false } ] }, lines: [{ text: "x", language: "de", reveal: [] }] };
  return validateLesson(raw).lesson; };
const btn = (el, t) => [...el.querySelectorAll("button")].find((b) => b.textContent === t);

test("buildTasks: Kästen mit eindeutiger Beschriftung auf Tafeln mit mindestens drei davon; Bilder ab zwei beschrifteten Stellen", () => {
  const tasks = buildTasks(lesson());
  assert.deepEqual(tasks.filter((t) => t.stepIndex === 0).map((t) => t.label).sort(), ["Host Pool", "Workspace"]);
  assert.deepEqual(tasks.filter((t) => t.stepIndex === 1).map((t) => [t.kind, t.label]), [["image", "Create"], ["image", "Refresh"]]);
  assert.equal(tasks.some((t) => t.stepIndex >= 2), false, "Tafeln mit nur zwei Kästen geben keine Aufgabe");
  assert.deepEqual(buildTasks(validateLesson(sampleLesson()).lesson), []);
});
test("Tafel-Aufgabe: Beschriftungen sind verdeckt; richtiger Klick wird bestätigt und deckt auf", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
  assert.match(el.querySelector(".quiz-task").textContent, /Klick auf: «(Workspace|Host Pool)»/);
  assert.doesNotMatch(el.querySelector("svg").textContent, /Workspace|Host Pool|Benutzer/);
  const wanted = /«(.+)»/.exec(el.querySelector(".quiz-task").textContent)[1];
  const id = wanted === "Workspace" ? "b" : "c";
  el.querySelector(`svg [data-el="${id}"]`).dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.match(el.querySelector(".quiz-result").textContent, /Richtig/);
  assert.match(el.querySelector("svg").textContent, /Workspace/);
});
test("Tafel-Aufgabe: falscher Klick sagt, was es war, und zeigt die richtige Stelle", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: () => "" });
  el.querySelector('svg [data-el="a"]').dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.match(el.querySelector(".quiz-result").textContent, /Das ist «Benutzer»/);
  assert.equal(el.querySelectorAll("svg .lit").length, 1);
});
test("Kästen sind in der Aufgabe per Tastatur wählbar", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: () => "" });
  const g = el.querySelector('svg [data-el="b"]');
  assert.equal(g.getAttribute("tabindex"), "0"); assert.equal(g.getAttribute("role"), "button");
  g.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(el.querySelector(".quiz-result").textContent.length > 0);
});
test("«Nächste Aufgabe» geht bis zur Bild-Aufgabe; dort zählt der Klick auf die Stelle oder daneben", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
  btn(el, "Nächste Aufgabe").click(); btn(el, "Nächste Aufgabe").click();
  assert.match(el.querySelector(".quiz-task").textContent, /Klick auf die Stelle: «Create»/);
  assert.equal(el.querySelector(".shot button.spot .num"), null, "keine Nummern, die die Lösung verraten");
  assert.equal(el.querySelector(".shot button.spot").getAttribute("aria-label"), "Stelle 1");
  el.querySelector(".shot img").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.match(el.querySelector(".quiz-result").textContent, /Daneben/);
  btn(el, "Nächste Aufgabe").click();
  el.querySelector('.shot [data-spot="s2"]').click();
  assert.match(el.querySelector(".quiz-result").textContent, /Richtig/);
  btn(el, "Nächste Aufgabe").click();
  assert.match(el.textContent, /Das waren alle Aufgaben/);
  assert.doesNotMatch(el.textContent, /Punkte|von 4 richtig/);
});
test("ohne Aufgaben zeigt renderQuiz nichts und meldet false", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  assert.equal(renderQuiz(el, validateLesson(sampleLesson()).lesson, {}), false);
  assert.equal(el.childNodes.length, 0);
});
