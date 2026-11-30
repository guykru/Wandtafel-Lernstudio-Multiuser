// Tastenkürzel in der Lektion: welche Taste welche Aktion meint, und die Hilfe dazu.
// In Feldern, Reitern, Menüs und der Schnellsuche gehören die Tasten dem Element; auf Knöpfen und Links gilt alles ausser der Leertaste.
const OWN = "input, textarea, select, [contenteditable], #edit-box, [role=tab], [role=option], .moremenu, #quick-open";
const PRESS = "button, a, summary";

// Liefert "toggle" | "next" | "prev" | "replay" | "focus" | "help" | "step:<n>" oder null.
export function lessonAction(ev) {
  if (!ev || ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return null;
  const t = ev.target, k = ev.key;
  if (t?.closest?.(OWN)) return null;
  if (k === "?") return "help";
  if (ev.shiftKey) return null;
  if (k === " ") return t?.closest?.(PRESS) ? null : "toggle";
  if (k === "ArrowRight") return "next";
  if (k === "ArrowLeft") return "prev";
  if (k === "r" || k === "R") return "replay";
  if (k === "f" || k === "F") return "focus";
  if (/^[1-9]$/.test(String(k))) return `step:${k}`;
  return null;
}

const KEYS = [["Leertaste", "Wiedergabe oder Pause"], ["← →", "Schritt zurück oder weiter"], ["R", "Schritt wiederholen"], ["1 bis 9", "zu diesem Schritt springen"], ["F", "Vollbild ein oder aus"], ["Cmd+K oder Ctrl+K", "Schnellsuche"], ["?", "diese Hilfe"]];
export function keysHelp(h, onClose) {
  return h("div", { id: "keys-help", class: "note", role: "group", "aria-label": "Tastenkürzel" }, h("p", { class: "hand", text: "Tastenkürzel" }),
    h("dl", { class: "keys" }, ...KEYS.flatMap(([k, what]) => [h("dt", {}, h("kbd", { text: k })), h("dd", { text: what })])),
    h("p", { class: "meta", text: "In einem Textfeld gelten die Tasten dem Feld." }),
    h("div", { class: "controls" }, h("button", { type: "button", text: "Schliessen", onclick: onClose })));
}
