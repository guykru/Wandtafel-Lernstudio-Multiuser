import { coverage, proves, isProof, blockedSource } from "./schema.js";
import { crossState } from "./crosscheck-run.js";
import { blockKind, BLOCK_TEXT, sourceLevel, LEVEL_TEXT, trustedUrl, REASONS } from "./source-trust.js";
// Links aus der Recherche: der Hostname steht immer sichtbar neben dem Titel (der Titel allein kann täuschen).
export function hostOf(url) {
  try { return new URL(String(url ?? "")).hostname; } catch { return ""; }
}

const OLD = "älter als 12 Monate"; // nur bei Cloud-Themen (4.12.2026: Text statt «evtl. veraltet», damit klar ist, was gemeint ist)
// Was eine Quelle belegt ("supports", 4.12.2026): Schritte, dann «Aktuelle Probleme», Voraussetzungen, häufige Fehler.
const PART = { issues: "Probleme", requirements: "Voraussetzungen", pitfalls: "Häufige Fehler" };
const KIND = { vendor: "Hersteller", science: "Wissenschaft", expert: "Fachblog", press: "Redaktion" };
// Art der Evidenz und «Behörde» statt «Hersteller» (Vertrauenslogik, 23.12.2026)
export const GRADE_TEXT = { review: "Übersichtsarbeit", primary: "Primärquelle in eigener Sache", study: "Einzelstudie",
  preprint: "Preprint · noch nicht begutachtet" };
const kindText = (s) => (s.kind === "vendor" && s.authority === true ? "Behörde" : KIND[s.kind]);
const TAGS = new Set([...Object.values(KIND), "Behörde", ...Object.values(GRADE_TEXT)]);
const TRUSTED = "deine Vertrauensliste";
const NO_PROOF = Object.values(BLOCK_TEXT);
// Ampel (6.12.2026): Punkt mit Form und Text, nie Farbe allein. Je Schritt: belegt (zwei unabhängige Quellen; seit 11.12.2026 ohne Ausnahme für die Primärquelle, dieselbe Agenturmeldung zählt einmal), unsicher (nur eine), nicht belegt.
// Stufen je Aussage (claims.js): Wort, Klasse der Ampel (Form und Farbe wie bisher, dazu «noch nicht erwiesen» als gestrichelter Ring)
export const CLAIM_WORDS = [["ok", "belegt", "ok"], ["one", "eine Quelle", "unsure"], ["new", "noch nicht erwiesen", "new"], ["wait", "in Prüfung", "wait"],
  ["open", "nicht belegt", "open"]];
// «in Prüfung» nur, solange die Gegenprüfung läuft; sonst (aufgegeben, aus, startet nicht) «nicht geprüft» (Meldung Guy, 24.12.2026)
export const levelWords = (state) => CLAIM_WORDS.map(([lv, w, cls]) => [lv, lv === "wait" && state !== "on" ? "nicht geprüft" : w, cls]);
const aus = (n) => (n === 1 ? "1 Aussage" : `${n} Aussagen`);
// «13 von 14 Aussagen an der Quelle bestätigt. 1 Aussage entfernt, weil sie nicht in der genannten Quelle stand.»
export const crossText = (cc, state = "on") => [`${cc.confirmed} von ${aus(cc.checked)} an der Quelle bestätigt.`, cc.weakened ? `${aus(cc.weakened)} nicht bestätigt (bei der Aussage vermerkt).` : "",
  cc.noHint ? `${cc.noHint === 1 ? "1 bestätigte Aussage zählt" : `${cc.noHint} bestätigte Aussagen zählen`} als nicht belegt, `
    + "weil «noch nicht erwiesen» im Satz fehlt." : "",
  cc.wait ? `${aus(cc.wait)} ${state === "on" ? "noch in Prüfung" : state === "gaveUp" ? "nach 3 Versuchen nicht geprüft" : "nicht geprüft"}.` : "",
  cc.removed ? `${aus(cc.removed)} entfernt, weil sie nicht in der genannten Quelle ${cc.removed === 1 ? "stand" : "standen"}.` : ""].filter(Boolean).join(" ");
const LEVELS = [["ok", "belegt"], ["unsure", "unsicher"], ["open", "nicht belegt"]];
const fmtDate = (d) => { const [y, m, t] = String(d).split("-"); return t ? `${t}.${m}.${y}` : m ? `${m}/${y}` : y; }; // wie «Stand 30.11.2026», mit führenden Nullen
// Wie alt eine Quelle heute ist; nur bei Cloud-Themen gilt mehr als 12 Monate als evtl. veraltet. Eine Quelle nur mit Jahr gilt als Januar (vorsichtig).
function stale(date, { cloud, today = new Date().toISOString().slice(0, 10) } = {}) {
  if (!cloud || !date) return false;
  // auf den Tag genau (Prüfung 5.12.2026): ohne Tag gilt der Monatsanfang, ohne Monat der 1. Januar
  const [y, m = 1, d = 1] = date.split("-").map(Number), pad = (n) => String(n).padStart(2, "0");
  return Number.isFinite(y) && today > `${y + 1}-${pad(m)}-${pad(d)}`;
}
// Zusatz zu einer Quelle als Teile (je ein eigenes Element, damit die englische Oberfläche jeden Teil übersetzt).
export function sourceParts(s, opts) {
  return [s.blocked ? BLOCK_TEXT[blockKind(s.url)] : kindText(s), s.blocked ? "" : GRADE_TEXT[s.grade] ?? "",
    !s.blocked && trustedUrl(s.url) ? TRUSTED : "", s.date ? fmtDate(s.date) : "", stale(s.date, opts) ? OLD : ""].filter(Boolean);
}
export function sourceMeta(s, opts) { return sourceParts(s, opts).join(" · "); }

// Quellen der Lektion: zugeklappt nur die Anzahl;
// Mit "supports" (opts.steps: die Schritte der Lektion, opts.label(i): Schrittnummer wie in der Schrittliste) steht oben «N von M Schritten belegt»
// mit einem Balken ohne Bewegung und unter jeder Quelle, was sie belegt. Ohne "supports" (ältere Lektionen) bleibt die Liste wie bisher. die Liste erscheint erst beim Aufklappen. Nur https-Adressen werden zu Links.
// Neben dem Titel: Hostname, Art der Quelle und Datum; bei Cloud-Themen ist eine Quelle älter als 12 Monate markiert.
export function sourcesPart(h, sources, opts = {}) {
  // Die eigene Sperrliste gilt sofort, auch für eine schon geöffnete Lektion (bei einer Website-Lektion ist die Seite selbst die Quelle)
  sources = sources.map((s) => (!s.blocked && s.url && (opts.sourceType !== "website" || s.check === true) && blockedSource(s.url) ? { ...s, blocked: true } : s));
  const n = sources.length;
  if (!n) return null;
  // Website-Lektion: die Seite ist selbst die Quelle, darum kein Punkt «Glaubwürdigkeit» (Quellen einer Prüfung behalten ihn);
  // eine gesperrte Adresse (Propaganda, Wikipedia & Co.) heisst auch dort «zählt nicht als Beleg» (Prüfung 7)
  const selfSource = opts.sourceType === "website";
  const meta = (s) => { const parts = sourceParts(s, opts); if (!parts.length) return null;
    const box = h("span", { class: "src-meta" });
    // Art und «deine Vertrauensliste» als Etikett, das Datum als Text (Mockup «weitere Teile» 4); die Trenner bleiben für Vorleseprogramme und schmale Ansichten
    parts.forEach((p) => { box.appendChild(h("span", { class: "src-sep", text: " · " }));
      const tag = TAGS.has(p) || p === TRUSTED, cls = p === TRUSTED ? " src-trust" : p === GRADE_TEXT.preprint ? " src-pre" : "";
      box.appendChild(h("span", { class: p === OLD || NO_PROOF.includes(p) ? "src-old" : tag ? `src-tag${cls}` : "src-date", text: p })); });
    return box; };
  const item = (s) => {
    if (!/^https:\/\//i.test(String(s.url ?? ""))) return h("span", { translate: "no", text: s.title });
    if (s.blocked && blockKind(s.url) !== "forum") return h("span", { translate: "no" }, h("span", { text: s.title || hostOf(s.url) }), h("span", { class: "host", text: ` (${hostOf(s.url)})` })); // Propaganda oder eigene Sperrliste: kein Link
    const host = hostOf(s.url);
    return h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", translate: "no" },
      h("span", { text: s.title || s.url }), host ? h("span", { class: "host", text: ` (${host})` }) : null);
  };
  const rule = opts.lesson?.trust; // neue Vertrauenslogik (23.12.2026): Ampel je Aussage
  const covOf = { sources, steps: opts.steps, sourceType: opts.sourceType, contested: opts.contested === true,
    ...(rule ? { trust: rule, asOf: opts.lesson.asOf, crossCheck: opts.lesson.crossCheck,
      language: opts.lesson.language, claimsLang: opts.lesson.claimsLang } : {}) }; // Prüfdatum gilt nur mit Gegenprüfung (A2)
  const cov = opts.steps ? coverage(covOf) : null, label = opts.label ?? ((i) => String(i + 1));
  const supports = (s) => { if (!cov || !Array.isArray(s.supports) || !s.supports.length || !isProof(s) || s.blocked) return null; // gesperrte Quelle: kein Beleg (Prüfer, Befund 6)
    const nums = (proves(s, { sourceType: opts.sourceType }) ? s.supports : []).filter(Number.isInteger) /* Quellen einer Prüfung belegen bei einer Recherche keine Schritte */.filter((x) => x <= opts.steps.length).map((x) => label(x - 1)), words = s.supports.filter((x) => PART[x]).map((x) => PART[x]);
    const box = h("span", { class: "src-supports" });
    if (nums.length) box.appendChild(h("span", { text: `stützt Schritt ${nums.join(", ")}` }));
    words.forEach((w, k) => { if (nums.length || k) box.appendChild(h("span", { text: " · " })); box.appendChild(h("span", { text: k || nums.length ? w : `stützt ${w}` })); });
    return box; };
  const dot = (cls, say) => h("span", { class: `trust-dot ${cls}` }, say ? h("span", { class: "sr-only", text: `${say}: ` }) : null);
  // Glaubwürdigkeit je Quelle: drei Balken (Signalstärke), bewusst nicht der Punkt der Ampel je Schritt (sonst liest sich «mittel» wie «unsicher»; Meldung Guy, 11.12.2026)
  // Seit 23.12.2026 neutral: Die Balken zeigen nur die Glaubwürdigkeit der Quelle, die Ampel steht bei der Aussage (vorher Farbe des schwächsten Schritts,
  // was sich wie ein Urteil über die Quelle las: Prüfung der Vertrauenslogik, Befund 5)
  const cred = (lv) => h("span", { class: `src-cred src-cred-${lv}` }, h("span", { class: "sr-only", text: `${LEVEL_TEXT[lv]}: ` }), h("i"), h("i"), h("i"));
  // «5 belegt · 2 unsicher · 1 nicht belegt», darunter welche Schritte unsicher oder offen sind
  const levels = () => { if (!cov?.levels?.length) return null; if (cov.claims) return claimLevels();
    const of = (lv) => cov.levels.filter((x) => x.level === lv), box = h("div", { class: "src-levels" });
    const sum = h("p", { class: "src-level-sum" });
    LEVELS.forEach(([lv, word], k) => { if (k) sum.appendChild(h("span", { text: " · " })); sum.appendChild(dot(`trust-${lv}`)); sum.appendChild(h("span", { class: `lv-${lv}`, text: `${of(lv).length} ${word}` })); });
    box.appendChild(sum);
    for (const [lv, text] of [["unsure", "Unsicher (nur eine Quelle)"], ["open", "Nicht belegt"]]) if (of(lv).length) box.appendChild(h("p", { class: `src-level-list src-${lv}` }, dot(`trust-${lv}`), h("span", { text: `${text}: Schritt ${of(lv).map((x) => label(x.i)).join(", ")}` })));
    return box; };
  // Neue Regel: «2 belegt · 1 eine Quelle · …» über alle Aussagen, die Schritte mit schwachen Aussagen und das Ergebnis der Gegenprüfung
  const claimLevels = () => { const box = h("div", { class: "src-levels" }), sum = h("p", { class: "src-level-sum" });
    const state = crossState(opts.lesson.id);
    levelWords(state).forEach(([lv, word, cls], k) => { if (k) sum.appendChild(h("span", { text: " · " }));
      sum.appendChild(dot(`trust-${cls}`)); sum.appendChild(h("span", { class: `lv-${cls}`, text: `${cov.claims[lv]} ${word}` })); });
    box.appendChild(sum);
    for (const [lv, text] of [["unsure", "Noch nicht ganz belegt"], ["wait", state === "on" ? "In Prüfung" : "Nicht geprüft"], ["open", "Mit nicht belegter Aussage"],
      ["none", "Ohne Aussage"]]) {
      const of = cov.levels.filter((x) => (lv === "wait" ? x.wait : lv === "none" ? !x.n : lv === "open" ? x.n && x.level === lv
        : x.level === lv && !(lv === "unsure" && x.wait))), cls = lv === "none" ? "open" : lv, say = `${text}: Schritt ${of.map((x) => label(x.i)).join(", ")}`;
      if (of.length) box.appendChild(h("p", { class: `src-level-list src-${cls}` }, dot(`trust-${cls}`), h("span", { text: say }))); }
    const cc = cov.cross;
    if (cc) box.appendChild(h("p", { class: "src-crosscheck" }, h("b", { text: `Gegenprüfung ${fmtDate(cc.at)}:` }), h("span", { text: ` ${crossText(cc, state)}` })));
    return box; };
  // Protokoll: was die Recherche weggelassen hat und warum. Nur der Hostname, kein Link auf eine ausgeschlossene Seite.
  const ex = Array.isArray(opts.excluded) ? opts.excluded : [];
  const excluded = ex.length ? h("details", { class: "src-excluded" }, h("summary", { text: ex.length === 1 ? "1 Quelle ausgeschlossen" : `${ex.length} Quellen ausgeschlossen` }),
    h("ul", {}, ...ex.map((x) => h("li", {}, h("span", { class: "host", translate: "no", text: x.host }), h("span", { text: " · " }), h("span", { class: "src-old", text: REASONS[x.reason] ?? REASONS.other }),
      x.note ? h("span", { class: "src-supports", translate: "no", text: x.note }) : null)))) : null;
  const all = cov?.claims ? Object.values(cov.claims).reduce((a, b) => a + b, 0) : 0;
  const [num, den, unit] = cov?.claims ? [cov.claims.ok, all, "Aussagen"] : [cov?.n, cov?.m, "Schritten"];
  const head = cov && cov.m ? h("p", { class: "src-cover" }, h("span", { class: "src-cover-text", text: `${num} von ${den} ${unit} belegt` }),
    h("span", { class: "src-bar", "aria-hidden": "true" }, h("i", { style: `width: ${den ? Math.round((num / den) * 100) : 0}%` })),
    // ein Strich je Schritt in der Farbe der Ampel (Mockup «weitere Teile» 4); die Zahlen darunter sagen dasselbe in Worten
    // Neue Regel: gezählt werden Aussagen, darum ein Balken mit dem Anteil je Stufe (Meldung Guy, 24.12.2026)
    all ? h("span", { class: "src-steps", "aria-hidden": "true" }, ...CLAIM_WORDS.filter(([lv]) => cov.claims[lv])
      .map(([lv, , cls]) => h("i", { class: `trust-${cls}`, style: `flex-grow: ${cov.claims[lv]}` })))
    : cov.levels?.length ? h("span", { class: "src-steps", "aria-hidden": "true" }, ...cov.levels.map((x) => h("i", { class: `trust-${x.level}` }))) : null) : null;
  const contested = opts.contested === true ? h("span", { class: "src-contested", title: "Umstrittenes Thema: Hier zählen nur Quellen, die voneinander unabhängig sind, und eine einzelne Quelle steht als Angabe dieser Quelle." , text: "umstritten" }) : null;
  return h("details", { id: "sources", class: "sources" }, h("summary", {}, h("span", { text: n === 1 ? "1 Quelle" : `${n} Quellen` }), contested), // «umstritten»: kleiner Hinweis, auch zugeklappt sichtbar (Entscheid Guy, 13.12.2026)
    ruleNote(cov), head, levels(), h("ul", {}, ...sources.map((s) => {
      const lv = selfSource && s.check !== true ? (s.blocked || (s.url && blockedSource(s.url)) ? "none" : "") : sourceLevel(s);
      return h("li", {}, lv ? cred(lv) : null, item(s), meta(s), supports(s)); })), excluded);
  function ruleNote(c) { if (!c?.levels?.length) return null;
    return h("p", { class: "src-rule meta", text: c.claims ? "Balken = Glaubwürdigkeit der Quelle. Die Ampel steht bei den Aussagen."
      : "Nach alter Regel bewertet: gezählt je Schritt. Neu geprüft wird die Lektion, sobald du sie auf Stand bringst." }); }
}
