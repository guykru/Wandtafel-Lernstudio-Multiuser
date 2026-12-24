// Nicht Belegtes nicht weiterlernen (Prüfung PR 287, W7; Massstab Guy 23.12.2026: «es dürfen keine falschen Informationen in den Lektionen enthalten sein»).
// Trägt die Quelle eine Aussage laut Gegenprüfung nicht (cross "weak" oder "notfound"), soll sie nicht über Karteikarten, Selbsttest oder die gesprochene
// Erklärung weiter gelernt werden. Umkehrbar: Karten werden nur pausiert (nicht gelöscht, der Lernstand bleibt); sobald die Aussage neu recherchiert
// und bestätigt ist, sind sie wieder da. Lässt sich eine Karte nicht sicher zuordnen, bekommt sie einen Hinweis statt zu raten.
import { newRule } from "./claims.js";

const arr = (x) => (Array.isArray(x) ? x : []);
const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "");
const words = (t) => String(t ?? "").toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
export const SURE = 0.7, MAYBE = 0.4; // Anteil der Wörter der Aussage, die auf der Karte vorkommen

// Aussagen, die die Quelle laut Gegenprüfung nicht trägt oder die als Fehler gemeldet sind (reported): [{ step, text, reported? }]
export function refutedClaims(lesson) {
  if (!newRule(lesson) || lesson?.status !== "researched") return [];
  return arr(lesson.steps).flatMap((st, step) => arr(st?.claims).filter((c) => c && (c.reported || c.cross === "weak" || c.cross === "notfound"))
    .map((c) => ({ step, text: String(c.text ?? ""), ...(c.reported ? { reported: true } : {}) })));
}
// Sprache der Aussagen anders als die der Karten (übersetzte Lektion): Wörter lassen sich nicht vergleichen
const otherLang = (lesson) => !!lesson?.claimsLang && lesson.claimsLang !== (lesson.language === "en" ? "en" : "de");
const share = (claim, have) => { const w = words(claim); return w.length ? w.filter((x) => have.has(x)).length / w.length : 0; };

// Karten aufteilen: pausiert (trägt sicher eine nicht belegte Aussage) und mit Hinweis (vielleicht). cards: wie cardsOf.
// Gibt { kept, paused, reported } zurück (reported: mindestens eine Aussage ist gemeldet, dann nennt der Hinweis das);
// Karten mit Hinweis tragen "doubt": true (nur in der Anzeige, nie gespeichert).
export function pauseCards(cards, lesson) {
  const list = arr(cards), bad = refutedClaims(lesson);
  if (!bad.length) return { kept: list, paused: [], reported: false };
  const kept = [], paused = [], blind = otherLang(lesson);
  for (const c of list) {
    if (blind) { kept.push({ ...c, doubt: true }); continue; }
    const have = new Set(words(`${textOf(c?.front)} ${textOf(c?.back)}`)), best = Math.max(...bad.map((b) => share(b.text, have)));
    if (best >= SURE) paused.push(c); else kept.push(best >= MAYBE ? { ...c, doubt: true } : c);
  }
  return { kept, paused, reported: bad.some((b) => b.reported) };
}
// Für cardsOf: nur die Karten, die gelernt werden dürfen
export const learnableCards = (cards, lesson) => pauseCards(cards, lesson).kept;

export const DOUBT_TEXT = "Hinweis: Diese Karte kann eine Aussage enthalten, die nicht belegt oder als Fehler gemeldet ist. "
  + "Sieh in der Lektion unter «Aussagen» nach.";
export const pausedText = (n, reported = false) => (reported
  ? n === 1 ? "1 Karte ist pausiert: Sie enthält eine Aussage, die nicht belegt oder als Fehler gemeldet ist."
    : `${n} Karten sind pausiert: Sie enthalten Aussagen, die nicht belegt oder als Fehler gemeldet sind.`
  : n === 1 ? "1 Karte ist pausiert: Sie enthält eine Aussage, die ihre Quelle laut Gegenprüfung nicht trägt."
  : `${n} Karten sind pausiert: Sie enthalten Aussagen, die ihre Quellen laut Gegenprüfung nicht tragen.`);
export const PAUSED_MORE = "Der Lernstand bleibt. Nach neuer Recherche ist alles wieder da.";
export const PAUSED_REPORTED = "Der Lernstand bleibt. Bestätigt die Gegenprüfung die Aussage, ist alles wieder da.";

// Unter der Erklärung eines Schritts mit nicht belegter Aussage steht ein Satz, der das sagt: nur zum Lesen, nie vorgelesen
// (Entscheid Guy, 24.12.2026). Darum ein eigenes Feld (warn), keine Sprechzeile. Die gespeicherte Lektion bleibt unverändert. Sprache der Lektion.
const WARN = { de: (n) => (n === 1 ? "Hinweis: Eine Aussage in diesem Schritt trägt ihre Quelle laut Gegenprüfung nicht."
  + " Sie ist unter «Aussagen» als nicht belegt markiert."
  : `Hinweis: ${n} Aussagen in diesem Schritt tragen ihre Quellen laut Gegenprüfung nicht. Sie sind unter «Aussagen» als nicht belegt markiert.`),
en: (n) => (n === 1 ? "Note: according to the cross-check, the source does not support one statement in this step."
  + " It is marked as not supported under “Claims”."
  : `Note: according to the cross-check, the sources do not support ${n} statements in this step. They are marked as not supported under “Claims”.`) };
const WARN_REPORTED = { de: (n) => (n === 1 ? "Hinweis: Eine Aussage in diesem Schritt ist als Fehler gemeldet."
  : `Hinweis: ${n} Aussagen in diesem Schritt sind als Fehler gemeldet.`) + " Bis zur Neuprüfung gilt das nicht als belegt.",
en: (n) => (n === 1 ? "Note: one statement in this step has been reported as an error."
  : `Note: ${n} statements in this step have been reported as errors.`) + " Until it is checked again, this does not count as supported." };
export function warnedLesson(lesson) {
  const bad = refutedClaims(lesson);
  if (!bad.length) return lesson;
  const lang = lesson.language === "en" ? "en" : "de";
  return { ...lesson, steps: arr(lesson.steps).map((st, i) => { const here = bad.filter((b) => b.step === i);
    const m = here.filter((b) => b.reported).length, n = here.length - m;
    return here.length && st && !st.image
      ? { ...st, warn: [n ? WARN[lang](n) : "", m ? WARN_REPORTED[lang](m) : ""].filter(Boolean).join(" "), warnLang: lang } : st; }) };
}
