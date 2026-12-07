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

test("buildTasks: nur eigene Bilder ab zwei beschrifteten Stellen geben Aufgaben, Tafelbilder nie", () => {
  const tasks = buildTasks(lesson());
  assert.deepEqual(tasks.map((t) => [t.stepIndex, t.kind, t.label]), [[1, "image", "Create"], [1, "image", "Refresh"]]);
  assert.deepEqual(buildTasks(validateLesson(sampleLesson()).lesson), []);
});
test("Bild-Aufgabe: es zählt der Klick auf die Stelle oder daneben", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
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

test("nach der Antwort liegt der Fokus auf «Nächste Aufgabe»", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
  el.querySelector('.shot [data-spot="s1"]').click();
  assert.equal(w.document.activeElement, btn(el, "Nächste Aufgabe"));
});
test("falsche Stelle: nur die gesuchte ist markiert und blinkt, die gewählte gestrichelt (Guy 7.12.2026: «Es blinkt nicht»)", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
  el.querySelector('.shot [data-spot="s2"]').click();
  const shot = el.querySelector(".shot");
  assert.ok(shot.classList.contains("reveal"));
  assert.ok(shot.querySelector('[data-spot="s1"]').classList.contains("target"));
  assert.ok(shot.querySelector('[data-spot="s2"]').classList.contains("picked"));
  assert.equal(shot.querySelectorAll(".spot.target").length, 1);
  assert.equal(shot.querySelector('[data-spot="s3"]').className, "spot");
  assert.match(el.querySelector(".quiz-result").textContent, /Das ist «Refresh»\. Die gesuchte Stelle blinkt\./);
});
test("ruhige Darstellung: die gesuchte Stelle heisst «markiert», nicht «blinkt»", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  w.document.documentElement.classList.add("calm");
  renderQuiz(el, lesson(), { imageUrl: (id) => "/_blob/" + id });
  el.querySelector(".shot img").dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  assert.equal(el.querySelector(".quiz-result").textContent, "Daneben. Die gesuchte Stelle ist markiert.");
  assert.ok(el.querySelector('.shot [data-spot="s1"]').classList.contains("target"));
  assert.equal(el.querySelector(".shot .spot.picked"), null);
});
