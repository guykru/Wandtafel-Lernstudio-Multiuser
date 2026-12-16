// Schwierige Karten: mehrmals nicht gewusst und noch nicht gefestigt. Dazu der Schritt der Lektion, der am besten zur Karte passt.
import { cardKey } from "./review.js";

const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "");
// Wörter, die fast überall vorkommen und nichts über den Inhalt sagen
const STOP = new Set("aber alle allem allen aller alles also auch beim dabei dafür damit dann darf dass dein deine dem denn der des dich dies diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines etwas euch für gibt haben hast hatte hier ihre ihrem ihren ihrer immer jede jedem jeden jeder jedes kann kein keine können mehr mein meine muss nach nicht noch oder ohne sein seine sich sind soll über unter viel vom von warum weil welche welcher welches wenn werden wird wurde zwischen heisst macht wozu wofür what when where which with that this from have does into your their they them then than will would about there these those".split(" "));
// Wörter ab vier Buchstaben; ein Wort mit Bindestrich zählt auch in seinen Teilen (VHDX-Datei → vhdx, datei).
const words = (t) => new Set((String(t).toLowerCase().match(/[a-zäöüàéèêç0-9]+/g) ?? []).filter((w) => w.length >= 4 && !STOP.has(w)));

// min: so oft «Nochmals» («Schwer» zählt nicht). Eine Karte verlässt die Liste, sobald sie im dritten Fach angekommen ist;
// fällt sie mit «Nochmals» von dort auf Fach 1 oder 2 zurück (PR 268), kommt sie wieder hinein.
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
