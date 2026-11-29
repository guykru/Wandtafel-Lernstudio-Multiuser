// «Meine Notizen» in der Lektion: Antworten auf eigene Fragen, am Schritt gespeichert. Sie bleiben, wenn die Lektion neu gefasst wird.
import { addNote, removeNote } from "./extras.js";

export function notesPart(ctx, cur, lesson, { goStep = () => {}, onChange = () => {} } = {}) {
  const { h, extrasOf, changeExtras, messageOf, now, onLesson } = ctx;
  const box = h("section", { id: "notes", "aria-label": "Meine Notizen" });
  const msg = h("p", { class: "msg", role: "status" });
  const draw = () => {
    const notes = extrasOf(cur.id).notes;
    box.hidden = notes.length === 0;
    onChange(notes.length);
    box.replaceChildren(h("h3", { class: "hand", tabindex: "-1", text: "Meine Notizen" }), ...notes.map((n) => {
      const inRange = n.step < lesson.steps.length;
      const del = h("button", { type: "button", "data-act": "note-delete", text: "Notiz löschen", onclick: async () => {
        if (del.getAttribute("data-sure") !== "1") { del.setAttribute("data-sure", "1"); del.textContent = "Wirklich löschen"; return; }
        try { await changeExtras(cur.id, (x) => removeNote(x, n.id)); if (onLesson(cur)) { draw(); (box.querySelector('[data-act="note-delete"]') ?? box.ownerDocument.getElementById("ask-input"))?.focus?.(); } } catch (e) { msg.textContent = messageOf(e); }
      } });
      return h("div", { class: "note", "data-note": n.id },
        inRange ? h("button", { type: "button", class: "chip", "data-act": "note-step", onclick: () => goStep(n.step) }, h("span", { text: `Schritt ${n.step + 1}` }), n.stepTitle ? h("span", { translate: "no", text: ` – ${n.stepTitle}` }) : null)
          : (n.stepTitle ? h("p", { class: "meta", translate: "no", text: n.stepTitle }) : null),
        h("p", { class: "hand", translate: "no", text: n.question }), h("p", { class: "answer", translate: "no", text: n.answer }), h("div", { class: "controls" }, del));
    }), msg);
  };
  draw();
  // Knopf unter einer Antwort: speichert Frage und Antwort am Schritt, in dem sie gestellt wurde.
  const keepButton = (question, answer, stepIndex) => {
    const b = h("button", { type: "button", "data-act": "note-keep", text: "Als Notiz speichern", onclick: async () => {
      b.disabled = true;
      try {
        await changeExtras(cur.id, (x) => addNote(x, { step: stepIndex, stepTitle: lesson.steps[stepIndex]?.title ?? "", question, answer }, now()));
        b.textContent = "Notiz gespeichert";
        if (onLesson(cur)) draw();
      } catch (e) { b.disabled = false; msg.textContent = messageOf(e); box.hidden = false; }
    } });
    return b;
  };
  return { box, keepButton };
}
