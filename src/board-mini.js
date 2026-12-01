// Kleine Tafel für Übungen und Antworten: zeigt alle Elemente sofort (ohne Zeichnen), Ausschnitt nur bis zur letzten belegten Zeile.
import { renderScene, revealAll } from "./scene.js";

const SVG_NS = "http://www.w3.org/2000/svg", ROW = 130;
export const usedRows = (elements) => Math.max(1, ...(elements ?? []).filter((e) => e.type !== "arrow").map((e) => (e.row ?? 0) + (e.rowSpan ?? 1)));
// extra: zusätzliche Höhe unter der letzten Zeile (für Hinweise unter den Kästen).
export function miniBoard(doc, scene, label, { extra = 0 } = {}) {
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "board mini"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); svg.setAttribute("translate", "no");
  renderScene(svg, scene); revealAll(svg);
  svg.setAttribute("viewBox", `0 0 960 ${Math.min(520, usedRows(scene?.elements) * ROW) + extra}`);
  return svg;
}
export const elementNode = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
