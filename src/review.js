// Wiederholen nach Abstand (Leitner-Fächer): gewusst → nächstes Fach mit längerem Abstand, nicht gewusst → zurück an den Anfang.
export const INTERVALS = [1, 3, 7, 14, 30]; // Tage bis zur nächsten Wiederholung, pro Fach 1 bis 5
const DAY = 86400000;

export function rate(state, known, now) {
  if (!known) return { box: 0, due: now.toISOString() };
  const box = Math.min(INTERVALS.length, (Number.isInteger(state?.box) ? Math.max(0, state.box) : 0) + 1);
  return { box, due: new Date(now.getTime() + INTERVALS[box - 1] * DAY).toISOString() };
}

// Indizes der fälligen Karten: neue Karten und solche, deren Termin erreicht ist.
export function dueCards(cards, states, now) {
  const list = Array.isArray(cards) ? cards : [];
  // Fällig am Tag des Termins (Zeit des Geräts), nicht erst zur Uhrzeit.
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  return list.map((_, i) => i).filter((i) => { const t = Date.parse(states?.[i]?.due ?? ""); return !Number.isFinite(t) || t < endOfToday; });
}

// Fällige Karten pro Lektion, nur Lektionen mit Fälligem.
export function dueSummary(lessons, progress, now) {
  // Nur angefangene Lektionen: sonst wären am ersten Tag die Karten aller Lektionen fällig.
  const started = (l) => !!progress?.[l.id]?.lastVisit || Object.keys(progress?.[l.id]?.cards ?? {}).length > 0;
  return lessons.filter(started).map((l) => ({ id: l.id, title: String(l.title ?? ""), due: dueCards(l.cards, progress?.[l.id]?.cards, now).length })).filter((x) => x.due > 0);
}

// Der früheste künftige Termin einer Lektion (ISO) oder "".
export function nextDue(cards, states, now) {
  const times = (Array.isArray(cards) ? cards : []).map((_, i) => Date.parse(states?.[i]?.due ?? "")).filter((t) => Number.isFinite(t) && t >= new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime());
  return times.length ? new Date(Math.min(...times)).toISOString() : "";
}
