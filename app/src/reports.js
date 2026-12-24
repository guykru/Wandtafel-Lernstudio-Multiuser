// Fehlerprotokoll zu «Fehler melden» (Entscheid Guy, 24.12.2026, Mockup «Fehler melden»): reine Funktionen ohne Datenbank und ohne DOM.
// Ein Eintrag: { id, lessonId, title, step, text, urls, kind, note, at, state, doneAt?, spread? }. note ist der freie Text der Person:
// Er steht nur hier und im Auftrag der Gegenprüfung, nie in der Lektion (die sich teilen und übersetzen lässt), und zählt nie als Beleg.
import { clean, isStamp, newRule, reportOf, REPORT_KINDS, MAX_CLAIM } from "./claims.js";
import { judged } from "./crosscheck-apply.js";
import { publicHttps } from "./schema.js";

export const MAX_REPORTS = 200, MAX_NOTE = 400;
// offen, Fehler bestätigt, nicht bestätigt (die Quelle trägt die Aussage), zurückgenommen (nur gemerkt, damit ein altes Fenster sie nicht wiederbringt)
const STATES = ["open", "confirmed", "rejected", "withdrawn"], KEEP = { open: 2, confirmed: 1, rejected: 1, withdrawn: 0 };
const arr = (x) => (Array.isArray(x) ? x : []);
const okId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v) && !["__proto__", "constructor", "prototype"].includes(v);
const okUrl = (u) => typeof u === "string" && u.length <= 2000 && /^https:\/\//.test(u) && !!publicHttps(u);
const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function cleanReports(raw) {
  const seen = new Set(), out = [];
  for (const r of arr(raw).slice(-1000)) {
    if (!r || typeof r !== "object" || !okId(r.id) || !okId(r.lessonId) || !isStamp(r.at)) continue;
    if (!REPORT_KINDS.includes(r.kind) || !clean(r.text, MAX_CLAIM)) continue;
    const key = `${r.lessonId}|${r.at}`; if (seen.has(key)) continue; seen.add(key); // zwei Fenster können denselben Eintrag nachgetragen haben
    out.push({ id: r.id, lessonId: r.lessonId, title: clean(r.title, 200),
      step: Number.isInteger(r.step) && r.step >= 0 && r.step < 100 ? r.step : 0, text: clean(r.text, MAX_CLAIM),
      urls: [...new Set(arr(r.urls).filter(okUrl))].slice(0, 5), kind: r.kind, note: clean(r.note, MAX_NOTE), at: r.at,
      state: STATES.includes(r.state) ? r.state : "open", ...(day(r.doneAt) ? { doneAt: r.doneAt } : {}), ...(r.spread === true ? { spread: true } : {}),
      ...(r.byLevel === true ? { byLevel: true } : {}), ...(r.settled === true ? { settled: true } : {}) });
  }
  // Über der Grenze fallen zuerst zurückgenommene, dann erledigte, zuletzt offene Meldungen weg, je die ältesten (Prüfung PR 303, D-8)
  for (const rank of [0, 1, 2]) for (let i = 0; out.length > MAX_REPORTS && i < out.length;) if (KEEP[out[i].state] === rank) out.splice(i, 1); else i++;
  return out;
}
export const makeReport = ({ claim, ...r }) => cleanReports([{ ...r, text: claim.text, state: "open",
  urls: ((c) => (c.some((x) => x?.quote) ? c.filter((x) => x?.quote) : c))(arr(claim.cites)).map((x) => x?.url) }])[0] ?? null;

// Aussage in der gespeicherten Lektion über ihren Text finden, zuerst im genannten Schritt: Beim Einlesen können Schritte wegfallen.
// put(neu) liefert die Schritte mit der ersetzten Aussage.
export function claimAt(lesson, step, text) {
  const want = clean(text, MAX_CLAIM), steps = arr(lesson?.steps); if (!want) return null;
  const find = (i) => arr(steps[i]?.claims).findIndex((c) => c && clean(c.text, MAX_CLAIM) === want);
  const at = [step, ...steps.keys()].find((i) => find(i) >= 0); if (at === undefined) return null;
  const k = find(at);
  return { step: at, claim: steps[at].claims[k],
    put: (c) => steps.map((st, i) => (i === at ? { ...st, claims: st.claims.map((x, j) => (j === k ? c : x)) } : st)) };
}
// Schritte mit Vormerkung «mitprüfen» an jeder schon geprüften Aussage, die eine dieser Adressen zitiert; null, wenn es keine gibt
export function sameSource(lesson, urls) {
  const have = new Set(urls); let n = 0;
  const steps = arr(lesson?.steps).map((st) => (arr(st?.claims).length ? { ...st, claims: st.claims.map((c) => {
    if (!judged(c) || c.recheck === true || !arr(c.cites).some((x) => x?.quote && have.has(x.url))) return c;
    n++; return { ...c, recheck: true }; }) } : st));
  return n ? steps : null;
}

// Das Protokoll ist die Wahrheit (Prüfung PR 303, S-1, S-3, D-1 bis D-4): Hat eine neue Recherche oder ein Fenster mit altem Stand die Meldung
// an der Aussage überschrieben, kommt sie wieder; eine zurückgenommene verschwindet. Gibt die berichtigten Schritte zurück oder null.
export function followLog(lesson, log) {
  if (!newRule(lesson)) return null;
  const mine = log.filter((r) => r.lessonId === lesson.id), gone = new Set(mine.filter((r) => r.state === "withdrawn").map((r) => r.at));
  const open = new Map(mine.filter((r) => r.state === "open").map((r) => [r.text, r])); if (!open.size && !gone.size) return null;
  let n = 0;
  const steps = arr(lesson.steps).map((st) => (arr(st?.claims).length ? { ...st, claims: st.claims.map((c) => {
    if (!c || typeof c !== "object") return c;
    const now = reportOf(c), r = open.get(clean(c.text, MAX_CLAIM)); if (now ? !gone.has(now.at) : !r) return c;
    n++; const { reported: _, ...rest } = c; return r ? { ...rest, reported: { at: r.at, kind: r.kind } } : rest; }) } : st));
  return n ? steps : null;
}
// byLevel: Die Quelle trug die Aussage, aber die Stufe blieb «nicht belegt» (dann steht checked am selben Tag zu Recht da);
// settled: eine spätere Meldung derselben Aussage ist entschieden.
// Bestätigter Fehler, dessen Aussage ohne dieses Urteil wieder dasteht (neu recherchiert, überschrieben): wieder offen
export const mustReopen = (r, lesson) => { if (r.state !== "confirmed" || r.lessonId !== lesson?.id || !newRule(lesson)) return false;
  const c = claimAt(lesson, r.step, r.text)?.claim;
  return !!c && !reportOf(c) && c.cross !== "weak" && c.cross !== "notfound" && !r.settled
    && (!c.checked || c.checked < r.doneAt || (c.checked === r.doneAt && !r.byLevel)); };
// Gemeldete Aussagen ohne Eintrag im Protokoll (Sicherung, gleichzeitig geschrieben)
export const orphans = (lesson, log) => { const have = new Set(log.filter((r) => r.lessonId === lesson?.id).map((r) => r.at));
  return newRule(lesson) ? arr(lesson.steps).flatMap((st, step) => arr(st?.claims).filter((c) => reportOf(c) && !have.has(c.reported.at))
    .map((claim) => ({ step, claim, ...reportOf(claim) }))) : []; };

// Vormerkung «mitprüfen» wieder entfernen: nur an Aussagen mit einer dieser Adressen und keiner aus keep (andere offene Meldungen)
export function dropSpread(lesson, urls, keep) {
  let n = 0; const has = (c, list) => arr(c.cites).some((x) => list.includes(x?.url));
  const steps = arr(lesson?.steps).map((st) => (arr(st?.claims).length ? { ...st, claims: st.claims.map((c) => {
    if (c?.recheck !== true || !has(c, urls) || has(c, keep)) return c;
    n++; const { recheck: _, ...rest } = c; return rest; }) } : st));
  return n ? steps : null;
}
// Zustand fürs Protokoll. lesson: heutige Fassung oder null (gelöscht).
// "renewed": offen, aber die Aussage steht so nicht mehr in der Lektion
export function reportState(r, lesson) {
  if (r.state !== "open") return r.state;
  if (!lesson) return "gone";
  return claimAt(lesson, r.step, r.text) ? "open" : "renewed";
}
// Nach einem bestätigten Fehler neu recherchiert? Datum oder ""
export const renewedAt = (r, lesson) => (lesson && r.doneAt && day(lesson.asOf) && lesson.asOf >= r.doneAt && !claimAt(lesson, r.step, r.text)
  ? lesson.asOf : "");
export function reportSummary(states) {
  const n = (...s) => states.filter((x) => s.includes(x)).length, done = n("renewed", "gone");
  return [states.length === 1 ? "1 Meldung" : `${states.length} Meldungen`, `${n("confirmed")} Fehler bestätigt`, `${n("rejected")} nicht bestätigt`,
    `${n("open")} offen`, ...(done ? [`${done} erledigt`] : [])].join(" · ");
}
