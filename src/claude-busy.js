// Eine Sperre je Lektion für Frage, «Anders erklären» und Hineinschauen (Prüfung 7): Jedes dieser Ergebnisse baut die Ansicht um
// oder ersetzt den Entwurf; liefen zwei zugleich, ginge das spätere still verloren (der Aufruf wäre verbraucht).
const held = new Map(); // Lektion → { kind: "ask" | "other" | "zoom", n: laufende Aufrufe dieser Art }
export const WORKING = "Claude arbeitet schon an dieser Lektion. Bitte warte kurz.";
export const claudeBusy = {
  // Art des laufenden Aufrufs, wenn es ein anderer ist als kind (sonst null)
  // Läuft für diese Lektion irgendein solcher Aufruf? Dann baut der Abgleich die Ansicht nicht neu auf (Prüfung 8, d-1).
  any: (id) => held.has(id),
  other: (id, kind) => (held.has(id) && held.get(id).kind !== kind ? held.get(id).kind : null),
  // Gezählt: eine ältere Frage (aus einer inzwischen neu gebauten Ansicht) löst beim Ende die Sperre einer neueren nicht.
  take: (id, kind) => { const cur = held.get(id); held.set(id, cur?.kind === kind ? { kind, n: cur.n + 1 } : { kind, n: 1 }); },
  free: (id, kind) => { const cur = held.get(id); if (cur?.kind !== kind) return; if (cur.n > 1) held.set(id, { kind, n: cur.n - 1 }); else held.delete(id); },
};
