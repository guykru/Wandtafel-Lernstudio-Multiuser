// Tastenkürzel in der Lektion: welche Taste welche Aktion meint, und die Liste dazu.
// In Feldern, Reitern, offenen Menüs und der Schnellsuche gehören die Tasten dem Element; auf Knöpfen und Links gilt alles ausser der Leertaste.
const OWN = "input, textarea, select, [contenteditable], #edit-box, [role=tab], [role=option], .moremenu[open], #quick-open, svg.board, .sheet-board, #predict";
const PRESS = "button, a, summary";

// Liefert "toggle" | "next" | "prev" | "replay" | "focus" | "mute" | "mark" | "help" | "step:<n>" oder null.
export function lessonAction(ev) {
  if (!ev || ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return null;
  const t = ev.target, k = ev.key;
  if (t?.closest?.(OWN)) return null;
  if (k === "?") return ev.repeat ? null : "help";
  if (ev.shiftKey) return null;
  if (k === " ") return t?.closest?.(PRESS) ? null : "toggle";
  if (k === "ArrowRight") return "next";
  if (k === "ArrowLeft") return "prev";
  if (ev.repeat) return null; // gehaltene Taste: nur Blättern und Wiedergabe oben
  if (k === "r" || k === "R") return "replay";
  if (k === "f" || k === "F") return "focus";
  if (k === "m" || k === "M") return "mute";
  if (k === "h" || k === "H") return "listen"; // Sprachbefehle (nur mit Schalter und Diktat)
  if (k === "b" || k === "B") return "mark";
  if (/^[1-9]$/.test(String(k))) return `step:${k}`;
  return null;
}

const KEYS = [["Leertaste", "Wiedergabe oder Pause"], ["← →", "Schritt zurück oder weiter"], ["R", "Schritt wiederholen"], ["1 bis 9", "zu diesem Schritt springen"], ["F", "Vollbild ein oder aus"], ["M", "Stimme aus oder ein"], ["H", "Sprachbefehle: zuhören ein oder aus (wenn eingeschaltet)"], ["B", "Satz als Moment merken"], ["Cmd+K oder Ctrl+K", "Suche"], ["Entf", "auf der Wandtafel: fokussierte Lektion löschen"], ["Cmd+Z oder Ctrl+Z", "nach dem Löschen: Rückgängig"], ["G / N", "beim Wiederholen der Karteikarten: Gewusst / Nochmals (Leertaste zeigt die Antwort)"],
  ["S / L", "beim Wiederholen mit vier Stufen: Schwer / Leicht"], ["?", "diese Hilfe ein oder aus"]];
// Die Liste der Tastenkürzel, für den Info-Kasten (intro.js).
export function keysList(h) {
  return h("div", { id: "keys-help", role: "group", "aria-label": "Tastenkürzel" }, h("h3", { class: "hand", text: "Tastenkürzel" }),
    h("dl", { class: "keys" }, ...KEYS.flatMap(([k, what]) => [h("dt", {}, h("kbd", { text: k })), h("dd", { text: what })])),
    h("p", { class: "meta", text: "Gelten in der Lektion, wenn nichts anderes steht. In einem Textfeld gelten die Tasten dem Feld." }));
}
