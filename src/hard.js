// Schwierige Karten: mehrmals nicht gewusst und noch nicht gefestigt. Dazu der Schritt der Lektion, der am besten zur Karte passt.
import { cardKey } from "./review.js";

const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "");
const words = (t) => new Set(String(t).toLowerCase().match(/[a-zäöüàéèêç0-9][a-zäöüàéèêç0-9-]{3,}/g) ?? []);

// min: so oft nicht gewusst. Eine Karte verlässt die Liste, sobald sie im dritten Fach angekommen ist.
export function hardCards(cards, states, min = 2) {
  const seen = new Set(), out = [];
  for (const card of Array.isArray(cards) ? cards : []) {
    const key = cardKey(card), st = states?.[key];
    if (seen.has(key) || !st || !Number.isInteger(st.misses) || st.misses < min || st.box >= 3) continue;
    seen.add(key); out.push({ card, key, misses: st.misses });
  }
  return out.sort((a, b) => b.misses - a.misses);
}

// Index des Schritts mit den meisten gemeinsamen Wörtern (ab vier Buchstaben), sonst null.
export function stepFor(card, lesson) {
  const mine = words(`${textOf(card?.front)} ${textOf(card?.back)}`);
  let best = null, top = 0;
  (Array.isArray(lesson?.steps) ? lesson.steps : []).forEach((st, i) => {
    const theirs = words([st?.title, ...(Array.isArray(st?.lines) ? st.lines.map((l) => l?.text) : [])].filter(Boolean).join(" "));
    let n = 0; for (const w of mine) if (theirs.has(w)) n++;
    if (n > top) { top = n; best = i; }
  });
  return best;
}
