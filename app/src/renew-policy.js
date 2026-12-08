// Erneuern sparsamer (4.12.2026): Wann eine Lektion vor dem Neuschreiben nur geprüft wird (refresh mit ifChanged) und wann sie als kürzlich geprüft gilt.
import { isProof } from "./schema.js";
import { formatDate } from "./messages.js";

// Schalter an einer Stelle: false = jeder refresh schreibt die Lektion wieder ganz neu (Abnahme, Schritt 5 der Spec).
export const IF_CHANGED = true;
// Fristen für «Alle Lektionen erneuern → Auf Stand bringen»: jünger als das gilt als kürzlich geprüft.
export const RECENT_DAYS = { cloud: 30, other: 180 };

const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? "") && Number.isFinite(Date.parse(d)) ? d : "");

// Belegt: recherchiert, nicht «nicht belegt», und mindestens eine Quelle der Schritte von einem Hersteller oder aus der Wissenschaft.
// Quellen einer Prüfung (check: true) belegen die Schritte nicht.
export function canSkipRewrite(lesson) {
  if (!IF_CHANGED || !lesson || lesson.status !== "researched" || lesson.unverified === true) return false;
  if (["website", "document"].includes(lesson.sourceType)) return false;
  return (Array.isArray(lesson.sources) ? lesson.sources : []).some((s) => s && s.check !== true && ["vendor", "science"].includes(s.kind) && isProof(s));
}

// Das jüngere von asOf (geschrieben) und confirmedAt (geprüft, unverändert).
export function lastChecked(lesson) {
  const a = day(lesson?.asOf), c = day(lesson?.confirmedAt);
  return c > a ? c : a;
}

// Kürzlich geprüft? today als JJJJ-MM-TT.
export function isRecent(lesson, today) {
  const at = lastChecked(lesson);
  if (!at || !day(today)) return false;
  const days = (Date.parse(today) - Date.parse(at)) / 86400000;
  return days < (lesson?.cloud ? RECENT_DAYS.cloud : RECENT_DAYS.other);
}

// Meldung direkt nach einer Prüfung «unverändert» (Skizze im Design).
export const confirmText = (lesson) => (day(lesson?.asOf) ? `Geprüft: Die Quellen sagen dasselbe wie am ${formatDate(lesson.asOf)}. Die Lektion bleibt.` : "Geprüft: Die Quellen sagen dasselbe. Die Lektion bleibt.");

// An einem späteren Tag (Paket offene Punkte, Punkt 4): «Trotzdem neu schreiben» bleibt, solange im Kopf «geprüft am …, unverändert» steht.
export const confirmLaterText = (lesson) => `Am ${formatDate(day(lesson?.confirmedAt))} geprüft: Die Quellen sagten dasselbe${day(lesson?.asOf) ? ` wie am ${formatDate(lesson.asOf)}` : ""}. Die Lektion blieb.`;
// Steht «geprüft am …, unverändert» im Kopf? (wie lesson-head.js)
export const shownConfirmed = (lesson) => !!day(lesson?.confirmedAt) && lesson.confirmedAt > (lesson.asOf ?? "");
