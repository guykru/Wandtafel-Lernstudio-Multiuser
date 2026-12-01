// Lernhilfe «Erklär es mir» (Idee 7, Modus «Lernen»): Man erklärt einen Schritt per Stimme oder Text, die Tafel zeichnet mit.
// Was man nennt, wird hell; was man auslässt, bleibt blass und ist nach «Fertig» rot gestrichelt. Ohne Aufruf von Claude.
import { wordsOf, findWord } from "./word-sync.js";
import { sceneOf } from "./schema.js";
import { miniBoard, elementNode } from "./board-mini.js";
import { rebuildSteps, stepPicker } from "./rebuild.js";

const named = (e) => (e?.type === "box" || e?.type === "icon") && String(e.label ?? "").trim() !== "";
// Welche Kästen und Symbole der Text beim Namen nennt (Wortanfang genügt, wie beim Erzählmodus).
export function mentioned(text, elements) {
  const words = wordsOf(text), out = new Set();
  if (!words.length) return out;
  for (const e of elements ?? []) if (named(e) && findWord(e.label, words)) out.add(e.id);
  return out;
}

export function renderExplainBoard(el, ctx, lesson, { goStep = () => {} } = {}) {
  const { h, doc, dictation, setDictTarget } = ctx, tr = (t) => ctx.translator?.text?.(t) ?? t;
  const steps = rebuildSteps(lesson);
  if (!steps.length) { el.replaceChildren(h("p", { class: "meta", text: "Dafür braucht ein Schritt mindestens drei Kästen auf der Tafel." })); return; }
  let index = steps[0], elements = [], svg = null, done = false;
  const boardBox = h("div", { class: "explain-board" }), msg = h("p", { class: "msg", role: "status" }), actions = h("div", { class: "controls" });
  const input = h("textarea", { id: "explain-board-input", rows: "3", maxlength: "2000", "aria-label": "Deine Erklärung", placeholder: "Erkläre den Schritt in deinen Worten …" });
  const mic = h("button", { type: "button", "data-act": "explain-board-mic", text: "Mikrofon" });
  mic.hidden = !dictation?.available;
  mic.addEventListener("click", () => {
    if (dictation.listening) { dictation.stop(); return; }
    // Das Diktat schreibt in dieses Feld, bis ein anderes Mikrofon es wieder für sich nimmt.
    setDictTarget?.({ text: (t) => { input.value = t; done = false; update(); }, state: (st) => { mic.textContent = st === "listening" ? "Stopp" : "Mikrofon"; mic.hidden = !dictation.available; } });
    dictation.start();
  });
  input.addEventListener("input", () => { done = false; update(); });
  const pick = (i) => { index = i; elements = sceneOf(lesson, i).elements.filter((e) => e.type !== "label"); svg = miniBoard(doc, { elements }, tr("Tafel zu deiner Erklärung")); boardBox.replaceChildren(svg); update(); };
  function update() {
    const said = mentioned(input.value, elements), all = elements.filter(named);
    for (const e of elements) {
      const g = elementNode(svg, e.id);
      if (!g) continue;
      g.classList.remove("said", "unsaid", "missed", "arrow-off");
      if (e.type === "arrow") g.classList.add(said.has(e.from) && said.has(e.to) ? "said" : "arrow-off");
      else if (named(e)) g.classList.add(said.has(e.id) ? "said" : done ? "missed" : "unsaid");
    }
    const missed = all.filter((e) => !said.has(e.id));
    msg.textContent = done ? (missed.length ? `Genannt: ${all.length - missed.length} von ${all.length}. Ausgelassen: ${missed.map((e) => e.label).join(", ")}.` : "Alles genannt. Die Tafel steht vollständig da.")
      : input.value.trim() ? "Die Tafel zeichnet mit, während du sprichst." : "Erkläre den Schritt in deinen Worten. Die Tafel zeichnet mit.";
    actions.replaceChildren(...[
      !done && input.value.trim() ? h("button", { type: "button", class: "primary", "data-act": "explain-board-done", text: "Fertig", onclick: () => { if (dictation?.listening) dictation.stop(); done = true; update(); actions.querySelector('[data-act="explain-board-new"]')?.focus?.(); } }) : null,
      done && missed.length ? h("button", { type: "button", "data-act": "explain-board-step", text: "Schritt nochmals ansehen", onclick: () => goStep(index) }) : null,
      input.value.trim() || done ? h("button", { type: "button", "data-act": "explain-board-new", text: "Neu", onclick: () => { input.value = ""; done = false; update(); input.focus?.(); } }) : null,
    ].filter(Boolean));
  }
  const picker = stepPicker(h, lesson, steps, (i) => { input.value = ""; done = false; pick(i); }, "explain-board-step-pick");
  el.replaceChildren(...[picker, boardBox, h("div", { class: "ask" }, input, mic), msg, actions].filter(Boolean));
  pick(index);
}
