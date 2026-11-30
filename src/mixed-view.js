// Gemischte Wiederholung: alle fälligen Karten quer über die Lektionen in einer Sitzung (Modus «Lernen»).
import { mixedDue } from "./mixed.js";
import { renderReview } from "./cards.js";
import { rate } from "./review.js";
import { rateOf } from "./voice.js";

export function showMixed(ctx) {
  const { again, allLessons, cardsOf, h, now, safe, state, stopCurrent, store, view, voice, win } = ctx;
  stopCurrent();
  const box = h("div", {});
  const from = h("p", { id: "mixed-from", class: "meta", "aria-live": "polite" });
  // Zurück: zur Landkarte, oder zu den Karten der offenen Lektion (der Reiter «Karteikarten» zeigt sonst weiter diese Sitzung)
  const leave = () => { state.mixed = false; again(); };
  const back = h("p", { class: "controls" }, h("a", { href: "#karte", text: "Zur Landkarte" }),
    state.current ? h("button", { type: "button", "data-act": "mixed-leave", text: "Karten der offenen Lektion", onclick: leave }) : null);
  view.replaceChildren(h("div", { class: "frame" }, h("h2", { class: "hand", text: "Gemischte Wiederholung" }),
    h("p", { class: "meta", text: "Fällige Karten aus allen angefangenen Lektionen, bunt gemischt." }), from, box), back);
  const onView = () => state.mixed && (win.location.hash || "") === "#karten" && box.isConnected;
  safe(() => store.listProgress({ fresh: true }), {}).then((progress) => {
    if (!onView()) return;
    const items = mixedDue(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), progress, now());
    const states = new Map(items.map((x) => [x, progress[x.lessonId]?.cards?.[x.key]]));
    renderReview(box, items.map((x) => x.card), { due: items.map((_, i) => i), speak: (line) => voice.speak([line], { rate: rateOf(state.settings) }), /* im gewählten Sprechtempo */
      onShow: (i) => { from.replaceChildren(h("span", { text: "Aus der Lektion: " }), h("span", { translate: "no", text: items[i].title })); },
      onDone: () => { from.replaceChildren(); },
      onRate: (i, known) => { const x = items[i]; states.set(x, rate(states.get(x), known, now())); store.rateCard(x.lessonId, x.key, known).catch(() => {}); } });
    if (!items.length) from.replaceChildren();
  });
}
