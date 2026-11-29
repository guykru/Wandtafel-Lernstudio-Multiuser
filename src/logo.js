// Logo der App: Holzrahmen, grüne Tafel, ein W in Kreide. Dieselbe Zeichnung für Kopfzeile, Seitensymbol (index.html) und Dock der Mac-App.
const NS = "http://www.w3.org/2000/svg";
// Als Text: so steht es auch als Seitensymbol in index.html (ein Test hält beide gleich).
export const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="28" fill="#6b4a2b"/><rect x="22" y="22" width="212" height="212" rx="10" fill="#2f4636"/><polyline points="64,84 96,176 128,112 160,176 192,84" fill="none" stroke="#F1EFE8" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function logoSvg(doc) {
  const el = (tag, attrs) => { const n = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const svg = el("svg", { viewBox: "0 0 256 256", class: "logo", "aria-hidden": "true", focusable: "false" }); // Zierde: der Titel daneben sagt, was es ist
  svg.append(el("rect", { width: 256, height: 256, rx: 28, fill: "#6b4a2b" }), el("rect", { x: 22, y: 22, width: 212, height: 212, rx: 10, fill: "#2f4636" }),
    el("polyline", { points: "64,84 96,176 128,112 160,176 192,84", fill: "none", stroke: "#F1EFE8", "stroke-width": 12, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  return svg;
}

// Symbol für das Dock der installierten Mac-App als PNG; null, wenn das Fenster nicht zeichnen kann.
export function dockIcon(doc) {
  try {
    const c = doc.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext?.("2d");
    if (!g) return null;
    g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#2f4636"; g.fillRect(22, 22, 212, 212);
    g.strokeStyle = "#F1EFE8"; g.lineWidth = 12; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(64, 84); g.lineTo(96, 176); g.lineTo(128, 112); g.lineTo(160, 176); g.lineTo(192, 84); g.stroke();
    return c.toDataURL("image/png");
  } catch { return null; }
}
