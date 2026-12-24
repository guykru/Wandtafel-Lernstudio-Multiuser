// Gegenprüfung blind und ohne Schreibrecht auf Lektionen (Prüfung PR 285, B2, B3, B7, B8):
// Die App legt in crosscheck/{lessonId} nur die Aussagen ab (Text, Adressen, Belegstelle, Einstufung), nie die gesprochenen Zeilen.
// Der Task liest nur diesen Eintrag und schreibt sein Urteil je Aussage in "result". Die App trägt es selbst ein: nur wenn Aussage und
// Adresse noch dieselben sind (Fingerabdruck), nur in die Prüffelder, und Einstufungen nur nach unten. Der Text der Lektion bleibt unverändert.
import { MAX_QUOTE, MAX_CLAIM, MAX_CLAIMS, MAX_CITES, CROSS_MARKS, clean } from "./claims.js";

export const MAX_TRIES = 3; // so oft wird eine nicht erreichbare Quelle oder ein ungültiges Ergebnis erneut versucht
const VERDICTS = ["confirmed", "weak", "notfound", "unreachable"];
// Erlaubte Herabstufung je Art (Prüfung PR 287, K3): Rangfolge Übersichtsarbeit > ohne Art > Einzelstudie > Preprint; nie hinauf, nie auf «ohne»,
// wenn die Quelle Einzelstudie oder Preprint ist (ohne Art zählt eine Quelle voll für zwei unabhängige Quellen)
const DOWN = { review: ["", "study", "preprint"], "": ["study", "preprint"], study: ["preprint"], primary: [""] };
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const day = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const text = (v, n) => clean(v, n); // dieselbe Zeichenliste wie beim Einlesen (Kl. 4)
// Adresse ohne Text-Fragment (#:~:text=…): es trüge die Stelle der Recherche mit (Kl. 5)
const bare = (u) => u.replace(/#:~:.*$/s, "");

// Fingerabdruck der Aussagen samt Stand der Recherche: ändert sich etwas daran, gilt ein Ergebnis nicht mehr (B7)
export function claimsPrint(lesson) {
  const claims = arr(lesson?.steps).map((st) => arr(st?.claims).map((c) => [c?.text, arr(c?.cites).map((x) => [x?.url, x?.quote])]));
  const s = JSON.stringify([lesson?.asOf ?? "", claims]);
  let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
  return `${(x >>> 0).toString(36)}.${s.length}`;
}
// Hat die Aussage ein Urteil? «bestätigt» (checked) oder «nicht belegt» (cross weak/notfound mit crossAt, K4); «nicht erreichbar» ist keines.
export const judged = (c) => isObj(c) && c.cross !== "unreachable" && (!!c.checked || ((c.cross === "weak" || c.cross === "notfound") && !!c.crossAt));
// Die Adressen, die beim Einlesen zählen (wie cleanClaims): nur Quellen der Lektion, ohne Doppelte, höchstens drei (K2)
const citesOf = (c, have) => { const seen = new Set(), out = [];
  for (const x of arr(c?.cites).slice(0, 10)) {
    if (!isObj(x) || typeof x.url !== "string" || !have.has(x.url) || seen.has(x.url) || !/^https:\/\//.test(x.url)) continue;
    seen.add(x.url); out.push(x); if (out.length >= MAX_CITES) break;
  }
  return out; };
// Was zu prüfen ist: Aussagen ohne Urteil (auch «nicht erreichbar»). Nie die gesprochenen Zeilen.
export function crossItems(lesson) {
  const grade = new Map(arr(lesson?.sources).filter(isObj).map((s) => [s.url, s.grade ?? ""])), out = [];
  // Gleiche Grenzen wie beim Einlesen (claims.js): höchstens 8 Aussagen je Schritt, 3 Adressen je Aussage, 400 Zeichen
  arr(lesson?.steps).slice(0, 60).forEach((st, step) => arr(st?.claims).slice(0, 40).filter(isObj).filter((c) => text(c.text, MAX_CLAIM))
    .slice(0, MAX_CLAIMS).forEach((c) => {
      if (judged(c)) return;
      const k = st.claims.indexOf(c);
      out.push({ step, k, text: text(c.text, MAX_CLAIM), tentative: c.tentative === true,
        // ohne Belegstelle der Recherche: blind
        cites: citesOf(c, grade).map((x) => ({ url: bare(x.url).slice(0, 2000), firm: x.firm === true, grade: grade.get(x.url) ?? "" })) });
    }));
  return out;
}
// Ergebnis des Tasks bereinigen: nur bekannte Urteile zu Aussagen, die im Eintrag standen, eigene Belegstelle höchstens 400 Zeichen.
// Falsche Typen verwerfen das Element (Kl. 2): «contradicted: "true"» ist kein Nein.
export function cleanResult(raw, items) {
  if (!isObj(raw) || !day(raw.at)) return null;
  const want = new Map(arr(items).map((it) => [`${it.step}:${it.k}`, it])), seen = new Set(), out = [];
  const flag = (v) => v === undefined || typeof v === "boolean";
  for (const r of arr(raw.items).slice(0, 200)) {
    if (!isObj(r) || !VERDICTS.includes(r.verdict) || !flag(r.tentative) || !flag(r.contradicted)) continue;
    const key = `${r.step}:${r.k}`, it = want.get(key); if (!it || seen.has(key)) continue; seen.add(key);
    const urls = new Set(arr(it.cites).map((x) => x.url));
    const cites = arr(r.cites).filter((x) => isObj(x) && urls.has(x.url)).slice(0, MAX_CITES)
      .map((x) => (x.unread === true ? { url: x.url, quote: "", firm: false, unread: true } // nicht gelesen: zählt nie (Prüfung PR 289, W1)
        : { url: x.url, quote: text(x.quote, MAX_QUOTE), firm: x.firm === true, ...(typeof x.grade === "string" ? { grade: x.grade } : {}) }));
    // Eine Seite blieb ungelesen und keine gelesene trägt die Aussage: kein Urteil, sondern neuer Versuch (Probe 24.12.2026: das PDF, das sie trägt, fehlte)
    // Ein ausdrücklicher Widerspruch einer gelesenen Seite bleibt ein Nein
    const verdict = r.verdict !== "confirmed" && r.contradicted !== true && cites.some((x) => x.unread) ? "unreachable" : r.verdict;
    out.push({ step: it.step, k: it.k, verdict, cites, tentative: r.tentative === true, contradicted: r.contradicted === true });
  }
  return { at: raw.at, items: out };
}
const MIN_QUOTE = 12;
// Ergebnis eintragen. today: heute (UTC, JJJJ-MM-TT, wie der Task). Gibt { lesson, open } zurück: die neue Fassung (nur Prüffelder geändert) und wie viele
// Aussagen weiter ohne Urteil sind. null, wenn die Lektion sich geändert hat (neu vormerken);
// { invalid: true }, wenn das Ergebnis nicht gilt (zählt als Versuch, W1).
export function applyResult(lesson, entry, today) {
  if (!isObj(lesson) || !isObj(entry) || entry.print !== claimsPrint(lesson)) return null;
  const res = cleanResult(entry.result, entry.items), from = [lesson.asOf, String(entry.createdAt ?? "").slice(0, 10)].filter(day).sort().pop() ?? "";
  // Prüfdatum zwischen Stand der Recherche bzw. Vormerken und heute (A2, W3); das Ergebnis nennt den Fingerabdruck des Eintrags (W4)
  if (!res || res.at > today || (from && res.at < from) || entry.result.print !== entry.print) return { invalid: true };
  const byKey = new Map(res.items.map((r) => [`${r.step}:${r.k}`, r]));
  const sources = arr(lesson.sources).map((s) => (isObj(s) ? { ...s } : s)), srcOf = new Map(sources.filter(isObj).map((s) => [s.url, s]));
  const steps = arr(lesson.steps).map((st, step) => (isObj(st) && arr(st.claims).length ? { ...st, claims: st.claims.map((c, k) => {
    const r = isObj(c) && byKey.get(`${step}:${k}`); if (!r) return c;
    const { checked: _, cross: __, weakened: ___, crossAt: ____, ...base } = c, next = { ...base };
    const got = new Map(r.cites.map((x) => [x.url, x])), yes = r.verdict === "confirmed";
    // Urteil je Adresse (K1): bei «bestätigt» zählt eine Adresse nur mit eigener Belegstelle des Tasks; sonst fällt die Stelle der Recherche weg
    // (zählt auch für älteren Code nicht mehr). «firm» bleibt nur, wenn der Task es für genau diese Adresse bestätigt. Einstufung nur nach unten (B8, K3).
    let mine = 0;
    next.cites = arr(c.cites).map((x) => { if (!isObj(x)) return x; const g = got.get(bare(String(x.url ?? ""))) ?? got.get(x.url), s = srcOf.get(x.url);
      if (g && s && typeof g.grade === "string" && DOWN[s.grade ?? ""]?.includes(g.grade)) {
        if (!g.grade) delete s.grade; else if (s.kind === "science") s.grade = g.grade; // Einzelstudie, Preprint gibt es nur in der Wissenschaft
        if (g.grade === "preprint") next.tentative = true;
      }
      const own = !!g && g.quote.length >= MIN_QUOTE; if (yes && own) mine++;
      if (r.verdict === "unreachable") return x;
      return { url: x.url, quote: yes ? (own ? g.quote : "") : x.quote, ...(x.firm === true && g?.firm === true ? { firm: true } : {}) }; });
    if (r.tentative) next.tentative = true;
    if (r.contradicted) next.contradicted = true;
    // «bestätigt» ohne eine einzige eigene Belegstelle ist kein Urteil (K1): wie «nicht erreichbar»
    if (r.verdict === "unreachable" || (yes && !mine)) { next.cites = yes ? c.cites : next.cites; next.cross = "unreachable"; return next; }
    // «nicht belegt» setzt kein «checked» (K4): älterer Code ohne das Feld cross zeigte sonst «bestätigt»; er zeigt jetzt «in Prüfung»
    if (yes) next.checked = res.at; else { next.cross = r.verdict; next.crossAt = res.at; if (r.verdict === "weak") next.weakened = true; }
    return next; }) } : st));
  let checked = 0, confirmed = 0, weakened = 0;
  for (const st of steps) for (const c of arr(st?.claims)) if (judged(c)) { checked++; if (c.cross) weakened++; else confirmed++; }
  const crossCheck = { at: res.at, checked, confirmed, weakened, removed: 0 }, out = { ...lesson, sources, steps, crossCheck };
  return { lesson: out, open: crossItems(out).length }; // offen zählt nur, was ein neuer Eintrag tragen kann (W2)
}
export const isCrossMark = (v) => CROSS_MARKS.includes(v);
