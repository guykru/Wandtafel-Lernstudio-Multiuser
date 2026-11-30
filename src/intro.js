// Einführung hinter dem Info-Knopf der Kopfzeile: drei Hinweise. «Verstanden» entfernt den Kasten; onClose meldet es.
import { keysList } from "./keys.js";

export function introBox(h, { onClose = () => {} } = {}) {
  const box = h("section", { id: "intro", class: "note intro", "aria-label": "So funktioniert die App" },
    h("h3", { class: "hand", text: "So funktioniert die App" }),
    h("ol", {},
      h("li", { text: "Gib oben ein Thema ein und wähle «Lektion erstellen». Claude zeichnet es Schritt für Schritt an die Tafel und liest dazu vor." }),
      h("li", { text: "In der Lektion steuerst du mit Wiedergabe, Zurück und Weiter – oder mit Leertaste und Pfeiltasten. Die Tastenkürzel stehen gleich hier unten." }),
      h("li", { text: "Oben rechts wählst du den Modus: «Entdecken» zum freien Stöbern, «Lernen» mit Karteikarten, die zur Wiederholung wiederkommen." })),
    keysList(h),
    h("div", { class: "controls" }, h("button", { type: "button", class: "primary", "data-act": "intro-close", text: "Verstanden", onclick: () => { box.remove(); onClose(); } })));
  return box;
}
