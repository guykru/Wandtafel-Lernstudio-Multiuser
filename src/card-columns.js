// Karten unter der Wandtafel ohne Lücken (Guy 7.12.2026: «besser positionieren»).
// Jede Karte belegt so viele 2-px-Rasterzeilen, wie sie samt Abstand hoch ist; die automatische Platzierung
// legt die nächste Karte so in die Spalte, die zuerst frei wird. DOM- und Tab-Reihenfolge bleiben gleich.
export const ROW = 2, GAP = 14;
export const spanFor = (height) => Math.ceil((height + GAP) / ROW);

export function cardColumns(grid, win) {
  const RO = win?.ResizeObserver;
  if (!RO) return null; // ohne Messung: gewöhnliches Raster mit Zeilen
  grid.classList.add("masonry");
  const fit = () => {
    for (const el of grid.children) {
      const hgt = el.getBoundingClientRect().height;
      el.style.gridRowEnd = hgt > 0 ? `span ${spanFor(hgt)}` : ""; // versteckt oder leer: keine Spannweite
    }
  };
  const ro = new RO(fit); // die Spannweite ändert die Höhe der Karte nicht (align-items: start), also keine Schleife
  for (const el of grid.children) ro.observe(el);
  fit();
  return { fit, ro, stop: () => ro.disconnect() }; // stop: beim nächsten Aufbau der Wandtafel und beim Verlassen (neunte Prüfung, E10)
}
