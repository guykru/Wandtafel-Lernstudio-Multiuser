// Gemischte Wiederholung: die fälligen Karten aller angefangenen Lektionen in einer Reihe, möglichst abwechselnd.
import { dueCards, cardKey } from "./review.js";

export function mixedDue(lessons, progress, now, rnd = Math.random) {
  const started = (l) => !!progress?.[l.id]?.lastVisit || Object.keys(progress?.[l.id]?.cards ?? {}).length > 0;
  // Pro Lektion ein Stapel in zufälliger Reihenfolge
  const piles = (Array.isArray(lessons) ? lessons : []).filter(started).map((l) => dueCards(l.cards, progress?.[l.id]?.cards, now)
    .map((i) => ({ lessonId: l.id, title: String(l.title ?? ""), card: l.cards[i], key: cardKey(l.cards[i]), r: rnd() })).sort((a, b) => a.r - b.r)).filter((p) => p.length);
  // Vom grössten Stapel nehmen, der nicht die Lektion von eben ist: so wechseln die Lektionen so lange wie möglich ab.
  // Bei gleicher Grösse entscheidet die Zufallszahl der obersten Karte, dann die Reihenfolge der Lektionen (wie das frühere Sortieren).
  // Ein Durchgang je Karte statt Sortieren aller Stapel: 300 Lektionen mit 3000 Karten blockieren die Wandtafel nicht mehr (Prüfung 12, C-14).
  const out = [], at = piles.map(() => 0), left = piles.map((p) => p.length);
  const before = (a, b) => { const ra = piles[a][at[a]].r, rb = piles[b][at[b]].r;
    return left[a] > left[b] || (left[a] === left[b] && (ra < rb || (ra === rb && a < b))); };
  let last = null;
  for (let n = piles.reduce((k, p) => k + p.length, 0); n > 0; n--) {
    let best = -1, other = -1;
    for (let i = 0; i < piles.length; i++) {
      if (!left[i]) continue;
      if (best < 0 || before(i, best)) best = i;
      if (piles[i][0].lessonId !== last && (other < 0 || before(i, other))) other = i;
    }
    const pick = other >= 0 ? other : best;
    const { r: _r, ...item } = piles[pick][at[pick]++]; left[pick]--; // eslint-disable-line no-unused-vars
    out.push(item); last = item.lessonId;
  }
  return out;
}
