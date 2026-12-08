// Kleine Animationen an der Tafel, ausgelöst von einer Zeile der Lektion (Feld "anim", geprüft in schema.js).
// Grundsatz: Der Endzustand gilt immer. quiet = ohne Bewegung anwenden (Spulen, geerbte Tafel).
// Ob sich etwas bewegt, entscheidet allein das CSS (Einstellungen, «Ruhige Darstellung», «Bewegung reduzieren»).
import { BOARD, revealQuiet, arrowPoint, strokeGeom } from "./scene.js";
import { sceneOf } from "./schema.js";

const NS = "http://www.w3.org/2000/svg";
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const make = (svg, name, attrs) => { const n = svg.ownerDocument.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

// Unterzeile eines Kastens setzen, auf die Kastenbreite gekürzt. Fehlt sie, entsteht eine unter der Beschriftung,
// und die Beschriftung rückt dafür hoch wie beim Zeichnen mit Unterzeile (scene.js). tight: es braucht zusätzlich Platz für den Balken.
// Ein Symbol im Kasten weicht, wenn sonst kein Platz ist (zweizeilige Beschriftung oder Balken).
function setSub(svg, g, text, tight = false) {
  if (!text) return;
  // Zähler und Zustand am selben Kasten: beides zeigen, wenn es Platz hat; sonst gilt das Neuere.
  g.setAttribute(tight ? "data-sub-count" : "data-sub-state", String(text));
  const both = [g.getAttribute("data-sub-count"), g.getAttribute("data-sub-state")].filter(Boolean).join(" · ");
  const rect = g.querySelector("rect.stroke");
  const w = Number(rect?.getAttribute("width")) || 136;
  const max = Math.max(6, Math.floor(w / 11)) + 4;
  const fits = both.length <= max ? both : String(text);
  const shown = fits.length > max ? `${fits.slice(0, max - 1)}…` : fits;
  let sub = g.querySelector("text.sub");
  const lbl = g.querySelector("text.lbl"), rows = Math.max(1, lbl?.querySelectorAll("tspan").length ?? 1);
  if (!sub || tight) {
    const cy = Number(g.getAttribute("data-cy"));
    let icon = g.querySelector(".icon");
    const roomy = Number(rect?.getAttribute("height")) >= 130; // hoher Kasten: Platz für Symbol, Beschriftung, Unterzeile und Balken
    if (icon && !roomy && (rows > 1 || tight)) { icon.remove(); icon = null; }
    const isz = icon ? 24 * Number(/scale\(([\d.]+)\)/.exec(icon.getAttribute("transform") ?? "")?.[1] ?? 1.25) : 0; // Symbol kann kleiner sein (niedriger Kasten, scene.js)
    const top = cy + 6 - (rows - 1) * 12 - 10 + (icon ? (isz + 4) / 2 : 0); // wie scene.js mit Unterzeile
    if (lbl) {
      const delta = top - Number(lbl.getAttribute("y"));
      lbl.setAttribute("y", String(top));
      if (icon && delta) icon.setAttribute("transform", `translate(0 ${delta}) ${icon.getAttribute("transform") ?? ""}`);
    }
    if (!sub) { sub = make(svg, "text", { class: "sub halo", x: g.getAttribute("data-cx"), "text-anchor": "middle" }); g.appendChild(sub); }
    sub.setAttribute("y", String(lbl ? top + rows * 24 : cy + 28));
  }
  sub.textContent = shown;
  // Wo der Browser messen kann, zählt die wirkliche Breite. Passt beides nicht, gilt das Neuere; dann kürzen, bis der Text in den Kasten passt.
  // Nicht gezeichnete Elemente messen 0 (oder der Aufruf scheitert): dann bleibt es beim Zeichenlimit.
  try {
    if (typeof sub.getComputedTextLength !== "function") return;
    const room = w - 12;
    if (fits === both && both !== String(text) && sub.getComputedTextLength() > room) sub.textContent = String(text).length > max ? `${String(text).slice(0, max - 1)}…` : String(text);
    let t = sub.textContent, n = 0;
    while (t.length > 2 && sub.getComputedTextLength() > room && n++ < 40) { t = `${t.replace(/…$/, "").slice(0, -1).replace(/[\s·]+$/, "")}…`; sub.textContent = t; }
  } catch { /* Zeichenlimit gilt */ }
}

const PLAY = {
  // Pakete wandern nacheinander über die Pfeile. span: Dauer in ms, über die sie laufen (Erzählmodus: Rest des Satzes), sonst fest.
  flow(svg, a, quiet, { span } = {}) {
    for (const n of svg.querySelectorAll(".packet")) n.remove();
    if (quiet) return;
    const along = Array.isArray(a.along) ? a.along : [];
    const per = Number(span) > 0 ? Math.round(Math.max(300, Math.min(3000, span / Math.max(1, along.length)))) : 0;
    along.forEach((id, i) => {
      const arrow = byId(svg, id), line = arrow?.querySelector(".stroke");
      if (!line || arrow.classList.contains("hidden") || arrow.classList.contains("gone")) return; // über einen Pfeil, der nicht (mehr) dasteht, wandert nichts
      const dot = make(svg, "rect", { class: "packet", x: -9, y: -8, width: 18, height: 16, rx: 3, "aria-hidden": "true" });
      for (const k of ["x1", "y1", "x2", "y2"]) dot.style.setProperty(`--${k}`, `${line.getAttribute(k)}px`);
      const geom = strokeGeom(line); // Zwischenpunkte: beim Bogen wandert das Paket auf ihm, nicht auf der Sehne
      for (const [k, t] of [["a", 0.25], ["m", 0.5], ["b", 0.75]]) { const p = arrowPoint(geom, t); dot.style.setProperty(`--x${k}`, `${p.x}px`); dot.style.setProperty(`--y${k}`, `${p.y}px`); }
      dot.style.animationDelay = per ? `${i * per}ms` : `${(i * 0.9).toFixed(1)}s`;
      if (per) dot.style.animationDuration = `${per}ms`;
      svg.appendChild(dot);
    });
  },
  // Ein Kasten wechselt den Zustand.
  state(svg, a, quiet) {
    const g = byId(svg, a.el);
    if (!g) return;
    g.classList.add("state-on");
    // Zwei Klassen mit derselben Bewegung im Wechsel: so pulsiert auch ein zweiter Wechsel am selben Kasten.
    const again = g.classList.contains("state-pulse"); g.classList.remove("state-pulse", "state-pulse-b");
    if (!quiet) g.classList.add(again ? "state-pulse-b" : "state-pulse");
    setSub(svg, g, a.sub);
  },
  // Vorher/Nachher.
  swap(svg, a, quiet) {
    for (const id of Array.isArray(a.hide) ? a.hide : []) { const g = byId(svg, id); if (g) { g.classList.toggle("now", !!quiet); g.classList.add("gone"); } } // still: sofort weg, ohne Ausblenden
    for (const id of Array.isArray(a.show) ? a.show : []) { const g = byId(svg, id); if (g) { g.classList.remove("hidden", "gone"); if (!quiet) g.classList.add("swap-in"); } } // eigene Klasse: lässt sich mit dem Schalter «Vorher / Nachher» abstellen
  },
  // Die Tafel zoomt auf ein Element (bis zum nächsten Zeichnen).
  zoom(svg, a, quiet) {
    const g = byId(svg, a.el);
    if (!g || quiet) return;
    const wrap = svg.parentElement;
    if (wrap && !svg.classList.contains("zoomed") && wrap.scrollWidth > wrap.clientWidth + 1) return; // schmales Fenster: die Tafel rollt seitlich, ein Zoom zeigte den falschen Ausschnitt
    // Ausdehnung des Elements: der Rahmen des Kastens, sonst ein Rasterfeld um die Mitte.
    const rect = g.querySelector("rect.stroke"), cx = Number(g.getAttribute("data-cx")), cy = Number(g.getAttribute("data-cy"));
    const w = Number(rect?.getAttribute("width")) || 136, h = Number(rect?.getAttribute("height")) || 106;
    const x = rect ? Number(rect.getAttribute("x")) : cx - w / 2, y = rect ? Number(rect.getAttribute("y")) : cy - h / 2;
    // So stark, dass das Element ganz ins Bild passt; der Mittelpunkt so, dass kein Rand des Elements hinausrutscht.
    const s = Math.round(Math.min(1.9, 0.9 * BOARD.w / w, 0.9 * BOARD.h / h) * 100) / 100;
    if (!(s > 1.05)) return;
    const origin = (lo, hi, mid) => { const a = lo, b = hi; return Math.max(0, Math.min(1, Math.max((b * s - 1) / (s - 1), Math.min(a * s / (s - 1), mid)))); };
    svg.style.setProperty("--zs", String(s));
    svg.style.setProperty("--zx", `${Math.round(origin(x / BOARD.w, (x + w) / BOARD.w, cx / BOARD.w) * 1000) / 10}%`);
    svg.style.setProperty("--zy", `${Math.round(origin(y / BOARD.h, (y + h) / BOARD.h, cy / BOARD.h) * 1000) / 10}%`);
    svg.classList.add("zoomed");
  },
  // Ein Balken im Kasten zeigt eine Menge.
  count(svg, a, quiet) {
    const g = byId(svg, a.el), rect = g?.querySelector("rect.stroke");
    if (!rect) return;
    for (const n of g.querySelectorAll("rect.countbar")) n.remove();
    const x = Number(rect.getAttribute("x")), y = Number(rect.getAttribute("y")), w = Number(rect.getAttribute("width")), h = Number(rect.getAttribute("height"));
    const ratio = Math.max(0, Math.min(1, a.max > 0 ? a.to / a.max : 0));
    const barY = y + h - 9;
    g.appendChild(make(svg, "rect", { class: `countbar${quiet ? "" : " grow"}`, x: x + 8, y: barY, width: (w - 16) * ratio, height: 5, rx: 3, "aria-hidden": "true" }));
    setSub(svg, g, `${a.to}${a.unit ? ` ${a.unit}` : ""}`, true);
  },
};

export function playAnim(svg, anim, { quiet = false, span } = {}) {
  const run = anim && typeof anim === "object" ? PLAY[anim.type] : null;
  if (run) run(svg, anim, quiet, { span });
}
// Vor dem Neuzeichnen: was an der Tafel selbst hängt, zurücknehmen (der Inhalt wird ohnehin neu gezeichnet).
export function resetAnim(svg) {
  svg.classList.remove("zoomed");
  svg.style.removeProperty("--zx"); svg.style.removeProperty("--zy"); svg.style.removeProperty("--zs");
}
// Endzustand eines fertig gezeigten Schritts: die Animationen der Schritte davor (geerbte Tafel) und seine eigenen, ohne Bewegung.
export function settle(svg, lesson, index) {
  for (const l of sceneOf(lesson, index).carried) { revealQuiet(svg, l.reveal); playAnim(svg, l.anim, { quiet: true }); }
  // Zeile für Zeile: erst zeigen, was die Zeile aufdeckt (auch nach einem Verblassen), dann ihre Animation.
  for (const l of lesson?.steps?.[index]?.lines ?? []) { revealQuiet(svg, l.reveal); playAnim(svg, l.anim, { quiet: true }); }
}
