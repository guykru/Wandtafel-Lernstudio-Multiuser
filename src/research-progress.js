// Ladebalken unter dem Kopf der Lektion, solange ihre Recherche (oder Prüfung) läuft.
// Der Task meldet keinen Fortschritt: der Balken ist eine Schätzung aus der Laufzeit (wächst stetig, erreicht nie 100 %).
// Ohne Bewegung: der Wert wird alle paar Sekunden gesetzt, nichts gleitet oder pulsiert.
const TYPICAL = 4 * 60000; // nach dieser Zeit steht der Balken bei rund 63 %

export const estimate = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.min(0.95, 1 - Math.exp(-ms / TYPICAL)) : 0);
export const sinceText = (ms) => (ms < 60000 ? "seit weniger als 1 Min." : `seit ${Math.floor(ms / 60000)} Min.`);

// job(): der Auftrag dieser Lektion oder nichts. since(q): Startzeit in ms, wenn er läuft, sonst null. alive(): ist die Lektion noch offen?
// refresh(): frischt Knopf und Balken gemeinsam auf (ruft update); ohne sie nur den Balken.
export function researchProgress({ h, now, job, since, alive, tick = 10000, refresh = null }) {
  const bar = h("progress", { max: "100", value: "0", "aria-label": "Geschätzter Fortschritt" });
  const text = h("span", { class: "text" });
  const el = h("div", { id: "research-progress", class: "research-progress", hidden: true }, bar, text);
  let timer = null;
  function update() {
    if (timer) { clearTimeout(timer); timer = null; }
    const q = job(), t0 = q ? since(q) : null;
    if (t0 === null || t0 === undefined) { el.hidden = true; return; }
    const ms = Math.max(0, now().getTime() - t0);
    bar.setAttribute("value", String(Math.round(estimate(ms) * 100)));
    const check = q.type === "check";
    const line = `${check ? "Wird jetzt geprüft" : "Wird jetzt recherchiert"} – dauert einige Minuten (${sinceText(ms)}). ${check ? "Das Ergebnis" : "Die neue Fassung"} erscheint von selbst.`;
    if (text.textContent !== line) text.textContent = line;
    el.hidden = false;
    // Endet von selbst, wenn die Lektion verlassen oder neu aufgebaut wurde (das Element hängt dann nicht mehr im Dokument).
    timer = setTimeout(() => { timer = null; if (alive() && el.isConnected) (refresh ?? update)(); }, tick); timer?.unref?.();
  }
  return { el, update };
}
