// Eine Sperre je Lektion für Frage, «Anders erklären» und Hineinschauen (Prüfung 7): Jedes dieser Ergebnisse baut die Ansicht um
// oder ersetzt den Entwurf; liefen zwei zugleich, ginge das spätere still verloren (der Aufruf wäre verbraucht).
const held = new Map(); // Lektion → { kind: "ask" | "other" | "zoom", n: laufende Aufrufe dieser Art }
export const WORKING = "Die KI arbeitet schon an dieser Lektion. Bitte warte kurz.";
export const claudeBusy = {
  // Art des laufenden Aufrufs, wenn es ein anderer ist als kind (sonst null)
  other: (id, kind) => (held.has(id) && held.get(id).kind !== kind ? held.get(id).kind : null),
  // Gezählt: eine ältere Frage (aus einer inzwischen neu gebauten Ansicht) löst beim Ende die Sperre einer neueren nicht.
  take: (id, kind) => { const cur = held.get(id); held.set(id, cur?.kind === kind ? { kind, n: cur.n + 1 } : { kind, n: 1 }); },
  free: (id, kind) => { const cur = held.get(id); if (cur?.kind !== kind) return; if (cur.n > 1) held.set(id, { kind, n: cur.n - 1 }); else held.delete(id); },
};

// Zeitlimit für diese KI-Aufrufe (elfte Prüfung, C-4): Kommt ein Aufruf nie zurück (weder Antwort noch Fehler), blieb die Meldung
// «Antwort wird geschrieben …» stehen und die Lektion für die KI gesperrt, bis zum Neuladen. 10 Minuten: Frage, Tafel-Antwort,
// «Anders erklären» und Hineinzoomen sind einzelne Aufrufe ohne Websuche und dauern Sekunden bis wenige Minuten; die Recherche mit
// Websuche läuft nicht hier, sondern im Recherche-Task. Das Limit liegt ein Mehrfaches über der längsten erwarteten Antwort,
// damit eine gründliche Antwort nie fälschlich abbricht. Eine Antwort, die doch noch später kommt, wird nicht mehr gezeigt.
export const AI_LIMIT_MS = 10 * 60 * 1000;
export const LATE = "Die KI hat zu lange nicht geantwortet. Versuch es nochmals.";
// Zeitgeber zum Einsetzen (Tests lassen die Frist von Hand ablaufen)
export const aiClock = { set: (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; }, clear: (t) => clearTimeout(t) };
export function limited(run, ms = AI_LIMIT_MS) {
  let timer = null, job;
  try { job = Promise.resolve(run()); } catch (e) { job = Promise.reject(e); } // der Aufruf beginnt sofort, wie ohne Zeitlimit
  const late = new Promise((_, rej) => { timer = aiClock.set(() => rej({ code: "ai_timeout", message: LATE }), ms); });
  return Promise.race([job, late]).finally(() => aiClock.clear(timer));
}
// Text zur Meldung: beim Zeitlimit der eigene Satz, sonst wie bisher (messageOf)
export const timeoutText = (e, messageOf) => (e?.code === "ai_timeout" ? e.message : messageOf(e));
