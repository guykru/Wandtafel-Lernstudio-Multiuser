// Gesamtbild: das Bild des ersten Tafelschritts einblenden, um ein Detail einzuordnen (aus lesson-view.js ausgelagert, 6.12.2026).
import { sceneOf } from "./schema.js";
import { renderScene, revealAll } from "./scene.js";
import { settle } from "./anim.js";
import { stepLabel } from "./branch-view.js";

export function overviewPart(ctx, lesson) {
  const { h, doc, SVG_NS } = ctx;
  const overviewBox = h("div", { id: "overview-box" });
  const overviewBtn = h("button", { type: "button", "data-act": "overview", "aria-pressed": "false", text: "Gesamtbild zeigen", onclick: () => {
    if (overviewBox.firstChild) { overviewBox.replaceChildren(); overviewBtn.setAttribute("aria-pressed", "false"); overviewBtn.textContent = "Gesamtbild zeigen"; return; }
    const first = lesson.steps.findIndex((st) => !st.image);
    const mini = doc.createElementNS(SVG_NS, "svg"); mini.setAttribute("class", "board mini"); mini.setAttribute("role", "img"); mini.setAttribute("aria-label", "Gesamtbild der Lektion"); mini.setAttribute("data-ui-label", ""); mini.setAttribute("translate", "no");
    renderScene(mini, sceneOf(lesson, first)); revealAll(mini); settle(mini, lesson, first);
    overviewBox.replaceChildren(h("div", { class: "note" }, h("p", { class: "meta", text: `Gesamtbild aus Schritt ${stepLabel(lesson, first)}: ${lesson.steps[first].title}` }), mini));
    overviewBtn.setAttribute("aria-pressed", "true"); overviewBtn.textContent = "Gesamtbild ausblenden";
  } });
  overviewBtn.hidden = lesson.steps.findIndex((st) => !st.image) < 0;
  return { overviewBox, overviewBtn };
}
