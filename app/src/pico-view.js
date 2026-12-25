// Ansicht «Kinder» (Kinder-Modus, Guy 8.12.2026): «Pico vergisst – du erinnerst ihn».
// Pico fragt die fälligen Karten der angefangenen Lektionen für Kinder ab; das Kind hilft ihm, sich zu erinnern. Dahinter dieselbe
// Wiederholung nach Abstand wie bei den Karteikarten. Keine Punkte, keine Ranglisten, keine Streaks; Pausen werden nicht bestraft.
// 6–8 Jahre: drei grosse Antworten zur Auswahl, Fragen werden vorgelesen. 9–12: in eigenen Worten erklären, dann selbst vergleichen;
// bei der zweiten und fünften Frage rät Pico falsch, das Kind verbessert ihn aus dem Kopf (nicht mit «Ruhig und vorhersehbar»).
// 12–18 (Konzept 8.12.2026): kein Pico, sondern der «Ehrliche Spiegel»: vor jeder Antwort die eigene Sicherheit schätzen,
// danach je Stufe «so oft gesagt, so oft richtig». Wer sicher war und falsch lag, bekommt das ausdrücklich gesagt (Hyperkorrektur).
// Zehnte Prüfung (8.12.2026): Grenze je Tag statt je Besuch, nur Lektionen für Kinder, Fokus nach jeder Aktion, Vorlesen in der
// richtigen Sprache, «Ruhig und vorhersehbar» durchgehend wörtlich und ohne Ton von selbst.
import { picoRound, choicesFor, picoGuesses, picoWall, memoryOf, cleanAge, roundSize, askedToday, withAsked, mergeAsked, kidsLessons, comesBack, cleanLikes, LIKES } from "./pico.js";
import { shownFilter, shownWhere, likelyGuess, waitingLesson } from "./pico-seen.js";
import { stepCount, seenSteps } from "./step-count.js";
import { picoFigure } from "./pico-figure.js";
import { movedCardKey } from "./content-lang.js";
import { cardKey } from "./review.js";
import { kidsOwn, kidsProgress } from "./kids-lock.js";
import { weekBox } from "./ideen4-view.js";
import { weekView } from "./ideen4.js";
import { moreBox } from "./pico-more.js";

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
  const lessons = kidsLessons(allLessons(), state.settings).map((l) => ({ ...l, cards: cardsOf(l) }));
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
  const card = h("section", { class: "frame pico", "data-age": age, "aria-label": name }, h("div", { class: "head" }, h("h2", { class: "hand", text: name }), count), dots, stage, memory, answer, saveNote);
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
  view.replaceChildren(h("div", { class: "pico-page" }, card, wallBox));

  const saves = [];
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
    markAsked(x);
    saves.push(Promise.resolve().then(() => store.rateCard(x.lessonId, movedCardKey(state, x.lessonId, x.key), known, ownStand ? { kid: true } : undefined)).then((next) => {
      if (!next) { failed(); return; }
      if (when) dueOf(x, next).then((due) => { if (shown === x) sayWhen(due); });
      progress[x.lessonId] = { ...(progress[x.lessonId] ?? {}), cards: { ...(progress[x.lessonId]?.cards ?? {}), [x.key]: next } }; // Wand und «Für Eltern» zeigen den neuen Stand
    }).catch(failed));
  };
  const big = (label, act, fn, cls = "pico-btn") => h("button", { type: "button", class: cls, "data-act": act, text: label, onclick: fn });
  const next = (k) => { const b = big(k + 1 < round.length ? "Nächste Frage" : "Fertig", "pico-next", () => ask(k + 1, true), "pico-btn primary"); answer.append(...[when, h("p", { class: "pico-row" }, b)].filter(Boolean)); b.focus(); };

  // focus: nach einer Aktion geht der Fokus zur ersten Antwortmöglichkeit der neuen Frage (beim Öffnen der Ansicht bleibt er, wo er ist)
  function ask(k, focus = false) {
    when?.replaceChildren();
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
    const choices = choicesFor(x, lessons), lesson = lessons.find((l) => l.id === x.lessonId);
    if (small && choices.length > 1) {
      // 6–8: grosse Antworten, jede mit eigenem Vorlesen
      setPico("ask", k === 0 && mem !== "new" ? say.hello + " " : mem === "new" ? say.fresh : say.forgot, question());
      let missed = false;
      const list = h("div", { class: "pico-choices", role: "group", "aria-label": "Antworten" });
      for (const c of choices) {
        const pick = h("button", { type: "button", class: "pico-choice", "data-act": "pico-choice", "data-right": c.right ? "true" : "false" }, own(c.side));
        pick.addEventListener("click", () => {
          if (pick.getAttribute("aria-disabled") === "true" || list.dataset.done) return;
          // falsch: gesperrt mit aria-disabled, der Fokus bleibt auf dem Knopf (mit «disabled» fiele er an den Seitenanfang)
          if (!c.right) { missed = true; pick.setAttribute("aria-disabled", "true"); pick.classList.add("nope"); setPico("oops", say.nope, question()); auto(bubble.firstChild); return; }
          list.dataset.done = "1"; pick.classList.add("yes"); for (const b of list.querySelectorAll("button.pico-choice")) b.setAttribute("aria-disabled", "true");
          rateItem(x, !missed); setPico("happy", say.thanks, " ", own(right, "pico-right")); auto(bubble); next(k);
        });
        list.appendChild(h("div", { class: "pico-choice-row" }, pick, canSpeak ? h("button", { type: "button", class: "pico-read small", "aria-label": "Antwort vorlesen", text: "Vorlesen", onclick: () => speak([{ text: textOf(c.side), language: langOf(c.side) }]) }) : ""));
      }
      answer.appendChild(list);
      if (focus) list.querySelector("button.pico-choice")?.focus();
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
      lessons: () => allLessons(), progress, plain, literal, locked: () => !!lock?.locked(), say: (...parts) => setPico("happy", ...parts),
      read: readAll && canSpeak ? (lines) => readBtn(lines.map((l) => ({ language: uiLang(), ...l }))) : null,
    });
    if (more) {
      const done = answer.querySelector(".pico-done span:last-child");
      if (done) done.textContent = `${literal ? "Die Fragen für heute sind fertig" : "Heute geschafft"}. Du darfst aufhören oder weiterlernen.`;
      answer.append(more);
    }
    if (played && focus) { const done = answer.querySelector(".pico-done"); done.tabIndex = -1; done.focus?.(); auto(...visible()); }
    drawWall();
    // Der Stand nach dem Speichern: Wand und «Für Eltern» zeigen, was jetzt gilt (ohne den Fokus zu verschieben, wenn er nicht dort liegt)
    Promise.allSettled(saves).then(() => { if (view.contains(wallBox) && !wallBox.contains(doc.activeElement)) drawWall(); });
  }

  function drawWall() {
    const wall = picoWall(lessons, progress, now());
    const known = wall.filter((w) => w.started), newOnes = wall.filter((w) => !w.started).slice(0, 6);
    const who = mirror ? "Der Spiegel" : "Pico";
    const tile = (w) => h("li", { class: "pico-tile" }, h("span", { class: "pico-stars", "aria-hidden": "true", text: w.strong === w.total ? "★" : "☆" }), h("span", { class: "pico-tile-title", translate: "no", text: w.title }),
      h("span", { class: "meta" }, h("span", { text: w.strong === w.total ? (literal ? "Alle Fragen sicher" : plain ? "Alles sitzt" : "Pico weiss alles") : w.shaky ? (plain ? "Einige Fragen sind noch unsicher" : "Manches wackelt noch") : literal ? "Noch nicht alle Fragen sicher" : plain ? "Noch am Lernen" : "Pico lernt noch" })));
    // Noch keine Lektion für Kinder: sagen, wie eine entsteht
    const shut = !!lock?.locked(), parentsBox = lock?.active() ? lock.picoBox() : undefined; // gesperrt: nichts, was hinausführt; «Für Eltern» steht in der Kopfzeile
    const howTo = shut ? h("p", { id: "pico-howto", class: "meta", text: "Neue Lektionen erstellen die Eltern. Der Knopf «Für Eltern» steht oben." }) : h("p", { id: "pico-howto", class: "meta" }, h("span", { text: "So entsteht eine Lektion für diesen Modus: Auf der " }), h("a", { href: "#karte", text: "Wandtafel" }),
      h("span", { text: " ein Thema eingeben, solange der Schalter «Kinder» gewählt ist. Sie wird dann in einfacher Sprache für die gewählte Altersgruppe geschrieben." }));
    const relocked = lock?.relockNote?.() ?? ""; // von selbst wieder gesperrt (5 Minuten ohne Eingabe): einmal sagen, statt kommentarlos zu springen
    wallBox.replaceChildren(relocked ? h("p", { id: "pico-relocked", class: "meta", role: "status" }) : "", h("h3", { class: "hand", text: plain ? "Deine Themen" : "Picos Wand" }),
      known.length ? h("ul", { class: "pico-tiles" }, ...known.map(tile)) : h("p", { class: "meta", text: plain ? "Hier steht bald jedes Thema, das du angefangen hast." : "Hier hängt bald ein Bild für jedes Thema, das Pico gelernt hat." }),
      more && !newOnes.length ? "" : h("h3", { class: "hand", text: plain ? "Neue Lektion anfangen" : "Pico etwas Neues zeigen" }),
      more && !newOnes.length ? "" :
      newOnes.length ? h("ul", { class: "pico-teach" }, ...newOnes.map((w) => h("li", {}, h("button", { type: "button", class: "pico-btn", "data-act": "pico-teach", "data-id": w.id, onclick: () => openLesson(w.id, { play: true }) }, h("span", { text: plain ? "Anfangen: " : "Zeigen: " }), h("span", { translate: "no", text: w.title })))))
        : !wall.length || shut ? (wall.length ? "" : howTo)
          : h("p", { class: "meta" }, h("span", { text: "Auf der " }), h("a", { href: "#karte", text: "Wandtafel" }), h("span", { text: plain ? " kannst du ein neues Thema eingeben." : " kannst du ein neues Thema eingeben. Danach zeigst du es Pico." })),
      parentsBox !== undefined ? parentsBox ?? "" : h("details", { id: "pico-parents", class: "set-more" }, h("summary", { text: mirror ? "Zu diesem Modus" : "Für Eltern" }),
        mirror ? "" : weekBox(h, weekView(lessons, progress, now()), { shared: !ownStand }),
        h("p", { class: "meta", text: `${who} fragt höchstens ${size} Fragen am Tag, in wachsenden Abständen (1, 3, 7, 14 und 30 Tage). Keine Punkte, keine Ranglisten, keine Serien.` }),
        h("p", { class: "meta", text: "Lernstand und Einstellungen liegen in der Datenbank dieser App. Beim Erstellen einer Lektion geht die Altersgruppe an die KI. Was hier ins Antwortfeld getippt wird, wird weder gespeichert noch gesendet." }),
        h("p", { id: "pico-more-parents", class: "meta", text: "Nach den Fragen kann das Kind selbst neue Lektionen erstellen, ohne Grenze. "
          + "Dabei geht das gewählte oder eingetippte Thema an die KI, und jede Lektion zählt zu deinem Verbrauch. Mit der Eltern-Sperre ist das aus." }),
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

  if (!round.length) { finish(before.length > 0); return; }
  drawWall();
  ask(0);
}
