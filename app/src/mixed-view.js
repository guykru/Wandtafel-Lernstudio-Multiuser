// Gemischte Wiederholung: alle fälligen Karten quer über die Lektionen in einer Sitzung (Modus «Lernen»).
import { mixedDue } from "./mixed.js";
import { renderReview } from "./cards.js";
import { rate, dueSummary, ratingLog } from "./review.js";
import { markDue } from "./topbar.js"; import { gradesFor } from "./pico.js";
import { variantsWanted, variantFor, learn4Of } from "./ideen4.js"; import { noteCardError } from "./ideen4-view.js"; // vierte Ideenrunde
import { movedCardKey } from "./content-lang.js"; // inzwischen übersetzte Lektion: der Stand hängt am neuen Kartentext (Prüfung 5)

export function showMixed(ctx) {
  const { again, allLessons, cardsOf, h, now, safe, speechRate, state, stopCurrent, store, view, voice, win } = ctx;
  stopCurrent();
  const box = h("div", {});
  const from = h("p", { id: "mixed-from", class: "meta", "aria-live": "polite" });
  // Zurück: zur Wandtafel, oder zu den Karten der offenen Lektion (der Reiter «Karteikarten» zeigt sonst weiter diese Sitzung)
  const leave = () => { state.mixed = false; again(); };
  const back = h("p", { class: "controls" }, h("a", { href: "#karte", text: "Zur Wandtafel" }), state.mixed instanceof Set ? h("a", { href: "#ziel", text: "Plan und Abdeckung" }) : null,
    state.current ? h("button", { type: "button", "data-act": "mixed-leave", text: "Karten der offenen Lektion", onclick: leave }) : null);
  view.replaceChildren(h("div", { class: "frame" }, h("h2", { class: "hand", text: state.mixed instanceof Set ? "Prüfungsziel: gemischt wiederholen" : "Gemischte Wiederholung" }),
    h("p", { class: "meta", text: state.mixed instanceof Set ? "Fällige Karten aus den Lektionen deines Prüfungsziels, bunt gemischt." : "Fällige Karten aus allen angefangenen Lektionen, bunt gemischt." }), from, box), back);
  // Zahl am Reiter «Karteikarten» zieht nach jeder Bewertung nach, wie in den Karten einer Lektion (neunte Prüfung, E3).
  let countRun = 0;
  const recount = () => { const run = ++countRun; return safe(() => store.listProgress({ fresh: true }), null).then((p) => {
    if (!p || run !== countRun || !ctx.learnMode?.()) return;
    markDue(view.ownerDocument.querySelector('.topbar a[href="#karten"]'), dueSummary(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), p, now()).reduce((n, d) => n + d.due, 0));
  }); };
  const onView = () => state.mixed && (win.location.hash || "") === "#karten" && box.isConnected;
  safe(() => store.listProgress({ fresh: true }), {}).then((progress) => {
    if (!onView()) return;
    const only = state.mixed instanceof Set ? state.mixed : null; // Prüfungsziel: nur die Lektionen des Ziels (goal-view.js)
    const items = goalRound(mixedDue(allLessons().filter((l) => !only || only.has(l.id)).map((l) => ({ ...l, cards: cardsOf(l) })), progress, now()), only);
    const states = new Map(items.map((x) => [x, progress[x.lessonId]?.cards?.[x.key]]));
    const saving = ratingLog();
    const grades = gradesFor(state.settings); // vier Stufen (Vorschlag 5), nie im Modus «Kinder»
    const fronts = variantsWanted(ctx.aid, ctx.clearMode?.())
      ? (i) => variantFor(items[i].card, states.get(items[i]), learn4Of(ctx.extrasOf?.(items[i].lessonId)), now()) : null;
    renderReview(box, items.map((x) => x.card), { grades, due: items.map((_, i) => i), speak: (line) => voice.speak([line], { rate: speechRate() }), hush: () => voice.stop(),
      frontOf: fronts,
      onShow: (i) => { from.replaceChildren(h("span", { text: "Aus der Lektion: " }), h("span", { translate: "no", lang: items[i].card?.front?.language === "en" ? "en" : "de", text: items[i].title })); },
      onDone: () => { from.replaceChildren(); },
      whenKnown: (i) => rate(states.get(items[i]), true, now(), store.capFor?.(items[i].lessonId, now()))?.due, // Termin neben «Gewusst»
      onRate: (i, known, unsaved) => { const x = items[i], was = states.get(x), key = movedCardKey(state, x.lessonId, x.key); states.set(x, rate(was, known, now(), store.capFor?.(x.lessonId, now())));
        // nicht gespeichert: melden, die Karte bleibt fällig (elfte Prüfung, C-2); eine spätere, gespeicherte Bewertung derselben Karte bleibt gültig (N-3)
        // Fehlerheft (Idee 3) erst nach gelungenem Speichern (Prüfung PR 270, D-7)
        const note = (r) => { noteCardError(ctx, x.lessonId, allLessons().find((l) => l.id === x.lessonId), x.card, known); return r; };
        const save = () => Promise.resolve(store.rateCard(x.lessonId, key, known)).then(note);
        saving(x, was, save, { unsaved, restore: (v) => states.set(x, v), reread: () => store.listProgress({ fresh: true }).then((p) => states.set(x, p?.[x.lessonId]?.cards?.[key])) }).then(recount); return states.get(x)?.due; } });
    if (!items.length) from.replaceChildren();
  });
}

// Runde zum Prüfungsziel: reihum je Thema eine Karte, das schwächste Thema zuerst (Rang aus goal.js nextStep),
// höchstens so viele Karten, wie in die Zeit pro Tag passen. So bleibt gemischt und das Schwache kommt zuerst.
export function goalRound(items, only) {
  if (!only?.rank) return items;
  const groups = new Map();
  for (const x of items) { const r = only.rank.get(x.lessonId) ?? Infinity; if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); }
  const piles = [...groups.keys()].sort((a, b) => a - b).map((r) => groups.get(r)), out = [], limit = Number.isFinite(only.limit) && only.limit > 0 ? only.limit : Infinity;
  while (out.length < limit && piles.some((p) => p.length)) for (const p of piles) if (p.length && out.length < limit) out.push(p.shift());
  return out;
}
