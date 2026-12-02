// Abschluss der Lektion (Paket B, Variante A): nach dem letzten Schritt eine Karte unter der Tafel.
// Kernpunkte (die Schritte), kurze Abrufübung, nächstes Thema und was mit den Karteikarten geschieht.
import { stepLabel, mainCount } from "./branch-view.js";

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
    if (learnMode()) return h("p", { class: "meta", text: n === 1 ? "Die Karte dieser Lektion kommt ab morgen wieder." : `Die ${n} Karten dieser Lektion kommen ab morgen wieder.` });
    if (!offerOn()) return null;
    // Modus Entdecken: einmal anbieten, was die verteilte Wiederholung bringt – ohne den Modus aufzudrängen.
    const line = h("p", { class: "meta end-offer" },
      h("span", { text: n === 1 ? "Soll die Karte dieser Lektion ab morgen wiederkommen? (Modus «Lernen») " : `Sollen die ${n} Karten dieser Lektion ab morgen wiederkommen? (Modus «Lernen») ` }),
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
  // Abzweigungen («2a») stehen beim Schritt davor, die Nummern stimmen so mit dem Inhalt überein (Prüfung 14)
  const endSteps = () => {
    const ol = h("ol", { class: "end-steps", translate: "no" });
    (lesson.steps ?? []).forEach((st, i) => {
      const last = ol.lastElementChild;
      if (st.branch && last) (last.querySelector("ul") ?? last.appendChild(h("ul", {}))).appendChild(h("li", { text: `${stepLabel(lesson, i)} ${String(st.title ?? "")}` }));
      else ol.appendChild(h("li", { text: String(st.title ?? "") }));
    });
    return ol;
  };
  const draw = () => {
    cards = typeof cardsNow === "function" ? cardsNow() : cardsNow; // beim Zeigen: bei einer wachsenden Lektion kommen die Karten zuletzt
    const next = lesson.next?.[0]?.topic;
    box.replaceChildren(
      h("h3", { id: "lesson-end-head", class: "hand" }, h("span", { text: "Lektion fertig: " }), h("span", { translate: "no", text: lesson.title })),
      h("p", { class: "meta", text: mainCount(lesson) === 1 ? "Das war der Schritt:" : `Das waren die ${mainCount(lesson)} Schritte:` }),
      endSteps(),
      h("div", { class: "controls" },
        cards.length ? h("button", { type: "button", class: "primary", "data-act": "end-test", text: cards.length >= 3 ? "Kurz prüfen: 3 Fragen" : "Kurz prüfen", onclick: onTest }) : null,
        next ? nextBtn(next) : null),
      next ? status : null,
      cardsLine());
  };
  return {
    box,
    // Sichtbar machen, ohne zu springen: nur so weit rollen, dass die Karte ins Bild kommt (nicht, während jemand tippt).
    show() { if (!box.hidden) return; draw(); box.hidden = false; if (!doc.activeElement?.closest?.("input, textarea")) box.scrollIntoView?.({ block: "nearest" }); },
    hide() { box.hidden = true; },
  };
}
