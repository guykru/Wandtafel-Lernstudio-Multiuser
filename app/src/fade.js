// «Verblassende Kreide» (Lernideen Paket 1, Idee 4, Modus «Lernen»): Jede Lektion zeigt, wie frisch sie noch ist.
// Grobe Schätzung aus dem Datum der letzten Wiederholung und dem Stand der Karten (Leitner-Fach), kein Modell der Person.
// Beleg: Ebbinghaus 1885; Murre & Dros 2015, PLoS ONE 10(7) (Vergessenskurve); Cepeda et al. 2006, Psychological Bulletin 132(3) (Abstände).
// Sanft: kein Alarm, keine Serien, keine Strafe. Nie nur über die Helligkeit: jede Stufe hat einen Text.
import { INTERVALS, cardKey } from "./review.js";
import { calendarDays } from "./days.js";

export const FADE_LEVELS = [["good", "Gut erhalten"], ["faded", "Verblasst"], ["gone", "Fast weg"]];
const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "").trim();
// In Kalendertagen zurück (wie rate() in review.js): mit festen 24 Stunden läge die Rückrechnung über eine Zeitumstellung einen Tag daneben
const back = (ms, days) => { const d = new Date(ms); d.setDate(d.getDate() - days); return d.getTime(); };

// lesson: mit Karten (cards). prog: progress[lesson.id] ({ lastVisit, cards }). Ergebnis: null (noch nicht angefangen) oder { level 0|1|2, key, label, days }.
export function lessonFade(lesson, prog, now) {
  const states = prog?.cards && typeof prog.cards === "object" ? prog.cards : {};
  const visit = Date.parse(prog?.lastVisit ?? "");
  const cards = (Array.isArray(lesson?.cards) ? lesson.cards : []).filter((c) => textOf(c?.front) && textOf(c?.back));
  const seen = new Set(), boxes = [];
  let last = Number.isFinite(visit) ? visit : -Infinity;
  for (const c of cards) {
    const key = cardKey(c);
    if (seen.has(key)) continue;
    seen.add(key);
    const st = states[key];
    if (!st) continue;
    const box = Number.isInteger(st.box) ? Math.min(INTERVALS.length, Math.max(0, st.box)) : 0, due = Date.parse(st.due ?? "");
    boxes.push(box);
    const rated = typeof st.rated === "string" ? Date.parse(st.rated) : NaN; // Zeitpunkt der Bewertung, falls gespeichert: ein Prüfungsziel kürzt den Termin (elfte Prüfung, A-11)
    // ohne rated (alte Stände) zurückgerechnet; nach «Nochmals» seit PR 268 ungenau, neue Bewertungen haben rated
    if (Number.isFinite(due)) last = Math.max(last, Number.isFinite(rated) && rated <= due ? rated : box ? back(due, INTERVALS[box - 1]) : due); // ohne rated: Rückrechnung
  }
  if (!Number.isFinite(last)) return null; // nie angefangen: nichts, was verblassen könnte
  const avg = boxes.length ? boxes.reduce((a, b) => a + b, 0) / boxes.length : 0;
  const interval = boxes.length ? INTERVALS[Math.min(INTERVALS.length, Math.max(1, Math.round(avg))) - 1] : 3; // ohne Karteistand: drei Tage
  const days = Math.max(0, calendarDays(last, now)), ratio = days / interval;
  const level = ratio < 1.5 ? 0 : ratio < 4 ? 1 : 2;
  return { level, key: FADE_LEVELS[level][0], label: FADE_LEVELS[level][1], days, cards: seen.size }; // cards: Zahl der Karten (ohne Karten gibt es nichts zum Auffrischen)
}
// Alle Lektionen: Map Lektion → Stand (nur angefangene).
export function fadeMap(lessons, progress, now) {
  const out = new Map();
  for (const l of lessons ?? []) { const f = lessonFade(l, progress?.[l.id], now); if (f) out.set(l.id, f); }
  return out;
}
// «vor 3 Tagen» für Texte und Vorleseprogramme
export const daysText = (n) => (n <= 0 ? "heute" : n === 1 ? "gestern" : `vor ${n} Tagen`);
