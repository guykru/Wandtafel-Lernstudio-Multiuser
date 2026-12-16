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
  let timer = null, fail = null, over = false, job;
  const late = new Promise((_, rej) => { fail = rej; });
  // arm: Frist (neu) starten; run bekommt arm, damit ein Strom die Frist bei jedem Text neu setzen kann (Prüfung PR 268, B-2)
  const arm = () => { if (over) return; aiClock.clear(timer); timer = aiClock.set(() => fail({ code: "ai_timeout", message: LATE }), ms); };
  arm();
  try { job = Promise.resolve(run(arm)); } catch (e) { job = Promise.reject(e); } // der Aufruf beginnt sofort, wie ohne Zeitlimit
  return Promise.race([job, late]).finally(() => { over = true; aiClock.clear(timer); });
}
// Zeitlimit für jeden KI-Aufruf (Vorschlag 1, 16.12.2026): sample einmal umhüllen, statt jede Aufrufstelle einzeln. Ein Proxy lässt alle
// Eigenschaften (z. B. limits) und Argumente unverändert durch. Die Meldung kommt über MESSAGES.ai_timeout in jeder Ansicht an.
// Mit Strom: jeder neue Text zählt als Lebenszeichen, das Zeitlimit gilt dann als Ruhezeit (B-2).
const streamed = (args, arm) => {
  const opts = args[1];
  if (typeof opts?.onText !== "function") return args;
  return [args[0], { ...opts, onText: (x) => { arm(); return opts.onText(x); } }, ...args.slice(2)];
};
export function limitSample(sample, ms = AI_LIMIT_MS) {
  if (!sample) return sample;
  return new Proxy(sample, { apply: (target, self, args) => limited((arm) => Reflect.apply(target, self, streamed(args, arm)), ms) });
}
// Text zur Meldung: beim Zeitlimit der eigene Satz, sonst wie bisher (messageOf)
export const timeoutText = (e, messageOf) => (e?.code === "ai_timeout" ? e.message : messageOf(e));
