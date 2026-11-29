// Gemischte Wiederholung: alle fälligen Karten quer über die Lektionen in einer Sitzung (Modus «Lernen»).
import { mixedDue } from "./mixed.js";
import { renderReview } from "./cards.js";
import { rate } from "./review.js";

export function showMixed(ctx) {
  const { allLessons, cardsOf, h, now, safe, state, stopCurrent, store, view, voice, win } = ctx;
  stopCurrent();
  const box = h("div", {});
  const from = h("p", { id: "mixed-from", class: "meta" });
  const back = h("p", {}, h("a", { href: "#karte", text: "Zur Landkarte" }));
  view.replaceChildren(h("div", { class: "frame" }, h("h2", { class: "hand", text: "Gemischte Wiederholung" }),
    h("p", { class: "meta", text: "Fällige Karten aus allen angefangenen Lektionen, bunt gemischt." }), from, box), back);
  const onView = () => state.mixed && (win.location.hash || "") === "#karten" && box.isConnected;
  safe(() => store.listProgress({ fresh: true }), {}).then((progress) => {
    if (!onView()) return;
    const items = mixedDue(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), progress, now());
    const states = new Map(items.map((x) => [x, progress[x.lessonId]?.cards?.[x.key]]));
    renderReview(box, items.map((x) => x.card), { due: items.map((_, i) => i), speak: (line) => voice.speak([line], {}),
      onShow: (i) => { from.replaceChildren(h("span", { text: "Aus der Lektion: " }), h("span", { translate: "no", text: items[i].title })); },
      onDone: () => { from.replaceChildren(); },
      onRate: (i, known) => { const x = items[i]; states.set(x, rate(states.get(x), known, now())); store.rateCard(x.lessonId, x.key, known).catch(() => {}); } });
    if (!items.length) from.replaceChildren();
  });
}
