// Unterer Teil einer Lektion im Stil der Wandtafel: Begriffe als Kasten mit Zeilen, «Wie weiter?» als Tippkarten,
// «Wird erwähnt in» als kompakte Zeile, «Bild als neuen Schritt hinzufügen» zugeklappt, «Lektion löschen» zuunterst.
import { normalizeTitle } from "./schema.js";

export function lowerPart(ctx, { lesson, branch, backBox, addBox, deleteBtn, watchBox = null }) {
  const { h, allLessons } = ctx;
  const out = [];
  if (lesson.terms.length) {
    const n = lesson.terms.length;
    const list = h("dl", { id: "glossary", class: "chips glossary", translate: "no" },
      ...lesson.terms.flatMap((t) => [h("dt", {}, h("button", { type: "button", class: "chip", text: t.term, onclick: () => branch(t.term) })), h("dd", { text: t.hint || "" })]));
    out.push(h("section", { id: "terms", class: "low-box", "aria-labelledby": "terms-head" },
      h("div", { class: "box-head" }, h("h3", { class: "hand", id: "terms-head", text: "Begriffe zum Vertiefen" }), h("span", { class: "meta", text: n === 1 ? "1 Begriff" : `${n} Begriffe` })), list));
  }
  if (lesson.next.length) {
    const known = new Set(allLessons().flatMap((l) => [normalizeTitle(l.title), normalizeTitle(l.topic)]));
    out.push(h("section", { id: "next", class: "low-box", "aria-label": "Tipps zum Weiterlernen" },
      h("div", { class: "box-head" }, h("h3", { class: "hand", text: "Wie weiter?" })),
      h("div", { class: "tips" }, ...lesson.next.map((t) => {
        const label = known.has(normalizeTitle(t.topic)) ? "Öffnen" : "Lektion erstellen";
        return h("div", { class: "tip-card" },
          h("strong", { class: "tip-title", translate: "no", text: t.topic }), h("span", { class: "meta tip-why", translate: "no", text: t.why || "" }),
          h("button", { type: "button", class: "tip", "aria-label": `${label}: ${t.topic}`, text: label, onclick: async (ev) => { const b = ev.currentTarget; if (b.getAttribute("aria-disabled") === "true") return; b.setAttribute("aria-disabled", "true"); /* behält den Fokus */ try { await branch(t.topic); } finally { b.setAttribute("aria-disabled", "false"); } } }));
      }))));
  }
  if (watchBox) out.push(watchBox);
  if (backBox) out.push(backBox);
  if (addBox) { const d = h("details", { id: "add-image", class: "low-add" }, h("summary", { text: "Bild als neuen Schritt hinzufügen" }), addBox); d.hidden = !!addBox.hidden; out.push(d); } // solange die Lektion entsteht: ganz verborgen
  out.push(h("p", { class: "low-delete" }, deleteBtn));
  return out;
}
