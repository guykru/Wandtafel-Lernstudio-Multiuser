// Aussagen des Schritts mit ihrer Stufe (Vertrauenslogik, Mockup 24.12.2026, Entscheid Guy 23.12.2026): die Ampel steht an der Aussage, nicht an der Quelle.
// Nur bei Lektionen nach neuer Regel ("trust": 2). Form und Wort je Stufe, nie nur Farbe. Belegstellen sind fremder Text: nur als Text, nie als Link.
import { claimLevel, claimSummary, newRule, staleCheck, claimOpts } from "./claims.js";
import { levelWords } from "./lesson-links.js";
import { proves, stepOpts, translatedClaims } from "./schema.js";
import { crossState } from "./crosscheck-run.js";

const WHY = { review: "gesicherter Stand: Übersichtsarbeit", primary: "Primärquelle in eigener Sache", two: "zwei unabhängige Quellen",
  study: "Einzelstudie", single: "nur eine unabhängige Quelle", preprint: "Preprint, noch nicht begutachtet",
  tentative: "erste Befunde, noch nicht gesichert", noquote: "ohne Belegstelle",
  nosource: "ohne Quelle", nohint: "der Hinweis «noch nicht erwiesen» fehlt im Satz", unchecked: "wird an der Quelle gegengeprüft",
  contradicted: "eine gleich gute Quelle widerspricht",
  // Gegenprüfung (Prüfung PR 285, B3/B5): Urteil sichtbar an der Aussage; der Text der Lektion bleibt, wie er ist
  tooStrong: "die Quelle trägt die Aussage so nicht", crossFail: "an der Quelle nicht gefunden",
  outranked: "eine bessere Quelle sagt etwas anderes",
  unreachable: "Quelle nicht erreichbar, neuer Versuch folgt", noTask: "Gegenprüfung nicht eingerichtet (Einstellungen)",
  // Ehrlicher Zustand (Prüfung PR 287, W5)
  noStart: "Gegenprüfung startet nicht (Einstellungen → Gegenprüfung)", gaveUp: "nach 3 Versuchen nicht geprüft; «Jetzt prüfen» in den Einstellungen" };
const fmt = (d) => { const [y, m, t] = String(d).split("-"); return `${t}.${m}.${y}`; };
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ""; } };

// Probe 24.12.2026: eine nicht bestätigte Aussage zeigt nie «gegengeprüft am» (die Belegstelle stammt dann aus der Recherche)
const HELD_LESS = " · an der Seite gefunden, aber von einer besseren Quelle übertroffen";
export const NOT_HELD = " · Belegstelle aus der Recherche, von der Gegenprüfung nicht bestätigt";
export function claimsPart(h, lesson, { label = (i) => String(i + 1), today } = {}) {
  const el = h("details", { class: "claims", hidden: "" });
  const on = newRule(lesson) && lesson.status === "researched";
  const proofs = (Array.isArray(lesson?.sources) ? lesson.sources : []).filter((s) => s && proves(s, lesson) && s.check !== true);
  const byUrl = new Map(proofs.map((s) => [s.url, s]));
  const dot = (cls, say) => h("span", { class: `trust-dot trust-${cls}` }, say ? h("span", { class: "sr-only", text: `${say}: ` }) : null);
  const quote = (claim, c, done) => { const s = byUrl.get(c.url); if (!s || !c.quote) return null;
    return h("div", { class: "claim-quote" }, h("p", { translate: "no", text: `«${c.quote}»` }),
      h("p", { class: "claim-from meta" }, h("span", { translate: "no", text: `${s.title || hostOf(s.url)} (${hostOf(s.url)})` }),
        h("span", { text: done && claim.checked ? ` · Wortlaut an der Seite gegengeprüft am ${fmt(claim.checked)}`
          : done && claim.outranked ? HELD_LESS : done && claim.crossAt ? NOT_HELD : " · nicht gegengeprüft" }))); };
  // Quelle, die laut Gegenprüfung etwas anderes sagt: immer sichtbar, auch wenn sie als schwächere nichts ändert (24.12.2026)
  const differs = (claim) => { const list = (claim.differs ?? []).filter((d) => byUrl.has(d.url)); if (!list.length) return null;
    const down = claim.cross === "weak" || claim.cross === "notfound" || claim.contradicted === true;
    return h("div", { class: "claim-differs" }, h("p", { class: "claim-why meta" },
      h("span", { text: down
        ? "Eine andere Quelle nennt etwas anderes" : "Eine andere Quelle nennt etwas anderes, sie wiegt aber weniger" })),
    ...list.map((d) => h("div", { class: "claim-quote" }, d.quote ? h("p", { translate: "no", text: `«${d.quote}»` }) : null,
      h("p", { class: "claim-from meta" }, h("span", { translate: "no", text: `${byUrl.get(d.url).title || hostOf(d.url)} (${hostOf(d.url)})` }))))); };
  function step(i) {
    const st = lesson?.steps?.[i];
    if (!on || !st || st.image) { el.hidden = true; return; }
    const claims = Array.isArray(st.claims) ? st.claims : [];
    if (!claims.length && st.branch) { el.hidden = true; return; }
    // je Schritt frisch: ein eingetragenes Ergebnis zeigt sich beim nächsten Schritt (W5)
    const base = { ...claimOpts(lesson, today), state: crossState(lesson.id) };
    const opts = stepOpts(base, st, translatedClaims(lesson)), sum = claimSummary(claims, proofs, opts), line = h("span", { class: "claim-sum" });
    const words = levelWords(base.state), word = Object.fromEntries(words.map(([lv, w, cls]) => [lv, [w, cls]]));
    words.forEach(([lv, w, cls], k) => { if (k) line.append(h("span", { text: " · " }));
      line.append(dot(cls), h("span", { class: `lv-${cls}`, text: `${sum[lv]} ${w}` })); });
    const items = claims.map((c) => { const r = claimLevel(c, proofs, opts), [w, cls] = word[r.level];
      const quotes = (c.cites ?? []).map((x) => quote(c, x, r.level !== "wait")).filter(Boolean);
      return h("li", { class: "claim", "data-level": r.level }, dot(cls, w), h("div", { class: "claim-body" },
        h("p", { class: "claim-text", translate: "no", text: c.text }),
        h("p", { class: "claim-why meta" }, h("span", { class: `lv-${cls}`, text: w }), h("span", { text: " · " }), h("span", { text: WHY[r.why] ?? "" }),
          r.level === "ok" && staleCheck(c, { cloud: lesson.cloud === true, ...(today ? { today } : {}) })
            ? h("span", { class: "claim-stale", text: ` · Stand vom ${fmt(c.checked)}` }) : null),
        differs(c),
        quotes.length ? h("details", { class: "claim-src" }, h("summary", { text: quotes.length === 1 ? "Belegstelle" : "Belegstellen" }), ...quotes)
          : null)); });
    if (lesson.contested === true) line.append(h("span", { class: "claim-contested", text: " · Thema umstritten" })); // B9
    el.replaceChildren(h("summary", {}, h("span", { text: `Aussagen in Schritt ${label(i)}: ` }), line),
      items.length ? h("ul", { class: "claim-list" }, ...items) : h("p", { class: "meta", text: "Keine geprüfte Aussage in diesem Schritt." }));
    el.hidden = false;
  }
  return { el, step };
}

// Für die Lektionsansicht: bei einem offenen Entwurf zählt der gespeicherte Schritt (originalIndex), die Nummer wie in der Schrittliste.
export function claimsFor(h, cur, lesson, { stepLabel, originalIndex, now = () => new Date() }) {
  const today = now().toISOString().slice(0, 10); // UTC wie der Task (W3)
  const label = (i) => stepLabel(lesson, cur.draft && i >= cur.draft.at ? i + cur.draft.n : i);
  const part = claimsPart(h, cur.draft?.original ?? lesson, { label, today });
  return { el: part.el, show: (i) => part.step(originalIndex(cur, i) ?? -1) };
}
