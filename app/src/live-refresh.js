// Neue Lektionen und erledigte Aufträge ohne Neuladen: In claude.ai kommen Schreibvorgänge des Recherche-Tasks nicht immer als Snapshot an.
// Darum liest die App sparsam nach: beim Zurückkehren ins Fenster (sichtbar, Fokus) und danach alle 90 Sekunden, solange es sichtbar ist.
// Mindestens 20 Sekunden zwischen zwei Lesevorgängen; ein verborgenes Fenster liest nie. Zeichnet die Wandtafel nur bei echter Änderung neu (sync.js).
export function createLiveRefresh({ store, doc, win, now = () => Date.now(), every = 90000, gap = 20000, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } } = {}) {
  if (typeof store?.pollWatchers !== "function") return { stop() {}, poll: async () => {} };
  const hidden = () => doc?.visibilityState === "hidden";
  let last = -Infinity, tick = null, busy = false, stopped = false;
  const poll = async (force = false) => {
    if (stopped || busy || hidden()) return;
    const t = now(); if (!force && t - last < gap) return;
    last = t; busy = true;
    try { await store.pollWatchers(); } catch { /* der nächste Lesevorgang versucht es wieder */ } finally { busy = false; }
  };
  const schedule = () => { timers.clear(tick); tick = null; if (stopped || hidden()) return; tick = timers.set(() => { tick = null; poll().finally(schedule); }, every); tick?.unref?.(); };
  const back = () => { if (hidden()) { timers.clear(tick); tick = null; return; } poll().finally(schedule); };
  doc?.addEventListener?.("visibilitychange", back); win?.addEventListener?.("focus", back);
  schedule();
  return { poll, stop() { stopped = true; timers.clear(tick); doc?.removeEventListener?.("visibilitychange", back); win?.removeEventListener?.("focus", back); } };
}
// Kurzer, ruhiger Hinweis (ohne Bewegung): sammelt die neuen Lektionen. Steht das Band schon, wird nur sein Text ersetzt (der Fokus bleibt).
export function newLessonNote(show, find) {
  let titles = [];
  return (l) => {
    const el = find();
    if (!el) titles = [];
    titles.push(String(l?.title || l?.topic || "Neue Lektion").slice(0, 80));
    const text = titles.length === 1 ? `Neu auf der Wandtafel: «${titles[0]}».` : `Neu auf der Wandtafel: «${titles[0]}» und ${titles.length - 1} weitere.`;
    const span = el?.querySelector?.("span");
    if (span) span.textContent = text; else show("new-lessons-band", [text]);
  };
}
