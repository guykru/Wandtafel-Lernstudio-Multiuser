// Protokoll für unerwartete Sprünge der Ansicht: hält fest, wenn die Seite scrollt, ohne dass du gerade gescrollt, getippt oder geklickt hast.
// Dient der Fehlersuche (sichtbar unter Einstellungen → «In diesem Fenster»); ändert am Verhalten nichts.
const two = (n) => String(n).padStart(2, "0");

export function createJumpLog(win, { clock = () => Date.now(), context = () => "" } = {}) {
  const entries = [];
  let lastY = win.scrollY ?? 0, lastH = win.innerHeight ?? 0, lastInput = -Infinity;
  const touched = () => { lastInput = clock(); };
  for (const ev of ["wheel", "touchstart", "touchmove", "keydown", "pointerdown"]) win.addEventListener(ev, touched, { passive: true, capture: true });
  // Mitschnitt: ruft Code in der Seite selbst etwas auf, das scrollen kann? (App oder ein von aussen eingefügtes Skript – der Ort steht dabei.)
  // Am Verhalten ändert das nichts: der ursprüngliche Aufruf läuft unverändert.
  let lastCall = null, lastMark = null;
  const name = (el) => { const t = String(el?.tagName ?? "window").toLowerCase(); return el?.id ? `${t}#${el.id}` : el?.getAttribute?.("data-act") ? `${t}[${el.getAttribute("data-act")}]` : t; };
  const where = () => { const line = String(new Error().stack ?? "").split("\n").slice(1).find((l) => !l.includes("jump-log")) ?? ""; const m = line.match(/([^/\\()\s]+\.m?js):(\d+)/); return m ? ` (${m[1]}:${m[2]})` : ""; };
  const note = (what, el) => { lastCall = { at: clock(), text: `${what} auf ${name(el)}${where()}` }; };
  const wrap = (obj, key, record) => {
    if (!obj) return;
    const orig = obj[key];
    try { obj[key] = function (...args) { try { record(this, args); } catch { /* der Mitschnitt darf nie stören */ } return typeof orig === "function" ? orig.apply(this, args) : undefined; }; } catch { /* nicht überschreibbar: dann ohne Mitschnitt */ }
  };
  wrap(win.Element?.prototype, "scrollIntoView", (el) => note("scrollIntoView", el));
  wrap(win.HTMLElement?.prototype, "focus", (el, args) => { if (!args[0]?.preventScroll) note("focus", el); });
  for (const k of ["scrollTo", "scrollBy", "scroll"]) wrap(win, k, () => note(k, null));
  win.addEventListener("scroll", () => {
    const y = win.scrollY ?? 0, h = win.innerHeight ?? 0, t = clock();
    const jump = Math.abs(y - lastY) >= 60 && t - lastInput > 500; // kleine Bewegungen und alles kurz nach einer Eingabe zählen nicht
    if (jump) {
      const a = win.document.activeElement;
      entries.push({ at: t, from: Math.round(lastY), to: Math.round(y), height: [Math.round(lastH), Math.round(h)], focus: a?.id || a?.getAttribute?.("data-act") || a?.tagName || "", context: String(context() ?? ""),
        cause: lastCall && t - lastCall.at <= 400 ? lastCall.text : "", mark: lastMark ? { name: lastMark.name, ago: Math.round(t - lastMark.at) } : null,
        page: Math.round(win.document.documentElement?.scrollHeight ?? 0) });
      if (entries.length > 20) entries.shift();
    }
    lastY = y; lastH = h;
  }, { passive: true });
  // mark(name): die App meldet, was gerade geschah (neuer Schritt, neue Zeile der Stimme); der nächste Sprung nennt es mit dem Abstand.
  return { list: () => entries.map((e) => ({ ...e })), mark: (n) => { lastMark = { name: String(n), at: clock() }; } };
}

export function jumpLogLines(list) {
  return (Array.isArray(list) ? list : []).slice().reverse().map((e) => {
    const d = new Date(e.at);
    const size = e.height?.[0] !== e.height?.[1] ? `, Fensterhöhe ${e.height[0]} → ${e.height[1]}` : "";
    const cause = e.cause === undefined ? "" : ` · Auslöser: ${e.cause || "kein Aufruf aus der App (Browser oder Umgebung)"}`;
    const mark = e.mark ? ` · ${e.mark.ago} ms nach: ${e.mark.name}` : "";
    return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} · von ${e.from} nach ${e.to}${size}${e.page ? ` · Seitenhöhe ${e.page}` : ""} · Fokus: ${e.focus || "–"}${e.context ? ` · ${e.context}` : ""}${cause}${mark}`;
  });
}
