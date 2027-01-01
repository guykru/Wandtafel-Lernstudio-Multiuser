// Gegenprüfung blind und ohne Schreibrecht auf Lektionen (Prüfung PR 285, B2, B3, B7, B8):
// Die App legt in crosscheck/{lessonId} nur die Aussagen ab (Text, Adressen, Belegstelle, Einstufung), nie die gesprochenen Zeilen.
// Der Task liest nur diesen Eintrag und schreibt sein Urteil je Aussage in "result". Die App trägt es selbst ein: nur wenn Aussage und
// Adresse noch dieselben sind (Fingerabdruck), nur in die Prüffelder, und Einstufungen nur nach unten. Der Text der Lektion bleibt unverändert.
import { MAX_QUOTE, MAX_CLAIM, MAX_CITES, CROSS_MARKS, clean, realDay, reportOf, stepClaims, claimLevel, claimOpts } from "./claims.js";
import { proves, stepOpts, translatedClaims } from "./schema.js";
import { outranked } from "./crosscheck-rank.js";
import { partial, merge, MIN_QUOTE } from "./crosscheck-again.js";

export const MAX_TRIES = 2; // ab dem zweiten Lauf (tries 1) gilt, was da ist, auch wenn eine Quelle ungelesen blieb
const VERDICTS = ["confirmed", "weak", "notfound", "unreachable"];
// Erlaubte Herabstufung je Art (Prüfung PR 287, K3): Rangfolge Übersichtsarbeit > ohne Art > Einzelstudie > Preprint; nie hinauf, nie auf «ohne»,
// wenn die Quelle Einzelstudie oder Preprint ist (ohne Art zählt eine Quelle voll für zwei unabhängige Quellen)
const DOWN = { review: ["", "study", "preprint"], "": ["study", "preprint"], study: ["preprint"], primary: [""] };
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const text = (v, n) => clean(v, n); // dieselbe Zeichenliste wie beim Einlesen (Kl. 4)
// Adresse ohne Text-Fragment (#:~:text=…): es trüge die Stelle der Recherche mit (Kl. 5)
const bare = (u) => u.replace(/#:~:.*$/s, "");

// Fingerabdruck der Aussagen samt Stand der Recherche: ändert sich etwas daran, gilt ein Ergebnis nicht mehr (B7)
export function claimsPrint(lesson) {
  // Eine Meldung gehört dazu: Ein Lauf, der sie noch nicht kannte, hebt sie nicht auf
  const claims = arr(lesson?.steps).map((st) => arr(st?.claims).map((c) => [c?.text, arr(c?.cites).map((x) => [x?.url, x?.quote]),
    ...(reportOf(c) ? [reportOf(c).at] : c?.recheck === true ? ["recheck"] : [])]));
  const s = JSON.stringify([lesson?.asOf ?? "", claims]);
  let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
  return `${(x >>> 0).toString(36)}.${s.length}`;
}
// Hat die Aussage ein Urteil? «bestätigt» (checked) oder «nicht belegt» (cross weak/notfound mit crossAt, K4); «nicht erreichbar» ist keines.
// Eine gemeldete Aussage hat keines, bis sie neu geprüft ist.
export const judged = (c) => isObj(c) && !reportOf(c) && c.cross !== "unreachable"
  && (!!c.checked || ((c.cross === "weak" || c.cross === "notfound") && !!c.crossAt));
// Zu prüfen: ohne Urteil, oder mit Urteil und zur Mitprüfung vorgemerkt (recheck)
export const due = (c) => isObj(c) && (!judged(c) || c.recheck === true);
// Die Adressen, die beim Einlesen zählen (wie cleanClaims): nur Quellen der Lektion, ohne Doppelte, höchstens drei (K2)
const citesOf = (c, have) => { const seen = new Set(), out = [];
  for (const x of arr(c?.cites).slice(0, 10)) {
    if (!isObj(x) || typeof x.url !== "string" || !have.has(x.url) || seen.has(x.url) || !/^https:\/\//.test(x.url)) continue;
    seen.add(x.url); out.push(x); if (out.length >= MAX_CITES) break;
  }
  return out; };
// Aussagen, die zählen (claims.js: stepClaims), in den ersten 60 rohen Schritten
const claimSteps = (lesson) => arr(lesson?.steps).slice(0, 60);
export const liveClaims = (lesson) => claimSteps(lesson).flatMap(stepClaims);
// Was zu prüfen ist: Aussagen ohne Urteil (auch «nicht erreichbar»). Nie die gesprochenen Zeilen.
// notes: freier Text der Meldungen (Zeitpunkt der Meldung → Text) aus dem Fehlerprotokoll, nur für den Task
export function crossItems(lesson, notes = new Map()) {
  const grade = new Map(arr(lesson?.sources).filter(isObj).map((s) => [s.url, s.grade ?? ""])), out = [];
  claimSteps(lesson).forEach((st, step) => stepClaims(st).forEach((c) => {
      if (!due(c)) return;
      const k = st.claims.indexOf(c), rep = reportOf(c);
      out.push({ step, k, text: text(c.text, MAX_CLAIM), tentative: c.tentative === true,
        ...(rep ? { report: { kind: rep.kind, note: notes.get(rep.at) ?? "" } } : {}),
        // ohne Belegstelle der Recherche: blind
        cites: citesOf(c, grade).map((x) => ({ url: bare(x.url).slice(0, 2000), firm: x.firm === true, grade: grade.get(x.url) ?? "" })) });
    }));
  return out;
}
// Alle Quellen der Lektion, die als Beleg zählen (Entscheid Guy, 24.12.2026): Der Task darf eine davon als weitere Belegstelle nennen, sonst keine.
const MAX_SOURCES = 25, MAX_EXTRA = 2, MAX_DIFFERS = 5;
// proves prüft auch die Sperrliste
const pool = (lesson) => arr(lesson?.sources).filter((s) => proves(s, lesson) && s.check !== true && /^https:\/\//.test(s.url ?? ""));
export const crossSources = (lesson) => pool(lesson).slice(0, MAX_SOURCES).map((s) => ({ url: bare(s.url).slice(0, 2000), grade: s.grade ?? "" }));
// Fast gleicher Wortlaut (ab 90 % der Wörter des kürzeren Textes): übernommener Text ist keine zweite Quelle
const wordsOf = (t) => new Set(t.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter(Boolean));
const sameText = (a, b) => { const [x, y] = [wordsOf(a), wordsOf(b)].sort((p, q) => p.size - q.size);
  return x.size > 0 && [...x].filter((w) => y.has(w)).length / x.size >= 0.9; };
// Zahlen eines Textes, unabhängig von der Schreibweise: 1'500 = 1,500 = 1.500 und 4,5 = 4.5; Ziffern in Namen (CO2) zählen nicht
const numbersOf = (t) => [...String(t).matchAll(/(?<![\p{L}\d])\d+(?:[.,'’\u00a0\u202f]\d+)*/gu)].map(([n]) =>
  (/^[1-9]\d{0,2}(?:[.,'’\u00a0\u202f]\d{3})+$/.test(n) ? Number(n.replace(/\D/g, "")) : Number.parseFloat(n.replace(",", "."))));
// Jede Zahl der Aussage muss in der weiteren Belegstelle stehen; im Zweifel zählt sie nicht
const sameNumbers = (claim, quote) => { const have = new Set(numbersOf(quote)); return numbersOf(claim).every((n) => have.has(n)); };
// Ergebnis des Tasks bereinigen: nur bekannte Urteile zu Aussagen, die im Eintrag standen, eigene Belegstelle höchstens 400 Zeichen.
// Falsche Typen verwerfen das Element (Kl. 2): «contradicted: "true"» ist kein Nein.
// more: Adressen der übrigen Quellen der Lektion; daraus nur gelesene mit eigener Belegstelle, getrennt in "extra"
export function cleanResult(raw, items, more = new Set()) {
  if (!isObj(raw) || !realDay(raw.at)) return null;
  const want = new Map(arr(items).map((it) => [`${it.step}:${it.k}`, it])), seen = new Set(), out = [];
  const flag = (v) => v === undefined || typeof v === "boolean";
  for (const r of arr(raw.items).slice(0, 200)) {
    if (!isObj(r) || !VERDICTS.includes(r.verdict) || !flag(r.tentative) || !flag(r.contradicted)) continue;
    const key = `${r.step}:${r.k}`, it = want.get(key); if (!it || seen.has(key)) continue; seen.add(key);
    const urls = new Set(arr(it.cites).map((x) => x.url));
    const cites = arr(r.cites).filter((x) => isObj(x) && urls.has(x.url)).slice(0, MAX_CITES)
      .map((x) => (x.unread === true ? { url: x.url, quote: "", firm: false, unread: true } // nicht gelesen: zählt nie (Prüfung PR 289, W1)
        : { url: x.url, quote: text(x.quote, MAX_QUOTE), firm: x.firm === true, ...(typeof x.grade === "string" ? { grade: x.grade } : {}) }));
    const extra = arr(r.cites).slice(0, 20).filter((x) => isObj(x) && !urls.has(x.url) && more.has(x.url) && x.unread !== true)
      .map((x) => ({ url: x.url, quote: text(x.quote, MAX_QUOTE), ...(typeof x.grade === "string" ? { grade: x.grade } : {}) }))
      .filter((x, i, all) => x.quote.length >= MIN_QUOTE && all.findIndex((y) => y.url === x.url) === i).slice(0, MAX_EXTRA);
    // Seiten, die etwas anderes sagen (Rang: crosscheck-rank.js); eine Seite, die zugleich stützen und abweichen soll, macht das Urteil zum Nein
    const differs = arr(r.differs).slice(0, 20).filter((x) => isObj(x) && (urls.has(x.url) || more.has(x.url)))
      .map((x) => ({ url: x.url, quote: text(x.quote, MAX_QUOTE) })).filter((x, i, all) => all.findIndex((y) => y.url === x.url) === i).slice(0, MAX_DIFFERS);
    const both = differs.some((d) => [...cites, ...extra].some((x) => x.url === d.url && x.quote));
    // Eine Seite blieb ungelesen und keine gelesene trägt die Aussage: kein Urteil, sondern neuer Versuch (Probe 24.12.2026: das PDF, das sie trägt, fehlte)
    // Ein ausdrücklicher Widerspruch einer gelesenen Seite bleibt ein Nein
    const verdict = both && r.verdict === "confirmed" ? "weak"
      : r.verdict !== "confirmed" && r.contradicted !== true && cites.some((x) => x.unread) ? "unreachable" : r.verdict;
    out.push({ step: it.step, k: it.k, verdict, cites, tentative: r.tentative === true, contradicted: r.contradicted === true,
      ...(extra.length ? { extra } : {}), ...(differs.length ? { differs } : {}) });
  }
  return { at: raw.at, items: out };
}
// Ergebnis eintragen. today: heute (UTC, JJJJ-MM-TT, wie der Task). Gibt { lesson, open, before } zurück: die neue Fassung (nur Prüffelder geändert),
// wie viele Aussagen weiter ohne Urteil sind, und ihr Teilergebnis für den nächsten Lauf (crosscheck-again.js).
// null, wenn die Lektion sich geändert hat;
// { invalid: true }, wenn das Ergebnis nicht gilt (zählt als Versuch, W1).
export function applyResult(lesson, entry, today) {
  if (!isObj(lesson) || !isObj(entry) || entry.print !== claimsPrint(lesson)) return null;
  // weitere Quellen: nur solche, die im Eintrag standen und noch in der Lektion stehen
  const given = new Set(arr(entry.sources).map((s) => s?.url)), more = new Set(crossSources(lesson).map((s) => s.url).filter((u) => given.has(u)));
  const last = (entry.tries ?? 0) >= MAX_TRIES - 1, res = cleanResult(entry.result, entry.items, more);
  // Vorgemerkt wird mit der Uhr des Geräts, geprüft mit jener des Tasks: ein Tag Toleranz, wie am oberen Rand (V-3)
  const marked = String(entry.createdAt ?? "").slice(0, 10);
  const before = realDay(marked) ? new Date(Date.parse(marked) - 86400000).toISOString().slice(0, 10) : "";
  const from = [lesson.asOf, before].filter(realDay).sort().pop() ?? "";
  // Prüfdatum zwischen Stand der Recherche bzw. Vormerken und heute (A2, W3); das Ergebnis nennt den Fingerabdruck des Eintrags (W4)
  if (!res || res.at > today || (from && res.at < from) || entry.result.print !== entry.print) return { invalid: true };
  const keyed = (list) => new Map(list.map((r) => [`${r.step}:${r.k}`, r]));
  // Teilergebnis des letzten Laufs, bereinigt wie ein frisches; es zählt nur zu den Aussagen, die markCrossCheck dazu stehen liess
  const old = arr(entry.before).filter(isObj), had = keyed(old), sourceUrls = new Set(crossSources(lesson).map((s) => s.url));
  const first = old.length ? cleanResult({ at: res.at, items: old }, crossItems(lesson), sourceUrls).items : [];
  const byKey = merge(keyed(first.map((r) => ({ ...r, at: had.get(`${r.step}:${r.k}`).at }))), keyed(res.items));
  const sources = arr(lesson.sources).map((s) => (isObj(s) ? { ...s } : s)), srcOf = new Map(sources.filter(isObj).map((s) => [s.url, s]));
  const counts = new Set(pool(lesson).map((s) => s.url));
  const real = new Map(pool(lesson).map((s) => [bare(s.url), s.url])); // Adresse des Eintrags → Adresse der Quelle
  const reports = []; // Ausgang der gemeldeten Aussagen, fürs Fehlerprotokoll
  const steps = arr(lesson.steps).map((st, step) => (isObj(st) && arr(st.claims).length ? { ...st, claims: st.claims.map((c, k) => {
    const r = isObj(c) && byKey.get(`${step}:${k}`);
    // Mitgeprüft, aber im Ergebnis vergessen: nach dem letzten Versuch ohne Vormerkung (Prüfung PR 303, D-6)
    if (!r) { if (!last || !judged(c) || c.recheck !== true) return c; const { recheck: _r, ...same } = c; return same; }
    const { checked: _, cross: __, weakened: ___, crossAt: ____, differs: _____, outranked: ______,
      reported: _______, recheck: again, doubted, ...base } = c, next = { ...base }, rep = reportOf(c);
    const got = new Map(r.cites.map((x) => [x.url, x])), yes = r.verdict === "confirmed", added = [];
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
    // Weitere Quellen der Lektion, die die Aussage wörtlich tragen: nur bei «bestätigt», nie "firm" (die Einstufung hat die Recherche nicht vergeben),
    // kein Preprint, nichts, was der Task als Einzelstudie oder Preprint herabstuft, und nicht fast derselbe Wortlaut. Die Einstufung der Quelle selbst
    // bleibt (Prüfung PR 299, W2). Nur ergänzend zu einer Adresse der Recherche (W1). Blieb diese ungelesen, zuerst neu versuchen (W5).
    const wait = !mine && r.cites.some((x) => x.unread) && !last;
    if (yes && r.cites.length && next.cites.length && !wait) for (const g of r.extra ?? []) {
      const url = real.get(g.url), s = srcOf.get(url); if (!s || next.cites.some((x) => x?.url === url)) continue;
      if (s.grade === "preprint" || (g.grade && DOWN[s.grade ?? ""]?.includes(g.grade)) || !sameNumbers(c.text, g.quote)
        || next.cites.some((x) => x?.quote && sameText(x.quote, g.quote))) continue;
      if (next.cites.length >= MAX_CITES) { const at = next.cites.findIndex((x) => !x?.quote); if (at < 0) break; next.cites.splice(at, 1); }
      next.cites.push({ url, quote: g.quote }); mine++; added.push(s);
    }
    if (r.tentative) next.tentative = true;
    if (r.contradicted) next.contradicted = true;
    // «bestätigt» ohne eine einzige eigene Belegstelle ist kein Urteil (K1): wie «nicht erreichbar»
    const unread = r.verdict === "unreachable" || (yes && !mine);
    // Gemeldet und nicht lesbar: bleibt gemeldet. Mitgeprüft und nicht lesbar: das frühere Urteil gilt weiter, nach dem letzten Versuch ohne Vormerkung.
    if (unread && rep) return c;
    if (unread && again) { const { recheck: _r, ...same } = c; return last ? same : c; }
    if (unread) { next.cites = yes ? c.cites : next.cites; next.cross = "unreachable"; return next; }
    // Abweichende Quellen: gleich gute oder bessere stufen herab, schwächere bleiben nur sichtbar
    const other = (r.differs ?? []).map((d) => ({ ...d, url: real.get(d.url) })).filter((d) => srcOf.has(d.url));
    if (other.length) next.differs = other;
    const down = yes ? outranked(next.cites.filter((x) => x?.quote && counts.has(x.url)).map((x) => ({ s: srcOf.get(x.url), firm: x.firm === true })),
      other.map((d) => srcOf.get(d.url)), lesson.contested === true) : "";
    if (down === "contradicted") next.contradicted = true;
    if (rep) reports.push({ at: rep.at, text: text(c.text, MAX_CLAIM), step, k });
    if (down === "weak") return { ...next, outranked: true, cross: "weak", crossAt: res.at, weakened: true };
    for (const s of added) { const nums = arr(s.supports); if (nums.includes(step + 1)) continue;
      s.supports = [...nums.filter(Number.isInteger), step + 1].sort((a, b) => a - b).concat(nums.filter((x) => !Number.isInteger(x))); }
    // «nicht belegt» setzt kein «checked» (K4): älterer Code ohne das Feld cross zeigte sonst «bestätigt»; er zeigt jetzt «in Prüfung»
    if (yes && doubted) next.doubted = doubted;
    if (yes) next.checked = res.at; else { next.cross = r.verdict; next.crossAt = res.at; if (r.verdict === "weak") next.weakened = true; }
    return next; }) } : st));
  let checked = 0, confirmed = 0, weakened = 0;
  for (const st of steps) for (const c of arr(st?.claims)) if (judged(c)) { checked++; if (c.cross) weakened++; else confirmed++; }
  // Trägt ein Ergebnis ein früheres Datum als das letzte (ein Tag Toleranz, V-3), bleibt das spätere: sonst gälten die schon geprüften Aussagen
  // als nicht geprüft (fünfzehnte Prüfung, B-1). Ein Datum in der Zukunft zählt nicht.
  const at = [lesson.crossCheck?.at, res.at].filter((d) => realDay(d) && d <= today).sort().pop();
  const crossCheck = { at, checked, confirmed, weakened, removed: 0 }, out = { ...lesson, sources, steps, crossCheck };
  // Ausgang nach der Stufe, die jetzt gilt (Prüfung PR 303, S-6): «nicht belegt» = Fehler bestätigt, sonst trägt die Quelle die Aussage
  const base = claimOpts(out, today), proofs = pool(out), ended = reports.map(({ step, k, ...r }) => ({ ...r,
    state: claimLevel(steps[step].claims[k], proofs, stepOpts(base, steps[step], translatedClaims(out))).level === "open" ? "confirmed" : "rejected" }));
  reports.forEach(({ step, k }, i) => { if (ended[i].state === "confirmed" && steps[step].claims[k].checked) ended[i].byLevel = true; });
  // Der Zweifel bleibt an der Aussage sichtbar: Eine falsche Quelle bestätigt auch eine falsche Aussage (S-2)
  reports.forEach(({ step, k }, i) => { if (ended[i].state === "rejected") steps[step].claims[k].doubted = res.at; });
  const left = crossItems(out); // offen zählt nur, was ein neuer Eintrag tragen kann (W2)
  return { lesson: out, open: left.length, before: partial(left, byKey, res.at), reports: ended };
}
export const isCrossMark = (v) => CROSS_MARKS.includes(v);
