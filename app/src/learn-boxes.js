// Zwei Kästen der Wandtafel im Modus «Lernen» (Lernideen Paket 1): «Heute»-Zeile mit den Wenn–dann-Plänen (plan.js)
// und das Bild «Gefühl und Ergebnis» (feel.js). draw(lessons) zeichnet beide neu.
import { plansDue, renderPlans } from "./plan.js";
import { feelSeries, renderFeel } from "./feel.js";
import { setPlan } from "./extras.js";

export function learnBoxes(ctx, { h, refresh }) {
  const { doc, state, now, learnMode, aid, openLesson, changeExtras } = ctx;
  const plansBox = h("section", { id: "plans", class: "note", "aria-label": "Deine Pläne" }), feelBox = h("section", { id: "feel", "aria-label": "Gefühl und Ergebnis" });
  plansBox.hidden = feelBox.hidden = true;
  const draw = (lessons) => {
    const plans = learnMode() && aid("aidPlan") ? plansDue(lessons, state.extras, state.progress, now()) : [];
    renderPlans(h, plansBox, plans, { open: (id) => openLesson(id, { play: true }), clear: (id) => { Promise.resolve(changeExtras?.(id, (x) => setPlan(x, null))).then(() => refresh(), () => {}); } });
    const feel = learnMode() && aid("aidFeel") ? feelSeries(state.extras) : [];
    feelBox.hidden = feel.length === 0;
    if (feel.length) renderFeel(doc, feelBox, feel); else feelBox.replaceChildren();
  };
  return { plansBox, feelBox, draw };
}
