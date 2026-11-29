// Lernhilfen im Reiter «Üben» der Lektion (nur Modus «Lernen», einzeln abschaltbar): «Fehlersuche üben» und «Erklär es selbst».
import { renderTrouble } from "./trouble.js";
import { explainFeedback } from "./explain.js";

// goStep(i): öffnet Schritt i der Lektion. Liefert { nodes, sync }: die aufklappbaren Bereiche und sync(), das sie nach Modus und Einstellungen
// zeigt oder versteckt und die Zahl der sichtbaren zurückgibt (so gilt ein Moduswechsel sofort, ohne die Lektion neu aufzubauen).
export function aidsPart(ctx, cur, lesson, { goStep = () => {} } = {}) {
  const { h, aid, sample, languageOf, clearMode, messageOf, onLesson } = ctx;
  const out = [], keys = new Map();
  // Fehlersuche üben: aus den häufigen Fehlern in «In der Praxis», ohne Aufruf von Claude
  const pitfalls = (lesson.practice?.pitfalls ?? []).filter((p) => p?.symptom && (p.cause || p.fix));
  if (pitfalls.length) {
    const body = h("div", {});
    const box = h("details", { id: "trouble", class: "selftest" }, h("summary", { text: pitfalls.length === 1 ? "Fehlersuche üben: 1 Fall" : `Fehlersuche üben: ${pitfalls.length} Fälle` }), body);
    box.addEventListener("toggle", () => { if (box.open && !body.firstChild) renderTrouble(body, pitfalls); });
    out.push(box); keys.set(box, "aidTrouble");
  }
  // Erklär es selbst: eigene Worte, Rückmeldung von Claude (ein kurzer Aufruf)
  if (sample) {
    const input = h("textarea", { id: "explain-input", rows: "4", maxlength: "1500", "aria-label": "Deine Erklärung in eigenen Worten", placeholder: "Erklär in zwei, drei Sätzen, was du verstanden hast." });
    const msg = h("p", { class: "msg", role: "status" });
    const result = h("div", { id: "explain-result", "aria-live": "polite" });
    const list = (title, items, cls) => (items.length ? h("div", { class: `explain-list ${cls}` }, h("p", { class: "meta", text: title }), h("ul", { translate: "no" }, ...items.map((t) => h("li", { text: t })))) : null);
    const send = h("button", { type: "button", class: "primary", "data-act": "explain-send", text: "Rückmeldung holen", onclick: async () => {
      if (send.disabled || !aid("aidExplain")) return; // nur im Modus «Lernen»
      send.disabled = true; msg.textContent = "Claude liest deine Erklärung …"; result.replaceChildren();
      try {
        const f = await explainFeedback(sample, { lesson, text: input.value, language: languageOf(lesson), clear: clearMode() });
        if (!onLesson(cur) || !result.isConnected) return;
        msg.textContent = "";
        result.replaceChildren(...[list("Das stimmt", f.right, "ok"), list("Das fehlt noch", f.gaps, "gap"), list("Das stimmt so nicht", f.wrong, "bad"),
          f.step !== null ? h("p", {}, h("button", { type: "button", "data-act": "explain-step", onclick: () => goStep(f.step) }, h("span", { text: `Schritt ${f.step + 1} nochmals ansehen` }))) : null].filter(Boolean));
      } catch (e) { if (onLesson(cur)) msg.textContent = messageOf(e); } finally { send.disabled = false; }
    } });
    const box = h("details", { id: "explain", class: "selftest" }, h("summary", { text: "Erklär es selbst" }),
      h("p", { class: "meta", text: "Schreib in eigenen Worten, was du aus der Lektion mitnimmst. Claude sagt dir, was stimmt, was fehlt und was nicht stimmt." }),
      input, h("div", { class: "controls" }, send), msg, result);
    out.push(box); keys.set(box, "aidExplain");
  }
  const sync = () => { let n = 0; for (const [box, key] of keys) { box.hidden = !aid(key); if (!box.hidden) n++; } return n; };
  sync();
  return { nodes: out, sync };
}
