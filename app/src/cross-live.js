// Gegenprüfung ohne Neuladen (Probe 24.12.2026, Guy): Abzeichen, Aussagen und «Quellen» der offenen Lektion zeigen den neuen Stand an Ort und Stelle,
// auch während der Wiedergabe. Aufgeklapptes bleibt offen, der Fokus geht nicht verloren.
import { newRule } from "./claims.js";
import { unjudged, crossState } from "./crosscheck-run.js";
import { isTrustOn } from "./renew-policy.js";
import { focusClaim } from "./report-view.js";
import { linkPanel } from "./lesson-head.js";
import { judged, liveClaims } from "./crosscheck-apply.js";
import { originalIndex } from "./branch-view.js";
import { coverage } from "./schema.js";

export const CROSS_BUSY = "Recherchiert · Gegenprüfung läuft", CROSS_OPEN = "Recherchiert · nicht gegengeprüft";
export const CROSS_DONE = "Die Gegenprüfung hat die Aussagen geprüft. Das Ergebnis steht bei den Aussagen.";
export const CROSS_PART = "Die Gegenprüfung hat einen Teil der Aussagen geprüft. Der Rest ist noch offen.";
// «Recherchiert» allein klang fertig, solange Aussagen noch auf die Gegenprüfung warten
const openCheck = (l) => !["document", "website"].includes(l?.sourceType) && unjudged(l);
// Nicht belegte Aussagen einer fertig geprüften Lektion, dieselbe Zahl wie im Kasten «Quellen» (Meldung Guy, 24.12.2026)
export const openCount = (l) => (newRule(l) && l.status === "researched"
  && !["document", "website"].includes(l.sourceType) ? coverage(l).claims?.open ?? 0 : 0);
// Läuft nichts mehr, zählt der wahre Stand: «38 von 39 geprüft», nur ohne ein einziges Urteil «nicht gegengeprüft» (Meldung Guy, 24.12.2026)
export const researchedText = (lesson) => { const n = openCount(lesson);
  if (!openCheck(lesson)) return n ? `Recherchiert · ${n} nicht belegt` : "Recherchiert";
  if (isTrustOn() && crossState(lesson) === "on") return CROSS_BUSY;
  const done = judgedCount(lesson); return done ? `Recherchiert · ${done} von ${claimCount(lesson)} geprüft` : CROSS_OPEN; };
// Haken und Grün erst, wenn jede Aussage geprüft ist (Entscheid Guy, 24.12.2026) und keine «nicht belegt» heisst
export const badgeClass = (quick, lesson) => `badge${quick ? "" : openCheck(lesson) || openCount(lesson) ? " researched pending" : " researched"}`;
// Kurzes Schild unter dem Punkt der Karte, leer ohne offene Aussagen
// t: das Abzeichen, wenn es schon gerechnet ist
export const checkMark = (lesson, t = researchedText(lesson)) => {
  if (t === "Recherchiert") return "";
  if (!openCheck(lesson)) return `${openCount(lesson)} nicht belegt`;
  return t === CROSS_BUSY ? "Prüfung läuft" : t === CROSS_OPEN ? "nicht geprüft" : `${judgedCount(lesson)}/${claimCount(lesson)} geprüft`; };

const claimsOf = (l) => (Array.isArray(l?.steps) ? l.steps : []).map((x) => x?.claims ?? []);
export const judgedCount = (l) => liveClaims(l).filter(judged).length;
export const claimCount = (l) => liveClaims(l).length;
// Meldung nur, wenn neue Urteile dazukamen (before: Zahl der Urteile vorher; Prüfung PR 289, W2)
// und nicht, wenn nur eine Meldung zurückgenommen wurde (saved: Fassung vorher)
const bareClaims = (l) => JSON.stringify(claimsOf(l).flat().map((c) => { const { reported: _, recheck: __, ...rest } = c ?? {}; return rest; }));
export const crossDone = (lesson, before, saved = null) =>
  (judgedCount(lesson) <= before || (saved && bareClaims(saved) === bareClaims(lesson)) ? "" : unjudged(lesson) ? CROSS_PART : CROSS_DONE);
export const crossKey = (l) => JSON.stringify([l?.crossCheck ?? null, claimsOf(l), l?.crossHold === true]); // crossHold: wartet nach dem Einlesen (A-1)
// Prüffelder in die offene Lektion übernehmen (gleiche Kennung = gleiche Schritte). draft: offener Entwurf in to; seine eingefügten Schritte
// gibt es in from nicht, sie bekommen nie Aussagen (Prüfung PR 289, K1)
export function putCross(to, from, draft = null) {
  if (from.crossCheck === undefined) delete to.crossCheck; else to.crossCheck = from.crossCheck;
  if (from.crossHold === true) to.crossHold = true; else delete to.crossHold;
  (to.steps ?? []).forEach((x, i) => { const at = originalIndex({ draft }, i); if (at === null) return;
    const c = from.steps?.[at]?.claims; if (c === undefined) delete x.claims; else x.claims = c; });
}
// view: Ansicht der Lektion; sources(): Kasten «Quellen» neu gebaut; show(): Aussagen des aktuellen Schritts neu zeigen
export const crossLive = ({ h, view, lesson, sources, show }) => () => {
  if (!newRule(lesson)) return;
  const badge = view.querySelector(".lesson-meta > .badge.researched");
  if (badge && !["document", "website"].includes(lesson.sourceType)) {
    badge.textContent = researchedText(lesson); badge.className = badgeClass(false, lesson);
  }
  const doc = view.ownerDocument, held = (el) => !!el && el.contains(doc.activeElement);
  const box = view.querySelector("details.claims"), items = () => [...(box?.querySelectorAll(".claim") ?? [])];
  const open = items().map((c) => !!c.querySelector("details[open]"));
  const inClaim = items().findIndex(held), inDetails = items().some((c) => held(c.querySelector("details"))); // der Fokus bleibt bei seiner Aussage
  show();
  items().forEach((c, i) => { const d = c.querySelector("details"); if (d && open[i]) d.open = true; });
  const mine = items()[inClaim];
  if (mine && !held(mine)) { const s = inDetails && mine.querySelector("details summary");
    if (s) s.focus({ preventScroll: true }); else focusClaim(mine); }
  const old = view.querySelector("#sources"), panel = old?.querySelector(".links-panel");
  const fresh = panel && linkPanel(h, sources())?.querySelector(".links-panel");
  if (fresh) { const inside = held(panel); panel.replaceWith(fresh); if (inside) old.querySelector("summary")?.focus({ preventScroll: true }); }
};
