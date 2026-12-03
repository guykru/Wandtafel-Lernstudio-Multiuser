// Recherche für Lektionen aus eigenen Unterlagen (Design 3.12.2026, Mockup Variante B): Dialog mit Suchbegriffen und Anzeige der veralteten Stellen.
import { termProblem, cleanTerms, suggestTerms } from "./verify.js";

// Dialog «Unterlage mit Recherche prüfen»: Nur die bestätigten Begriffe gehen ins Web. Ohne Begriff startet nichts.
// button: Knopf in der Kopfzeile (Fokus kommt dorthin zurück). start(terms): legt den Auftrag an und startet den Task.
export function verifyDialog(ctx, lesson, { button, start, say }) {
  const { h, sample, messageOf } = ctx;
  const box = h("div", { id: "verify-box" });
  let terms = [], alive = 0;
  const close = (focus = true) => { alive++; box.replaceChildren(); if (focus) button().focus?.({ preventScroll: true }); };
  function open() {
    const my = ++alive;
    terms = cleanTerms(lesson.verifyTerms);
    const msg = h("p", { id: "verify-msg", class: "msg", role: "status" });
    const list = h("ul", { class: "verify-terms", "aria-label": "Suchbegriffe" });
    const input = h("input", { id: "verify-term", type: "text", maxlength: "60", autocomplete: "off", "aria-label": "Suchbegriff", placeholder: "Begriff ergänzen" });
    const draw = (focusAt = -1) => {
      list.replaceChildren(...terms.map((t, i) => h("li", { class: "verify-term" }, h("span", { translate: "no", text: t }),
        h("button", { type: "button", class: "x", "data-act": "term-remove", "data-term": t, "aria-label": `Begriff entfernen: ${t}`, text: "✕", onclick: () => {
          terms.splice(i, 1); draw(Math.min(i, terms.length - 1)); msg.textContent = `«${t}» entfernt.`;
          if (!terms.length) input.focus();
        } }))));
      if (focusAt >= 0) list.querySelectorAll("button")[focusAt]?.focus();
    };
    const add = () => {
      const t = input.value, why = termProblem(t);
      if (why) { msg.textContent = why; input.focus(); return; }
      if (terms.length >= 8) { msg.textContent = "Höchstens 8 Suchbegriffe."; return; }
      if (terms.some((x) => x.toLowerCase() === t.trim().toLowerCase())) { msg.textContent = "Den Begriff gibt es schon."; input.value = ""; return; }
      terms.push(t.trim()); input.value = ""; msg.textContent = ""; draw(); input.focus();
    };
    input.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); add(); } });
    let busy = false;
    const startBtn = h("button", { type: "button", class: "primary", "data-act": "verify-start", text: "Recherche starten", onclick: async () => {
      if (busy) return;
      if (!terms.length) { msg.textContent = "Gib mindestens einen Suchbegriff an."; input.focus(); return; }
      busy = true; startBtn.setAttribute("aria-disabled", "true");
      try { const chosen = [...terms]; close(); await start(chosen); }
      catch (e) { say(messageOf(e)); } finally { busy = false; startBtn.setAttribute("aria-disabled", "false"); }
    } });
    const title = h("h3", { id: "verify-title", tabindex: "-1", text: "Unterlage mit Recherche prüfen" });
    const dlg = h("section", { id: "verify-dialog", class: "verify-dialog", role: "dialog", "aria-labelledby": "verify-title" },
      title,
      h("div", { class: "verify-cols" },
        h("div", {}, h("h4", { text: "Das bleibt" }), h("p", { text: "Die Schritte, Texte und Tafelbilder aus deiner Unterlage. Die Recherche schreibt die Lektion nicht neu." })),
        h("div", {}, h("h4", { text: "Das kommt dazu" }), h("p", { text: "Abgleich mit Hersteller-Quellen, Markierung veralteter Stellen, aktuelle Probleme, «In der Praxis» und die Quellen dazu." }))),
      h("h4", { text: "Das geht ins Web: nur diese Suchbegriffe" }),
      h("p", { class: "meta", text: "Kein Satz aus der Unterlage verlässt die App. Entfern, was nicht hinaus soll." }),
      list,
      h("div", { class: "controls" }, input, h("button", { type: "button", "data-act": "term-add", text: "Begriff hinzufügen", onclick: add })),
      h("p", { class: "meta", text: "Nie vorgeschlagen: Namen von Personen, Firmen und Kunden, Servernamen, Adressen, IP-Adressen, Kennwörter." }),
      h("div", { class: "controls" }, startBtn, h("button", { type: "button", "data-act": "verify-cancel", text: "Abbrechen", onclick: () => close() })),
      h("p", { class: "meta", text: "Startet den Recherche-Task und braucht Claude-Kontingent." }),
      msg);
    dlg.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); } });
    box.replaceChildren(dlg);
    draw();
    title.focus();
    // Ohne bestätigte Begriffe schlägt Claude welche vor; scheitert das, tippt Guy selbst.
    if (!terms.length && sample) {
      msg.textContent = "Claude schlägt Suchbegriffe vor …";
      suggestTerms(sample, lesson).then((got) => {
        if (my !== alive) return;
        if (!terms.length) { terms = got; draw(); }
        msg.textContent = got.length ? "" : "Kein Vorschlag. Gib die Suchbegriffe selbst ein.";
      });
    }
  }
  return { el: box, open, close };
}
