// Wochenrückblick auf der Landkarte: was in den letzten 7 Tagen gelernt wurde und was ansteht. Alles aus dem gespeicherten Fortschritt abgeleitet.
import { INTERVALS, dueSummary, cardKey } from "./review.js";

const DAY = 86400000;
const allSeen = (l, p) => { const n = Array.isArray(l.steps) ? l.steps.length : 0; return n > 0 && new Set((p?.seen ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < n)).size >= n; };
// Zeitpunkt der letzten Bewertung einer Karte: der Termin minus der Abstand ihres Fachs (Fach 0: gleich bewertet wie fällig).
const ratedAt = (st) => { const due = Date.parse(st?.due ?? ""); if (!Number.isFinite(due)) return NaN; return st.box >= 1 ? due - (INTERVALS[st.box - 1] ?? 0) * DAY : due; };

export function weekSummary(lessons, progress = {}, paths = [], now = new Date()) {
  const t = now.getTime(), from = t - 7 * DAY;
  const list = Array.isArray(lessons) ? lessons : [];
  const visited = list.map((l) => ({ l, at: Date.parse(progress?.[l.id]?.lastVisit ?? "") })).filter((x) => Number.isFinite(x.at) && x.at >= from && x.at <= t + DAY)
    .sort((a, b) => b.at - a.at);
  const keys = new Map(list.map((l) => [l.id, new Set((Array.isArray(l.cards) ? l.cards : []).map(cardKey))])); // Stände gelöschter Karten zählen nicht
  let reviewed = 0, dueSoon = 0;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  for (const [id, p] of Object.entries(progress ?? {})) {
    if (!keys.has(id)) continue;
    for (const [key, st] of Object.entries(p?.cards ?? {})) {
      if (!keys.get(id).has(key)) continue;
      const r = ratedAt(st), due = Date.parse(st?.due ?? "");
      if (Number.isFinite(r) && r >= from && r <= t) reviewed++;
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

// Aufklappbarer Kasten; learn: mit den Zahlen zu den Karteikarten. open(id) öffnet eine Lektion.
export function renderWeek(doc, s, { learn = false, open = () => {} } = {}) {
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const n = (k, one, many) => (k === 1 ? `1 ${one}` : `${k} ${many}`);
  const box = mk("details", "week"); box.id = "week";
  box.appendChild(mk("summary", "", "Rückblick: letzte 7 Tage"));
  if (!s.visited.length) box.appendChild(mk("p", "meta", "In den letzten 7 Tagen hast du keine Lektion geöffnet."));
  else {
    box.appendChild(mk("p", "", `${n(s.visited.length, "Lektion", "Lektionen")} gelernt, davon ${s.completed} abgeschlossen.`));
    const row = mk("div", "chips");
    for (const v of s.visited.slice(0, 6)) { const b = mk("button", "chip", v.title); b.type = "button"; b.setAttribute("translate", "no"); b.setAttribute("data-id", v.id); b.addEventListener("click", () => open(v.id)); row.appendChild(b); }
    box.appendChild(row);
    if (s.visited.length > 6) box.appendChild(mk("p", "meta", s.visited.length === 7 ? "und 1 weitere Lektion" : `und ${s.visited.length - 6} weitere Lektionen`));
  }
  if (learn) box.appendChild(mk("p", "", `${n(s.reviewed, "Karte", "Karten")} wiederholt · ${s.dueNow} heute fällig · ${s.dueSoon} in den nächsten 7 Tagen fällig.`));
  if (s.openPaths) box.appendChild(mk("p", "", s.openPaths === 1 ? "1 Lernpfad ist noch offen." : `${s.openPaths} Lernpfade sind noch offen.`));
  return box;
}
