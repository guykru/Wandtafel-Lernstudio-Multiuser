// Pico, die lernende Figur im Kinder-Modus: eine runde, freundliche Kreidefigur (eigene Zeichnung, nur Zierde für Vorleseprogramme).
// mood: "ask" (fragt, nachdenklich), "happy" (froh), "oops" (überrascht). Farben aus dem Design (CSS-Variablen in styles.css).
const NS = "http://www.w3.org/2000/svg";
export function picoFigure(doc, mood = "ask") {
  const el = (tag, attrs = {}) => { const n = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  const svg = el("svg", { viewBox: "0 0 120 120", class: `pico-figure mood-${mood}`, "aria-hidden": "true", focusable: "false" });
  svg.append(
    el("line", { x1: 60, y1: 22, x2: 60, y2: 8, class: "pico-line" }), el("circle", { cx: 60, cy: 7, r: 5, class: "pico-dot" }), // Fühler
    el("ellipse", { cx: 60, cy: 68, rx: 44, ry: 42, class: "pico-body" }),
    el("ellipse", { cx: 30, cy: 104, rx: 12, ry: 6, class: "pico-foot" }), el("ellipse", { cx: 90, cy: 104, rx: 12, ry: 6, class: "pico-foot" }),
    el("circle", { cx: 44, cy: 60, r: 11, class: "pico-eye" }), el("circle", { cx: 76, cy: 60, r: 11, class: "pico-eye" }),
    el("circle", { cx: mood === "ask" ? 47 : 44, cy: mood === "ask" ? 57 : 61, r: 5, class: "pico-pupil" }), el("circle", { cx: mood === "ask" ? 79 : 76, cy: mood === "ask" ? 57 : 61, r: 5, class: "pico-pupil" }),
    el("circle", { cx: 32, cy: 80, r: 5, class: "pico-cheek" }), el("circle", { cx: 88, cy: 80, r: 5, class: "pico-cheek" }));
  if (mood === "happy") svg.append(el("path", { d: "M44 82 Q60 98 76 82", class: "pico-line" }));
  else if (mood === "oops") svg.append(el("ellipse", { cx: 60, cy: 88, rx: 6, ry: 8, class: "pico-line" }));
  else svg.append(el("path", { d: "M50 86 Q60 93 70 86", class: "pico-line" }), el("path", { d: "M68 42 Q78 36 88 42", class: "pico-line" })); // fragt: schiefer Mund, eine Braue hoch
  return svg;
}
