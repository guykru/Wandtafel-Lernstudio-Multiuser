// «Zeig mir, wo»: Aufgaben am Tafelbild und am Screenshot. Ohne Punkte, nur direkte Rückmeldung.
import { renderImageStep, revealSpot } from "./imageview.js";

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
  });
  return tasks;
}

export function renderQuiz(el, lesson, { imageUrl = () => "" } = {}) {
  const doc = el.ownerDocument;
  const tasks = buildTasks(lesson);
  el.replaceChildren();
  if (!tasks.length) return false;
  const taskEl = doc.createElement("p"); taskEl.className = "quiz-task hand"; taskEl.setAttribute("role", "status"); // die neue Aufgabe wird angesagt, der Fokus bleibt auf «Nächste Aufgabe» (neunte Prüfung, D5)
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
    {
      taskEl.textContent = `Klick auf die Stelle: «${t.label}»`;
      const holder = doc.createElement("div");
      stage.replaceChildren(holder);
      const url = imageUrl(step.image.assetId);
      renderImageStep(holder, step.image, { url, quiz: { onPick: (id) => {
        if (answered) return;
        answered = true;
        const picked = step.image.spots.find((s) => s.id === id);
        // Ruhige Darstellung, «Animationen aus» oder «Bewegung reduzieren»: die Stelle ist fest markiert statt blinkend, der Text sagt es ehrlich
        const still = ["calm", "no-anim"].some((c) => doc.documentElement.classList.contains(c)) || !!doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        const where = still ? "Die gesuchte Stelle ist markiert." : "Die gesuchte Stelle blinkt.";
        result.textContent = id === t.targetId ? "Richtig." : id ? `Das ist «${picked?.label || "ohne Beschriftung"}». ${where}` : `Daneben. ${where}`;
        renderImageStep(holder, step.image, { url });
        revealSpot(holder, t.targetId, id);
        next.focus(); // das Bild wurde neu gezeichnet, die Tastatur macht hier weiter
      } } });
    }
  }
  next.addEventListener("click", () => { i = i >= tasks.length ? 0 : i + 1; show(); });
  const bar = doc.createElement("div"); bar.className = "controls"; bar.appendChild(next);
  el.append(taskEl, stage, result, bar);
  show();
  return true;
}
