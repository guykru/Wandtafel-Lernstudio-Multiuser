// Wochenrückblick auf der Wandtafel: was in den letzten 7 Tagen gelernt wurde und was ansteht. Alles aus dem gespeicherten Fortschritt abgeleitet.
import { INTERVALS, dueSummary, cardKey } from "./review.js";
import { allSeen as seenAll } from "./step-count.js";
import { learn4Of, priorOnly } from "./ideen4.js";

const DAY = 86400000;
const allSeen = (l, p) => seenAll(l, p?.seen); // gezählt wie in der Lektion (Prüfung 8)
// Zeitpunkt der letzten Bewertung einer Karte: rated. Nur alte Stände ohne rated rechnen zurück:
// Termin minus Abstand ihres Fachs (Fach 0: gleich bewertet wie fällig).
// Seit PR 268 stimmt die Rückrechnung nach «Nochmals» (Fach 1–2, sofort fällig) nicht mehr;
// jede neue Bewertung schreibt rated.
// In Kalendertagen zurück, so wie review.js den Termin setzt: mit festen 24 Stunden läge die Bewertung rund um die Zeitumstellung eine Stunde in der Zukunft.
// Steht der Zeitpunkt im Kartenstand (rated, seit der elften Prüfung, A-11), gilt er: ein Prüfungsziel kürzt den Termin, die Rückrechnung läge dann zu früh.
const ratedAt = (st) => { const r = typeof st?.rated === "string" ? Date.parse(st.rated) : NaN; if (Number.isFinite(r) && r <= Date.parse(st.due ?? "")) return r; const due = new Date(st?.due ?? ""); if (!Number.isFinite(due.getTime())) return NaN; if (st.box >= 1) due.setDate(due.getDate() - (INTERVALS[st.box - 1] ?? 0)); return due.getTime(); };

// extras (je Lektion, optional): Karten, die nur der Vorwissens-Check eingestuft hat, zählen nicht als wiederholt (Prüfung 12, B-2).
export function weekSummary(lessons, progress = {}, paths = [], now = new Date(), extras = null) {
  const t = now.getTime(), from = t - 7 * DAY;
  const list = Array.isArray(lessons) ? lessons : [];
  const visited = list.map((l) => ({ l, at: Date.parse(progress?.[l.id]?.lastVisit ?? "") })).filter((x) => Number.isFinite(x.at) && x.at >= from && x.at <= t + DAY)
    .sort((a, b) => b.at - a.at);
  const keys = new Map(list.map((l) => [l.id, new Set((Array.isArray(l.cards) ? l.cards : []).map(cardKey))])); // Stände gelöschter Karten zählen nicht
  let reviewed = 0, dueSoon = 0;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  for (const [id, p] of Object.entries(progress ?? {})) {
    if (!keys.has(id)) continue;
    const l4 = extras?.[id]?.learn4?.prior ? learn4Of(extras[id]) : null;
    for (const [key, st] of Object.entries(p?.cards ?? {})) {
      if (!keys.get(id).has(key)) continue;
      const r = ratedAt(st), due = Date.parse(st?.due ?? "");
      if (Number.isFinite(r) && r >= from && r <= t && !(l4 && priorOnly(key, st, l4))) reviewed++;
      if (Number.isFinite(due) && due >= tomorrow && due < tomorrow + 7 * DAY) dueSoon++;
    }
  }
  return {
    visited: visited.map((x) => ({ id: x.l.id, title: String(x.l.title ?? "") })),
    completed: visited.filter((x) => allSeen(x.l, progress[x.l.id])).length,
    reviewed, dueSoon,
    dueNow: dueSummary(list, progress, now).reduce((n, d) => n + d.due, 0),
    openPaths: (Array.isArray(paths) ? paths : []).filter((p) => p?.next).length,
  };
}

// Offene Leiste «Letzte 7 Tage» mit Zahlen; learn: mit den Zahlen zu den Karteikarten. open(id) öffnet eine Lektion.
export function renderWeek(doc, s, { learn = false, open = () => {} } = {}) {
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const box = mk("section", "week"); box.id = "week"; box.setAttribute("aria-label", "Rückblick: letzte 7 Tage");
  const top = mk("div", "week-top");
  top.appendChild(mk("h3", "hand", "Letzte 7 Tage"));
  const stat = (k, label) => { const d = mk("div", "stat"); d.appendChild(mk("span", "num", String(k))); d.appendChild(mk("span", "meta", label)); top.appendChild(d); };
  stat(s.visited.length, s.visited.length === 1 ? "Lektion geöffnet" : "Lektionen geöffnet"); stat(s.completed, "abgeschlossen");
  if (learn) { stat(s.reviewed, s.reviewed === 1 ? "Karte wiederholt" : "Karten wiederholt"); stat(s.dueSoon, "in 7 Tagen fällig"); }
  box.appendChild(top);
  if (!s.visited.length) box.appendChild(mk("p", "meta", "In den letzten 7 Tagen hast du keine Lektion geöffnet."));
  else {
    const row = mk("div", "chips");
    for (const v of s.visited.slice(0, 6)) { const b = mk("button", "chip", v.title); b.type = "button"; b.setAttribute("translate", "no"); b.setAttribute("data-id", v.id); b.addEventListener("click", () => open(v.id)); row.appendChild(b); }
    if (s.visited.length > 6) row.appendChild(mk("span", "meta", s.visited.length === 7 ? "und 1 weitere Lektion" : `und ${s.visited.length - 6} weitere Lektionen`));
    box.appendChild(row);
  }
  return box;
}
