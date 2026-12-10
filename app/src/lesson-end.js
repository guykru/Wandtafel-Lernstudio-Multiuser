import { stepLabel } from "./branch-view.js";
import { planBlock } from "./plan.js";
// Abschluss der Lektion (Paket B, Variante A): nach dem letzten Schritt eine Karte unter der Tafel.
// Kernpunkte (die Schritte), kurze Abrufübung, nächstes Thema und was mit den Karteikarten geschieht.

export function endCard(ctx, { lesson, cards: cardsNow, onTest, onNext }) {
  const { h, doc, keepSetting, learnMode, state } = ctx;
  const box = h("section", { id: "lesson-end", class: "lesson-end", "aria-labelledby": "lesson-end-head" }); // keine Live-Region: Liste und Knöpfe würden sonst ganz vorgelesen
  box.hidden = true;
  const offerOn = () => state.settings?.learnOffer !== false;
  let cards = [];
  // Die Zeile mit dem Angebot verschwindet samt Knopf: der Fokus geht auf den ersten Knopf der Karte, sonst auf die Überschrift (Prüfung 14)
  const gone = (line) => { const had = line.contains(doc.activeElement); line.remove(); if (!had) return; const head = box.querySelector("#lesson-end-head"); (box.querySelector(".controls button") ?? head)?.focus?.(); };
  const cardsLine = () => {
    const n = cards.length;
    if (!n) return null;
    if (learnMode()) return h("p", { class: "meta", text: n === 1 ? "Die Karte dieser Lektion ist jetzt in der Wiederholung." : `Die ${n} Karten dieser Lektion sind jetzt in der Wiederholung.` });
    if (!offerOn()) return null;
    // Modus Entdecken: einmal anbieten, was die verteilte Wiederholung bringt – ohne den Modus aufzudrängen.
    const line = h("p", { class: "meta end-offer" },
      h("span", { text: n === 1 ? "Soll die Karte dieser Lektion in die Wiederholung kommen? (Modus «Lernen») " : `Sollen die ${n} Karten dieser Lektion in die Wiederholung kommen? (Modus «Lernen») ` }),
      h("button", { type: "button", "data-act": "end-learn-yes", text: "Ja", onclick: () => { doc.querySelector('[data-purpose="learn"]')?.click(); gone(line); } }), " ",
      h("button", { type: "button", "data-act": "end-learn-no", text: "Nein", onclick: () => gone(line) }), " ",
      h("button", { type: "button", "data-act": "end-learn-never", text: "Nicht mehr fragen", onclick: () => { keepSetting({ learnOffer: false }); gone(line); } }));
    return line;
  };
  // «Nächstes Thema»: Die neue Lektion entsteht bis zu einer Minute lang. Die Rückmeldung steht beim Knopf, der so lange gesperrt ist
  // (vorher nur oben in der Lektion: unten sah man nach dem Klick nichts und konnte die Lektion verlassen, bevor die neue aufging).
  const status = h("p", { class: "meta end-status", role: "status" });
  const nextBtn = (next) => {
    const b = h("button", { type: "button", "data-act": "end-next", onclick: async () => {
      if (b.getAttribute("aria-disabled") === "true") return;
      b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-busy", "true"); // aria-disabled: der Fokus bleibt (Prüfung 14)
      try { await onNext((t) => { status.textContent = t; }); }
      finally { b.setAttribute("aria-disabled", "false"); b.removeAttribute("aria-busy"); }
    } }, h("span", { text: "Nächstes Thema: " }), h("span", { translate: "no", text: next }));
    return b;
  };
  const draw = () => {
    cards = typeof cardsNow === "function" ? cardsNow() : cardsNow; // beim Zeigen: bei einer wachsenden Lektion kommen die Karten zuletzt
    const next = lesson.next?.[0]?.topic, main = lesson.steps.filter((st) => !st.branch).length || lesson.steps.length;
    box.replaceChildren(
      h("h3", { id: "lesson-end-head", class: "hand" }, h("span", { text: "Lektion fertig: " }), h("span", { translate: "no", text: lesson.title })),
      // Zahl und Nummern wie im Inhalt (Prüfung 13): Abzweigungen heissen «2a» und zählen nicht als eigene Schritte.
      h("p", { class: "meta", text: main === 1 ? "Das war der Schritt:" : `Das waren die ${main} Schritte:` }),
      h("ol", { class: "end-steps", translate: "no" }, ...lesson.steps.map((st, i) => h("li", {}, h("span", { class: "end-no", text: `${stepLabel(lesson, i)}.` }), " ", h("span", { text: String(st.title ?? "") })))),
      h("div", { class: "controls" },
        cards.length ? h("button", { type: "button", class: "primary", "data-act": "end-test", text: cards.length >= 3 ? "Kurz prüfen: 3 Fragen" : "Kurz prüfen", onclick: onTest }) : null,
        next ? nextBtn(next) : null),
      ...[next ? status : null, cardsLine(), learnMode() && ctx.aid?.("aidPlan") && cards.length ? planBlock(ctx, lesson).box : null].filter(Boolean)); // replaceChildren schriebe null als Text «null» (Prüfung 13)
  };
  return {
    box,
    // Sichtbar machen, ohne zu springen: nur so weit rollen, dass die Karte ins Bild kommt (nicht, während jemand tippt).
    show() { if (!box.hidden) return; draw(); box.hidden = false; if (!doc.activeElement?.closest?.("input, textarea")) box.scrollIntoView?.({ block: "nearest" }); },
    hide() { box.hidden = true; },
  };
}
