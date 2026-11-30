// Anzeige der Warteschlange. Ein Eintrag, der zu lange «in Arbeit» ist, gilt wieder als offen.
import { nextRun, formatRun } from "./sources.js";

export const STALE_MS = 45 * 60000; // gleich wie im Task-Text (task/build-prompt.js)

export function effectiveStatus(item, now = new Date()) {
  const s = item?.status;
  if (s === "done" || s === "error") return s;
  if (s === "working") {
    const started = Date.parse(item.startedAt ?? "");
    return Number.isFinite(started) && now.getTime() - started < STALE_MS ? "working" : "open";
  }
  return "open";
}

export function queueLabel(item, now = new Date()) {
  const s = effectiveStatus(item, now);
  if (s === "working") return "In Arbeit";
  if (s === "done") return "Fertig";
  if (s === "error") return "Fehler: " + (item.error ? String(item.error) : "unbekannt");
  if (item.first) return "Als Nächstes an der Reihe"; // aus der Lektion angestossen: der Task nimmt diesen Auftrag zuerst (ob der Sofortstart geklappt hat, sagt die Meldung daneben)
  return "Wartet – nächster Lauf kurz nach " + formatRun(nextRun(now));
}
