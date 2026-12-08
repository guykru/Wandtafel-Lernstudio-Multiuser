// Gemischte Wiederholung: alle fälligen Karten quer über die Lektionen in einer Sitzung (Modus «Lernen»).
import { mixedDue } from "./mixed.js";
import { renderReview } from "./cards.js";
import { rate, dueSummary } from "./review.js";
import { markDue } from "./topbar.js";
import { movedCardKey } from "./content-lang.js"; // inzwischen übersetzte Lektion: der Stand hängt am neuen Kartentext (Prüfung 5)

export function showMixed(ctx) {
  const { again, allLessons, cardsOf, h, now, safe, speechRate, state, stopCurrent, store, view, voice, win } = ctx;
  stopCurrent();
  const box = h("div", {});
  const from = h("p", { id: "mixed-from", class: "meta", "aria-live": "polite" });
  // Zurück: zur Wandtafel, oder zu den Karten der offenen Lektion (der Reiter «Karteikarten» zeigt sonst weiter diese Sitzung)
  const leave = () => { state.mixed = false; again(); };
  const back = h("p", { class: "controls" }, h("a", { href: "#karte", text: "Zur Wandtafel" }),
    state.current ? h("button", { type: "button", "data-act": "mixed-leave", text: "Karten der offenen Lektion", onclick: leave }) : null);
  view.replaceChildren(h("div", { class: "frame" }, h("h2", { class: "hand", text: "Gemischte Wiederholung" }),
    h("p", { class: "meta", text: "Fällige Karten aus allen angefangenen Lektionen, bunt gemischt." }), from, box), back);
  // Zahl am Reiter «Karteikarten» zieht nach jeder Bewertung nach, wie in den Karten einer Lektion (neunte Prüfung, E3).
  let countRun = 0;
  const recount = () => { const run = ++countRun; return safe(() => store.listProgress({ fresh: true }), null).then((p) => {
    if (!p || run !== countRun || !ctx.learnMode?.()) return;
    markDue(view.ownerDocument.querySelector('.topbar a[href="#karten"]'), dueSummary(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), p, now()).reduce((n, d) => n + d.due, 0));
  }); };
  const onView = () => state.mixed && (win.location.hash || "") === "#karten" && box.isConnected;
  safe(() => store.listProgress({ fresh: true }), {}).then((progress) => {
    if (!onView()) return;
    const items = mixedDue(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), progress, now());
    const states = new Map(items.map((x) => [x, progress[x.lessonId]?.cards?.[x.key]]));
    renderReview(box, items.map((x) => x.card), { due: items.map((_, i) => i), speak: (line) => voice.speak([line], { rate: speechRate() }), /* im gewählten Sprechtempo */ hush: () => voice.stop(),
      onShow: (i) => { from.replaceChildren(h("span", { text: "Aus der Lektion: " }), h("span", { translate: "no", lang: items[i].card?.front?.language === "en" ? "en" : "de", text: items[i].title })); },
      onDone: () => { from.replaceChildren(); },
      whenKnown: (i) => rate(states.get(items[i]), true, now())?.due, // Termin neben «Gewusst»
      onRate: (i, known) => { const x = items[i]; states.set(x, rate(states.get(x), known, now())); store.rateCard(x.lessonId, movedCardKey(state, x.lessonId, x.key), known).catch(() => {}).then(recount); return states.get(x)?.due; } });
    if (!items.length) from.replaceChildren();
  });
}
