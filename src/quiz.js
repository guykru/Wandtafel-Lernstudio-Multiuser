// «Zeig mir, wo»: Aufgaben am Tafelbild und am Screenshot. Ohne Punkte, nur direkte Rückmeldung.
import { renderScene, revealAll, highlight } from "./scene.js";
import { renderImageStep, pulseSpots } from "./imageview.js";

const MAX_PER_STEP = 3;
const uniqueLabels = (items, labelOf) => {
  const count = new Map();
  for (const it of items) { const l = labelOf(it).trim(); if (l) count.set(l, (count.get(l) ?? 0) + 1); }
  return items.filter((it) => { const l = labelOf(it).trim(); return l && count.get(l) === 1; });
};

export function buildTasks(lesson) {
  const tasks = [];
  (lesson?.steps ?? []).forEach((step, stepIndex) => {
    if (step.image) {
      const spots = uniqueLabels(step.image.spots, (s) => s.label);
      if (spots.length >= 2) for (const s of spots.slice(0, MAX_PER_STEP)) tasks.push({ stepIndex, kind: "image", targetId: s.id, label: s.label.trim() });
      return;
    }
    const boxes = step.scene.elements.filter((e) => e.type === "box" || e.type === "icon");
    const unique = uniqueLabels(boxes, (e) => e.label ?? "");
    if (boxes.length >= 3 && unique.length >= 2) for (const e of unique.slice(0, MAX_PER_STEP)) tasks.push({ stepIndex, kind: "scene", targetId: e.id, label: e.label.trim() });
  });
  return tasks;
}

// Dieselbe Tafel, aber ohne alles, was die Lösung verrät.
function blankScene(scene) {
  return { elements: scene.elements.map((e) => {
    if (e.type === "arrow") return { type: "arrow", id: e.id, from: e.from, to: e.to };
    if (e.type === "label") return { ...e, text: "" };
    if (e.type === "group") return { ...e, label: "" };
    return { type: "box", id: e.id, col: e.col, row: e.row, colSpan: e.colSpan, rowSpan: e.rowSpan, label: "?" };
  }) };
}

export function renderQuiz(el, lesson, { imageUrl = () => "" } = {}) {
  const doc = el.ownerDocument;
  const tasks = buildTasks(lesson);
  el.replaceChildren();
  if (!tasks.length) return false;
  const NS = "http://www.w3.org/2000/svg";
  const taskEl = doc.createElement("p"); taskEl.className = "quiz-task hand";
  const stage = doc.createElement("div");
  const result = doc.createElement("p"); result.className = "quiz-result"; result.setAttribute("aria-live", "polite");
  const next = doc.createElement("button"); next.type = "button"; next.textContent = "Nächste Aufgabe";
  let i = 0;

  function show() {
    result.textContent = "";
    if (i >= tasks.length) {
      taskEl.textContent = "Das waren alle Aufgaben.";
      stage.replaceChildren();
      next.textContent = "Nochmals von vorn";
      return;
    }
    next.textContent = "Nächste Aufgabe";
    const t = tasks[i], step = lesson.steps[t.stepIndex];
    let answered = false;
    if (t.kind === "scene") {
      taskEl.textContent = `Klick auf: «${t.label}»`;
      const svg = doc.createElementNS(NS, "svg"); svg.setAttribute("class", "board quiz");
      stage.replaceChildren(svg);
      renderScene(svg, blankScene(step.scene)); revealAll(svg);
      const boxes = step.scene.elements.filter((e) => e.type === "box" || e.type === "icon");
      const answer = (id) => {
        if (answered) return;
        answered = true;
        const picked = boxes.find((e) => e.id === id);
        result.textContent = id === t.targetId ? "Richtig." : `Das ist «${picked?.label || "ohne Beschriftung"}». Die gesuchte Stelle ist hervorgehoben.`;
        renderScene(svg, step.scene); revealAll(svg); highlight(svg, [t.targetId]);
      };
      boxes.forEach((e, n) => {
        const g = [...svg.querySelectorAll("[data-el]")].find((x) => x.getAttribute("data-el") === e.id);
        if (!g) return;
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", `Kasten ${n + 1}`);
        g.addEventListener("click", () => answer(e.id));
        g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); answer(e.id); } });
      });
    } else {
      taskEl.textContent = `Klick auf die Stelle: «${t.label}»`;
      const holder = doc.createElement("div");
      stage.replaceChildren(holder);
      const url = imageUrl(step.image.assetId);
      renderImageStep(holder, step.image, { url, quiz: { onPick: (id) => {
        if (answered) return;
        answered = true;
        const picked = step.image.spots.find((s) => s.id === id);
        result.textContent = id === t.targetId ? "Richtig." : id ? `Das ist «${picked?.label || "ohne Beschriftung"}». Die gesuchte Stelle blinkt.` : "Daneben. Die gesuchte Stelle blinkt.";
        renderImageStep(holder, step.image, { url });
        pulseSpots(holder, [t.targetId]);
      } } });
    }
  }
  next.addEventListener("click", () => { i = i >= tasks.length ? 0 : i + 1; show(); });
  const bar = doc.createElement("div"); bar.className = "controls"; bar.appendChild(next);
  el.append(taskEl, stage, result, bar);
  show();
  return true;
}
