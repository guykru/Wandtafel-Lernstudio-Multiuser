// Anzeige der Warteschlange. Ein Eintrag, der zu lange «in Arbeit» ist, gilt wieder als offen.
import { nextRun, formatRun } from "./sources.js";

export const STALE_MS = 45 * 60000; // gleich wie im Task-Text (task/build-prompt.js)

export function effectiveStatus(item, now = new Date()) {
  const s = item?.status;
  if (s === "done" || s === "error") return s;
  if (s === "working") {
    const started = Date.parse(item.startedAt ?? "");
    // Geht die Uhr dieses Geräts vor, liegt createdAt (Gerätezeit) nach startedAt (Zeit des Tasks): um so viel ist der Eintrag jünger (Prüfung 5.12. Abend)
    const created = Date.parse(item.createdAt ?? ""), ahead = Number.isFinite(created) && created > started ? Math.min(created - started, 24 * 3600000) : 0;
    const age = now.getTime() - started - ahead;
    // Liegt startedAt deutlich in der Zukunft, stimmt die Uhr des Tasks nicht: ein solcher Eintrag sperrt nicht.
    return Number.isFinite(started) && age < STALE_MS && age > -15 * 60000 ? "working" : "open";
  }
  return "open";
}

// Für «Jetzt abarbeiten»: ein Eintrag «working» mit startedAt in der Zukunft läuft (die Uhr dieses Geräts geht hinter der des Tasks nach).
// Er sperrt anderswo nicht (effectiveStatus), gilt beim Abarbeiten aber nicht als liegengeblieben: sonst meldete es «Stillstand» (Prüfung 5.12. Nachmittag).
// Hängt er wirklich, endet das Abarbeiten über die Frist ohne Änderung (queue-drain.js, STUCK).
export function drainStatus(item, now = new Date()) {
  return item?.status === "working" && Date.parse(item.startedAt ?? "") > now.getTime() ? "working" : effectiveStatus(item, now);
}

// auto: läuft der Task automatisch? Standard ist «nur von Hand» (seit 2.12.2026): dann wartet ein Auftrag auf «Jetzt abarbeiten».
export function queueLabel(item, now = new Date(), auto = false) {
  const s = effectiveStatus(item, now);
  if (s === "working") return "In Arbeit";
  if (s === "done") return "Fertig";
  if (s === "error") return "Fehler: " + (item.error ? String(item.error) : "unbekannt");
  if (item.first) return "Als Nächstes an der Reihe"; // aus der Lektion angestossen: der Task nimmt diesen Auftrag zuerst (ob der Sofortstart geklappt hat, sagt die Meldung daneben)
  if (!auto) return "Wartet auf «Jetzt abarbeiten»";
  return "Wartet – nächster Lauf kurz nach " + formatRun(nextRun(now));
}
