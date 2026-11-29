// Kleine Animationen an der Tafel, ausgelöst von einer Zeile der Lektion (Feld "anim", geprüft in schema.js).
// Grundsatz: Der Endzustand gilt immer. quiet = ohne Bewegung anwenden (Spulen, geerbte Tafel).
// Ob sich etwas bewegt, entscheidet allein das CSS (Einstellungen, «Ruhige Darstellung», «Bewegung reduzieren»).
import { BOARD } from "./scene.js";

const NS = "http://www.w3.org/2000/svg";
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const make = (svg, name, attrs) => { const n = svg.ownerDocument.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

// Unterzeile eines Kastens setzen; fehlt sie, entsteht eine unter der Beschriftung.
function setSub(svg, g, text) {
  if (!text) return;
  let sub = g.querySelector("text.sub");
  if (!sub) {
    const last = [...g.querySelectorAll("text")].at(-1);
    sub = make(svg, "text", { class: "sub", x: g.getAttribute("data-cx"), y: last ? Number(last.getAttribute("y")) + 22 : Number(g.getAttribute("data-cy")) + 28, "text-anchor": "middle" });
    g.appendChild(sub);
  }
  sub.textContent = text;
}

const PLAY = {
  // Pakete wandern nacheinander über die Pfeile.
  flow(svg, a, quiet) {
    for (const n of svg.querySelectorAll(".packet")) n.remove();
    if (quiet) return;
    (Array.isArray(a.along) ? a.along : []).forEach((id, i) => {
      const line = byId(svg, id)?.querySelector("line");
      if (!line) return;
      const dot = make(svg, "rect", { class: "packet", x: -9, y: -8, width: 18, height: 16, rx: 3, "aria-hidden": "true" });
      for (const k of ["x1", "y1", "x2", "y2"]) dot.style.setProperty(`--${k}`, `${line.getAttribute(k)}px`);
      dot.style.animationDelay = `${(i * 0.9).toFixed(1)}s`;
      svg.appendChild(dot);
    });
  },
  // Ein Kasten wechselt den Zustand.
  state(svg, a, quiet) {
    const g = byId(svg, a.el);
    if (!g) return;
    g.classList.add("state-on"); g.classList.toggle("state-pulse", !quiet);
    setSub(svg, g, a.sub);
  },
  // Vorher/Nachher.
  swap(svg, a, quiet) {
    for (const id of Array.isArray(a.hide) ? a.hide : []) byId(svg, id)?.classList.add("gone");
    for (const id of Array.isArray(a.show) ? a.show : []) { const g = byId(svg, id); if (g) { g.classList.remove("hidden", "gone"); if (!quiet) g.classList.add("draw"); } }
  },
  // Die Tafel zoomt auf ein Element (bis zum nächsten Zeichnen).
  zoom(svg, a, quiet) {
    const g = byId(svg, a.el);
    if (!g || quiet) return;
    svg.style.setProperty("--zx", `${Math.round(Number(g.getAttribute("data-cx")) / BOARD.w * 1000) / 10}%`);
    svg.style.setProperty("--zy", `${Math.round(Number(g.getAttribute("data-cy")) / BOARD.h * 1000) / 10}%`);
    svg.classList.add("zoomed");
  },
  // Ein Balken im Kasten zeigt eine Menge.
  count(svg, a, quiet) {
    const g = byId(svg, a.el), rect = g?.querySelector("rect.stroke");
    if (!rect) return;
    for (const n of g.querySelectorAll("rect.countbar")) n.remove();
    const x = Number(rect.getAttribute("x")), y = Number(rect.getAttribute("y")), w = Number(rect.getAttribute("width")), h = Number(rect.getAttribute("height"));
    const ratio = Math.max(0, Math.min(1, a.max > 0 ? a.to / a.max : 0));
    g.appendChild(make(svg, "rect", { class: `countbar${quiet ? "" : " grow"}`, x: x + 8, y: y + h - 14, width: (w - 16) * ratio, height: 6, rx: 3, "aria-hidden": "true" }));
    setSub(svg, g, `${a.to}${a.unit ? ` ${a.unit}` : ""}`);
  },
};

export function playAnim(svg, anim, { quiet = false } = {}) {
  const run = anim && typeof anim === "object" ? PLAY[anim.type] : null;
  if (run) run(svg, anim, quiet);
}
// Vor dem Neuzeichnen: was an der Tafel selbst hängt, zurücknehmen (der Inhalt wird ohnehin neu gezeichnet).
export function resetAnim(svg) {
  svg.classList.remove("zoomed");
  svg.style.removeProperty("--zx"); svg.style.removeProperty("--zy");
}
