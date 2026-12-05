// Ansicht «Karteikarten»: «Zeig mir, wo», durchblättern oder wiederholen, Karten bearbeiten. Bekommt von der App ein Paket (ctx).
import { dueCards, nextDue, rate, cardKey, dueSummary } from "./review.js";
import { renderCards, renderReview } from "./cards.js";
import { renderQuiz } from "./quiz.js";
import { renderCardEditor } from "./card-editor.js";
import { addCard, editCard, removeCard, restoreHidden, hiddenCount, cardText } from "./extras.js";
import { imageUrl } from "./images.js";
import { hardCards, stepFor } from "./hard.js";
import { stepLabel } from "./branch-view.js";
import { keepLang, lessonLang } from "./content-lang.js";

export function showCards(ctx) {
  const { baseCardsOf, reviewLesson, allLessons, reviewAll, again, aid, openLesson, cardsOf, changeExtras, extrasOf, h, learnMode, messageOf, now, safe, speechRate, state, stopCurrent, store, view, voice, win } = ctx;
  stopCurrent();
  const doc = view.ownerDocument;
  const cur = state.current;
  // Zuoberst (Modus Lernen): was heute über alle Lektionen fällig ist – der feste Ort für die tägliche Wiederholung.
  const dueAll = h("section", { id: "due-all", class: "note", "aria-label": "Heute fällig" }); dueAll.hidden = true;
  // Nach jeder Bewertung neu gezeichnet (Prüfung 14): sonst stand nach dem Wiederholen noch die alte Zahl da.
  let dueRun = 0; // nur das zuletzt begonnene Neuzeichnen zählt: ein älteres, das später ankommt, zeigte sonst die alte Zahl (Nachprüfung 14)
  const drawDue = (fresh = false) => { const run = ++dueRun; return (learnMode() && store.ready ? safe(() => store.listProgress({ fresh }), {}) : Promise.resolve(null)).then((progress) => {
    if (!progress || !dueAll.isConnected || run !== dueRun) return;
    const due = dueSummary(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), progress, now());
    const total = due.reduce((n, d) => n + d.due, 0);
    if (!total) { dueAll.hidden = true; dueAll.replaceChildren(); return; }
    dueAll.replaceChildren(h("p", { class: "today-head", text: `Heute fällig: ${total} ${total === 1 ? "Karte" : "Karten"}${due.length > 1 ? ` aus ${due.length} Lektionen` : ""} · ca. ${Math.max(1, Math.ceil(total / 2))} Min.` }),
      h("button", { type: "button", class: "primary", "data-act": "due-all-review", text: "Wiederholen", onclick: () => (aid("aidMixed") && due.length > 1 ? reviewAll() : reviewLesson(due.find((d) => d.id === cur?.id)?.id ?? due[0].id)) })); // gemischt nur mit eingeschalteter Lernhilfe
    dueAll.hidden = false;
  }); };
  drawDue();
  if (!cur) { view.replaceChildren(dueAll, h("div", { class: "empty" }, h("p", { text: "Öffne zuerst eine Lektion auf der Wandtafel." }), h("a", { href: "#karte", text: "Zur Wandtafel" }))); return; }
  const lesson = cur.draft?.original ?? cur.lesson, cards = cardsOf(lesson, cur.id); // ohne offenen Entwurf (Antwort an der Tafel): «Zu Schritt …» öffnet die gespeicherte Lektion (Prüfung 13)
  const box = h("div", {});
  const quizBox = h("div", {});
  const quizFrame = h("div", { class: "frame", id: "quiz" }, h("h2", { class: "hand", text: `Zeig mir, wo: ${lesson.title}` }), quizBox);
  // Karten bearbeiten: eigene Karten und Änderungen liegen neben der Lektion und überstehen eine neue Fassung.
  const editBox = h("div", {});
  const editor = h("details", { id: "card-edit" }, h("summary", { text: "Karten bearbeiten" }), h("p", { class: "meta", text: "Eigene Karten und Änderungen bleiben erhalten, auch wenn die Lektion neu recherchiert wird." }), editBox);
  const redraw = () => { if (state.current === cur && (win.location.hash || "") === "#karten") { again(); const d = view.querySelector("#card-edit"); if (d) { d.open = true; d.querySelector("summary")?.focus?.(); } } };
  const change = async (fn) => { await changeExtras(cur.id, fn); redraw(); };
  renderCardEditor(editBox, { cards, hiddenCount: hiddenCount(extrasOf(cur.id), baseCardsOf(lesson)), messageOf,
    onAdd: (f, b) => change((x) => addCard(x, baseCardsOf(lesson), f, b)), onEdit: async (key, f, b) => {
      const to = cardKey({ front: cardText(String(f)) }); // wie gespeichert (Prüfung 14)
      await changeExtras(cur.id, (x) => editCard(x, baseCardsOf(lesson), key, f, b));
      if (to !== key) await store.moveCardState(cur.id, key, to).catch(() => {}); // neue Vorderseite: der Wiederholungsstand kommt mit
      redraw();
    },
    onRemove: (key) => change((x) => removeCard(x, baseCardsOf(lesson), key)), onRestore: () => change((x) => restoreHidden(x, baseCardsOf(lesson))) });
  view.replaceChildren(dueAll, quizFrame, h("div", { class: "frame" }, h("h2", { class: "hand", text: `Karteikarten: ${lesson.title}` }), box, editor), h("p", {}, h("a", { href: "#lektion", text: "Zurück zur Lektion" })));
  for (const el of view.children) if (el !== dueAll) keepLang(el, lessonLang(lesson)); // Karten, schwierige Karten, Editor: Sprache der Lektion (Prüfung 16)
  if (!renderQuiz(quizBox, lesson, { imageUrl })) quizFrame.remove();
  const speak = (line) => voice.speak([line], { rate: speechRate() }); // im gewählten Sprechtempo
  if (!learnMode() || !store.ready || !cards.length) { renderCards(box, cards, { speak, hush: () => voice.stop() }); return; }
  // Modus Lernen: zuerst die fälligen Karten, darunter alle zum Durchblättern
  const all = h("div", {});
  box.after(h("details", { id: "all-cards" }, h("summary", { text: "Alle Karten ansehen" }), all));
  renderCards(all, cards, { speak, hush: () => voice.stop() });
  safe(() => store.listProgress(), {}).then((progress) => {
    if (state.current !== cur || !box.isConnected) return;
    const states = { ...(progress[cur.id]?.cards ?? {}) };
    const two = (n) => String(n).padStart(2, "0");
    const after = () => { const t = nextDue(cards, states, now()); if (!t) return ""; const d = new Date(t); return `Die nächste Karte dieser Lektion ist am ${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} fällig.`; };
    // Schwierige Karten: mehrmals nicht gewusst, mit Sprung zum passenden Schritt
    const showHard = () => {
      const old = box.querySelector("#hard-cards") ?? doc.getElementById("hard-cards"), open = !!old?.open, focused = !!old?.contains(doc.activeElement); old?.remove(); // aufgeklappt und Fokus bleiben erhalten
      const hard = aid("aidHard") ? hardCards(cards, states) : [];
      if (hard.length) editor.before(h("details", { id: "hard-cards" }, h("summary", { text: hard.length === 1 ? "1 schwierige Karte" : `${hard.length} schwierige Karten` }),
      h("p", { class: "meta", text: "Diese Karten hast du mehrmals nicht gewusst. Sie verschwinden hier, sobald sie sitzen." }),
      ...hard.map((x) => { const i = stepFor(x.card, lesson);
        return h("div", { class: "card-row" }, h("p", { translate: "no" }, h("strong", { text: x.card.front.text }), doc.createTextNode(" – " + x.card.back.text)),
          h("div", { class: "controls" }, h("span", { class: "meta", text: `${x.misses}-mal nicht gewusst` }),
            i !== null ? h("button", { type: "button", "data-act": "hard-step", onclick: () => openLesson(cur.id, { play: false, startAt: i }) }, h("span", { text: `Zu Schritt ${stepLabel(lesson, i)}` })) : null)); })));
      const fresh = doc.getElementById("hard-cards");
      if (fresh && open) fresh.open = true;
      if (fresh && focused) fresh.querySelector("summary")?.focus?.({ preventScroll: true });
    };
    showHard();
    renderReview(box, cards, { speak, hush: () => voice.stop(), due: dueCards(cards, states, now()), after,
      onDone: () => { if (!learnMode() && state.current === cur && (win.location.hash || "") === "#karten") again(); },
      onRate: (i, known) => { const key = cardKey(cards[i]); states[key] = rate(states[key], known, now()); store.rateCard(cur.id, key, known).catch(() => {}).then(() => drawDue(true)); showHard(); return states[key]?.due; } }); // Termin für «Gewusst …» (Punkt 7b)
  });
}
