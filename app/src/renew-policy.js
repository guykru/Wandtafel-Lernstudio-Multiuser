// Erneuern sparsamer (4.12.2026): Wann eine Lektion vor dem Neuschreiben nur geprüft wird (refresh mit ifChanged) und wann sie als kürzlich geprüft gilt.
import { isProof, coverage } from "./schema.js";
import { newRule } from "./claims.js";
import { formatDate } from "./messages.js";

// Schalter an einer Stelle: false = jeder refresh schreibt die Lektion wieder ganz neu (Abnahme, Schritt 5 der Spec).
export const IF_CHANGED = true;
// Fristen für «Alle Lektionen erneuern → Auf Stand bringen»: jünger als das gilt als kürzlich geprüft.
export const RECENT_DAYS = { cloud: 30, other: 180 };

const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? "") && Number.isFinite(Date.parse(d)) ? d : "");

// Belegt: recherchiert, nicht «nicht belegt», und mindestens eine Quelle der Schritte von einem Hersteller oder aus der Wissenschaft.
// Quellen einer Prüfung (check: true) belegen die Schritte nicht.
// Seit 13.12.2026 (Entscheid Guy): Ist ein Schritt nur einfach gestützt («unsicher») oder nicht belegt, wird nicht nur geprüft, sondern neu recherchiert (zweite Quelle suchen).
// Lektionen ohne «supports» (von vor dem 4.12.2026) haben keine Ampel und bleiben beim bisherigen Weg.
export function canSkipRewrite(lesson) {
  if (!IF_CHANGED || !lesson || lesson.status !== "researched" || lesson.unverified === true) return false;
  if (["website", "document"].includes(lesson.sourceType)) return false;
  if (coverage(lesson)?.levels?.some((x) => x.level !== "ok")) return false;
  return (Array.isArray(lesson.sources) ? lesson.sources : []).some((s) => s && s.check !== true && ["vendor", "science"].includes(s.kind) && isProof(s));
}

// Einzeln «Auf Stand bringen» (23.12.2026): Eine Lektion nach alter Regel wird neu recherchiert und dabei nach neuer Regel geprüft (Belegstelle,
// Gegenprüfung). Die Serie «Alle auf Stand bringen» bleibt bei canSkipRewrite: alle 88 alten Lektionen neu zu schreiben braucht Guys Entscheid.
// Erst aktiv, wenn der Recherche-Task den neuen Auftrag hat (Prüfung PR 285, A7): mit dem alten Auftrag entstünde wieder eine Lektion nach alter Regel,
// und der Lauf kostete Kontingent ohne Nutzen. Beim Umstellen des Tasks auf true setzen.
export const TRUST_TASK = true;
// Schalter in den Einstellungen (Entscheid Guy, 24.12.2026): Gegenprüfung nur als Option, Standard aus. Setzt crosscheck-run.js beim Laden.
let trustOn = false;
export const setTrustOn = (v) => { trustOn = v === true; };
export const isTrustOn = () => TRUST_TASK && trustOn;
export const renewRewrites = (lesson, active = isTrustOn()) => !canSkipRewrite(lesson) || (active && lesson?.sourceType === "research" && !newRule(lesson));

// Ein Schritt nur einfach gestützt oder nicht belegt (Ampel nicht überall grün): «Auf Stand bringen» recherchiert neu statt nur zu prüfen (Logikprüfung 13.12.2026).
export const weakSteps = (lesson) => !!coverage(lesson)?.levels?.some((x) => x.level !== "ok");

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
