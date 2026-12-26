// Ansicht «Kinder» (Kinder-Modus, Guy 8.12.2026): «Pico vergisst – du erinnerst ihn».
// Pico fragt die fälligen Karten der angefangenen Lektionen für Kinder ab; das Kind hilft ihm, sich zu erinnern. Dahinter dieselbe
// Wiederholung nach Abstand wie bei den Karteikarten. Keine Punkte, keine Ranglisten, keine Streaks; Pausen werden nicht bestraft.
// 6–8 Jahre: drei grosse Antworten zur Auswahl, Fragen werden vorgelesen. 9–12: in eigenen Worten erklären, dann selbst vergleichen;
// bei der zweiten und fünften Frage rät Pico falsch, das Kind verbessert ihn aus dem Kopf (nicht mit «Ruhig und vorhersehbar»).
// 12–18 (Konzept 8.12.2026): kein Pico, sondern der «Ehrliche Spiegel»: vor jeder Antwort die eigene Sicherheit schätzen,
// danach je Stufe «so oft gesagt, so oft richtig». Wer sicher war und falsch lag, bekommt das ausdrücklich gesagt (Hyperkorrektur).
// Zehnte Prüfung (8.12.2026): Grenze je Tag statt je Besuch, nur Lektionen für Kinder, Fokus nach jeder Aktion, Vorlesen in der
// richtigen Sprache, «Ruhig und vorhersehbar» durchgehend wörtlich und ohne Ton von selbst.
import { picoRound, choicesFor, picoGuesses, picoWall, memoryOf, cleanAge, roundSize, askedToday, withAsked, mergeAsked, askedId, dayKey, kidsLessons, comesBack, cleanLikes, LIKES } from "./pico.js";
import { shownFilter, shownWhere, likelyGuess, waitingLesson } from "./pico-seen.js";
import { stepCount, seenSteps } from "./step-count.js";
import { picoFigure } from "./pico-figure.js";
import { movedCardKey } from "./content-lang.js";
import { cardKey } from "./review.js";
import { kidsOwn, kidsProgress } from "./kids-lock.js";
import { weekBox } from "./ideen4-view.js";
import { weekView } from "./ideen4.js";
import { moreBox, mayMake as mayMakeNew } from "./pico-more.js";
import { drawHome, topicPic, newPic, noDoubleTap } from "./kids-home.js";
import { createPlay, answerRow, backButton } from "./kids-play-view.js";
import { quizFor, playCards, orderFor, seenAll, playSig } from "./kids-play.js";
import { ensurePlay } from "./kids-make.js";
import { chalkDefs } from "./kids-art.js";
import { cleanExtras } from "./extras.js";

const textOf = (s) => String((s && typeof s === "object" ? s.text : s) ?? "");
const langOf = (s) => (s && typeof s === "object" && s.language === "en" ? "en" : "de");
const SURE = ["Geraten", "Eher sicher", "Sicher"];
// Was jede Stufe heisst, als prüfbarer Satz (24.12.2026): «sicher» allein ist ein Gefühl und schwer einzuschätzen.
const SURE_MEANS = ["Ich weiss es nicht. Ich rate.", "Ich habe eine Antwort, würde aber gern nachsehen.", "Ich kann es ohne Nachsehen aufschreiben."];
// Wörtliche Sprache (Einstellung «Ruhig und vorhersehbar»): keine Spielgeschichte vom Vergessen, fester, angesagter Ablauf.
// Bildhafte Sprache wird im Mittel schlechter verstanden, wenn die Sprachfähigkeit geringer ist (Kalandadze et al. 2018, Autism 22(2)).
const LITERAL = { hello: "Du wiederholst jetzt, was du gelernt hast. ", forgot: "Diese Frage hattest du schon einmal: ", fresh: "Diese Frage ist neu: ", nope: "Diese Antwort ist nicht richtig. Wähle eine andere Antwort.", thanks: "Richtig.", later: "Du übst diese Frage an einem anderen Tag noch einmal.", done: "Alle Fragen für heute sind fertig. Die nächsten Fragen kommen an einem anderen Tag.", none: "Heute gibt es keine Fragen.", empty: "Du hast noch keine Lektion angefangen. Wähle unten eine Lektion.", nolesson: "Es gibt noch keine Lektion für diesen Modus." };
// Noch nicht gesehene Schritte (24.12.2026): zuerst weiter ansehen, dann fragen
const UNSEEN = {
  literal: "Du hast diese Lektion noch nicht ganz gesehen. Sieh dir die nächsten Schritte an. Danach kommen Fragen dazu.",
  kid: "Du hast mir noch nicht alles gezeigt. Schau mit mir weiter, dann frage ich dich danach.",
  teen: "Du hast diese Lektion noch nicht ganz gesehen. Schau weiter, danach fragt dich der Spiegel ab.",
};
const CAUGHT = "Gut aufgepasst, das war falsch. Weisst du, wie es richtig heisst?";
const MEMORY_LITERAL = { new: "neu", shaky: "noch unsicher", strong: "sicher" };
const MEMORY = { new: "neu für Pico", shaky: "wackelt ein bisschen", strong: "stark" };
// Ton je Altersgruppe: Jugendliche (Ehrlicher Spiegel) ohne Figur, ohne Ausrufe und ohne Verkleinerungen.
const SAY = {
  kid: { hello: "Hallo! Ich habe über Nacht etwas vergessen. Hilfst du mir?", forgot: "Das hatten wir schon einmal … ", fresh: "Das kenne ich noch nicht. Weisst du es? ", nope: "Hmm, ich glaube, das war es nicht. Versuch es nochmal!", thanks: "Aha! Danke, jetzt weiss ich es wieder!", later: "Danke! Morgen üben wir das nochmal zusammen.", fixed: "Danke, dass du mich verbessert hast!", fooled: "Oh, da lagen wir beide falsch. Jetzt wissen wir es.", done: "Danke! Für heute sind wir fertig. Morgen frage ich dich wieder.", none: "Heute muss ich nichts wiederholen. Zeig mir doch etwas Neues!", empty: "Ich kenne noch nichts. Zeig mir eine Lektion, dann frage ich dich danach.", nolesson: "Für mich gibt es noch keine Lektion." },
  teen: { done: "Das war's für heute. Was noch offen ist, kommt an einem anderen Tag wieder.", none: "Heute ist nichts fällig. Fang eine neue Lektion an, wenn du magst.", empty: "Noch keine Lektion angefangen. Wähl unten eine aus; danach fragt dich der Spiegel ab.", nolesson: "Es gibt noch keine Lektion für diesen Modus." },
};

export async function showPico(ctx) {
  const { allLessons, cardsOf, h, now, openLesson, safe, speechRate, state, stopCurrent, store, view, voice, win } = ctx;
  if (view.querySelector(".lock-page")) return; // die PIN-Abfrage wurde geöffnet, während diese Ansicht lud
  stopCurrent();
  const doc = view.ownerDocument;
  const age = cleanAge(state.settings.kidsAge), small = age === "6-8", mirror = age === "12-18", literal = state.settings.kidsLiteral === true, short = state.settings.kidsShort === true;
  const plain = mirror || literal; // ohne Spielgeschichte
  const unseen = UNSEEN[literal ? "literal" : mirror ? "teen" : "kid"];
  const say = literal ? LITERAL : SAY[mirror ? "teen" : "kid"];
  // Von selbst vorlesen: mit «Lesehilfe» immer, sonst bei 6–8 Jahren. «Ruhig und vorhersehbar» gewinnt: nie Ton ohne Knopfdruck.
  const readAll = !literal && (state.settings.kidsRead === true || small);
  const canSpeak = voice.mode?.() !== "off"; // Stimme «aus»: keine Knöpfe, die nichts tun
  const readLessons = () => kidsLessons(allLessons(), state.settings).map((l) => ({ ...l, cards: cardsOf(l) }));
  let lessons = readLessons(); // neu gelesen, wenn Start oder Wand gezeichnet werden: eine eben entstandene Lektion gehört dazu
  // Eigener Lernstand «Kind» (Standard, 9.12.2026): Pico liest und schreibt kidsCards, nie die Karteikarten der Erwachsenen (kids-lock.js).
  const lock = ctx.lock ?? null, ownStand = kidsOwn(state.settings), pages = lock?.pages();
  await lock?.adopt(); // einmalig: bisherige Kartenstände der Lektionen für Kinder übernehmen
  const progress = kidsProgress(await safe(() => store.listProgress({ fresh: true }), {}) ?? {}, state.settings);
  const gone = () => ((win.location.hash || "") !== "#kinder" && !!win.location.hash) || lock?.pages() !== pages; // inzwischen weg, oder die PIN-Abfrage steht inzwischen da
  if (gone()) return;
  // Tageszähler frisch aus der Datenbank: ein zweites Gerät oder Fenster hat heute vielleicht schon gefragt (zehnte Prüfung, Nachbefund 3)
  const freshDay = async () => { const f = await safe(() => store.readSettings(), null); if (typeof f?.kidsDay === "string") state.settings.kidsDay = mergeAsked(f.kidsDay, state.settings.kidsDay, now()); };
  await freshDay();
  if (gone()) return;
  const size = roundSize(age, short), before = askedToday(state.settings, now());
  const shownCard = shownFilter(lessons, progress);
  const round = picoRound(lessons, progress, now(), age, undefined, { asked: before, short, shown: shownCard });
  const states = new Map(round.map((x) => [x, progress[x.lessonId]?.cards?.[x.key]]));

  // Vorlesen, was gerade sichtbar ist: Texte der App in der Sprache der Oberfläche, Inhalte der Lektion (translate="no") in ihrer eigenen.
  const uiLang = () => (state.settings.uiLanguage === "en" ? "en" : "de");
  const linesOf = (...nodes) => {
    const out = [];
    const walk = (n) => {
      if (!n) return;
      if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t) out.push({ text: t, language: uiLang() }); return; }
      if (n.nodeType !== 1 || n.hidden || n.getAttribute("aria-hidden") === "true" || n.tagName === "BUTTON" || n.tagName === "TEXTAREA") return;
      if (n.getAttribute("translate") === "no") { const t = n.textContent.trim(); if (t) out.push({ text: t, language: n.getAttribute("lang") === "en" ? "en" : "de" }); return; }
      n.childNodes.forEach(walk);
    };
    nodes.forEach(walk);
    return out;
  };
  const speak = (lines) => { if (!canSpeak || !lines.length) return; voice.stop?.(); voice.speak(lines, { rate: speechRate() }); };
  // Von selbst erst nach dem Übersetzer (er arbeitet nach der Änderung der Seite): so wird gesprochen, was dasteht.
  const auto = (...nodes) => { if (readAll && canSpeak) Promise.resolve().then(() => speak(linesOf(...nodes))); };
  const own = (side, cls = "") => h("span", { class: cls, translate: "no", lang: langOf(side), text: textOf(side) }); // Inhalt der Lektion: nie übersetzen
  const named = (l, text) => h("span", { translate: "no", lang: langOf(l), text }); // Titel einer Lektion oder eines Schritts
  const figureBox = h("div", { class: "pico-figure-box" });
  const bubble = h("p", { id: "pico-say", class: "pico-bubble", "aria-live": "polite" });
  const answer = h("div", { id: "pico-answer", class: "pico-answer" });
  const visible = () => [bubble, ...answer.querySelectorAll(".pico-solution, .mirror-note, .mirror-sum, .pico-done, .pico-when")];
  const sayBtn = h("button", { type: "button", class: "pico-read", "data-act": "pico-read", text: "Vorlesen", onclick: () => speak(linesOf(...visible())) });
  sayBtn.hidden = !canSpeak;
  const setPico = (mood, ...parts) => {
    if (!mirror) figureBox.replaceChildren(picoFigure(doc, mood));
    bubble.replaceChildren(...parts.map((p) => (typeof p === "string" ? h("span", { text: p }) : p)));
  };
  const memory = h("p", { id: "pico-memory", class: "pico-memory" });
  const dots = h("div", { class: "pico-dots", "aria-hidden": "true" }, ...round.map(() => h("i")));
  const count = h("p", { class: "meta pico-count", role: "status" });
  const saveNote = h("p", { id: "pico-save", class: "meta pico-save", role: "status", hidden: true, text: "Das konnte nicht gespeichert werden. Die Frage kommt später nochmals." });
  const stage = h("div", { class: "pico-stage" }, figureBox, h("div", { class: "pico-talk" }, bubble, sayBtn));
  const name = mirror ? "Ehrlicher Spiegel" : "Pico";
  const card = h("section", { class: "frame pico", "data-age": age, "aria-label": name }, h("div", { class: "head" }, backButton({ h }, () => home(true)),
    h("h2", { class: "hand", tabindex: "-1", text: name }), count), dots, stage, memory, answer, saveNote);
  if (mirror) { figureBox.hidden = true; card.classList.add("mirror"); }
  else if (literal) card.insertBefore(h("p", { id: "pico-literal", class: "meta pico-literal", text: "Pico ist eine Spielfigur. Pico stellt dir Fragen zu deinen Lektionen. Eine Frage kommt nach einigen Tagen wieder, damit du sie dir besser merkst." }), stage);
  // «Ruhig und vorhersehbar»: der Ablauf zum Abhaken statt der Punkte (sichtbarer Ablauf; Hume et al. 2021). done: so viele Fragen sind beantwortet.
  const plan = literal && round.length ? h("ol", { id: "pico-plan", class: "pico-plan", "aria-label": "Ablauf" }) : null;
  if (plan) { card.insertBefore(plan, stage); dots.remove(); }
  const drawPlan = (done, at = done) => plan?.replaceChildren(...[...round, null].map((x, i) => {
    const ok = i < done, here = !ok && i === at && !!x;
    const text = !x ? "Fragen für heute fertig" : `Frage ${i + 1}${ok ? " (fertig)" : here ? " (jetzt)" : ""}`;
    return h("li", { class: ok ? "done" : here ? "now" : "", ...(here ? { "aria-current": "step" } : {}) },
      h("span", { class: "pico-tick", "aria-hidden": "true", text: ok ? "✔" : "" }), h("span", { text }));
  }));
  // Der genaue Tag statt «an einem anderen Tag»; erst wenn die Antwort gespeichert ist, denn vorher steht der Termin nicht fest.
  const when = literal ? h("p", { id: "pico-when", class: "pico-when", role: "status" }) : null; // leer und sichtbar eingefügt: so wird der Text angesagt
  const sayWhen = (due) => {
    const day = comesBack(due, now()).toLocaleDateString(uiLang() === "en" ? "en-GB" : "de-CH", { weekday: "long", day: "numeric", month: "long" });
    when.replaceChildren(h("span", { text: "Diese Frage kommt frühestens am " }),
      h("span", { translate: "no", lang: uiLang(), text: day }), h("span", { text: ", wieder." }));
  };
  card.classList.toggle("read-help", state.settings.kidsRead === true);
  const felt = []; // je Frage der Runde: [Sicherheit 0–2, gekonnt]
  const wallBox = h("section", { class: "frame pico-wall", "aria-label": plain ? "Deine Themen" : "Picos Wand" });
  wallBox.classList.toggle("read-help", state.settings.kidsRead === true);
  // Start (25.12.2026): zuerst die Startseite, dann eine Aktivität. Immer nur eine der drei Flächen; die Wand steht unter Start und Schluss.
  const homeBox = h("section", { id: "kids-home", class: "frame pico-home", "aria-label": "Start" });
  const playBox = h("section", { class: "frame pico-play", "data-age": age });
  for (const b of [homeBox, playBox]) b.classList.toggle("read-help", state.settings.kidsRead === true);
  const scene = (box, wall) => {
    for (const b of [homeBox, card, playBox]) b.hidden = b !== box;
    wallBox.hidden = !wall;
  };
  const page = h("div", { class: literal ? "pico-page still" : "pico-page" }, chalkDefs(doc), homeBox, card, playBox, wallBox);
  noDoubleTap(page);
  view.replaceChildren(page);

  const missedAt = new Map(), sureAt = new Map(); // je Frage: falsch gewählte Antworten (6–8), Schätzung (Spiegel). «Zurück» löscht sie nicht.
  const choicesAt = new Map(); // je Frage dieselbe Auswahl, auch nach «Zurück»: Sonst verschwände die gesperrte falsche Antwort (B-6, 26.12.2026)
  const saves = [], answered = new Set(); // answered: Fragen dieser Runde, die schon beantwortet sind (für «Zurück» und wieder hinein)
  const failed = () => { saveNote.hidden = false; };
  // Heute gefragt: zählt zur Grenze des Tages und kommt heute nicht nochmals (Tageszähler in den Einstellungen, pico.js)
  let dayChain = Promise.resolve(); // nacheinander: erst den gespeicherten Stand lesen und vereinigen, dann schreiben
  const markAsked = (x) => {
    state.settings.kidsDay = withAsked(state.settings, now(), x);
    saves.push(dayChain = dayChain.then(async () => { await freshDay(); await store.patchSettings({ kidsDay: state.settings.kidsDay }); }).catch(failed));
  };
  // Gemeinsamer Lernstand: ein Prüfungsziel zieht Termine beim Lesen vor (goal.js cappedCards); gesagt wird der Tag, der wirklich gilt.
  const dueOf = async (x, next) => {
    if (ownStand) return next.due;
    const all = await safe(() => store.listProgress({ fresh: true }), {});
    return all?.[x.lessonId]?.cards?.[movedCardKey(state, x.lessonId, x.key)]?.due ?? next.due;
  };
  let shown = null; // die Frage, die gerade dasteht: ein spät gespeicherter Termin gehört nie zur nächsten
  const rateItem = (x, known) => {
    drawPlan(round.indexOf(x) + 1, -1);
    if (literal) memory.replaceChildren(); // der Stand von vor der Antwort stimmt nicht mehr
    states.set(x, { ...(states.get(x) ?? {}), rated: true });
    answered.add(x); markAsked(x);
    saves.push(Promise.resolve().then(() => store.rateCard(x.lessonId, movedCardKey(state, x.lessonId, x.key), known, ownStand ? { kid: true } : undefined)).then((next) => {
      if (!next) { failed(); return; }
      if (when) dueOf(x, next).then((due) => { if (shown === x) sayWhen(due); });
      progress[x.lessonId] = { ...(progress[x.lessonId] ?? {}), cards: { ...(progress[x.lessonId]?.cards ?? {}), [x.key]: next } }; // Wand und «Für Eltern» zeigen den neuen Stand
    }).catch(failed));
  };
  const lineOf = (side) => ({ text: textOf(side), language: langOf(side) });
  const big = (label, act, fn, cls = "pico-btn") => h("button", { type: "button", class: cls, "data-act": act, text: label, onclick: fn });
  const next = (k) => { const b = big(k + 1 < round.length ? "Nächste Frage" : "Fertig", "pico-next", () => ask(k + 1, true), "pico-btn primary"); answer.append(...[when, h("p", { class: "pico-row" }, b)].filter(Boolean)); b.focus(); };

  // Gemeinsames Werkzeug für Startseite, Quiz, Karten und «Selber legen» (kids-home.js, kids-play-view.js)
  const figure = (mood) => picoFigure(doc, mood);
  const tools = { h, doc, own, named, big, speak, auto, linesOf, canSpeak, literal, mirror, plain, small, figure, line: lineOf };

  // focus: nach einer Aktion geht der Fokus zur ersten Antwortmöglichkeit der neuen Frage (beim Öffnen der Ansicht bleibt er, wo er ist)
  function ask(k, focus = false) {
    when?.replaceChildren();
    dots.hidden = false; if (plan) plan.hidden = false;
    if (k >= round.length) { shown = null; drawPlan(k + 1); finish(true, true); return; }
    const x = round[k], q = x.card.front, right = x.card.back;
    shown = x; drawPlan(k);
    [...dots.children].forEach((d, i) => { d.className = i < k ? "done" : i === k ? "now" : ""; });
    count.textContent = short ? `Frage ${k + 1} von ${round.length} · noch ${round.length - k - 1}` : `Frage ${k + 1} von ${round.length}`;
    const mem = memoryOf(states.get(x), now());
    if (mirror) { mirrorAsk(k, x, q, right, focus); return; }
    memory.replaceChildren(h("span", { text: literal ? "Wie gut du es weisst: " : "Picos Erinnerung: " }), h("strong", { "data-memory": mem, text: (literal ? MEMORY_LITERAL : MEMORY)[mem] }));
    const question = () => h("p", { class: "pico-question" }, own(q));
    answer.replaceChildren();
    const choices = choicesAt.get(x) ?? choicesFor(x, lessons), lesson = lessons.find((l) => l.id === x.lessonId);
    choicesAt.set(x, choices);
    if (small && choices.length > 1) {
      // 6–8: grosse Antworten, jede mit eigenem Vorlesen
      setPico("ask", k === 0 && mem !== "new" ? say.hello + " " : mem === "new" ? say.fresh : say.forgot, question());
      const missed = missedAt.get(x) ?? new Set(), block = (b) => { b.setAttribute("aria-disabled", "true"); b.classList.add("nope"); };
      missedAt.set(x, missed);
      const list = h("div", { class: "pico-choices", role: "group", "aria-label": "Antworten" });
      for (const c of choices) {
        const { row, btn: pick } = answerRow(tools, list.childNodes.length, own(c.side), { act: "pico-choice", right: c.right, lines: [lineOf(c.side)],
          run: () => {
          if (pick.getAttribute("aria-disabled") === "true" || list.dataset.done) return;
          // falsch: gesperrt mit aria-disabled, der Fokus bleibt auf dem Knopf (mit «disabled» fiele er an den Seitenanfang)
          if (!c.right) { missed.add(textOf(c.side)); block(pick); setPico("oops", say.nope, question()); auto(bubble.firstChild); return; }
          list.dataset.done = "1"; pick.classList.add("yes"); for (const b of list.querySelectorAll("button.pico-choice")) b.setAttribute("aria-disabled", "true");
          rateItem(x, !missed.size); setPico("happy", say.thanks, " ", own(right, "pico-right")); auto(bubble); next(k);
        } });
        if (missed.has(textOf(c.side))) block(pick);
        list.appendChild(row);
      }
      answer.appendChild(list);
      if (focus) list.querySelector('button.pico-choice:not([aria-disabled="true"])')?.focus();
      auto(bubble);
      return;
    }
    const solution = (label) => h("p", { class: "pico-solution" }, h("span", { text: label }), own(right));
    const done = (known) => {
      rateItem(x, known);
      for (const s of [".pico-q2", ".pico-row"]) answer.querySelector(s)?.remove();
      setPico(known ? "happy" : "ask", known ? say.thanks : say.later); auto(bubble); next(k);
    };
    // Die Antwort der Lektion und die Frage, ob es stimmte
    const compare = (label, ask2) => {
      answer.replaceChildren(solution(label), h("p", { class: "pico-q2", text: ask2 }),
        h("p", { class: "pico-row" }, big("Ja, genau so", "pico-yes", () => done(true), "pico-btn primary"),
          big("Noch nicht ganz", "pico-notyet", () => done(false))));
      answer.querySelector('[data-act="pico-yes"]')?.focus();
    };
    const guess = picoGuesses(k, age, literal) ? likelyGuess(x, lesson, (card) => shownCard({ lessonId: x.lessonId, key: cardKey(card), card })) : null;
    if (guess) {
      // Pico rät selbst – falsch. Wer zustimmt, hat es nicht gewusst. Wer widerspricht, sucht die richtige Antwort aus dem Kopf und
      // vergleicht dann: erst dieses eigene Erinnern wird bewertet (24.12.2026; vorher blieb die Frage ohne Bewertung).
      setPico("ask", question(), "Ich glaube, die Antwort ist: ", own(guess, "pico-guess"), ". Stimmt das?");
      const agree = () => { rateItem(x, false); answer.replaceChildren(solution("Richtig ist: ")); setPico("oops", say.fooled); auto(...visible()); next(k); };
      const disagree = () => {
        setPico("oops", CAUGHT, question());
        const mine = "Deine Antwort für Pico (freiwillig)";
        const field = h("textarea", { id: "pico-explain", rows: "2", spellcheck: "false", autocomplete: "off", "aria-label": mine, placeholder: mine });
        const reveal = () => {
          compare("Richtig ist: ", "Hattest du es richtig?"); setPico("happy", say.fixed);
          auto(...visible(), answer.querySelector(".pico-q2"));
        };
        const show = big("Antwort zeigen", "pico-explain", reveal, "pico-btn primary");
        answer.replaceChildren(field, h("p", { class: "pico-row" }, show));
        show.focus();
        auto(bubble);
      };
      answer.appendChild(h("p", { class: "pico-row" }, big("Stimmt", "pico-agree", agree), big("Stimmt nicht", "pico-disagree", disagree)));
      if (focus) answer.querySelector('[data-act="pico-agree"]')?.focus();
      auto(bubble);
      return;
    }
    // In eigenen Worten erklären (freiwillig, wird weder gespeichert noch gesendet), dann mit der Lektion vergleichen und selbst sagen, ob es stimmt.
    setPico("ask", k === 0 && mem !== "new" ? say.hello + " " : mem === "new" ? say.fresh : say.forgot, question());
    const hint = literal ? "Deine Antwort in deinen Worten (freiwillig)" : "Erklär es Pico in deinen Worten (freiwillig)";
    const field = h("textarea", { id: "pico-explain", rows: "3", spellcheck: "false", autocomplete: "off", "aria-label": literal ? hint : "Deine Erklärung für Pico (freiwillig)", placeholder: hint });
    const show = big(small || literal ? "Antwort zeigen" : "Pico erklären", "pico-explain", () => {
      compare("So steht es in der Lektion: ", literal ? "War deine Antwort richtig?" : "Hat Pico es jetzt richtig gelernt?");
      auto(...answer.querySelectorAll(".pico-solution, .pico-q2"));
    }, "pico-btn primary");
    const from = small || mem !== "new" ? null : shownWhere(lesson, x.card, progress[x.lessonId]?.seen); // neu: woher das Kind es kennt
    if (from) answer.appendChild(h("p", { id: "pico-where", class: "meta" }, h("span", { text: `Das kam in Schritt ${from.no}:` }), " ", named(lesson, from.title)));
    if (!small) answer.appendChild(field);
    answer.appendChild(h("p", { class: "pico-row" }, show));
    if (focus) show.focus(); // nicht ins Textfeld: auf dem Handy ginge sonst die Tastatur auf, und Tippen ist freiwillig
    auto(bubble);
  }

  // Ehrlicher Spiegel: zuerst schätzen, dann antworten, dann selbst prüfen.
  function mirrorAsk(k, x, q, right, focus) {
    memory.replaceChildren();
    setPico("ask", h("span", { class: "pico-question" }, own(q)));
    answer.replaceChildren(h("p", { class: "pico-q2", text: "Wie sicher bist du, bevor du antwortest?" }),
      h("div", { class: "pico-row mirror-levels", role: "group", "aria-label": "Wie sicher bist du?" }, ...SURE.map((label, level) => {
        const b = big("", "mirror-sure", () => reveal(level)); b.append(h("span", { text: label }), " ", h("small", { text: SURE_MEANS[level] })); return b;
      })));
    if (focus) answer.querySelector('[data-act="mirror-sure"]')?.focus();
    auto(bubble);
    const reveal = (level) => {
      sureAt.set(x, level);
      const field = h("textarea", { id: "pico-explain", rows: "3", spellcheck: "false", autocomplete: "off", "aria-label": "Deine Antwort (freiwillig)", placeholder: "Deine Antwort (freiwillig)" });
      const show = big("Antwort zeigen", "pico-explain", () => {
        answer.replaceChildren(h("p", { class: "pico-solution" }, h("span", { text: "Richtige Antwort: " }), own(right)), h("p", { class: "pico-q2", text: "Hattest du es richtig?" }),
          h("p", { class: "pico-row" }, big("Ja", "pico-yes", () => judge(level, true), "pico-btn primary"), big("Nein", "pico-notyet", () => judge(level, false))));
        answer.querySelector('[data-act="pico-yes"]')?.focus();
        auto(...answer.querySelectorAll(".pico-solution, .pico-q2"));
      }, "pico-btn primary");
      answer.replaceChildren(h("p", { class: "meta" }, h("span", { text: "Deine Schätzung: " }), h("strong", { text: SURE[level] })), field, h("p", { class: "pico-row" }, show));
      show.focus(); // nicht ins Textfeld: die Antwort geht ohne Tippen
    };
    const judge = (level, ok) => {
      felt.push([level, ok]); rateItem(x, ok);
      answer.querySelector(".pico-q2")?.remove(); answer.querySelector(".pico-row")?.remove();
      const note = ok ? (level === 0 ? "Richtig, obwohl du geraten hast: Du hast mehr gewusst, als du geschätzt hast." : "Richtig.") : level === 2 ? "Sicher, aber falsch: Solche Fehler lassen sich nach der Korrektur oft besonders gut merken. Lies die Antwort nochmals in Ruhe." : "Noch nicht. Die Frage kommt an einem anderen Tag wieder.";
      const exact = level === 2 ? "Du warst sicher, aber die Antwort war falsch. Lies die richtige Antwort noch einmal." : "Noch nicht richtig.";
      const line = h("p", { class: "mirror-note", role: "status", text: literal && !ok ? exact : note }); // wörtlich: der Tag steht darunter
      answer.appendChild(line);
      auto(line);
      next(k);
    };
    if (sureAt.has(x)) reveal(sureAt.get(x)); // nach «Zurück»: die Schätzung steht schon fest
  }

  // Auswertung des Spiegels je Stufe: «so oft gesagt, so oft richtig». Ein Urteil gibt es erst ab 3 Fragen und nur aus den Stufen
  // «Sicher» und «Geraten» mit je mindestens 2 Fragen; sonst stehen nur die Zahlen da.
  function mirrorSum() {
    const per = SURE.map((label, level) => { const mine = felt.filter(([l]) => l === level); return { label, n: mine.length, right: mine.filter(([, ok]) => ok).length }; });
    const box = h("div", { class: "mirror-sum" }, h("p", { text: "So hast du geschätzt, und so war es:" }),
      h("ul", {}, ...per.filter((p) => p.n).map((p) => h("li", { "data-level": p.label, text: `${p.label}: ${p.right} von ${p.n} richtig` }))));
    const [guessed, , sure] = per;
    if (felt.length >= 3) {
      if (sure.n >= 2 && sure.n - sure.right >= 2) box.appendChild(h("p", { class: "mirror-verdict", text: "Wo du «Sicher» gesagt hast, lagst du mehrmals falsch: Dort schätzt du dich eher zu hoch ein." }));
      if (guessed.n >= 2 && guessed.right * 2 > guessed.n) box.appendChild(h("p", { class: "mirror-verdict", text: "Wo du «Geraten» gesagt hast, lagst du meist richtig: Du hast mehr gewusst, als du geschätzt hast." }));
      // «passt» nur mit Grundlage: bei «Sicher» höchstens ein Fehler und mindestens 80 % richtig (bei 2 Fragen: beide); sonst stehen nur die Zahlen da
      const sureOk = !sure.n || (sure.n - sure.right <= 1 && sure.right >= sure.n * 0.8);
      if (!box.querySelector(".mirror-verdict") && (sure.n >= 2 || guessed.n >= 2) && sureOk) box.appendChild(h("p", { class: "mirror-verdict", text: "Deine Schätzung passt." }));
    }
    return box;
  }

  // played: heute wurde gefragt (jetzt oder bei einem früheren Besuch). focus: nur nach einer Aktion.
  let more = null; // die Auswahl «Weiterlernen» (pico-more.js), sobald die Fragen des Tages fertig sind
  const readBtn = (lines) => h("button", {
    type: "button", class: "pico-read small", "aria-label": "Vorschlag vorlesen", text: "Vorlesen", onclick: () => speak(lines),
  });
  function finish(played, focus = false) {
    count.textContent = ""; memory.replaceChildren(); dots.replaceChildren();
    const wall = picoWall(lessons, progress, now());
    setPico("happy", played ? say.done : !wall.length ? say.nolesson : wall.some((w) => w.started) ? say.none : say.empty);
    answer.replaceChildren(played ? h("p", { class: "pico-done", role: "status" }, h("span", { class: "pico-check", "aria-hidden": "true", text: "✔ " }), h("span", { text: literal ? "Für heute bist du fertig." : "Heute geschafft. Pause ist erlaubt." })) : "");
    if (played && mirror && felt.length) answer.appendChild(mirrorSum());
    // Noch nichts gefragt, weil die Schritte dazu fehlen: zuerst weiter ansehen (24.12.2026); die übrigen Vorschläge stehen darunter
    const wait = played ? null : waitingLesson(lessons, progress, now(), shownCard);
    if (wait) {
      setPico("ask", unseen);
      const steps = `Gesehen: ${seenSteps(wait, progress[wait.id]?.seen)} von ${stepCount(wait)} Schritten ·`;
      answer.append(h("p", { id: "pico-unseen", class: "meta" }, h("span", { text: steps }), " ", named(wait, wait.title)),
        h("p", { class: "pico-row" }, big("Lektion weiter ansehen", "pico-watch", () => openLesson(wait.id, { play: true }), "pico-btn primary")));
    }
    more = moreBox(ctx, {
      ...(wait ? { skip: wait.id, hello: unseen } : {}),
      lessons: () => allLessons(), progress, plain, literal, locked: () => !!lock?.locked(), answers: tools, say: (...parts) => setPico("happy", ...parts),
      read: readAll && canSpeak ? (lines) => readBtn(lines.map((l) => ({ language: uiLang(), ...l }))) : null,
    });
    if (more) {
      const done = answer.querySelector(".pico-done span:last-child");
      if (done) done.textContent = `${literal ? "Die Fragen für heute sind fertig" : "Heute geschafft"}. Du darfst aufhören oder weiterlernen.`;
      answer.append(more);
    }
    if (wall.some((w) => w.started)) answer.append(h("p", { class: "pico-row" }, big("Etwas anderes machen", "kids-home", () => home(true))));
    scene(card, true);
    if (played && focus) { const done = answer.querySelector(".pico-done"); done.tabIndex = -1; done.focus?.(); auto(...visible()); }
    drawWall();
    // Der Stand nach dem Speichern: Wand und «Für Eltern» zeigen, was jetzt gilt (ohne den Fokus zu verschieben, wenn er nicht dort liegt)
    refreshWall();
  }
  const refreshWall = () => Promise.allSettled(saves).then(() => { if (view.contains(wallBox) && !wallBox.contains(doc.activeElement)) drawWall(); });

  // Startseite. chosen: das gewählte Thema, am Anfang das zuletzt besuchte.
  const started = () => picoWall(lessons, progress, now()).filter((w) => w.started);
  let chosen = started().map((w) => w.id).sort((a, b) => String(progress[b]?.lastVisit ?? "").localeCompare(String(progress[a]?.lastVisit ?? "")))[0] ?? null;
  const signature = (l) => (ctx.make?.signature ? playSig(state.settings, ctx.make.signature(l)) : "");
  const extrasOf = (l) => cleanExtras(state.extras?.[l.id]);
  const mayMake = () => mayMakeNew(ctx, () => !!lock?.locked());
  const play = createPlay(tools, playBox, () => home(true));
  const left = () => round.findIndex((x) => !answered.has(x));

  const today = dayKey(now()); // die Runde gilt für diesen Tag
  const renew = async () => { await showPico(ctx); if (doc.activeElement === doc.body) view.querySelector("#kids-home h2")?.focus(); };
  function startAsk() {
    if (dayKey(now()) !== today) { renew(); return; } // über Nacht offen geblieben: neue Runde
    const k = left();
    if (!round.length || k < 0) { finish(round.length > 0 || before.length > 0,
      true); if (!card.contains(doc.activeElement)) card.querySelector("h2").focus(); return; }
    scene(card, false);
    ask(k, true);
  }
  function startPlay(kind, l) {
    voice.stop?.();
    scene(playBox, false);
    if (kind === "cards") { play.cards(playCards(l, progress), l); return; }
    if (kind === "order") { play.order(orderFor(l, progress, extrasOf(l), signature(l)), l); return; }
    play.quiz(() => quizFor(l, progress, extrasOf(l), { age, short, sig: signature(l) }));
    // Bessere Fragen und eine Reihenfolge entstehen einmal je Lektion im Hintergrund; das Quiz läuft schon mit den Fragen aus den Karten
    if (seenAll(l, progress)) ensurePlay(ctx, l,
      () => !!lock?.locked()).then((made) => { if (made && !homeBox.hidden) keepFocus(homeBox, drawActs); });
  }
  // Neu zeichnen, ohne dass der Fokus verloren geht: danach liegt er auf demselben Knopf oder Titel (Nachprüfung PR 311, N-4, N-5)
  function keepFocus(box, draw) {
    const at = box.contains(doc.activeElement) ? doc.activeElement : null, title = at?.tagName === "H2", { act, id } = at?.dataset ?? {};
    if (at && !title && !act) return; // z. B. in «Für Eltern»: nicht stören
    draw();
    if (at) (title ? box.querySelector("h2") : [...box.querySelectorAll("[data-act]")].find((b) => b.dataset.act === act && b.dataset.id === id))?.focus();
  }
  function drawActs() {
    const l = lessons.find((x) => x.id === chosen) ?? null, open = round.length - answered.size;
    const asked = open < round.length || before.length;
    const note = open ? (open === 1 ? (asked ? "Noch 1 Frage für heute" : "1 Frage für heute") : asked ? `Noch ${open} Fragen für heute`
      : `${open} Fragen für heute`)
      : asked ? "Für heute fertig" : "Heute gibt es keine Fragen";
    const acts = [{ act: "kids-ask", icon: mirror ? "mirror" : "pico", color: 3, name: mirror ? "Ehrlicher Spiegel" : "Pico fragt", note, run: startAsk }];
    if (l) {
      const x = extrasOf(l), all = seenAll(l, progress), go = (kind) => () => startPlay(kind, l);
      if (quizFor(l, progress, x, { age, sig: signature(l) }).length) acts.push({ act: "kids-quiz", icon: "quiz", color: 0, name: "Quiz",
        note: "Tipp die richtige Antwort an", run: go("quiz") });
      if (playCards(l, progress).length) acts.push({ act: "kids-cards", icon: "cards", color: 1, name: "Karten", note: "Überlegen, dann umdrehen",
        run: go("cards") });
      if (orderFor(l, progress, x, signature(l))) acts.push({ act: "kids-order", icon: "order", color: 2, name: "Selber legen",
        note: "In die richtige Reihenfolge", run: go("order") });
      acts.push({ act: "kids-watch", icon: "watch", color: 2, name: "Ansehen", note: all ? "Die Lektion nochmals ansehen" : "Die Lektion weiter ansehen",
        run: () => openLesson(l.id, { play: true }) });
    }
    return drawHome(tools, homeBox, { acts, topic: l, lead: l ? "" : picoWall(lessons, progress, now()).length ? say.empty : say.nolesson });
  }
  function home(focus = false) {
    voice.stop?.();
    if (dayKey(now()) !== today) { renew(); return; }
    shown = null; more = null; lessons = readLessons();
    const title = drawActs();
    scene(homeBox, true);
    drawWall(); refreshWall();
    if (focus) title.focus();
  }
  function choose(id) {
    chosen = id;
    for (const b of wallBox.querySelectorAll('[data-act="kids-topic"]')) b.setAttribute("aria-pressed", String(b.dataset.id === id));
    if (homeBox.hidden) home(true); else drawActs();
  }
  // «Etwas Neues»: Folgethemen und das eigene Thema, auch vor den Fragen des Tages; entsteht gerade eine Lektion, wartet das Kind hier
  function fresh(focus = false) {
    count.textContent = ""; memory.replaceChildren(); dots.hidden = true; if (plan) plan.hidden = true;
    scene(card, false);
    const box = moreBox(ctx, { fresh: true, lessons: () => allLessons(), progress, plain, literal, locked: () => !!lock?.locked(), answers: tools,
      hello: plain ? "Wähle ein Thema für eine neue Lektion." : "Was möchtest du mir zeigen?", say: (...parts) => setPico("happy", ...parts),
      read: readAll && canSpeak ? (lines) => readBtn(lines.map((l) => ({ language: uiLang(), ...l }))) : null });
    if (!box) { home(focus); return; }
    answer.replaceChildren(box);
    if (focus) (box.querySelector("button") ?? card.querySelector("h2")).focus();
    auto(bubble);
  }

  // Eine Lektion ist fertig, während das Kind etwas anderes macht: Die Wand zeigt sie, sobald sie zu sehen ist
  ctx.made = () => { if (view.contains(wallBox) && !wallBox.hidden) keepFocus(wallBox, () => { lessons = readLessons(); drawWall(); }); };
  // Zurück in diesem Fenster: Hat ein anderes inzwischen Fragen dieser Runde gestellt, wird die Startseite neu aufgebaut (Prüfung PR 311, B-9)
  const back = async () => {
    if (!view.contains(page)) { win.removeEventListener("focus", back); return; }
    if (homeBox.hidden) return;
    await freshDay();
    const asked = askedToday(state.settings, now());
    const elsewhere = round.some((x) => !answered.has(x) && asked.includes(askedId(x)));
    if (view.contains(page) && !homeBox.hidden && (dayKey(now()) !== today || elsewhere)) renew();
  };
  win.addEventListener("focus", back);

  function drawWall() {
    const wall = picoWall(lessons, progress, now());
    const known = wall.filter((w) => w.started), newOnes = wall.filter((w) => !w.started).slice(0, 6);
    const who = mirror ? "Der Spiegel" : "Pico";
    const stateOf = (w) => (w.strong === w.total ? (literal ? "Alle Fragen sicher" : plain ? "Alles sitzt" : "Pico weiss alles")
      : w.shaky ? (plain ? "Einige Fragen sind noch unsicher" : "Manches wackelt noch") : literal ? "Noch nicht alle Fragen sicher" : plain ? "Noch am Lernen"
        : "Pico lernt noch");
    const tile = (w, i) => h("li", { class: "pico-tile" }, topicPic(tools, w, { act: "kids-topic", color: i, pressed: w.id === chosen, dots: true,
      run: () => choose(w.id),
      state: h("span", { class: "meta" }, h("span", { class: "pico-stars", "aria-hidden": "true", text: w.strong === w.total ? "★ " : "" }), h("span",
        { text: stateOf(w) })) }));
    // Noch keine Lektion für Kinder: sagen, wie eine entsteht
    const shut = !!lock?.locked(), parentsBox = lock?.active() ? lock.picoBox() : undefined; // gesperrt: nichts, was hinausführt; «Für Eltern» steht in der Kopfzeile
    const howTo = shut ? h("p", { id: "pico-howto", class: "meta", text: "Neue Lektionen erstellen die Eltern. Der Knopf «Für Eltern» steht oben." }) : h("p", { id: "pico-howto", class: "meta" }, h("span", { text: "So entsteht eine Lektion für diesen Modus: Auf der " }), h("a", { href: "#karte", text: "Wandtafel" }),
      h("span", { text: " ein Thema eingeben, solange der Schalter «Kinder» gewählt ist. Sie wird dann in einfacher Sprache für die gewählte Altersgruppe geschrieben." }));
    const relocked = lock?.relockNote?.() ?? ""; // von selbst wieder gesperrt (5 Minuten ohne Eingabe): einmal sagen, statt kommentarlos zu springen
    wallBox.replaceChildren(relocked ? h("p", { id: "pico-relocked", class: "meta", role: "status" }) : "", h("h3", { class: "hand", text: plain ? "Deine Themen" : "Picos Wand" }),
      known.length ? "" : h("p", { class: "meta", text: plain ? "Hier steht bald jedes Thema, das du angefangen hast."
        : "Hier hängt bald ein Bild für jedes Thema, das Pico gelernt hat." }),
      !known.length && !mayMake() ? "" : h("ul", { class: "pico-tiles" }, ...known.map(tile), mayMake() ? h("li", {}, newPic(tools, () => fresh(true))) : ""),
      more && !newOnes.length ? "" : h("h3", { class: "hand", text: plain ? "Neue Lektion anfangen" : "Pico etwas Neues zeigen" }),
      more && !newOnes.length ? "" :
      newOnes.length ? h("ul", { class: "pico-teach" }, ...newOnes.map((w, i) => h("li", {}, topicPic(tools, w,
        { act: "pico-teach", color: i + known.length, lead: plain ? "Anfangen: " : "Zeigen: ", run: () => openLesson(w.id, { play: true }) }))))
        : !wall.length || shut ? (wall.length ? "" : howTo)
          : h("p", { class: "meta" }, h("span", { text: "Auf der " }), h("a", { href: "#karte", text: "Wandtafel" }), h("span", { text: plain ? " kannst du ein neues Thema eingeben." : " kannst du ein neues Thema eingeben. Danach zeigst du es Pico." })),
      parentsBox !== undefined ? parentsBox ?? "" : h("details", { id: "pico-parents", class: "set-more" }, h("summary", { text: mirror ? "Zu diesem Modus" : "Für Eltern" }),
        mirror ? "" : weekBox(h, weekView(lessons, progress, now()), { shared: !ownStand }),
        h("p", { class: "meta", text: `${who} fragt höchstens ${size} Fragen am Tag, in wachsenden Abständen (1, 3, 7, 14 und 30 Tage). Keine Punkte, keine Ranglisten, keine Serien.` }),
        h("p", { class: "meta", text: "Lernstand und Einstellungen liegen in der Datenbank dieser App. Beim Erstellen einer Lektion geht die Altersgruppe an die KI. Was hier ins Antwortfeld getippt wird, wird weder gespeichert noch gesendet." }),
        h("p", { id: "pico-free", class: "meta",
          text: "Quiz, Karten und «Selber legen» sind freies Üben: Sie zählen nicht zu diesen Fragen, und Antworten werden nicht gespeichert." }),
        h("p", { id: "pico-more-parents", class: "meta", text: "Das Kind kann jederzeit selbst neue Lektionen erstellen, ohne Grenze. "
          + "Dabei geht das gewählte oder eingetippte Thema an die KI. Je Lektion schreibt die KI auch eine Ratefrage, ein Quiz und, wenn es passt, "
          + "eine Reihenfolge; bei älteren Lektionen beim ersten Quiz. Das zählt zu deinem Verbrauch. Mit der Eltern-Sperre ist das aus." }),
        mirror ? "" : h("p", { id: "pico-open", class: "meta", text: "Der Kinder-Modus ist kein abgeschlossener Bereich: Einstellungen und die übrige App bleiben erreichbar. Kinder bis 12 nicht allein lassen." }),
        state.settings.kidsAllLessons === true ? h("p", { class: "meta", text: "Freigegeben sind auch Lektionen, die nicht für Kinder geschrieben sind (Einstellungen)." }) : h("p", { class: "meta", text: "Gefragt werden nur Lektionen, die im Modus «Kinder» entstanden sind." }),
        literal ? h("p", { id: "pico-literal-ai", class: "meta", text: "«Ruhig und vorhersehbar» geht als Sprachregel an die KI mit." }) : "",
        state.settings.kidsOn !== true || !cleanLikes(state.settings.kidsLikes) ? "" : h("p", { id: "pico-likes", class: "meta" },
          h("span", { text: "Beim Erstellen einer Lektion gehen auch diese Interessen an die KI:" }), " ",
          ...cleanLikes(state.settings.kidsLikes).split(",").map((k) => h("span", { class: "pico-like", text: LIKES[k] }))),
        known.length ? h("ul", { class: "pico-parents-list" }, ...known.map((w) => h("li", {}, h("span", { translate: "no", text: w.title }), h("span", { text: ": " }), h("span", { text: `${w.strong} von ${w.total} sicher, ${w.shaky} noch unsicher` })))) : h("p", { class: "meta", text: "Noch kein Thema angefangen." }),
        h("p", { class: "meta" }, h("span", { text: "Altersgruppe und Kinder-Modus: " }), h("a", { href: "#profil", text: "Einstellungen" }))));
    if (relocked) wallBox.querySelector("#pico-relocked").textContent = relocked; // nach dem Einfügen: so wird der Live-Bereich angesagt
  }

  if (ctx.making && !ctx.making.id) fresh(); else home();
}
