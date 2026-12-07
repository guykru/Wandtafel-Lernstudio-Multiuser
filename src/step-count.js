// Wie viele Schritte eine gespeicherte (rohe) Lektion in der Ansicht hat, und wie viele davon gesehen sind (Prüfung 8, a-3).
// validateLesson lässt unbrauchbare Schritte weg und kürzt auf MAX_STEPS; «gesehen» zählt in dieser bereinigten Folge.
// Wandtafel, Liste, Wochenrückblick und Lernpfade zählen darum hier – sonst würde eine vom Task zu lang abgelegte Lektion nie «fertig».
import { MAX_STEPS } from "./schema.js";

const RAW = 64; // so viele rohe Schritte sieht validateLesson höchstens an (schema.js: MAX.raw)
const usable = (s) => !!s && typeof s === "object" && !Array.isArray(s);
export const stepCount = (l) => (Array.isArray(l?.steps) ? Math.min(MAX_STEPS, l.steps.slice(0, RAW).filter(usable).length) : 0);
export const seenSteps = (l, seen) => { const n = stepCount(l); return new Set((Array.isArray(seen) ? seen : []).filter((i) => Number.isInteger(i) && i >= 0 && i < n)).size; };
export const allSeen = (l, seen) => { const n = stepCount(l); return n > 0 && seenSteps(l, seen) >= n; };
