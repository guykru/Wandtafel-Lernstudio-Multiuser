// Drei Kästen der Wandtafel im Modus «Lernen» (Lernideen Paket 1): «Heute»-Zeile mit den Wenn–dann-Plänen (plan.js)
// das Bild «Gefühl und Ergebnis» (feel.js) und «Meine Fehler» (ideen4-view.js). draw(lessons) zeichnet alle neu.
import { plansDue, renderPlans } from "./plan.js";
import { feelSeries, renderFeel } from "./feel.js";
import { setPlan } from "./extras.js";
import { errorsList } from "./ideen4-view.js"; // Fehlerheft (vierte Ideenrunde)

export function learnBoxes(ctx, { h, refresh }) {
  const { doc, state, now, learnMode, aid, openLesson, changeExtras } = ctx;
  const plansBox = h("section", { id: "plans", class: "note", "aria-label": "Deine Pläne" }), feelBox = h("section", { id: "feel", "aria-label": "Gefühl und Ergebnis" });
  plansBox.hidden = feelBox.hidden = true;
  const errorsCtx = { ...ctx, h, extrasOf: (id) => state.extras?.[id] ?? {},
    changeExtras: (id, fn) => Promise.resolve(changeExtras?.(id, fn)).then(() => refresh()) };
  // letzter Fehler weg: der Kasten verschwindet, der Fokus geht auf die Ansicht statt verloren (Prüfung PR 270, B-4)
  const errors = errorsList(errorsCtx, { max: 3, onEmpty: () => doc.querySelector("#view")?.focus?.({ preventScroll: true }) });
  const draw = (lessons) => {
    const plans = learnMode() && aid("aidPlan") ? plansDue(lessons, state.extras, state.progress, now()) : [];
    renderPlans(h, plansBox, plans, { open: (id) => openLesson(id, { play: true }), clear: (id) => { Promise.resolve(changeExtras?.(id, (x) => setPlan(x, null))).then(() => refresh(), () => {}); } });
    const feel = learnMode() && aid("aidFeel") ? feelSeries(state.extras) : [];
    feelBox.hidden = feel.length === 0;
    if (feel.length) renderFeel(doc, feelBox, feel); else feelBox.replaceChildren();
    if (!errors.el.parentNode) plansBox.after(errors.el); // «Meine Fehler» steht in der Zeile «Heute» gleich nach den Plänen
    errors.draw();
  };
  return { plansBox, feelBox, errorsBox: errors.el, draw };
}
