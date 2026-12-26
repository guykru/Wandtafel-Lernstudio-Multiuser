// Aussagen des Schritts mit ihrer Stufe (Vertrauenslogik, Mockup 24.12.2026, Entscheid Guy 23.12.2026): die Ampel steht an der Aussage, nicht an der Quelle.
// Nur bei Lektionen nach neuer Regel ("trust": 2). Form und Wort je Stufe, nie nur Farbe. Belegstellen sind fremder Text: nur als Text, nie als Link.
import { claimLevel, claimSummary, newRule, staleCheck, claimOpts } from "./claims.js";
import { levelWords } from "./lesson-links.js";
import { proves, stepOpts, translatedClaims } from "./schema.js";
import { crossState, toCheck } from "./crosscheck-run.js";
import { crossResult } from "./crosscheck-settings.js";
import { claimReports } from "./report-view.js";
import { warnedLesson } from "./refuted.js";
import { kidsMode } from "./pico.js";

export const WHY = { review: "gesicherter Stand: Übersichtsarbeit", primary: "Primärquelle in eigener Sache", two: "zwei unabhängige Quellen",
  study: "Einzelstudie", single: "nur eine unabhängige Quelle", preprint: "Preprint, noch nicht begutachtet",
  tentative: "erste Befunde, noch nicht gesichert", noquote: "ohne Belegstelle",
  nosource: "ohne Quelle", nohint: "der Hinweis «noch nicht erwiesen» fehlt im Satz", unchecked: "wird an der Quelle gegengeprüft",
  contradicted: "eine gleich gute Quelle widerspricht",
  // «Fehler melden» (24.12.2026)
  reported: "wird neu geprüft", reportedOff: "die Gegenprüfung ist ausgeschaltet oder nicht eingerichtet (Einstellungen)",
  // Gegenprüfung (Prüfung PR 285, B3/B5): Urteil sichtbar an der Aussage; der Text der Lektion bleibt, wie er ist
  tooStrong: "die Quelle trägt die Aussage so nicht", crossFail: "an der Quelle nicht gefunden",
  outranked: "eine bessere Quelle sagt etwas anderes",
  unreachable: "Quelle war nicht lesbar; «Jetzt prüfen» versucht es nochmals", noTask: "Gegenprüfung nicht eingerichtet (Einstellungen)",
  held: "aus einer Sicherung eingelesen, wartet auf «Jetzt prüfen» (Einstellungen → Gegenprüfung)", // dreizehnte Prüfung, A-1
  confirm: "Gegenprüfung auf diesem Gerät noch nicht bestätigt (Einstellungen → Gegenprüfung)", // A-5
  // Ehrlicher Zustand (Prüfung PR 287, W5)
  gaveUp: "letzte Prüfung ohne Ergebnis; «Jetzt prüfen» versucht es nochmals",
  // Nur auf ausdrücklichen Wunsch (Entscheid Guy, 26.12.2026)
  ready: "wartet auf «Jetzt prüfen»" };
const fmt = (d) => { const [y, m, t] = String(d).split("-"); return `${t}.${m}.${y}`; };
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ""; } };

// Probe 24.12.2026: eine nicht bestätigte Aussage zeigt nie «gegengeprüft am» (die Belegstelle stammt dann aus der Recherche)
const HELD_LESS = " · an der Seite gefunden, aber von einer besseren Quelle übertroffen";
export const NOT_HELD = " · Belegstelle aus der Recherche, von der Gegenprüfung nicht bestätigt";
const RECHECK = " · zum Mitprüfen vorgemerkt, weil ihre Quelle in einer gemeldeten Aussage steht";
// reports: melden und zurücknehmen (report-view.js) oder null (ohne Datenbank, Modus «Kinder»)
// kids(): Modus «Kinder» (dreizehnte Prüfung, A-4): nur Aussage, Stufe und Name der Quelle. Wörtliche Stellen fremder Seiten prüft keine Altersregel.
export function claimsPart(h, lesson, { label = (i) => String(i + 1), today: day, reports = null, kids = () => false } = {}) { // today: Tag oder Funktion
  const el = h("details", { class: "claims", hidden: "" });
  const on = newRule(lesson) && lesson.status === "researched";
  const proofs = (Array.isArray(lesson?.sources) ? lesson.sources : []).filter((s) => s && proves(s, lesson) && s.check !== true);
  const byUrl = new Map(proofs.map((s) => [s.url, s]));
  const dot = (cls, say) => h("span", { class: `trust-dot trust-${cls}` }, say ? h("span", { class: "sr-only", text: `${say}: ` }) : null);
  const nameOf = (url) => h("span", { translate: "no", text: `${byUrl.get(url).title || hostOf(url)} (${hostOf(url)})` });
  const names = (claim) => { const list = (claim.cites ?? []).filter((c) => byUrl.has(c.url)); if (!list.length) return null;
    return h("p", { class: "claim-from meta" }, h("span", { text: list.length === 1 ? "Quelle:" : "Quellen:" }), " ",
      ...list.flatMap((c, k) => [k ? " · " : null, nameOf(c.url)])); };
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
    ...list.map((d) => h("div", { class: "claim-quote" }, d.quote && !kids() ? h("p", { translate: "no", text: `«${d.quote}»` }) : null,
      h("p", { class: "claim-from meta" }, nameOf(d.url))))); };
  function step(i) {
    const today = typeof day === "function" ? day() : day; // je Anzeige neu: eine Lektion kann über Mitternacht offen sein (dreizehnte Prüfung, B-6)
    const st = lesson?.steps?.[i];
    if (!on || !st || st.image) { el.hidden = true; return; }
    const claims = Array.isArray(st.claims) ? st.claims : [];
    if (!claims.length && st.branch) { el.hidden = true; return; }
    // je Schritt frisch: ein eingetragenes Ergebnis zeigt sich beim nächsten Schritt (W5)
    const base = { ...claimOpts(lesson, today), state: crossState(lesson) };
    const opts = stepOpts(base, st, translatedClaims(lesson)), sum = claimSummary(claims, proofs, opts), line = h("span", { class: "claim-sum" });
    const words = levelWords(base.state), word = Object.fromEntries(words.map(([lv, w, cls]) => [lv, [w, cls]]));
    words.forEach(([lv, w, cls], k) => { if (k) line.append(h("span", { text: " · " }));
      line.append(dot(cls), h("span", { class: `lv-${cls}`, text: `${sum[lv]} ${w}` })); });
    const keep = reports?.keepFocus(el), had = el.contains(el.ownerDocument.activeElement); // ein offenes Formular bleibt dasselbe Element, mit Text und Fokus
    const items = claims.map((c, k) => { const r = claimLevel(c, proofs, opts), cls = word[r.level][1], w = c.reported ? "gemeldet" : word[r.level][0];
      const quotes = kids() ? [] : (c.cites ?? []).map((x) => quote(c, x, r.level !== "wait" && !c.reported)).filter(Boolean);
      return h("li", { class: "claim", "data-level": r.level }, dot(cls, w), h("div", { class: "claim-body" },
        h("p", { class: "claim-text", id: `claim-text-${k}`, translate: "no", text: c.text }),
        h("p", { class: "claim-why meta" }, h("span", { class: `lv-${cls}`, text: w }), h("span", { text: " · " }), h("span", { text: WHY[r.why] ?? "" }),
          r.level === "ok" && staleCheck(c, { cloud: lesson.cloud === true, ...(today ? { today } : {}) })
            ? h("span", { class: "claim-stale", text: ` · Stand vom ${fmt(c.checked)}` }) : null,
          c.doubted && !c.reported ? h("span", { text: ` · gemeldet, an der Quelle bestätigt am ${fmt(c.doubted)}` }) : null,
          c.recheck === true && !c.reported ? h("span", { text: RECHECK }) : null),
        kids() ? names(c) : null, differs(c),
        h("div", { class: "claim-actions" },
          quotes.length ? h("details", { class: "claim-src" }, h("summary", { text: quotes.length === 1 ? "Belegstelle" : "Belegstellen" }), ...quotes)
            : null, reports?.button(c, i, k) ?? null),
        reports?.form(c, i, k) ?? null)); });
    if (lesson.contested === true) line.append(h("span", { class: "claim-contested", text: " · Thema umstritten" })); // B9
    el.replaceChildren(h("summary", {}, h("span", { text: `Aussagen in Schritt ${label(i)}: ` }), line),
      items.length ? h("ul", { class: "claim-list" }, ...items) : h("p", { class: "meta", text: "Keine geprüfte Aussage in diesem Schritt." }));
    el.hidden = false; keep?.();
    if (had && !el.contains(el.ownerDocument.activeElement)) el.querySelector("summary").focus({ preventScroll: true }); // beim Blättern nicht verlieren
  }
  return { el, step };
}

// «Jetzt prüfen» in der Lektion (Entscheid Guy, 26.12.2026): Die Gegenprüfung startet nur mit einem Klick. Sichtbar, solange etwas zu prüfen ist.
const askText = (n) => (n === 1 ? "1 Aussage wartet auf die Gegenprüfung." : `${n} Aussagen warten auf die Gegenprüfung.`);
const RUNNING = "Die Gegenprüfung läuft. Das dauert einige Minuten.";
export function crossAsk(h, { api, lesson, say, box }) {
  let starting = false;
  const text = h("span", {}), btn = h("button", { type: "button", "data-act": "cross-check", text: "Jetzt prüfen" });
  const el = h("div", { class: "cross-ask", hidden: "" }, text, btn);
  const set = (t) => { if (text.textContent !== t) text.textContent = t; };
  const show = () => {
    const n = api.isOn() ? toCheck(lesson) : 0, runs = crossState(lesson) === "on", had = el.contains(el.ownerDocument.activeElement);
    if (n) set(runs ? RUNNING : askText(n));
    // aria-disabled statt disabled: Der Fokus bleibt auf dem Knopf
    if (runs || starting) btn.setAttribute("aria-disabled", "true"); else btn.removeAttribute("aria-disabled");
    el.hidden = !n;
    if (!n && had) box()?.querySelector("summary")?.focus({ preventScroll: true });
  };
  btn.addEventListener("click", async () => {
    if (btn.getAttribute("aria-disabled") === "true") return;
    starting = true; show();
    try { say(crossResult(await api.check(lesson.id))); } catch { say(crossResult("failed")); } finally { starting = false; show(); }
  });
  return { el, show };
}

// Für die Lektionsansicht: bei einem offenen Entwurf zählt der gespeicherte Schritt (originalIndex), die Nummer wie in der Schrittliste.
export function claimsFor(h, cur, lesson, { stepLabel, originalIndex, now = () => new Date(), state = {}, store = null }) {
  const today = () => now().toISOString().slice(0, 10); // UTC wie der Task (W3)
  const label = (i) => stepLabel(lesson, cur.draft && i >= cur.draft.at ? i + cur.draft.n : i);
  // «Fehler melden» (24.12.2026): nicht ohne Datenbank und nicht im Modus «Kinder»
  const api = store?.ready && !kidsMode(state.settings) ? state.crossCheck : null;
  let at = 0; const saved = cur.draft?.original ?? lesson, redraw = () => show(at);
  const reports = api ? claimReports(h, { api, lesson: saved, redraw, box: () => part.el, say: (t) => cur.notice?.(t),
    pause: () => cur.player?.pause(), idle: () => cur.tryIdle?.() }) : null;
  const kids = () => kidsMode(state.settings);
  const ask = api?.check ? crossAsk(h, { api, lesson: saved, say: (t) => cur.notice?.(t), box: () => part.el }) : null;
  const part = claimsPart(h, saved, { label, today, reports, kids }), show = (i) => { at = i; part.step(originalIndex(cur, i) ?? -1); ask?.show();
    cur.player?.warn?.(warnedLesson(lesson).steps); }; // Hinweis am Schritt an Ort und Stelle, auch in der Pause
  return { el: part.el, ask: ask?.el ?? null, show, busy: () => reports?.busy() === true };
}
