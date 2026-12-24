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
import { orderVariants, frontsFor, memoNode, noteCardError, cardsPort } from "./ideen4-view.js"; // vierte Ideenrunde (16.12.2026)
import { pauseCards, pausedText, PAUSED_MORE, PAUSED_REPORTED } from "./refuted.js"; import { mergeCards } from "./extras.js";
import { variantsWanted, learn4Of, allowOwnVariants, moveLearn4Key, dropLearn4Key } from "./ideen4.js";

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
  // Nach dem Aufdecken die ganze Knopfgruppe zeigen (Prüfung 12, C-2): die feste Leiste unten rechnet scroll-padding-bottom ein;
  // «instant», damit auch bei ruhiger Darstellung nichts gleitet.
  box.addEventListener("click", (ev) => {
    const rate = box.querySelector(".review-rate");
    const shown = () => ev.target?.closest?.('[data-act="review-reveal"], .card') && !rate.querySelector('[data-act="review-known"]')?.hidden;
    if (rate && shown()) rate.scrollIntoView?.({ block: "nearest", behavior: "instant" });
  });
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
      const sides = { front: cardText(String(f)), back: cardText(String(b)) }; // Merkhilfe, Erlaubnis, Fehler-Eintrag ziehen mit (PR 270, D-4)
      await changeExtras(cur.id, (x) => moveLearn4Key(editCard(x, baseCardsOf(lesson), key, f, b), key, to, sides));
      if (to !== key) await store.moveCardState(cur.id, key, to).catch(() => {}); // neue Vorderseite: der Wiederholungsstand kommt mit
      redraw();
    },
    onRemove: (key) => change((x) => dropLearn4Key(removeCard(x, baseCardsOf(lesson), key), key)),
    onRestore: () => change((x) => restoreHidden(x, baseCardsOf(lesson))),
    variants: variantsWanted(aid, ctx.clearMode?.())
      ? { allowed: new Set(learn4Of(extrasOf(cur.id)).varOwn ?? []), onToggle: (key, on) => change((x) => allowOwnVariants(x, key, on)) } : null });
  // Karten einlesen und ausgeben (Idee 7): eingelesene Karten werden eigene Karten; die Grenze für eigene Karten gilt
  editBox.after(cardsPort(ctx, { cards, take: async (list) => {
    let added = 0, full = false;
    await changeExtras(cur.id, (x) => {
      let y = x; added = 0; full = false;
      for (const c of list) {
        try { y = addCard(y, baseCardsOf(lesson), c.front, c.back); added++; } catch (e) { if (e?.code === "too_many_cards") { full = true; break; } }
      }
      return y;
    });
    redraw(); return { added, full };
  } }));
  // Die Überschrift bleibt für Vorleseprogramme «Karteikarten: Titel»; sichtbar steht «Karteikarten» klein darüber
  const head = h("div", { class: "cards-head" }, h("h2", { class: "hand" }, h("span", { class: "kicker", text: "Karteikarten" }), h("span", { class: "sr-only", text: ": " }), h("span", { class: "cards-title", translate: "no", text: lesson.title })), tabs.bar);
  // Pausierte Karten (Prüfung PR 287, W7): sichtbar mit Grund, der Lernstand bleibt
  const { paused, reported } = pauseCards(mergeCards(baseCardsOf(lesson), state.extras?.[cur.id], ctx.languageOf?.(lesson) ?? "de"), lesson);
  const pausedNote = paused.length ? h("p", { class: "note cards-paused", role: "note" }, h("span", { text: pausedText(paused.length, reported) }), " ",
    h("span", { text: reported ? PAUSED_REPORTED : PAUSED_MORE })) : null;
  view.replaceChildren(dueAll, h("div", { class: "frame cards-frame" }, pausedNote, head, ...panels, h("div", { class: "cards-foot" }, editor, addNew)));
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
    // Vierte Ideenrunde: andere Fassungen der Frage (einmal im Hintergrund bestellt), Einprägehilfe bei neuen Karten, Fehlerheft
    const memoRound = { asked: new Set(), skip: new Set(), draft: new Map() };
    const first = { ...states }; // Stand vor der Runde: «neu» bleibt neu, auch nach einer Bewertung
    orderVariants(ctx, cur.id, lesson, cards, states);
    const merk = (i) => {
      const k = cardKey(cards[i]), m = mnemonicNode({ ...ctx, doc }, cur, lesson, cards[i], k);
      const e = memoNode({ ...ctx, doc }, cur.id, cards[i], first[k], memoRound);
      return m && e ? h("div", {}, e, m) : e ?? m; };
    renderReview(box, cards, { grades, speak, hush: () => voice.stop(), due: dueCards(cards, states, now()), after,
      frontOf: frontsFor(ctx, cur.id, cards, states),
      extra: merk, // Einprägehilfe (Idee 2) und Merkbild auf Wunsch (Lernideen Paket 2)
      whenKnown: (i) => rate(states[cardKey(cards[i])], true, now(), store.capFor?.(cur.id, now()))?.due, // Termin neben «Gewusst», bevor bewertet ist
      onLeft: (n) => tabs.dot("cards-due", n),
      onDone: () => { if (!learnMode() && state.current === cur && (win.location.hash || "") === "#karten") again(); },
      onRate: (i, known, unsaved) => { const key = cardKey(cards[i]), was = states[key], put = (v) => { if (v === undefined) delete states[key]; else states[key] = v; showHard(); }; states[key] = rate(was, known, now(), store.capFor?.(cur.id, now()));
        // nicht gespeichert: der Stand bleibt der alte, die Karte bleibt fällig (elfte Prüfung, C-2); eine spätere, gespeicherte Bewertung derselben Karte bleibt gültig (N-3)
        // Fehlerheft (Idee 3) erst nach gelungenem Speichern: sonst wäre der Eintrag weg, die Bewertung aber nicht gespeichert (Prüfung PR 270, D-7)
        const save = () => Promise.resolve(store.rateCard(cur.id, key, known)).then((r) => { noteCardError(ctx, cur.id, lesson, cards[i], known); return r; });
        saving(key, was, save, { unsaved, restore: put, reread: () => store.listProgress({ fresh: true }).then((p) => put(p?.[cur.id]?.cards?.[key])) }).then(() => drawDue(true)); showHard(); return states[key]?.due; } }); // Termin für «Gewusst …» (Punkt 7b)
  });
}
