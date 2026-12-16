// Ansicht «Karteikarten»: «Zeig mir, wo», durchblättern oder wiederholen, Karten bearbeiten. Bekommt von der App ein Paket (ctx).
import { dueCards, nextDue, rate, cardKey, dueSummary, ratingLog } from "./review.js";
import { renderCards, renderReview } from "./cards.js";
import { renderQuiz } from "./quiz.js";
import { renderCardEditor } from "./card-editor.js";
import { addCard, editCard, removeCard, restoreHidden, hiddenCount, cardText } from "./extras.js";
import { imageUrl } from "./images.js";
import { hardCards, stepFor } from "./hard.js";
import { stepLabel } from "./branch-view.js"; import { mnemonicNode } from "./lernideen-view.js";
import { keepLang, lessonLang } from "./content-lang.js";
import { createTabs } from "./tabs.js";
import { markDue } from "./topbar.js"; import { gradesFor } from "./pico.js";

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
    if (!progress && run === dueRun && !learnMode()) markDue(doc.querySelector('.topbar a[href="#karten"]'), 0); // «Entdecken»: keine Zahl am Reiter (neunte Prüfung, E3)
    if (!progress || !dueAll.isConnected || run !== dueRun) return;
    const due = dueSummary(allLessons().map((l) => ({ ...l, cards: cardsOf(l) })), progress, now());
    const total = due.reduce((n, d) => n + d.due, 0); markDue(doc.querySelector('.topbar a[href="#karten"]'), total); // Zahl am Reiter (Handy) zieht nach jeder Bewertung nach
    if (!total) { dueAll.hidden = true; dueAll.replaceChildren(); return; }
    dueAll.replaceChildren(h("p", { class: "today-head", text: `Heute fällig: ${total} ${total === 1 ? "Karte" : "Karten"}${due.length > 1 ? ` aus ${due.length} Lektionen` : ""} · ca. ${Math.max(1, Math.ceil(total / 2))} Min.` }),
      h("button", { type: "button", class: "primary", "data-act": "due-all-review", text: "Wiederholen", onclick: () => (aid("aidMixed") && due.length > 1 ? reviewAll() : reviewLesson(due.find((d) => d.id === cur?.id)?.id ?? due[0].id)) })); // gemischt nur mit eingeschalteter Lernhilfe
    dueAll.hidden = false;
  }); };
  drawDue();
  if (!cur) { view.replaceChildren(dueAll, h("div", { class: "empty" }, h("p", { text: "Öffne zuerst eine Lektion auf der Wandtafel." }), h("a", { href: "#karte", text: "Zur Wandtafel" }))); return; }
  const lesson = cur.draft?.original ?? cur.lesson, cards = cardsOf(lesson, cur.id); // ohne offenen Entwurf (Antwort an der Tafel): «Zu Schritt …» öffnet die gespeicherte Lektion (Prüfung 13)
  const learning = learnMode() && store.ready && cards.length > 0;
  // Reiter statt Klappen untereinander (Mockup, Guy 7.12.2026): Fällig · Alle Karten · Schwierig · Zeig mir, wo
  const tabs = createTabs(h, [...(learning ? [["cards-due", "Fällig"]] : []), ["cards-all", "Alle Karten"], ...(learning ? [["cards-hard", "Schwierig"]] : []), ["cards-quiz", "Zeig mir, wo"]], { label: "Karteikarten", onPick: () => voice.stop() }); // ein Reiterwechsel bringt «Vorlesen» zum Schweigen, wie Blättern und Umdrehen (neunte Prüfung, D3)
  const box = h("div", {});
  const all = learning ? h("div", {}) : box;
  const quizBox = h("div", { id: "quiz" });
  const hardBox = h("div", { id: "hard-cards" });
  hardBox.addEventListener("aids-off", () => { hardBox.replaceChildren(); showTab("cards-hard", false); }); // Wechsel zu «Entdecken» während einer Wiederholung (app.js)
  const dueP = learning ? tabs.panel("cards-due", box) : null;
  // Fokus auf dem Bereich selbst (Tab nach den Reitern): Leertaste, G und N gelten trotzdem für die Wiederholung (Prüfer 7.12.2026)
  dueP?.addEventListener("keydown", (ev) => { if (ev.target !== dueP) return; const copy = new ev.constructor("keydown", { key: ev.key, ctrlKey: ev.ctrlKey, metaKey: ev.metaKey, altKey: ev.altKey, bubbles: false, cancelable: true }); box.dispatchEvent(copy); if (copy.defaultPrevented) ev.preventDefault(); });
  const panels = [dueP, tabs.panel("cards-all", all), learning ? tabs.panel("cards-hard", hardBox) : null, tabs.panel("cards-quiz", quizBox)].filter(Boolean);
  const showTab = (id, on) => { const b = [...tabs.bar.children].find((x) => x.id === "tab-" + id); if (!b) return; tabs.enable(id, on); b.hidden = !on; tabs.bar.hidden = [...tabs.bar.querySelectorAll('[role="tab"]')].filter((x) => !x.hidden).length < 2; };
  tabs.dot("cards-all", cards.length);
  // Karten bearbeiten: eigene Karten und Änderungen liegen neben der Lektion und überstehen eine neue Fassung.
  const editBox = h("div", {});
  const editor = h("details", { id: "card-edit" }, h("summary", { text: "Karten bearbeiten" }), h("p", { class: "meta", text: "Eigene Karten und Änderungen bleiben erhalten, auch wenn die Lektion neu recherchiert wird." }), editBox);
  const addNew = h("button", { type: "button", class: "card-add", "data-act": "card-add-open", text: "Neue Karte", onclick: () => { editor.open = true; editor.querySelector(".card-new input")?.focus?.(); } });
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
  // Die Überschrift bleibt für Vorleseprogramme «Karteikarten: Titel»; sichtbar steht «Karteikarten» klein darüber
  const head = h("div", { class: "cards-head" }, h("h2", { class: "hand" }, h("span", { class: "kicker", text: "Karteikarten" }), h("span", { class: "sr-only", text: ": " }), h("span", { class: "cards-title", translate: "no", text: lesson.title })), tabs.bar);
  view.replaceChildren(dueAll, h("div", { class: "frame cards-frame" }, head, ...panels, h("div", { class: "cards-foot" }, editor, addNew)));
  for (const el of view.children) if (el !== dueAll) keepLang(el, lessonLang(lesson)); // Karten, schwierige Karten, Editor: Sprache der Lektion (Prüfung 16)
  const hasQuiz = !!renderQuiz(quizBox, lesson, { imageUrl });
  showTab("cards-quiz", hasQuiz); if (!hasQuiz) quizBox.remove(); // ohne Aufgaben kein «Zeig mir, wo»
  const speak = (line) => voice.speak([line], { rate: speechRate() }); // im gewählten Sprechtempo
  if (!learning) { showTab("cards-hard", false); renderCards(box, cards, { speak, hush: () => voice.stop() }); return; }
  // Modus Lernen: zuerst die fälligen Karten, im Reiter «Alle Karten» alle zum Durchblättern
  renderCards(all, cards, { speak, hush: () => voice.stop() });
  showTab("cards-hard", false);
  safe(() => store.listProgress(), {}).then((progress) => {
    if (state.current !== cur || !box.isConnected) return;
    const states = { ...(progress[cur.id]?.cards ?? {}) };
    const saving = ratingLog();
    const two = (n) => String(n).padStart(2, "0");
    const after = () => { const t = nextDue(cards, states, now()); if (!t) return ""; const d = new Date(t); return `Die nächste Karte dieser Lektion ist am ${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} fällig.`; };
    // Schwierige Karten: mehrmals nicht gewusst, mit Sprung zum passenden Schritt
    const showHard = () => {
      const hard = aid("aidHard") ? hardCards(cards, states) : [];
      const focused = hardBox.contains(doc.activeElement); // der Fokus bleibt im Reiter, wenn sich die Liste ändert
      hardBox.replaceChildren(...(hard.length ? [h("p", { class: "meta", text: "Diese Karten hast du mehrmals nicht gewusst. Sie verschwinden hier, sobald sie sitzen." }),
      ...hard.map((x) => { const i = stepFor(x.card, lesson);
        return h("div", { class: "card-row" }, h("p", { translate: "no" }, h("strong", { text: x.card.front.text }), doc.createTextNode(" – " + x.card.back.text)),
          h("div", { class: "controls" }, h("span", { class: "meta", text: `${x.misses}-mal nicht gewusst` }),
            i !== null ? h("button", { type: "button", "data-act": "hard-step", onclick: () => openLesson(cur.id, { play: false, startAt: i }) }, h("span", { text: `Zu Schritt ${stepLabel(lesson, i)}` })) : null)); })] : []));
      tabs.dot("cards-hard", hard.length); showTab("cards-hard", hard.length > 0);
      if (focused && !hardBox.contains(doc.activeElement)) (hardBox.querySelector("button") ?? tabs.bar.querySelector('[aria-selected="true"]'))?.focus?.({ preventScroll: true });
    };
    showHard();
    const grades = gradesFor(state.settings); // vier Stufen (Vorschlag 5), nie im Modus «Kinder»
    renderReview(box, cards, { grades, speak, hush: () => voice.stop(), due: dueCards(cards, states, now()), after,
      extra: (i) => mnemonicNode({ ...ctx, doc }, cur, lesson, cards[i], cardKey(cards[i])), // Merkbild auf Wunsch (Lernideen Paket 2)
      whenKnown: (i) => rate(states[cardKey(cards[i])], true, now(), store.capFor?.(cur.id, now()))?.due, // Termin neben «Gewusst», bevor bewertet ist
      onLeft: (n) => tabs.dot("cards-due", n),
      onDone: () => { if (!learnMode() && state.current === cur && (win.location.hash || "") === "#karten") again(); },
      onRate: (i, known, unsaved) => { const key = cardKey(cards[i]), was = states[key], put = (v) => { if (v === undefined) delete states[key]; else states[key] = v; showHard(); }; states[key] = rate(was, known, now(), store.capFor?.(cur.id, now()));
        // nicht gespeichert: der Stand bleibt der alte, die Karte bleibt fällig (elfte Prüfung, C-2); eine spätere, gespeicherte Bewertung derselben Karte bleibt gültig (N-3)
        saving(key, was, () => store.rateCard(cur.id, key, known), { unsaved, restore: put, reread: () => store.listProgress({ fresh: true }).then((p) => put(p?.[cur.id]?.cards?.[key])) }).then(() => drawDue(true)); showHard(); return states[key]?.due; } }); // Termin für «Gewusst …» (Punkt 7b)
  });
}
