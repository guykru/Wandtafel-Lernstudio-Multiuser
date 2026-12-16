// Karteikarten bearbeiten: eigene Karten schreiben, Karten ändern, löschen oder ausblenden. Die Ansicht zeigt nur an;
// gespeichert wird über die übergebenen Funktionen (sie werfen bei einem Fehler { message }).
import { cardKey } from "./review.js";

export function renderCardEditor(el, opts = {}) {
  const { cards = [], hiddenCount = 0, onAdd, onEdit, onRemove, onRestore, variants = null } = opts;
  const messageOf = opts.messageOf ?? ((e) => e?.message ?? "Das hat nicht geklappt.");
  const doc = el.ownerDocument;
  const mk = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (v !== null && v !== undefined) n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const btn = (text, act, fn, cls) => { const b = mk("button", { type: "button", "data-act": act, text, class: cls ?? null }); b.addEventListener("click", fn); return b; };
  const field = (label, value = "") => { const i = mk("input", { type: "text", maxlength: "1000", "aria-label": label, placeholder: label }); i.value = value; return i; };
  // Beim Bearbeiten ein Textbereich: Karten der Lektion können Zeilenumbrüche haben (ein einzeiliges Feld entfernte sie, Prüfung 15)
  const area = (label, value = "") => { const i = mk("textarea", { maxlength: "1000", "aria-label": label, placeholder: label, rows: String(Math.min(6, Math.max(1, value.split("\n").length))) }); i.value = value; return i; };
  const msg = mk("p", { class: "msg", role: "status" });
  const run = async (fn) => { msg.textContent = ""; try { await fn(); } catch (e) { msg.textContent = messageOf(e); } };
  const list = mk("div", { class: "card-list" });
  const row = (c) => {
    const key = cardKey(c);
    const box = mk("div", { class: "card-row", "data-key": key });
    const view = () => {
      box.replaceChildren(
        mk("p", { translate: "no" }, mk("strong", { text: c.front.text }), doc.createTextNode(" – " + c.back.text)),
        mk("div", { class: "controls" },
          btn("Bearbeiten", "card-edit", edit),
          // Ausblenden lässt sich zurückholen, Löschen nicht: darum braucht Löschen einen zweiten Klick.
          btn(c.own ? "Löschen" : "Ausblenden", "card-remove", (ev) => { const b = ev.currentTarget; if (c.own && ev.detail > 1) return; /* der zweite Klick eines Doppelklicks bestätigt nicht (Prüfung 15) */ if (c.own && b.getAttribute("data-sure") !== "1") { b.setAttribute("data-sure", "1"); b.textContent = "Wirklich löschen"; return; } run(() => onRemove(key)); }),
          // Wechselnde Formulierung (Idee 1): eigene Karten bekommen andere Fassungen nur mit Erlaubnis; variants: { allowed: Set, onToggle(key, on) }
          c.own && variants ? btn(variants.allowed.has(key) ? "Nicht mehr anders fragen" : "Anders fragen erlauben", "card-variants",
            () => run(() => variants.onToggle(key, !variants.allowed.has(key)))) : null,
          c.own ? mk("span", { class: "meta", text: "eigene Karte" }) : null));
    };
    const edit = () => {
      const front = area("Vorderseite", c.front.text), back = area("Rückseite", c.back.text);
      box.replaceChildren(front, back, mk("div", { class: "controls" },
        btn("Speichern", "card-save", () => run(() => onEdit(key, front.value, back.value)), "primary"), btn("Abbrechen", "card-cancel", () => { view(); box.querySelector('[data-act="card-edit"]')?.focus?.(); }) /* Fokus zurück (Prüfung 14) */));
      front.focus?.();
    };
    view();
    return box;
  };
  for (const c of cards) list.appendChild(row(c));
  const front = field("Vorderseite (Frage)"), back = field("Rückseite (Antwort)");
  const add = mk("form", { class: "card-new" }, mk("p", { class: "hand", text: "Eigene Karte" }), front, back, mk("div", { class: "controls" }, mk("button", { type: "submit", class: "primary", "data-act": "card-add", text: "Karte hinzufügen" })));
  add.addEventListener("submit", (ev) => { ev.preventDefault(); run(() => onAdd(front.value, back.value)); });
  const restore = hiddenCount > 0 ? mk("p", {}, btn(hiddenCount === 1 ? "1 ausgeblendete Karte wieder zeigen" : `${hiddenCount} ausgeblendete Karten wieder zeigen`, "card-restore", () => run(() => onRestore()))) : null;
  el.replaceChildren(...[cards.length ? null : mk("p", { class: "meta", text: "Noch keine Karten. Schreib die erste gleich hier." }), list, add, restore, msg].filter(Boolean));
}
