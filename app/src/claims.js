// Vertrauenslogik je Aussage (Entscheid Guy, 23.12.2026, Karte «Bauen, gezielte Gegenprüfung»): Massstab «In einer Lektion darf nichts Falsches stehen».
// Bewertet wird jede tragende Aussage eines Schritts, nicht mehr nur der Schritt nach Anzahl der Adressen. Die Recherche-KI trägt je Aussage die Quelle
// und die wörtliche Belegstelle ein, ein zweiter Durchgang prüft sie an der Seite (Gegenprüfung). Die App rechnet die Stufe selbst nach: Sie zählt nur,
// was eine Belegstelle hat, und zeigt nichts als geprüft, was kein Prüfdatum hat.
// Belege: GRADE (BMJ Best Practice): Evidenz nach Art und Qualität, nicht nach Anzahl; Liu, Zhang, Liang 2023 (EMNLP Findings): nur 74,5 % der Zitate
// von KI-Suchmaschinen stützen ihren Satz; Wu u. a. 2025 (Nature Communications): rund 30 % der Aussagen zu medizinischen Fragen ungedeckt;
// medRxiv: Preprints sind vorläufig und sollen nicht als gesichert berichtet werden.
// Hängt nur von source-trust.js ab (schema.js nutzt diese Datei).
import { independentCount } from "./source-trust.js";

// Fassung der Regel in einer Lektion ("trust": 2). Ohne sie: «nach alter Regel bewertet» (Zählung je Schritt, bis die Lektion auf Stand gebracht wird).
export const TRUST_RULE = 2;
// Art der Evidenz einer Quelle ("grade"): Übersichtsarbeit/Meta-Analyse/Leitlinie, Primärquelle in eigener Sache, Einzelstudie, Preprint.
export const GRADES = { review: "science", study: "science", preprint: "science", primary: "vendor" };
export const MAX_CLAIMS = 8, MAX_CITES = 3, MAX_QUOTE = 400, MAX_CLAIM = 400;

// ---------------------------------------------------------------------------------------------------------------------------------------
// DIE REGEL FÜR «BELEGT» – an genau dieser Stelle. Wortlaut nach unabhängiger Prüfung,
// Entscheid Guy 23.12.2026 23:53 UTC («Neuen Wortlaut übernehmen»):
// «Belegt» ist eine Aussage, wenn eines zutrifft und keine gleich gute oder bessere Quelle widerspricht
// ("contradicted": true → höchstens «eine Quelle»):
//   (a) gesicherter Stand: systematische Übersichtsarbeit, Meta-Analyse oder Leitlinie (grade "review"), die diese Aussage selbst als gut gesichert
//       einstuft und nicht durch eine neuere ersetzt ist; erzählende Übersichten zählen als eine Quelle (ohne "grade");
//   (b) Primärquelle in eigener Sache (grade "primary"), nur für das, was sie selbst festlegt (Wortlaut und Geltung einer Regel, dokumentierte Funktionen
//       und technische Angaben, Norm, Gesetzeswortlaut); Wirkung, Leistung, Sicherheit, Nutzen zählen nicht. Bei umstrittenen Themen nie allein.
//   Für (a) und (b) muss die Belegstelle das selbst tragen: "firm": true an der Belegstelle (die Gegenprüfung kontrolliert es).
//   Ohne zählt die Quelle als eine.
//   (c) zwei voneinander unabhängige Quellen (independentCount: Herausgeber, Ursprung, Autoren), die die Aussage je selbst erhoben oder geprüft haben;
//       zwei Einzelstudien oder Preprints zu einer neuen Frage bleiben «noch nicht erwiesen» ("tentative": true; nur Preprints: immer).
export const RULE = {
  strongGrades: ["review", "primary"], // (a) und (b): eine Quelle dieser Art genügt allein
  strictWhenContested: ["primary"], // gilt bei umstrittenen Themen nicht allein
  firmCite: true, // (a) und (b) nur mit "firm": true an der Belegstelle
  independent: 2, // (c)
};
// ---------------------------------------------------------------------------------------------------------------------------------------

// Pflicht-Hinweis im Satz bei «noch nicht erwiesen» (Dauerregel Guy, 23.12.2026), deutsch und englisch (übersetzte Lektion)
// Ohne «nicht mehr …», «nicht nur …» und ohne «nicht belegt, dass …» (das verneint eine andere Aussage), ausser mit «noch» (Standardsatz «Es ist noch nicht
// erwiesen, dass …», W8); «erste Studie» nur mit Verb des Hinweisens (B9); «vorläufig»/«preliminary» nur zu Ergebnissen, nicht «vorläufige Festnahme».
const NOUNS_DE = "(?:ergebnis|befund|daten|studie|hinweis|erkenntnis|einschätzung|stand)";
const NOUNS_EN = "(?:results?|data|evidence|findings?|stud(?:y|ies)|research)";
const HINT = new RegExp(["noch nicht (?:\\S+ )?(?:erwiesen|gesichert|bestätigt|belegt)",
  "nicht (?!mehr |nur )(?:(?!mehr\\b|nur\\b)\\S+ )?(?:erwiesen|gesichert|bestätigt|belegt)(?!, dass)", "\\bun(?:bestätigt|bewiesen|belegt)",
  `(?<!nicht mehr )vorläufige?[nrs]? ${NOUNS_DE}`, "(?:ist|sind|gilt|gelten|bleibt|bleiben) (?:\\S+ )?(?:noch )?(?:als )?vorläufig",
  "deutet (?:\\S+ )?(?:darauf )?hin",
  "(?:erwiesen|gesichert|bestätigt|belegt) ist (?:das|dies|es) (?:\\S+ )?nicht",
  "erste[nrs]? (?:hinweise?|befunde?)", "erste[nrs]? studien? (?:deutet|deuten|zeigt|zeigen|legt|legen|spricht|sprechen|fand|fanden|findet|finden|ergaben?)",
  "not (?:yet )?(?:been )?(?:proven|established|confirmed)", "\\bunproven", "\\bunconfirmed",
  `(?<!no longer )preliminary ${NOUNS_EN}`, "(?:is|are|remains?) (?:still )?preliminary",
  "(?:study|studies|research|data|evidence|findings?) suggests?\\b", "early (?:evidence|findings?|study)"].join("|"), "i");
const CTRL = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u{e0000}-\u{e007f}]/gu; // auch Tag-Zeichen (B9)
export const clean = (v, n) => (typeof v === "string" ? v.normalize("NFC").replace(CTRL, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
// Was man nicht sieht: alle Formatzeichen, Füllzeichen, Verbinder und Variantenwähler, dazu das leere Braille-Zeichen. Eine Liste für die Befehle
// (visibleCode, schema.js) und die kurzen KI-Texte unten (fünfzehnte Prüfung, A-4).
export const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;
// Kurze KI-Texte, die nur angezeigt und verglichen werden (Quiz, «Selber legen», Ratefrage; Nachprüfung vom 26.12.2026, N-3): Trennzeichen fallen ohne
// Leerzeichen weg, sonst zerfiele «Rau(U+00AD)pe» in zwei Wörter. U+200D bleibt nur zwischen zwei Bildzeichen (Familie, Regenbogenfahne).
// Für Aussagen gilt weiterhin clean: Ihr Fingerabdruck hängt daran.
// Ebenso die Variantenwahl: nur nach einem Bildzeichen und in Tasten-Zeichen («1» im Kästchen).
const KEEP = new RegExp("(?<=\\p{Extended_Pictographic}[\\ufe0f\\u{1f3fb}-\\u{1f3ff}]?)\\u200d(?=\\p{Extended_Pictographic})"
  + "|(?<=\\p{Extended_Pictographic})[\\ufe0e\\ufe0f]|(?<=[0-9#*])\\ufe0f(?=\\u20e3)", "gu");
// Ohne ein Zeichen, das man sieht (Buchstabe, Ziffer, Bild-, Rechen- oder Satzzeichen), ist der Text leer: eine solche Antwort gilt nicht.
const SEEN = /[\p{L}\p{N}\p{S}\p{P}]/u;
export const cleanShown = (v, n) => { if (typeof v !== "string") return "";
  const keep = new Set([...v.matchAll(KEEP)].map((m) => m.index)), t = v.replace(INVISIBLE, (c, at) => (keep.has(at) ? c : "")).normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n)
    .replace(/\u200d?[\ud800-\udbff]?$/, ""); // nie mitten in einem Bildzeichen enden
  return SEEN.test(t) ? t : ""; };
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
export const realDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
  && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

// Art der Evidenz: nur passend zur Art der Quelle (eine Übersichtsarbeit ist Wissenschaft, eine Primärquelle ein Hersteller oder eine Behörde).
export const cleanGrade = (grade, kind) => (Object.hasOwn(GRADES, grade) && GRADES[grade] === kind ? grade : "");
// Autorinnen und Autoren (Erst- und Letztautor), «Nachname, Initiale»: zwei Arbeiten derselben Erst- oder Letztautorin sind nicht unabhängig.
export const cleanAuthors = (raw) => [...new Set((Array.isArray(raw) ? raw.slice(0, 6) : []).map((a) => clean(a, 80)).filter((a) => /\p{L}{2}/u.test(a)))]
  .slice(0, 2);

// Aussagen eines Schritts: [{ text, cites: [{ url, quote }], tentative?, checked?, weakened? }]. urls: Adressen der Quellen der Lektion (nur diese zählen).
// Urteil der Gegenprüfung an der Aussage (Prüfung PR 285, B2/B3): «weak» = die Seite trägt sie so nicht, «notfound» = Stelle fehlt oder widerspricht,
// «unreachable» = Seite nicht gelesen (kein Urteil, neuer Versuch). Nur die App trägt es ein (crosscheck-apply.js).
export const CROSS_MARKS = ["weak", "notfound", "unreachable"];
// «Fehler melden» (Entscheid Guy, 24.12.2026): reported { at, kind } an der Aussage, gesetzt nur von der App (store.js). Das frühere Urteil bleibt
// gespeichert, gilt aber nicht, bis neu geprüft ist. recheck: true = mitgeprüft, weil ihre Quelle in einer gemeldeten Aussage steht (Stufe bleibt).
export const REPORT_KINDS = ["number", "outdated", "source", "other"];
export const isStamp = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v) && Number.isFinite(Date.parse(v));
// Gültige Meldung einer rohen Aussage oder null (Prüfung PR 303, S-4): Die Lektion kann ein Task geschrieben haben
export const reportOf = (c) => { const r = isObj(c) ? c.reported : null;
  return isObj(r) && isStamp(r.at) && REPORT_KINDS.includes(r.kind) ? { at: r.at, kind: r.kind } : null; };
const cleanReported = (c) => { const r = reportOf(c); return r ? { reported: r } : {}; };
// Quellen der Lektion, die laut Gegenprüfung etwas anderes sagen: nur Anzeige, die Folge steht schon in cross bzw. contradicted
const cleanDiffers = (raw, urls) => { const list = (Array.isArray(raw) ? raw.slice(0, 5) : []).filter((x) => isObj(x) && urls.has(x.url))
  .map((x) => ({ url: x.url, quote: clean(x.quote, MAX_QUOTE) })); return list.length ? { differs: list } : {}; };
// Die Aussagen eines rohen Schritts, die zählen, mit denselben Grenzen wie cleanClaims: höchstens 8, nur mit Text. Die neunte wird nie geprüft
// und darf die Lektion nicht für immer «in Prüfung» oder «nicht belegt» halten (dreizehnte Prüfung, B-2, N-1).
export const stepClaims = (st) => (Array.isArray(st?.claims) ? st.claims : []).slice(0, 40)
  .filter((c) => isObj(c) && clean(c.text, MAX_CLAIM)).slice(0, MAX_CLAIMS);
export function cleanClaims(raw, urls, max = MAX_CLAIMS) {
  const out = [];
  for (const c of Array.isArray(raw) ? raw.slice(0, 40) : []) {
    if (!isObj(c)) continue;
    const text = clean(c.text, MAX_CLAIM); if (!text) continue;
    const seen = new Set(), cites = [];
    for (const x of Array.isArray(c.cites) ? c.cites.slice(0, 10) : []) {
      if (!isObj(x) || typeof x.url !== "string" || !urls.has(x.url) || seen.has(x.url)) continue;
      seen.add(x.url); cites.push({ url: x.url, quote: clean(x.quote, MAX_QUOTE), ...(x.firm === true ? { firm: true } : {}) });
      if (cites.length >= MAX_CITES) break;
    }
    out.push({ text, cites, ...(c.tentative === true ? { tentative: true } : {}),
      ...(realDay(c.checked) ? { checked: c.checked } : {}),
      ...(c.weakened === true ? { weakened: true } : {}),
      ...(c.contradicted === true ? { contradicted: true } : {}),
      ...(CROSS_MARKS.includes(c.cross) ? { cross: c.cross } : {}),
      ...(realDay(c.crossAt) && ["weak", "notfound"].includes(c.cross) ? { crossAt: c.crossAt } : {}), // Datum des Neins (K4)
      ...(c.outranked === true && c.cross === "weak" ? { outranked: true } : {}), ...cleanDiffers(c.differs, urls),
      ...cleanReported(c), ...(realDay(c.doubted) ? { doubted: c.doubted } : {}),
      ...(c.recheck === true ? { recheck: true } : {}) });
    if (out.length >= max) break;
  }
  return out;
}
// Ergebnis der Gegenprüfung für die ganze Lektion: Datum und Zahlen (geprüft, bestätigt, abgeschwächt, entfernt).
export function cleanCrossCheck(raw) {
  if (!isObj(raw) || !realDay(raw.at)) return null;
  const n = (v) => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : 0), checked = n(raw.checked);
  return { at: raw.at, checked, confirmed: Math.min(n(raw.confirmed), checked), weakened: Math.min(n(raw.weakened), checked), removed: n(raw.removed) };
}

// Gilt das Prüfdatum? Nur mit einer Gegenprüfung der Lektion, und nur zwischen Stand der Recherche und Datum der Gegenprüfung,
// nie in der Zukunft (Prüfung PR 285, A2). cross: { at, asOf, today } aus claimOpts.
export const checkedOk = (claim, cross) => realDay(claim?.checked) && !!cross && realDay(cross.at) && claim.checked <= cross.at
  && (!realDay(cross.asOf) || claim.checked >= cross.asOf) && (!realDay(cross.today) || cross.at <= cross.today);
// Optionen für claimLevel aus der Lektion: umstritten, Gegenprüfung, heute
export const claimOpts = (lesson, today = new Date().toISOString().slice(0, 10)) => ({ contested: lesson?.contested === true,
  cross: isObj(lesson?.crossCheck) && realDay(lesson.crossCheck.at) ? { at: lesson.crossCheck.at, asOf: lesson.asOf, today } : null });
const MIN_QUOTE = 12; // eine Belegstelle ist ein Satz, kein Zeichen (A7)
const words = (t) => String(t ?? "").toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
// Steht die Aussage in den gesprochenen Zeilen des Schritts? (A4) Mindestens 80 % ihrer Wörter kommen dort vor.
export const spoken = (claim, lines) => { const have = new Set(words(lines)), w = words(claim?.text);
  return w.length > 0 && w.filter((x) => have.has(x)).length / w.length >= 0.8; };

// Wo der Hinweis stehen muss (Nachprüfung PR 287): im Satzteil, der die Aussage spricht (getrennt an . ; ! ?), nicht irgendwo im Schritt.
// Findet sich kein solcher Satzteil, gilt der ganze gesprochene Text.
const hintPlace = (claim, lines) => { const w = words(claim), parts = lines.split(/[.;!?]+/).filter((p) => { const have = new Set(words(p));
  return w.length > 0 && w.filter((x) => have.has(x)).length / w.length >= 0.5; });
  return parts.length ? parts.join(" ") : lines; };
// Stufe einer Aussage. sources: Quellen der Lektion, die als Beleg zählen (schema.js: proves, ohne Quellen einer Prüfung).
// level: "ok" (belegt), "one" (eine Quelle), "new" (noch nicht erwiesen), "wait" (in Prüfung: noch nicht gegengeprüft),
// "open" (nicht belegt). why: der Grund, den die App selbst festgestellt hat.
// lines: gesprochener Text des Schritts; ist er bekannt, muss der Hinweis «noch nicht erwiesen» dort stehen (A4).
export function claimLevel(claim, sources, opts = {}) {
  const { contested = false, cross = null, lines = null } = opts;
  if (reportOf(claim)) return { level: "open", why: reportWhy(opts.state) }; // gemeldet: zählt bis zur Neuprüfung nicht
  const byUrl = new Map((Array.isArray(sources) ? sources : []).filter(isObj).map((s) => [s.url, s]));
  const cited = (Array.isArray(claim?.cites) ? claim.cites : []).filter((x) => byUrl.has(x?.url));
  // ohne Belegstelle (mindestens ein kurzer Satz) zählt keine Quelle
  const quoted = cited.filter((x) => clean(x.quote, MAX_QUOTE).length >= MIN_QUOTE), used = quoted.map((x) => byUrl.get(x.url));
  if (!used.length) return { level: "open", why: cited.length ? "noquote" : "nosource" };
  const text = clean(claim?.text, MAX_CLAIM), strongCite = quoted.find((x) => { const s = byUrl.get(x.url);
    return RULE.strongGrades.includes(s.grade) && (!RULE.firmCite || x.firm === true) && !(contested && RULE.strictWhenContested.includes(s.grade)); });
  const strong = claim?.contradicted === true ? null : strongCite && byUrl.get(strongCite.url);
  const early = (s) => s.grade === "study" || s.grade === "preprint", firm = used.filter((s) => s.grade !== "preprint");
  const tentative = claim?.tentative === true || used.every((s) => s.grade === "preprint");
  let level, why;
  if (tentative) { level = "new"; why = used.every((s) => s.grade === "preprint") ? "preprint" : "tentative"; }
  else if (strong) { level = "ok"; why = strong.grade; }
  else if (claim?.contradicted === true) { level = "one"; why = "contradicted"; }
  // (c) zwei unabhängige Quellen; Preprints zählen nie, und nur Einzelstudien zusammen sind kein gesicherter Stand (A1)
  else if (!used.every(early) && independentCount(firm, { offices: !contested }) >= RULE.independent) { level = "ok"; why = "two"; }
  else if (used.some((s) => s.grade === "preprint")) { level = "new"; why = "preprint"; }
  else { level = "one"; why = used.some((s) => s.grade === "study") ? "study" : "single"; }
  // ohne Hinweis im Satz stünde Unerwiesenes als Tatsache da; massgebend ist, was gesprochen wird
  if (level === "new" && !HINT.test(lines === null ? text : hintPlace(text, String(lines)))) return { level: "open", why: "nohint" };
  // Getrennte Gegenprüfung jeder Aussage (Entscheid Guy 24.12.2026 00:05, Ziel 99 %): ohne gültiges Prüfdatum «in Prüfung», nie belegt.
  // Urteil der Gegenprüfung (B2/B3): die Seite trägt die Aussage nicht so → nicht belegt; nicht gelesen → weiter in Prüfung
  if (claim?.cross === "weak" || claim?.cross === "notfound") return { level: "open", 
    why: claim.cross !== "weak" ? "crossFail" : claim.outranked === true ? "outranked" : "tooStrong" };
  if (!checkedOk(claim, cross)) return { level: "wait", why: waitWhy(claim, opts.state) };
  return { level, why };
}
const reportWhy = (state) => ({ off: "reportedOff", held: "held", confirm: "confirm", ready: "ready", gaveUp: "gaveUp" })[state] ?? "reported";
// Warum «in Prüfung» (W5): ehrlicher Zustand der Gegenprüfung. state aus crossState: off, gaveUp, held, confirm, on, ready
function waitWhy(claim, state) {
  if (claim?.cross === "unreachable" && state !== "on") return "unreachable";
  return ["held", "confirm", "ready", "gaveUp"].includes(state) ? state : state === "off" ? "noTask" : "unchecked";
}
// Eine Meldung bleibt: Sie stuft nur herab.
// Prüffelder aus fremder Hand (Prüfung PR 287, W10): eine eingelesene Sicherung bringt kein «bestätigt» mit; die Gegenprüfung prüft neu.
export const withoutChecks = (lesson) => (isObj(lesson) && Array.isArray(lesson.steps) ? (({ crossCheck: _, ...l }) => ({ ...l,
  steps: l.steps.map((st) => (isObj(st) && Array.isArray(st.claims) ? { ...st, claims: st.claims.map((c) => {
    if (!isObj(c)) return c; const { checked: _a, cross: _b, crossAt: _c, weakened: _d, differs: _e, outranked: _f, recheck: _g, doubted: _h, ...rest } = c;
    return rest; }) } : st)) }))(lesson) : lesson);
export const LEVEL_ORDER = ["ok", "one", "new", "wait", "open"];
// Summe je Stufe: { ok, one, new, wait, open }
export function claimSummary(claims, sources, opts) {
  const sum = { ok: 0, one: 0, new: 0, wait: 0, open: 0 };
  for (const c of Array.isArray(claims) ? claims : []) sum[claimLevel(c, sources, opts).level]++;
  return sum;
}
// Ampel des Schritts aus seinen Aussagen (Prüfung PR 285, A3/A4): «ok» nur mit mindestens einer belegten Aussage und ohne
// «eine Quelle», «in Prüfung» oder «nicht belegt»; nur «noch nicht erwiesen» ist «unsure». Ohne Aussage oder mit einer
// nicht belegten «open». Steht eine Aussage nicht in den gesprochenen Zeilen oder wurden Aussagen abgeschnitten (more), höchstens «unsure».
// sum: Summe je Stufe, wenn sie schon gerechnet ist
export function stepLevelOf(claims, sources, opts = {}, sum = null) {
  const list = Array.isArray(claims) ? claims : [], s = sum ?? claimSummary(list, sources, opts);
  if (!(s.ok + s.one + s.new + s.wait) || s.open) return "open";
  // übersetzte Lektion (W6): ohne Vergleich mit den gesprochenen Zeilen höchstens «unsicher»
  const off = opts.translated === true || (opts.lines != null && list.some((c) => !spoken(c, opts.lines)));
  return s.ok && !s.one && !s.wait && !off && !opts.more ? "ok" : "unsure";
}
// Alter (Entscheid Guy 24.12.2026): «belegt» trägt das Prüfdatum;
// nach 30 Tagen (Cloud-Themen) bzw. 180 Tagen steht «Stand vom …», bis neu geprüft ist.
export const STALE_DAYS = { cloud: 30, other: 180 };
export const staleCheck = (claim, { cloud = false, today = new Date().toISOString().slice(0, 10) } = {}) => realDay(claim?.checked) && realDay(today)
  && (Date.parse(today) - Date.parse(claim.checked)) / 86400000 > (cloud ? STALE_DAYS.cloud : STALE_DAYS.other);
// Lektion nach neuer Regel? (recherchiert und vom Auftrag mit "trust": 2 geschrieben)
export const newRule = (lesson) => lesson?.trust === TRUST_RULE;
// Schritte ohne Aussagen (Prüfung PR 285, B1): Die Gegenprüfung trägt nur Prüfdaten zu den Aussagen ein; das ist keine neue Fassung,
// der Lernstand bleibt. Schritte ohne Aussagen bleiben dieselben Objekte, damit die Kennung alter Lektionen gleich bleibt.
export const bareSteps = (steps) => (Array.isArray(steps) ? steps : []).map((s) => (isObj(s) && ("claims" in s || "claimsMore" in s)
  ? Object.fromEntries(Object.entries(s).filter(([k]) => k !== "claims" && k !== "claimsMore")) : s));
