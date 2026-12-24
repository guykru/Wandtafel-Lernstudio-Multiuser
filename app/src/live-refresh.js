// Neue Lektionen und erledigte Aufträge ohne Neuladen: In claude.ai kommen Schreibvorgänge des Recherche-Tasks nicht immer als Snapshot an.
// Darum liest die App sparsam nach: beim Zurückkehren ins Fenster (sichtbar, Fokus) und danach alle 90 Sekunden, solange es sichtbar ist.
// Mindestens 20 Sekunden zwischen zwei Lesevorgängen; ein verborgenes Fenster liest nie. Zeichnet die Wandtafel nur bei echter Änderung neu (sync.js).
export function createLiveRefresh({ store, doc, win, now = () => Date.now(), every = 90000, gap = 20000, state = null,
  busy = state ? () => liveBusy(state.queue, now()) : null, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } } = {}) {
  if (typeof store?.pollWatchers !== "function") return { stop() {}, poll: async () => {} };
  const hidden = () => doc?.visibilityState === "hidden";
  let last = -Infinity, tick = null, reading = false, stopped = false;
  const poll = async (force = false) => {
    if (stopped || reading || hidden()) return;
    const t = now(); if (!force && t - last < gap) return;
    last = t; reading = true;
    try { await store.pollWatchers(); } catch { /* der nächste Lesevorgang versucht es wieder */ } finally { reading = false; }
  };
  // Läuft ein Auftrag (busy): alle 20 Sekunden lesen (Probe 24.12.2026), sonst wie bisher alle 90 Sekunden.
  let seen = now();
  const beat = () => { tick = null;
    if (!busy?.() && now() - Math.max(last, seen) < every - 1000) { schedule(); return; }
    seen = now(); poll(true).finally(schedule); };
  const schedule = () => { timers.clear(tick); tick = null; if (stopped || hidden()) return; tick = timers.set(beat, busy ? gap : every); tick?.unref?.(); };
  const back = () => { if (hidden()) { timers.clear(tick); tick = null; return; } poll().finally(schedule); };
  doc?.addEventListener?.("visibilitychange", back); win?.addEventListener?.("focus", back);
  schedule();
  return { poll, stop() { stopped = true; timers.clear(tick); doc?.removeEventListener?.("visibilitychange", back); win?.removeEventListener?.("focus", back); } };
}
// Ist etwas unterwegs? Ein Auftrag in Arbeit, ein eben eingereihter (15 Minuten).
// Die Gegenprüfung zählt nicht: Ihr Ergebnis holt crosscheck-run.js, ohne alle Lektionen zu lesen (Prüfung PR 289, W3).
export const liveBusy = (queue, t) => (Array.isArray(queue) ? queue : []).some((q) => {
  const age = t - Date.parse((q?.status === "working" ? q.startedAt : q?.createdAt) ?? "");
  return (q?.status === "working" && age < 45 * 60000) || (q?.status === "open" && age < 15 * 60000); });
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
