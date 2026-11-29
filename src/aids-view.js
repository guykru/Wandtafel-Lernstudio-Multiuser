// Lernhilfen im Reiter «Üben» der Lektion (nur Modus «Lernen», einzeln abschaltbar): «Fehlersuche üben» und «Erklär es selbst».
import { renderTrouble } from "./trouble.js";
import { explainFeedback } from "./explain.js";

// goStep(i): öffnet Schritt i der Lektion. Liefert die aufklappbaren Bereiche (leer, wenn keine Hilfe zutrifft).
export function aidsPart(ctx, cur, lesson, { goStep = () => {} } = {}) {
  const { h, aid, sample, languageOf, clearMode, messageOf, onLesson } = ctx;
  const out = [];
  // Fehlersuche üben: aus den häufigen Fehlern in «In der Praxis», ohne Aufruf von Claude
  const pitfalls = (lesson.practice?.pitfalls ?? []).filter((p) => p?.symptom && (p.cause || p.fix));
  if (aid("aidTrouble") && pitfalls.length) {
    const body = h("div", {});
    const box = h("details", { id: "trouble", class: "selftest" }, h("summary", { text: pitfalls.length === 1 ? "Fehlersuche üben: 1 Fall" : `Fehlersuche üben: ${pitfalls.length} Fälle` }), body);
    box.addEventListener("toggle", () => { if (box.open && !body.firstChild) renderTrouble(body, pitfalls); });
    out.push(box);
  }
  // Erklär es selbst: eigene Worte, Rückmeldung von Claude (ein kurzer Aufruf)
  if (aid("aidExplain") && sample) {
    const input = h("textarea", { id: "explain-input", rows: "4", maxlength: "1500", "aria-label": "Deine Erklärung in eigenen Worten", placeholder: "Erklär in zwei, drei Sätzen, was du verstanden hast." });
    const msg = h("p", { class: "msg", role: "status" });
    const result = h("div", { id: "explain-result" });
    const list = (title, items, cls) => (items.length ? h("div", { class: `explain-list ${cls}` }, h("p", { class: "meta", text: title }), h("ul", { translate: "no" }, ...items.map((t) => h("li", { text: t })))) : null);
    const send = h("button", { type: "button", class: "primary", "data-act": "explain-send", text: "Rückmeldung holen", onclick: async () => {
      if (send.disabled) return;
      send.disabled = true; msg.textContent = "Claude liest deine Erklärung …"; result.replaceChildren();
      try {
        const f = await explainFeedback(sample, { lesson, text: input.value, language: languageOf(lesson), clear: clearMode() });
        if (!onLesson(cur) || !result.isConnected) return;
        msg.textContent = "";
        result.replaceChildren(...[list("Das stimmt", f.right, "ok"), list("Das fehlt noch", f.gaps, "gap"), list("Das stimmt so nicht", f.wrong, "bad"),
          f.step !== null ? h("p", {}, h("button", { type: "button", "data-act": "explain-step", onclick: () => goStep(f.step) }, h("span", { text: `Schritt ${f.step + 1} nochmals ansehen` }))) : null].filter(Boolean));
      } catch (e) { if (onLesson(cur)) msg.textContent = messageOf(e); } finally { send.disabled = false; }
    } });
    out.push(h("details", { id: "explain", class: "selftest" }, h("summary", { text: "Erklär es selbst" }),
      h("p", { class: "meta", text: "Schreib in eigenen Worten, was du aus der Lektion mitnimmst. Claude sagt dir, was stimmt, was fehlt und was nicht stimmt." }),
      input, h("div", { class: "controls" }, send), msg, result));
  }
  return out;
}
