// Vierte Ideenrunde (16.12.2026), Ansichten (Mockup mockups/ideen-4, von Guy freigegeben). Ohne innerHTML; Texte der KI, der Lektion
// und eingelesener Dateien nur als textContent. Logik und Belege: ideen4.js.
import { cardKey } from "./review.js";
import { stepFor } from "./hard.js";
import { stepLabel } from "./branch-view.js";
import {
  learn4Of,
  variantsWanted,
  variantCards,
  needVariants,
  cardsSig,
  buildVariantsPrompt,
  parseVariants,
  setVariants,
  variantFor,
  MEMO_WAYS,
  MEMO_PER_ROUND,
  memoWanted,
  setMemo,
  removeMemo,
  memoOf,
  addError,
  clearError,
  clearCardError,
  allErrors,
  errorsOf,
  ERROR_SOURCES,
  setPrior,
  priorResult,
  priorFromQuiz,
  buildPriorPrompt,
  parsePrior,
  parseCardList,
  cardListText,
  detectSeparator,
  SEPS,
  MAX_IMPORT_LINES,
  knownSteps,
  learn4Moves,
  moveLearn4Steps,
  priorWanted,
  MAX_IMPORT_CHARS,
} from "./ideen4.js";

const textOf = (s) => (typeof s === "string" ? s : (s?.text ?? ""));
// Schreibt in die Extras einer Lektion, aber nicht in die einer inzwischen gelöschten (sonst bliebe ein verwaister Eintrag).
const alive = (ctx, id) => !ctx.allLessons || ctx.allLessons().some((l) => l.id === id);
export const write4 = (ctx, id, fn) => (alive(ctx, id) ? Promise.resolve(ctx.changeExtras?.(id, fn)) : Promise.resolve());

// ---------- 1 Karten mit wechselnder Formulierung ----------
// Bestellt die Fassungen einmal je Kartensatz im Hintergrund (ein Aufruf); scheitert er, wird es beim nächsten Kartensatz wieder versucht.
const ordering = new Set();
export async function orderVariants(ctx, id, lesson, cards, states) {
  const { sample, extrasOf, languageOf } = ctx;
  const l4 = learn4Of(extrasOf(id));
  if (!sample || ordering.has(id) || !variantsWanted(ctx.aid, ctx.clearMode?.()) || !needVariants(cards, states, l4)) return false;
  const list = variantCards(cards, l4),
    sig = cardsSig(list.map(cardKey));
  ordering.add(id);
  try {
    const args = { cards: list, title: lesson?.title, lesson, profile: ctx.profile?.(lesson), language: languageOf?.(lesson) ?? "de" };
    // prettier-ignore
    const r = await sample(buildVariantsPrompt(args), { modelTier: "default", cache: false, usage: "Anders gefragt" });
    await write4(ctx, id, (x) => setVariants(x, parseVariants(r?.text, list), sig)); // auch ohne brauchbare Fassung: derselbe Kartensatz kostet nur einmal
    return true;
  } catch {
    return false;
  } finally {
    ordering.delete(id);
  }
}
// frontOf(i) für renderReview, oder null, wenn die Hilfe aus ist.
export const frontsFor = (ctx, id, cards, states) =>
  variantsWanted(ctx.aid, ctx.clearMode?.())
    ? (i) => variantFor(cards[i], states[cardKey(cards[i])], learn4Of(ctx.extrasOf(id)), ctx.now?.() ?? new Date())
    : null;

// ---------- 2 Einprägehilfe ----------
// Auf der Antwortseite: eine gespeicherte Merkhilfe, oder (neue Karte, höchstens drei je Runde) die Frage «Wie merkst du dir das?».
// round: { asked: Set } je Runde. state: Stand der Karte vor der Bewertung.
export function memoNode(ctx, id, card, state, round) {
  const { h, doc, extrasOf, messageOf } = ctx,
    key = cardKey(card);
  const root = h("div", { class: "memo-box" }),
    msg = h("p", { class: "msg", role: "status" });
  const shown = (focus) => {
    const m = memoOf(extrasOf(id), key);
    if (!m) return false;
    const edit = h("button", { type: "button", "data-act": "memo-edit", text: "Ändern", onclick: () => ask(m.how, m.text, true) });
    const del = h("button", {
      type: "button",
      "data-act": "memo-del",
      text: "Löschen",
      onclick: async () => {
        try {
          await write4(ctx, id, (x) => removeMemo(x, key));
        } catch (e) {
          msg.textContent = messageOf?.(e) ?? "";
          return;
        }
        root.replaceChildren(h("p", { class: "meta", role: "status", tabindex: "-1", text: "Merkhilfe gelöscht." }));
        root.firstChild.focus?.();
      },
    });
    msg.textContent = ""; // eine alte Fehlermeldung gilt nach dem Speichern nicht mehr (Prüfung PR 270, B-10)
    root.replaceChildren(
      h("p", { class: "memo-own" }, h("span", { class: "meta", text: "Deine Merkhilfe: " }), h("span", { translate: "no", text: m.text })),
      h("div", { class: "controls" }, edit, del),
      msg,
    );
    if (focus) edit.focus?.();
    return true;
  };
  const ask = (how = "link", text = "", focus = false) => {
    // Entwurf je Karte in der Runde: Umdrehen der Karte baut den Kasten neu, der getippte Text bleibt (Prüfung PR 270, B-9)
    const draft = round?.draft?.get(key);
    if (draft && !text) [how, text] = [draft.way, draft.text];
    const keep = () => round?.draft?.set(key, { way, text: area.value });
    let way = MEMO_WAYS.some(([w]) => w === how) ? how : "link";
    const hint = h("p", { class: "meta", id: `memo-hint-${key}` });
    const area = h("textarea", { id: `memo-text-${key}`, rows: "2", maxlength: "300", "aria-describedby": hint.id });
    area.value = text;
    area.addEventListener("input", () => keep());
    const ways = MEMO_WAYS.map(([w, label]) =>
      h("button", { type: "button", "data-act": "memo-way", "data-way": w, "aria-pressed": String(w === way), text: label, onclick: () => pick(w) }),
    );
    const pick = (w) => {
      way = w;
      ways.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.way === w)));
      hint.textContent = MEMO_WAYS.find(([x]) => x === w)[2];
      if (draft || area.value) keep();
    };
    pick(way);
    const save = h("button", {
      type: "button",
      class: "primary",
      "data-act": "memo-save",
      text: "Merkhilfe speichern",
      onclick: async (ev) => {
        if (ev?.detail > 1) return; // Doppelklick: der zweite Klick träfe den schon ersetzten Knopf (B-14)
        const t = area.value.trim();
        if (!t) {
          msg.textContent = "Schreib zuerst einen Satz, oder überspring es.";
          area.focus?.();
          return;
        }
        try {
          await write4(ctx, id, (x) => setMemo(x, key, way, t, ctx.now?.() ?? new Date()));
        } catch (e) {
          msg.textContent = messageOf?.(e) ?? "";
          return;
        }
        round?.draft?.delete(key);
        shown(true);
      },
    });
    const skip = h("button", {
      type: "button",
      "data-act": "memo-skip",
      text: "Überspringen",
      onclick: () => {
        round?.skip?.add(key);
        round?.draft?.delete(key);
        root.replaceChildren();
        root.closest?.(".flashcard")?.querySelector?.(".card")?.focus?.();
      },
    });
    const never = text
      ? null
      : h("button", {
          type: "button",
          "data-act": "memo-never",
          text: "Nie fragen",
          onclick: () => {
            ctx.keepSetting?.({ aidMemo: false });
            root.replaceChildren(
              h("p", { class: "meta", role: "status", tabindex: "-1", text: "Die Einprägehilfe ist aus. Wieder ein unter Einstellungen → Lernen." }),
            );
            root.firstChild.focus?.();
          },
        });
    root.replaceChildren(
      h("p", { class: "memo-q", id: `memo-q-${key}`, text: "Wie merkst du dir das?" }),
      h("div", { class: "controls", role: "group", "aria-labelledby": `memo-q-${key}` }, ...ways),
      hint,
      h("label", { class: "meta", for: area.id, text: "Ein Satz genügt" }),
      area,
      h("div", { class: "controls" }, ...[save, skip, never].filter(Boolean)),
      msg,
    );
    if (focus) area.focus?.();
  };
  if (shown(false)) return root;
  if (!memoWanted(ctx.aid, state) || !round || round.skip?.has(key) || (round.asked.size >= MEMO_PER_ROUND && !round.asked.has(key))) return null;
  round.asked.add(key);
  ask();
  return root;
}

// ---------- 3 Fehlerheft ----------
const errorsOn = (ctx) => !!ctx.aid?.("aidErrors");
// Aus dem Multiple Choice: falsch → Eintrag, richtig → ein bestehender Eintrag zu dieser Frage verschwindet.
export function noteMcError(ctx, cur, lesson, x, chosen, ok) {
  if (!errorsOn(ctx) || !x?.q) return;
  const right = x.options?.[x.correct] ?? "";
  write4(ctx, cur.id, (e) =>
    ok
      ? clearError(e, "mc", x.q)
      : addError(e, { src: "mc", q: x.q, mine: chosen, right, step: stepFor({ front: x.q, back: right }, lesson) ?? -1 }, ctx.now?.() ?? new Date()),
  ).then(
    () => cur.tilesRefresh?.(),
    () => {},
  );
}
// Aus dem Verwechsler-Training.
export function noteConfuseError(ctx, cur, lesson, c, chosen, ok) {
  if (!errorsOn(ctx) || !c?.q) return;
  write4(ctx, cur.id, (e) =>
    ok
      ? clearError(e, "confuse", c.q)
      : addError(
          e,
          { src: "confuse", q: c.q, mine: chosen, right: c.right, step: stepFor({ front: c.q, back: c.right }, lesson) ?? -1 },
          ctx.now?.() ?? new Date(),
        ),
  ).catch(() => {});
}
// Aus den Karteikarten: «Nochmals» → Eintrag, gewusst (auch «Schwer», «Leicht») → weg.
export function noteCardError(ctx, id, lesson, card, known) {
  if (!errorsOn(ctx) || !card) return;
  const ok = known !== false && known !== "again",
    key = cardKey(card);
  if (ok && !errorsOf(ctx.extrasOf(id)).some((e) => e.src === "card" && e.key === key)) return; // nichts zu löschen: kein Schreiben
  write4(ctx, id, (e) =>
    ok
      ? clearCardError(e, key)
      : addError(
          e,
          { src: "card", q: textOf(card.front), right: textOf(card.back), key, step: lesson ? (stepFor(card, lesson) ?? -1) : -1 },
          ctx.now?.() ?? new Date(),
        ),
  ).catch(() => {});
}

// Liste «Meine Fehler»: auf der Wandtafel (alle Lektionen) und im Reiter «Üben» (eine Lektion). Nochmals versuchen: mit zwei Antworten
// zur Wahl (Multiple Choice, Verwechsler) oder aufdecken und selbst sagen (Karte). Einmal richtig, und der Eintrag verschwindet.
export function errorsList(ctx, { lessonId = null, max = 3, onChange = () => {}, onEmpty = () => {} } = {}) {
  const { h, doc, allLessons, extrasOf, openLesson } = ctx;
  const root = h("section", {
    class: "errors-box",
    id: lessonId ? "errors-lesson" : "errors-all",
    "aria-labelledby": lessonId ? "errors-lesson-head" : "errors-all-head",
  });
  let all = false,
    queue = null;
  const lessons = () => (allLessons?.() ?? []).filter((l) => !lessonId || l.id === lessonId);
  const items = () => allErrors(lessons(), extrasOf);
  const draw = (focus = null) => {
    const list = items();
    root.hidden = !errorsOn(ctx) || !list.length;
    if (root.hidden) {
      root.replaceChildren();
      if (focus) onEmpty(); // der letzte Eintrag ist weg: der Fokus bekommt einen festen Ort (Prüfung PR 270, B-4)
      return;
    }
    const head = h(
      "h3",
      { class: "hand", id: root.getAttribute("aria-labelledby") },
      h("span", { text: "Meine Fehler" }),
      " ",
      h("span", { class: "pill", text: String(list.length) }),
    );
    const shownList = all ? list : list.slice(0, max);
    const rows = shownList.map((x) => row(x));
    const more =
      list.length > shownList.length
        ? h("button", {
            type: "button",
            "data-act": "errors-more",
            text: list.length - shownList.length === 1 ? "1 weiterer" : `${list.length - shownList.length} weitere`,
            onclick: () => {
              all = true;
              draw("more");
            },
          })
        : null;
    const allBtn =
      list.length > 1 ? h("button", { type: "button", "data-act": "errors-all-again", text: "Alle nochmals", onclick: () => practice(list) }) : null;
    root.replaceChildren(
      head,
      h("p", { class: "meta", text: "Was zuletzt nicht gestimmt hat. Einmal richtig, und der Eintrag verschwindet." }),
      h("ul", { class: "errors-list" }, ...rows),
      h("div", { class: "controls" }, ...[more, allBtn].filter(Boolean)),
    );
    if (focus === "more")
      rows[max]?.querySelector("button")?.focus?.(); // der erste neu gezeigte Eintrag
    else if (focus) (root.querySelector("button") ?? head)?.focus?.();
  };
  // Beim «Nochmals versuchen» bleibt die Überschrift stehen: aria-labelledby des Kastens zeigt sonst ins Leere (B-13)
  const tryHead = () =>
    h("h3", { class: "hand", id: root.getAttribute("aria-labelledby") }, h("span", { text: "Meine Fehler" }), " · ", h("span", { text: "Nochmals versuchen" }));
  const row = (x) => {
    const lesson = lessons().find((l) => l.id === x.lessonId),
      step = x.e.step >= 0 && lesson?.steps?.[x.e.step] ? x.e.step : null;
    // Beschriftungen übersetzbar, Inhalte (Titel, Antworten) mit translate="no"
    const stepTag = step !== null ? h("span", { text: `Schritt ${stepLabel(lesson, step)}` }) : "";
    const where = lessonId ? [stepTag] : [h("span", { translate: "no", text: x.title }), stepTag ? " · " : "", stepTag];
    const detail =
      x.e.src === "card"
        ? [h("span", { text: x.e.n > 1 ? `${x.e.n}-mal «Nochmals»` : "«Nochmals»" })]
        : [
            h("span", { text: "Deine Wahl:" }),
            " ",
            h("span", { translate: "no", text: x.e.mine }),
            " · ",
            h("span", { text: "Richtig:" }),
            " ",
            h("span", { translate: "no", text: x.e.right }),
          ];
    return h(
      "li",
      { class: "errors-item" },
      h("p", { class: "meta" }, h("span", { class: "pill", text: ERROR_SOURCES[x.e.src] }), " ", ...where),
      h("p", { translate: "no", text: x.e.q }),
      h("p", { class: "meta" }, ...detail),
      h(
        "div",
        { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "error-again", text: "Nochmals versuchen", onclick: () => practice([x]) }),
        step !== null && openLesson
          ? h("button", {
              type: "button",
              "data-act": "error-step",
              text: `Zum Schritt ${stepLabel(lesson, step)}`,
              onclick: () => openLesson(x.lessonId, { play: false, startAt: step }),
            })
          : null,
      ),
    );
  };
  // Nochmals versuchen: eine Frage nach der anderen, im selben Kasten.
  const practice = (list) => {
    queue = [...list];
    ask();
  };
  const ask = () => {
    const x = queue.shift();
    if (!x) {
      queue = null;
      onChange();
      draw(true);
      return;
    }
    const msg = h("p", { class: "msg", role: "status" }),
      bar = h("div", { class: "controls" });
    let answered = false;
    const done = async (ok) => {
      if (answered) return;
      answered = true;
      let saved = true;
      if (ok)
        await write4(ctx, x.lessonId, (e) => (x.e.src === "card" ? clearCardError(e, x.e.key) : clearError(e, x.e.src, x.e.q))).catch(() => {
          saved = false; // nicht als erledigt melden, wenn das Speichern scheiterte (Prüfung PR 270, D-7/B-5)
        });
      msg.textContent = !ok
        ? `Noch nicht. Richtig ist: ${x.e.right}.`
        : saved
          ? "Richtig. Der Eintrag ist weg."
          : "Richtig. Das liess sich aber nicht speichern, der Eintrag bleibt im Heft.";
      const next = h("button", {
        type: "button",
        class: "primary",
        "data-act": "error-next",
        text: queue.length ? "Nächster Fehler" : "Fertig",
        onclick: () => ask(),
      });
      bar.replaceChildren(next);
      next.focus?.();
    };
    const q = h("p", { class: "mc-q", translate: "no", text: x.e.q });
    if (x.e.src === "card" || !x.e.mine) {
      const answer = h("p", { translate: "no", hidden: true, text: x.e.right });
      const show = h("button", {
        type: "button",
        class: "primary",
        "data-act": "error-show",
        text: "Antwort zeigen",
        onclick: () => {
          answer.hidden = false;
          const yes = h("button", { type: "button", class: "primary", "data-act": "error-known", text: "Gewusst", onclick: () => done(true) });
          bar.replaceChildren(yes, h("button", { type: "button", "data-act": "error-unknown", text: "Noch nicht", onclick: () => done(false) }));
          yes.focus?.();
        },
      });
      bar.replaceChildren(show);
      root.replaceChildren(tryHead(), q, answer, bar, msg);
      show.focus?.();
      return;
    }
    const sides = Math.random() < 0.5 ? [x.e.mine, x.e.right] : [x.e.right, x.e.mine];
    const buttons = sides.map((t) =>
      h("button", {
        type: "button",
        translate: "no",
        text: t,
        onclick: () => {
          if (answered) return;
          // aria-disabled statt disabled: ein gesperrter Knopf verlöre bei einem Doppelklick den Fokus (B-14)
          buttons.forEach((b) => b.setAttribute("aria-disabled", "true"));
          done(t === x.e.right);
        },
      }),
    );
    root.replaceChildren(
      tryHead(),
      q,
      h("div", { class: "confuse-pair", role: "group", "aria-label": "Welche Antwort stimmt?" }, ...buttons),
      bar,
      msg,
    );
    buttons[0]?.focus?.();
  };
  draw();
  return {
    el: root,
    draw: () => {
      if (!queue) draw();
    },
  };
}

// Im Reiter «Üben»: die Fehler dieser Lektion als eigene Klappe (Kachel «Meine Fehler»).
export function errorsPart(ctx, cur) {
  const { h } = ctx;
  const list = errorsList(ctx, { lessonId: cur.id, max: 10, onChange: () => draw(), onEmpty: () => box.querySelector("summary")?.focus?.() });
  const empty = h("p", {
    class: "empty",
    text: "Noch keine Fehler. Was im Multiple Choice, im Verwechsler-Training oder bei den Karteikarten nicht stimmt, steht hier.",
  });
  const box = h("details", { id: "errors", class: "selftest" }, h("summary", { text: "Meine Fehler" }), list.el, empty);
  const draw = () => {
    list.draw();
    empty.hidden = !list.el.hidden;
  };
  box.addEventListener("toggle", () => {
    if (box.open) draw();
  });
  draw();
  return box;
}

// ---------- 4 Vorwissens-Check ----------
// Vor dem ersten Abspielen einer neuen Lektion: drei Auswahlfragen zu einzelnen Schritten (aus dem gespeicherten Multiple Choice, sonst ein
// kurzer Aufruf auf der schnellen Stufe). Bekannte Schritte tragen danach «kennst du schon», begonnen wird beim ersten unbekannten;
// ihre neuen Karten starten im Fach 1. «Überspringen» geht immer, ohne Bewertung. start(i): Lektion ab Schritt i abspielen.
export function priorCard(ctx, cur, lesson, { start = () => {} } = {}) {
  const { h, doc, sample, extrasOf, languageOf, store, cardsOf, now = () => new Date() } = ctx;
  const box = h("section", { id: "prior", class: "prior", "aria-labelledby": "prior-head" });
  const msg = h("p", { class: "msg", role: "status" });
  const head = h("h3", { id: "prior-head", class: "hand", tabindex: "-1", text: "Kurz prüfen, was du schon weisst" });
  let qs = null,
    busy = false;
  const answers = (cur.priorAnswers ??= []); // gegebene Antworten überstehen einen Neuaufbau der Lektion (Prüfung PR 270, D-5)
  // Nach dem Neuzeichnen: lag der Fokus im Kasten und ist jetzt weg, kommt er auf die Überschrift zurück (B-3)
  const put = (...kids) => {
    const a = doc.activeElement,
      had = !!a && box.contains(a);
    box.replaceChildren(...kids);
    const b = doc.activeElement;
    if (had && box.isConnected && (!b || b === doc.body || !b.isConnected)) head.focus?.({ preventScroll: true });
  };
  const finish = async (known, from) => {
    if (busy) return;
    busy = true;
    try {
      // Karten der bekannten Schritte, die noch nie bewertet wurden: erstes Fach statt neu (Fach 0). Ihre Schlüssel stehen im Stand, damit
      // «anders gefragt» erst nach einer echten Wiederholung beginnt (Prüfung PR 270, D-6).
      const up = [];
      if (known.length && store?.rateCard) {
        const progress = await Promise.resolve(store.listProgress?.()).catch(() => ({}));
        const have = progress?.[cur.id]?.cards ?? {};
        for (const c of cardsOf?.(lesson, cur.id) ?? []) if (!have[cardKey(c)] && known.includes(stepFor(c, lesson))) up.push(cardKey(c));
      }
      await write4(ctx, cur.id, (x) => setPrior(x, { known, ...(qs ? { qs } : {}), ...(up.length ? { cards: up } : {}) }, now()));
      for (const k of up) await store.rateCard(cur.id, k, true).catch(() => {});
      delete cur.priorLoad;
      delete cur.priorAnswers;
    } catch (e) {
      msg.textContent = ctx.messageOf?.(e) ?? "";
      busy = false;
      return;
    }
    start(from);
  };
  const skip = h("button", { type: "button", "data-act": "prior-skip", text: "Überspringen", onclick: () => finish([], 0) });
  const draw = () => {
    const result = answers.filter((a) => a !== undefined).length === qs.length ? priorResult(qs, answers) : null;
    const items = qs.map((q, n) => {
      const id = `prior-q-${n}`,
        picked = answers[n];
      const opts = q.options.map((o, k) =>
        h("button", {
          type: "button",
          "data-act": "prior-opt",
          translate: "no",
          text: o,
          disabled: picked !== undefined ? "" : null,
          "data-state": picked === undefined ? null : k === q.correct ? "right" : k === picked ? "wrong" : null,
          onclick: () => {
            if (answers[n] !== undefined) return;
            answers[n] = k;
            draw();
            (box.querySelectorAll(".prior-q")[n + 1]?.querySelector("button") ?? box.querySelector('[data-act="prior-start"]'))?.focus?.();
          },
        }),
      );
      return h(
        "div",
        { class: "prior-q" },
        h("p", { id, translate: "no", text: `${n + 1}. ${q.q}` }),
        h("div", { class: "mc-options", role: "group", "aria-labelledby": id }, ...opts),
        picked === undefined ? null : h("p", { class: "meta", text: picked === q.correct ? "Richtig." : "Nicht richtig." }),
      );
    });
    const knownText = result?.known.length ? ` Bekannt: Schritt ${result.known.map((i) => stepLabel(lesson, i)).join(", ")}.` : "";
    const tail = result
      ? [
          h("p", {
            class: "meta",
            role: "status",
            text: `${result.hits} von ${qs.length} richtig.${knownText}`,
          }),
          h(
            "div",
            { class: "controls" },
            h("button", {
              type: "button",
              class: "primary",
              "data-act": "prior-start",
              text: result.start > 0 ? `Bei Schritt ${stepLabel(lesson, result.start)} beginnen` : "Lektion beginnen",
              onclick: () => finish(result.known, result.start),
            }),
            result.start > 0
              ? h("button", { type: "button", "data-act": "prior-all", text: "Doch alles ansehen", onclick: () => finish(result.known, 0) })
              : null,
          ),
        ]
      : [h("div", { class: "controls" }, skip)];
    put(
      head,
      h("p", { class: "meta", text: `${qs.length} Fragen aus dieser Lektion. Was du sicher kannst, wird kürzer.` }),
      ...items,
      ...tail,
      msg,
    );
  };
  const load = async () => {
    qs = priorFromQuiz(cleanQuizOf(extrasOf(cur.id)), lesson, stepFor);
    if (!qs && sample) {
      put(head, h("p", { class: "meta", role: "status", text: "Die KI schreibt drei kurze Fragen …" }), h("div", { class: "controls" }, skip));
      // Ein Aufruf je geöffneter Lektion: ein Neuaufbau der Ansicht (again) nimmt den laufenden oder fertigen Aufruf wieder (D-5)
      cur.priorLoad ??= Promise.resolve()
        .then(() =>
          sample(buildPriorPrompt({ lesson, profile: ctx.profile?.(lesson), language: languageOf?.(lesson) ?? "de" }), {
            modelTier: "quick",
            cache: false,
            usage: "Vorwissen",
          }),
        )
        .then(
          (r) => parsePrior(r?.text, lesson),
          () => null,
        );
      qs = await cur.priorLoad;
      if (!box.isConnected) return;
    }
    if (!qs) {
      // Kein zweiter Versuch beim nächsten Öffnen: «Lektion beginnen» merkt sich das wie «Überspringen» (B-11)
      const go = h("button", { type: "button", class: "primary", "data-act": "prior-skip", text: "Lektion beginnen", onclick: () => finish([], 0) });
      put(head, h("p", { class: "meta", role: "status", text: "Die Fragen konnten nicht geschrieben werden." }), h("div", { class: "controls" }, go), msg);
      return;
    }
    if (answers.length > qs.length) answers.length = 0;
    draw();
  };
  return {
    box,
    show() {
      load();
      const take = () => {
        const a = doc.activeElement;
        if (box.isConnected && (!a || a === doc.body || a.id === "view")) head.focus?.({ preventScroll: true });
      };
      take();
      Promise.resolve().then(take);
      box.scrollIntoView?.({ block: "nearest" });
    },
  };
}
const cleanQuizOf = (extras) => (Array.isArray(extras?.quiz) ? extras.quiz : []);

// ---------- 6 Wochenblick für Eltern ----------
// Kurz und ohne KI: Tage, Fragen, neu Sicheres und eine Gesprächsfrage (eine Karte, die diese Woche gewusst wurde). Belege: ideen4.js.
// level: Überschriftenebene am Ort (Elternseite: h3 nach h2; Prüfung PR 270, B-13). shared: der Lernstand ist gemeinsam mit den Karten
// der Erwachsenen – dann sagt der Kasten das, statt deren Wiederholungen als die des Kindes auszugeben (S-10).
export function weekBox(h, week, { level = 4, shared = false } = {}) {
  const box = h(
    "section",
    { id: "pico-week", class: "week-box", "aria-labelledby": "pico-week-h" },
    h(`h${level}`, { id: "pico-week-h", text: "Diese Woche" }),
  );
  if (shared) {
    box.appendChild(h("p", { class: "meta", text: "Der Wochenblick braucht den eigenen Lernstand des Kindes (Einstellungen → Kinder)." }));
    return box;
  }
  if (!week.cards) {
    box.appendChild(h("p", { class: "meta", text: "Diese Woche noch nicht geübt." }));
    return box;
  }
  box.append(
    h("p", {
      class: "week-sum",
      text: `An ${week.days} ${week.days === 1 ? "Tag" : "Tagen"} geübt, ${week.cards} ${week.cards === 1 ? "Frage" : "Fragen"} beantwortet.`,
    }),
  );
  if (week.sure.length)
    box.append(
      h(
        "p",
        {},
        h("span", { text: "Neu sicher: " }),
        ...week.sure.flatMap((t, i) => [i ? h("span", { text: ", " }) : "", h("span", { translate: "no", text: t })]),
      ),
    );
  if (week.ask) {
    box.append(
      h(
        "p",
        { class: "week-ask" },
        h("span", { text: "Lass dir erklären: «" }),
        h("span", { lang: week.ask.topicLang, translate: "no", text: week.ask.topic }),
        h("span", { text: "»" }),
      ),
      h(
        "details",
        { class: "week-answer" },
        h("summary", { text: "Eine Frage dazu, mit Antwort" }),
        h(
          "p",
          {},
          h("span", { lang: week.ask.lang, translate: "no", text: week.ask.q }),
          " ",
          h("strong", { lang: week.ask.aLang, translate: "no", text: week.ask.a }),
        ),
      ),
      h(
        "p",
        { class: "meta" },
        h("span", { text: "Aus der Lektion: " }),
        h("span", { translate: "no", lang: week.ask.topicLang, text: week.ask.lesson }),
        h("span", { text: ". Eine Frage dazu wurde diese Woche gewusst." }),
      ),
    );
  }
  return box;
}

// ---------- 7 Karten einlesen und ausgeben ----------
// Liste einfügen oder Datei wählen, Vorschau, dann übernehmen. take(cards) speichert und gibt { added, full } zurück.
// Alles bleibt Text: Felder nur über value/textContent, Datei nur als Text gelesen (höchstens 1 MB).
export function cardsPort(ctx, { cards, take }) {
  const { h, win, downloads } = ctx;
  const msg = h("p", { class: "msg", id: "port-msg", role: "status" }),
    preview = h("div", { class: "port-preview" });
  const list = h("textarea", { id: "port-text", rows: "5", "aria-describedby": "port-how", spellcheck: "false" });
  const file = h("input", {
    id: "port-file",
    class: "sr-only",
    type: "file",
    accept: ".txt,.csv,.tsv,text/plain,text/csv",
    "aria-label": "Karten einlesen: Datei auswählen",
  });
  const sepOf = (sep) => SEPS.find(([s]) => s === sep)?.[1] ?? "Tabulator";
  const known = () => new Set(cards.map(cardKey));
  let parsed = null;
  const draw = () => {
    const text = list.value;
    if (!text.trim()) {
      parsed = null;
      preview.replaceChildren();
      return;
    }
    if (text.length > MAX_IMPORT_CHARS) {
      // auch Eingefügtes hat eine Grenze (Prüfung PR 270, S-1)
      parsed = null;
      preview.replaceChildren();
      msg.textContent = "Die Liste ist zu gross (höchstens 1 MB).";
      return;
    }
    parsed = parseCardList(text, { sep: detectSeparator(text), existing: known() });
    const n = parsed.cards.length;
    const go = h("button", {
      type: "button",
      class: "primary",
      "data-act": "port-take",
      text: n === 1 ? "1 Karte übernehmen" : `${n} Karten übernehmen`,
      onclick: () => save(),
    });
    if (!n) go.disabled = true;
    const cut = parsed.rows.length > 30 ? parsed.rows.length - 30 : 0;
    preview.replaceChildren(
      h("p", { class: "meta", id: "port-sep", text: `Erkannt: ${sepOf(parsed.sep)}` }),
      h(
        "table",
        { class: "port-table" },
        h("caption", { class: "sr-only", text: "Vorschau der Karten" }),
        h("thead", {}, h("tr", {}, ...["#", "Frage", "Antwort"].map((t) => h("th", { scope: "col", text: t })))),
        h(
          "tbody",
          {},
          ...parsed.rows
            .slice(0, 30)
            .map((r) =>
              h(
                "tr",
                { class: r.skip ? "port-skip" : "" },
                h("td", { text: String(r.n) }),
                h("td", { translate: "no", text: r.front }),
                r.skip ? h("td", { class: "meta", text: `${r.skip}, wird übersprungen` }) : h("td", { translate: "no", text: r.back }),
              ),
            ),
        ),
      ),
      cut ? h("p", { class: "meta", text: `Und ${cut} weitere Zeilen.` }) : "",
      h(
        "div",
        { class: "controls" },
        go,
        h("button", {
          type: "button",
          "data-act": "port-cancel",
          text: "Abbrechen",
          onclick: () => {
            list.value = "";
            draw();
            msg.textContent = "";
            list.focus?.();
          },
        }),
      ),
    );
  };
  const save = async () => {
    if (!parsed?.cards.length) return;
    try {
      const { added, full } = await take(parsed.cards);
      list.value = "";
      draw();
      // Die Kartenansicht wird danach neu gezeichnet: die Meldung gehört in den neuen Bereich, der offen bleibt
      const fresh = win.document.querySelector("#cards-port") ?? root;
      fresh.open = true;
      fresh.querySelector("#port-text")?.focus?.();
      const say = fresh.querySelector("#port-msg") ?? msg;
      say.textContent = "";
      say.textContent = `${added === 1 ? "1 Karte" : `${added} Karten`} übernommen.${full ? " Mehr eigene Karten hat eine Lektion nicht." : ""}`;
    } catch (e) {
      msg.textContent = ctx.messageOf?.(e) ?? "Das hat nicht geklappt.";
    }
  };
  list.addEventListener("input", () => {
    msg.textContent = "";
    draw();
  });
  file.addEventListener("change", async () => {
    const f = file.files?.[0];
    if (!f) return;
    if (f.size > 1024 * 1024) {
      msg.textContent = "Die Datei ist zu gross für eine Kartenliste (höchstens 1 MB).";
      return;
    }
    try {
      const text = await f.text();
      // leere Datei oder keine Textdatei (Bild, Archiv): sagen, statt nichts oder Zeichensalat zu zeigen (Prüfung PR 270, B-12)
      const odd = (text.slice(0, 4000).match(/[\u0000-\u0008\u000e-\u001f\ufffd]/g) ?? []).length;
      if (!text.trim() || odd > 8) {
        msg.textContent = !text.trim() ? "Die Datei ist leer." : "In der Datei steht keine Kartenliste (nur Textdateien).";
      } else {
        list.value = text;
        msg.textContent = "";
        draw();
      }
    } catch {
      msg.textContent = "Die Datei liess sich nicht lesen.";
    }
    try {
      file.value = "";
    } catch {
      /* egal */
    }
  });
  const out = h("p", { class: "meta", role: "status" });
  const copy = h("button", {
    type: "button",
    "data-act": "port-copy",
    text: "Karten als Liste kopieren",
    onclick: async () => {
      try {
        await win.navigator.clipboard.writeText(cardListText(cards));
        out.textContent = "Kopiert.";
      } catch {
        out.textContent = "Kopieren geht in diesem Fenster nicht. «Als Datei speichern» geht.";
      }
    },
  });
  const keep = h("button", {
    type: "button",
    "data-act": "port-save",
    text: "Als Datei speichern",
    onclick: async () => {
      if (!downloads) {
        out.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster.";
        return;
      }
      try {
        await downloads.save({ filename: "karteikarten.txt", data: cardListText(cards) });
        out.textContent = "Datei übergeben.";
      } catch {
        out.textContent = "Das Speichern hat nicht geklappt.";
      }
    },
  });
  const root = h(
    "details",
    { id: "cards-port", class: "set-more" },
    h("summary", { text: "Karten einlesen und ausgeben" }),
    h("p", {
      class: "meta",
      id: "port-how",
      text:
        "Füge eine Liste ein: je Zeile Frage und Antwort, getrennt mit Tabulator (wie aus Anki), Semikolon oder Komma. " +
        `Oder wähle eine Datei (.txt, .csv). Höchstens ${MAX_IMPORT_LINES} Zeilen, nur Text.`,
    }),
    h("label", { for: "port-text", text: "Liste" }),
    list,
    h("p", { class: "controls" }, h("label", { class: "filebtn" }, "Datei wählen", file)),
    preview,
    msg,
    cards.length ? h("p", { class: "controls" }, copy, keep) : "",
    out,
  );
  return root;
}

// Schritte kamen dazu oder fielen weg (lesson-view.js, saveEdited): Marken «kennst du schon» und «Zum Schritt N» im Fehlerheft wandern mit,
// bevor die Ansicht neu zeichnet (Prüfung 12, B-1). map: alte → neue Nummer im gespeicherten Stand. Schlägt nie fehl.
export const stepsMoved4 = (ctx, id, map) =>
  learn4Moves(ctx.extrasOf?.(id), map)
    ? Promise.resolve(ctx.changeExtras?.(id, (x) => moveLearn4Steps(x, map))).catch(() => {})
    : Promise.resolve();

// Vorwissens-Check in der Lektion (aus lesson-view.js): bekannte Schritte markieren; vor dem ersten Abspielen einer neuen Lektion
// (nicht bei Rückblick, Sprung oder Entwurf, Einstellung, Standard aus) die Karte bauen und das Abspielen anhalten. → priorCard oder null
export function priorPart(ctx, cur, lesson, { recap, seen, stepBtns, again }) {
  const { h, translator, state } = ctx;
  for (const i of knownSteps(ctx.extrasOf?.(cur.id)))
    stepBtns[i]?.appendChild(h("span", { class: "known-tag", text: translator.text("kennst du schon") }));
  const l4 = learn4Of(ctx.extrasOf?.(cur.id));
  if (recap || cur.draft || Number.isInteger(cur.startAt) || !priorWanted({ settings: state.settings, learn: ctx.learnMode?.(), lesson, seen, l4 }))
    return null;
  cur.play = false;
  const start = (i) => {
    cur.startAt = i;
    cur.play = true;
    again();
  };
  return priorCard(ctx, cur, lesson, { start });
}
