// Tage zwischen zwei Zeitpunkten als Kalendertage in Ortszeit (Samstag 20 Uhr bis Dienstag 8 Uhr = 3 Tage), wie die Kacheln «Üben».
// Eine Zählung für Rückblick, Sicherungs-Hinweis und Kacheln, damit dieselbe Pause überall gleich viele Tage dauert (neunte Prüfung, A8).
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function calendarDays(from, to) {
  const a = new Date(from), b = new Date(to);
  return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
}
