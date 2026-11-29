// Protokoll für unerwartete Sprünge der Ansicht: hält fest, wenn die Seite scrollt, ohne dass du gerade gescrollt, getippt oder geklickt hast.
// Dient der Fehlersuche (sichtbar unter Einstellungen → «In diesem Fenster»); ändert am Verhalten nichts.
const two = (n) => String(n).padStart(2, "0");

export function createJumpLog(win, { clock = () => Date.now(), context = () => "" } = {}) {
  const entries = [];
  let lastY = win.scrollY ?? 0, lastH = win.innerHeight ?? 0, lastInput = -Infinity;
  const touched = () => { lastInput = clock(); };
  for (const ev of ["wheel", "touchstart", "touchmove", "keydown", "pointerdown"]) win.addEventListener(ev, touched, { passive: true, capture: true });
  win.addEventListener("scroll", () => {
    const y = win.scrollY ?? 0, h = win.innerHeight ?? 0, t = clock();
    const jump = Math.abs(y - lastY) >= 60 && t - lastInput > 500; // kleine Bewegungen und alles kurz nach einer Eingabe zählen nicht
    if (jump) {
      const a = win.document.activeElement;
      entries.push({ at: t, from: Math.round(lastY), to: Math.round(y), height: [Math.round(lastH), Math.round(h)], focus: a?.id || a?.getAttribute?.("data-act") || a?.tagName || "", context: String(context() ?? "") });
      if (entries.length > 20) entries.shift();
    }
    lastY = y; lastH = h;
  }, { passive: true });
  return { list: () => entries.map((e) => ({ ...e })) };
}

export function jumpLogLines(list) {
  return (Array.isArray(list) ? list : []).slice().reverse().map((e) => {
    const d = new Date(e.at);
    const size = e.height?.[0] !== e.height?.[1] ? `, Fensterhöhe ${e.height[0]} → ${e.height[1]}` : "";
    return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} · von ${e.from} nach ${e.to}${size} · Fokus: ${e.focus || "–"}${e.context ? ` · ${e.context}` : ""}`;
  });
}
