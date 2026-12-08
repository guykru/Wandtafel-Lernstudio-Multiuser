// Gemischte Wiederholung: die fälligen Karten aller angefangenen Lektionen in einer Reihe, möglichst abwechselnd.
import { dueCards, cardKey } from "./review.js";

export function mixedDue(lessons, progress, now, rnd = Math.random) {
  const started = (l) => !!progress?.[l.id]?.lastVisit || Object.keys(progress?.[l.id]?.cards ?? {}).length > 0;
  // Pro Lektion ein Stapel in zufälliger Reihenfolge
  const piles = (Array.isArray(lessons) ? lessons : []).filter(started).map((l) => dueCards(l.cards, progress?.[l.id]?.cards, now)
    .map((i) => ({ lessonId: l.id, title: String(l.title ?? ""), card: l.cards[i], key: cardKey(l.cards[i]), r: rnd() })).sort((a, b) => a.r - b.r)).filter((p) => p.length);
  const out = [];
  let last = null;
  while (piles.some((p) => p.length)) {
    // Vom grössten Stapel nehmen, der nicht die Lektion von eben ist: so wechseln die Lektionen so lange wie möglich ab.
    const open = piles.filter((p) => p.length).sort((a, b) => b.length - a.length || a[0].r - b[0].r);
    const pick = open.find((p) => p[0].lessonId !== last) ?? open[0];
    const { r: _r, ...item } = pick.shift(); // eslint-disable-line no-unused-vars
    out.push(item); last = item.lessonId;
  }
  return out;
}
