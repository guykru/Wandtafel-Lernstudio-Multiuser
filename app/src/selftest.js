// Selbsttest am Ende einer Lektion: ein paar Fragen aus den vorhandenen Karteikarten, ohne Aufruf von Claude.
import { cardKey } from "./review.js";
import { DOUBT_TEXT } from "./refuted.js";

const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "").trim();

// Indizes von höchstens n Karten: zuerst die am wenigsten gefestigten (kleinstes Fach), bei Gleichstand zufällig.
export function pickCards(cards, states = {}, n = 3, rnd = Math.random) {
  const list = Array.isArray(cards) ? cards : [];
  const seen = new Set(), pool = [];
  list.forEach((c, i) => {
    if (!textOf(c?.front) || !textOf(c?.back)) return;
    const key = cardKey(c);
    if (seen.has(key)) return;
    seen.add(key);
    const box = states?.[key]?.box;
    pool.push({ i, box: Number.isInteger(box) ? box : 0, r: rnd() });
  });
  return pool.sort((a, b) => a.box - b.box || a.r - b.r).slice(0, Math.max(0, n)).map((x) => x.i);
}

// learn: mit «Gewusst» / «Nochmals» (onRate speichert); sonst nur aufdecken und weiter.
// focusFirst: den Fokus gleich auf «Antwort zeigen» setzen (nach «Neue Fragen», damit er nicht verloren geht).
export function renderSelftest(el, cards, { picks = [], learn = false, onRate = () => {}, onAgain = null, focusFirst = false, onDone = null } = {}) {
  const doc = el.ownerDocument;
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const btn = (label, act, fn) => { const b = mk("button", "", label); b.type = "button"; b.setAttribute("data-act", act); b.addEventListener("click", fn); return b; };
  const queue = picks.filter((i) => cards?.[i]);
  el.replaceChildren();
  if (!queue.length) { el.appendChild(mk("p", "empty", "Zu dieser Lektion gibt es noch keine Karteikarten für einen Selbsttest.")); return false; }
  let at = 0, known = 0;
  const show = () => {
    if (at >= queue.length) {
      const done = mk("p", "selftest-done", learn ? `Selbsttest fertig: ${known} von ${queue.length} gewusst.` : queue.length === 1 ? "Das war die Frage." : `Das waren die ${queue.length} Fragen.`);
      done.setAttribute("role", "status"); done.tabIndex = -1;
      const bar = mk("div", "controls");
      if (onAgain) bar.appendChild(btn("Neue Fragen", "selftest-again", onAgain));
      el.replaceChildren(done, bar); done.focus?.();
      onDone?.(learn ? { hits: known, total: queue.length } : {}); // Ergebnis für die Kachel (nur mit Bewertung als Punkte)
      return;
    }
    const card = cards[queue[at]];
    const doubt = card.doubt === true ? mk("p", "card-doubt meta", DOUBT_TEXT) : null; // Prüfung PR 287, W7
    const head = mk("p", "meta", `Frage ${at + 1} von ${queue.length}`);
    const q = mk("p", "selftest-q hand", textOf(card.front)); q.setAttribute("translate", "no"); q.lang = card.front?.language || "de";
    const a = mk("p", "selftest-a answer", textOf(card.back)); a.setAttribute("translate", "no"); a.lang = card.back?.language || "de"; a.hidden = true; a.tabIndex = -1;
    const bar = mk("div", "controls");
    const next = (ok) => { if (learn) { onRate(queue[at], ok); if (ok) known++; } at++; show(); };
    const reveal = btn("Antwort zeigen", "selftest-show", (ev) => {
      if (ev?.detail > 1) return; // Doppelklick auf «Nächste Frage»: die nächste Antwort bleibt zu (Prüfung 13)
      a.hidden = false; reveal.hidden = true;
      // Der zweite Klick eines Doppelklicks auf «Antwort zeigen» trifft den Knopf an derselben Stelle und zählt nicht (Prüfung 12).
      const once = (fn) => (ev) => { if (ev?.detail > 1) return; fn(); };
      if (learn) bar.append(btn("Gewusst", "selftest-known", once(() => next(true))), btn("Nochmals", "selftest-again-card", once(() => next(false))));
      else bar.append(btn(at + 1 < queue.length ? "Nächste Frage" : "Fertig", "selftest-next", once(() => next(true))));
      a.focus?.();
    });
    bar.appendChild(reveal);
    el.replaceChildren(head, q, ...(doubt ? [doubt] : []), mk("p", "meta", "Überleg dir die Antwort, bevor du sie aufdeckst."), a, bar);
    if (at > 0 || focusFirst) reveal.focus?.();
  };
  show();
  return true;
}
