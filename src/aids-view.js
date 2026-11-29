// Lernhilfen im Reiter «Üben» der Lektion (nur Modus «Lernen», einzeln abschaltbar): «Fehlersuche üben», «Erklär es selbst» und «Multiple Choice».
import { renderTrouble } from "./trouble.js";
import { explainFeedback } from "./explain.js";
import { generateQuiz, renderMc } from "./mc.js";
import { setQuiz } from "./extras.js";

// goStep(i): öffnet Schritt i der Lektion. Liefert { nodes, sync }: die aufklappbaren Bereiche und sync(), das sie nach Modus und Einstellungen
// zeigt oder versteckt und die Zahl der sichtbaren zurückgibt (so gilt ein Moduswechsel sofort, ohne die Lektion neu aufzubauen).
export function aidsPart(ctx, cur, lesson, { goStep = () => {} } = {}) {
  const { h, aid, sample, languageOf, clearMode, messageOf, onLesson, extrasOf, changeExtras } = ctx;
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
  // Multiple Choice: Claude schreibt die Fragen beim ersten Aufklappen einmal; danach kommen sie aus dem Speicher.
  if (sample || extrasOf(cur.id).quiz.length) {
    const body = h("div", {}), msg = h("p", { class: "msg", role: "status" });
    let busy = false;
    const show = () => { msg.textContent = ""; renderMc(body, extrasOf(cur.id).quiz, { onAgain: show, onNew: sample ? () => make() : null }); };
    const make = async () => {
      if (busy || !aid("aidQuiz")) return; // nur im Modus «Lernen»
      busy = true; body.replaceChildren(); msg.textContent = "Claude schreibt die Fragen …";
      try {
        const quiz = await generateQuiz(sample, { lesson, language: languageOf(lesson), clear: clearMode() });
        if (!aid("aidQuiz")) { if (onLesson(cur)) msg.textContent = ""; return; } // inzwischen im Modus «Entdecken»: nichts speichern, nichts zeigen
        await changeExtras(cur.id, (x) => setQuiz(x, quiz));
        if (onLesson(cur) && body.isConnected) show();
      } catch (e) {
        if (!onLesson(cur)) return;
        msg.textContent = messageOf(e);
        body.replaceChildren(h("div", { class: "controls" }, h("button", { type: "button", "data-act": "mc-retry", text: "Nochmals versuchen", onclick: () => make() })));
      } finally { busy = false; }
    };
    const box = h("details", { id: "mc", class: "selftest" }, h("summary", { text: "Multiple Choice" }),
      h("p", { class: "meta", text: "Auswahlfragen zur Lektion. Claude schreibt sie beim ersten Öffnen einmal; danach bleiben sie gespeichert." }), body, msg);
    box.addEventListener("toggle", () => { if (!box.open || body.firstChild || busy || !aid("aidQuiz")) return; if (extrasOf(cur.id).quiz.length) show(); else make(); });
    out.push(box); keys.set(box, "aidQuiz");
  }
  const sync = () => { let n = 0; for (const [box, key] of keys) { box.hidden = !aid(key); if (!box.hidden) n++; } return n; };
  sync();
  return { nodes: out, sync };
}
