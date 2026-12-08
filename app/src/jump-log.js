// Protokoll für unerwartete Sprünge der Ansicht: hält fest, wenn die Seite scrollt, ohne dass du gerade gescrollt, getippt oder geklickt hast.
// Dient der Fehlersuche (sichtbar unter Einstellungen → «In diesem Fenster»); ändert am Verhalten nichts.
const two = (n) => String(n).padStart(2, "0");

// storage (z. B. sessionStorage): das Protokoll übersteht damit ein Neuladen der Seite – ein Neuladen ist selbst ein Eintrag («App geladen»).
// every(fn, ms) und visible(): für den Wächter, der bemerkt, wenn die Seite mehrere Sekunden nicht reagiert hat.
const KEY = "wandtafel.jumps", MAX = 30;
// navType(): Art des Seitenaufrufs laut Browser ("reload", "navigate", …), für den Eintrag «App geladen».
export function createJumpLog(win, { clock = () => Date.now(), context = () => "", storage = null, every = null, visible = () => true, navType = () => "", discarded = () => false } = {}) {
  let entries = [];
  try { const old = JSON.parse(storage?.getItem(KEY) ?? "[]"); if (Array.isArray(old)) entries = old.filter((e) => e && typeof e === "object" && Number.isFinite(e.at)).slice(-MAX); } catch { /* dann ohne Früheres */ }
  const usable = (list) => (Array.isArray(list) ? list.filter((e) => e && typeof e === "object" && Number.isFinite(e.at)) : []);
  // Vor dem Schreiben mischen: Läuft im selben Tab eine zweite Instanz, gehen ihre Einträge nicht verloren.
  const keep = () => {
    try {
      const mine = new Set(entries.map((e) => `${e.at}|${e.text}`));
      const others = usable(JSON.parse(storage?.getItem(KEY) ?? "[]")).filter((e) => !mine.has(`${e.at}|${e.text}`));
      if (others.length) entries = [...entries, ...others].sort((p, q) => p.at - q.at);
    } catch { /* dann nur die eigenen */ }
    if (entries.length > MAX) entries = entries.slice(-MAX);
    try { storage?.setItem(KEY, JSON.stringify(entries)); } catch { /* nur Komfort */ }
  };
  const event = (text) => { entries.push({ at: clock(), text: String(text), context: String(context() ?? "") }); keep(); };
  if (storage) {
    // Endete die vorherige Seite ohne «Seite wird entladen», ist sie abgestürzt oder wurde vom Browser beendet (z. B. nach «Seite antwortet nicht»).
    const last = entries.at(-1); let beatAt = NaN; try { beatAt = Number(storage.getItem(KEY + ".beat")); } catch { /* dann ohne Lebenszeichen */ }
    const twin = Number.isFinite(beatAt) && beatAt > 0 && Math.abs(clock() - beatAt) < 3000 && last?.text !== "Seite wird entladen"; // frisches Lebenszeichen: eine zweite Instanz läuft im selben Tab
    if (!twin && last && last.text !== "Seite wird entladen") { const d = new Date(Number.isFinite(beatAt) && beatAt ? beatAt : last.at); event(`${discarded() ? "Vorherige Seite wurde vom Browser entladen (Speicher sparen)" : "Vorherige Seite endete ohne Abmeldung (abgestürzt oder vom Browser beendet)"}; letztes Lebenszeichen ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`); }
    const kind = { reload: " (neu geladen)", navigate: " (erster Aufruf)", back_forward: " (vor/zurück)" }[navType()] ?? "";
    event(`App geladen${kind}${twin ? " – vermutlich zweites Fenster der App im selben Tab (oder Absturz direkt vor dem Neuladen)" : ""}`);
    win.addEventListener("pagehide", () => event("Seite wird entladen"));
  }
  // Wächter: Kommt der Sekundentakt viel zu spät, hat die Seite solange nichts getan (Hänger). Verborgene Fenster drosselt der Browser: das zählt nicht.
  let beat = clock(), wasVisible = visible();
  every?.(() => { const t = clock(), vis = visible(); if (vis && wasVisible && t - beat > 120000) event(`Pause oder Hänger von ${Math.round((t - beat) / 60000)} min (meist Ruhezustand oder angehaltenes Fenster)`); else if (vis && wasVisible && t - beat > 4000) event(`Seite hat ${Math.round((t - beat) / 1000)} s nicht reagiert`); beat = t; wasVisible = vis; try { storage?.setItem(KEY + ".beat", String(t)); } catch { /* nur Komfort */ } }, 1000);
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
  for (const k of ["scrollTo", "scrollBy", "scroll", "scrollIntoViewIfNeeded"]) if (typeof win.Element?.prototype?.[k] === "function") wrap(win.Element.prototype, k, (el) => note(k, el));
  wrap(win.SVGElement?.prototype, "focus", (el, args) => { if (!args[0]?.preventScroll) note("focus", el); });
  win.addEventListener("scroll", () => {
    const y = win.scrollY ?? 0, h = win.innerHeight ?? 0, t = clock();
    const jump = Math.abs(y - lastY) >= 60 && t - lastInput > 500; // kleine Bewegungen und alles kurz nach einer Eingabe zählen nicht
    if (jump) {
      const a = win.document.activeElement;
      entries.push({ at: t, from: Math.round(lastY), to: Math.round(y), height: [Math.round(lastH), Math.round(h)], focus: a?.id || a?.getAttribute?.("data-act") || a?.tagName || "", context: String(context() ?? ""),
        cause: lastCall && t - lastCall.at <= 400 ? lastCall.text : "", mark: lastMark ? { name: lastMark.name, ago: Math.round(t - lastMark.at) } : null,
        page: Math.round(win.document.documentElement?.scrollHeight ?? 0) });
      keep();
    }
    lastY = y; lastH = h;
  }, { passive: true });
  // mark(name): die App meldet, was gerade geschah (neuer Schritt, neue Zeile der Stimme); der nächste Sprung nennt es mit dem Abstand.
  return { event, list: () => entries.map((e) => ({ ...e })), mark: (n) => { lastMark = { name: String(n), at: clock() }; } };
}

export function jumpLogLines(list) {
  return (Array.isArray(list) ? list : []).slice().reverse().map((e) => {
    const d = new Date(e.at);
    if (e.text) return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} · ${e.text}${e.context ? ` · ${e.context}` : ""}`;
    const size = e.height?.[0] !== e.height?.[1] ? `, Fensterhöhe ${e.height[0]} → ${e.height[1]}` : "";
    const cause = e.cause === undefined ? "" : ` · Auslöser: ${e.cause || "kein Aufruf aus der App (Browser oder Umgebung)"}`;
    const mark = e.mark ? ` · ${e.mark.ago} ms nach: ${e.mark.name}` : "";
    return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())} · von ${e.from} nach ${e.to}${size}${e.page ? ` · Seitenhöhe ${e.page}` : ""} · Fokus: ${e.focus || "–"}${e.context ? ` · ${e.context}` : ""}${cause}${mark}`;
  });
}
