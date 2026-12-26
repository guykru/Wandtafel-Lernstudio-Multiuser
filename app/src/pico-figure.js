// Pico, die lernende Figur im Kinder-Modus: rund, freundlich, mit Kreide in der Hand (eigene Zeichnung, nur Zierde für Vorleseprogramme).
// mood: "ask" (fragt, nachdenklich), "happy" (froh, Arme hoch), "oops" (überrascht). Neu gezeichnet am 25.12.2026 (Entwurf von Guy gewählt).
const NS = "http://www.w3.org/2000/svg";
const DARK = "#3A2205", BODY = "#DD9A3F";
let count = 0; // jede Figur hat ihren eigenen Verlauf: gleiche Kennungen in einer ausgeblendeten Figur liessen den Körper verschwinden

const MOUTH = {
  happy: [["path", { d: "M80 124q20 26 40 0z", fill: DARK }], ["path", { d: "M91 135q9-6 18 0-9 8-18 0z", fill: "var(--k-pink)" }]],
  oops: [["ellipse", { cx: 100, cy: 134, rx: 8, ry: 10, fill: DARK }]],
  ask: [["path", { d: "M86 128q14 10 28 0", fill: "none", stroke: DARK, "stroke-width": 6 }]],
};
const ARMS = {
  happy: "M36 112Q8 92 10 60M164 112q28-20 26-52",
  oops: "M36 118Q14 122 12 142M164 118q22 4 24 24",
  ask: "M38 124Q18 134 18 154M162 120q26-8 24-44",
};
function eyes(mood) {
  if (mood === "happy") return [["path", { d: "M66 104q12-16 24 0M110 104q12-16 24 0", fill: "none", stroke: DARK, "stroke-width": 6 }]];
  const look = mood === "ask", dx = look ? 5 : 0, y = look ? 93 : 100, ry = look ? 18 : 20;
  return [78, 122].flatMap((x) => [["ellipse", { cx: x, cy: 98, rx: 17, ry, fill: "#FFFDF6" }],
    ["circle", { cx: x + dx, cy: y, r: 9, fill: DARK }], ["circle", { cx: x + dx + 3, cy: y - 4, r: 3, fill: "#FFFFFF" }]]);
}

export function picoFigure(doc, mood = "ask") {
  const el = (tag, attrs = {}, ...kids) => {
    const n = doc.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    n.append(...kids);
    return n;
  };
  const id = `k-body-${++count}`, how = MOUTH[mood] ? mood : "ask";
  const shade = el("radialGradient", { id, cx: ".36", cy: ".26", r: ".85" }, el("stop", { offset: 0, "stop-color": "#FFE3A6" }),
    el("stop", { offset: ".55", "stop-color": "#FAC775" }), el("stop", { offset: 1, "stop-color": BODY }));
  const parts = [
    ["ellipse", { cx: 100, cy: 203, rx: 62, ry: 8, fill: "#000000", opacity: ".18" }],
    ["path", { d: "M100 42Q98 24 108 14", stroke: BODY, "stroke-width": 6, fill: "none" }], ["circle", { cx: 110, cy: 12, r: 9, fill: "var(--k-pink)" }],
    ["path", { d: ARMS[how], fill: "none", stroke: BODY, "stroke-width": 12 }],
    ...(how === "ask" ? [["rect", { x: 181, y: 36, width: 13, height: 42, rx: 5, fill: "#FFFDF6", stroke: "var(--k-line)", transform: "rotate(12 188 60)" }]]
      : []),
    ["path", { d: "M70 184v14M130 184v14", stroke: BODY, "stroke-width": 16 }],
    ["path", { d: "M100 38C150 38 172 78 170 122C168 166 142 190 100 190C58 190 32 166 30 122C28 78 50 38 100 38Z", fill: `url(#${id})` }],
    ...eyes(how),
    ["ellipse", { cx: 56, cy: 124, rx: 10, ry: 7, fill: "var(--k-pink)", opacity: ".75" }], ["ellipse",
      { cx: 144, cy: 124, rx: 10, ry: 7, fill: "var(--k-pink)", opacity: ".75" }],
    ...MOUTH[how],
  ];
  return el("svg", { viewBox: "0 0 200 214", class: `pico-figure mood-${how}`, "aria-hidden": "true", focusable: "false", "stroke-linecap": "round" },
    el("defs", {}, shade), ...parts.map(([tag, attrs]) => el(tag, attrs)));
}
