// «Pico ist neugierig» (Guy, 24.12.2026): nach den Fragen des Tages darf das Kind weiterlernen. Pico schlägt die nächsten Lektionen vor:
// die angefangene fertig ansehen, ein Folgethema aus den eigenen Lektionen oder ein eigenes Thema. Die Zahl der Wiederholungsfragen
// am Tag bleibt (Abstände statt Häufung); neue Lektionen haben keine Grenze (Entscheid Guy). Ein KI-Aufruf geht nur nach einem Tippen hinaus.
import { normalizeTitle } from "./schema.js";
import { generateQuick } from "./generate.js";
import { audienceOf } from "./pico.js";
import { stepCount, seenSteps } from "./step-count.js";
import { generateGuess, ensurePlay } from "./kids-make.js";
import { answerRow } from "./kids-play-view.js";

const MAX_NEW = 4;
const ready = (p) => !!p?.lastVisit || Object.keys(p?.cards ?? {}).length > 0;

// Vorschläge: höchstens eine angefangene Lektion, dann Folgethemen reihum aus den angefangenen Lektionen für Kinder, die zuletzt besuchte zuerst.
// Lektionen der Erwachsenen liefern nie Themen, auch wenn sie für Pico freigegeben sind.
export function nextOffers(lessons, progress) {
  const kids = (lessons ?? []).filter((l) => l?.audience === "kids");
  const begun = kids.filter((l) => ready(progress?.[l.id]))
    .sort((a, b) => String(progress[b.id].lastVisit ?? "").localeCompare(String(progress[a.id].lastVisit ?? "")));
  const half = begun.find((l) => seenSteps(l, progress[l.id].seen) < stepCount(l)); // gezählt wie in der Lektion (B-7)
  const have = new Set(kids.flatMap((l) => [normalizeTitle(l.title), normalizeTitle(l.topic)])), fresh = [];
  const rows = begun.map((l) => (Array.isArray(l.next) ? l.next : []));
  for (let i = 0; rows.some((r) => i < r.length); i++) {
    rows.forEach((r, k) => {
      const topic = String(r[i]?.topic ?? "").trim(), key = normalizeTitle(topic);
      if (!key || have.has(key) || fresh.length >= MAX_NEW) return;
      have.add(key);
      fresh.push({ kind: "new", title: topic, why: String(r[i].why ?? ""), from: { id: begun[k].id, title: begun[k].title }, lang: begun[k].language });
    });
  }
  return [...(half ? [{ kind: "open", id: half.id, title: half.title, lang: half.language }] : []), ...fresh];
}

// Darf hier eine Lektion entstehen? Nur mit KI-Zugriff, entsperrt und für eine feste Altersgruppe.
export const mayMake = ({ make }, locked) => !!make?.sample && !locked() && !!audienceOf(make.profile());

// Der Kasten unter «geschafft». Liefert null, wenn es nichts anzubieten gibt (dann bleibt der Schluss, wie er war).
// skip, hello: diese Lektion steht schon als Knopf darüber, und Pico sagt weiter seinen eigenen Satz.
// fresh: von der Startseite aus: nur neue Themen, auch ohne Vorschläge (eigenes Thema). answers: gemeinsame Helfer der Ansicht (Ratefrage).
// say(...Teile): Picos Sprechblase; read(Zeilen): Vorlesen-Knopf je Vorschlag oder null; lessons(): alle Lektionen, jetzt.
export function moreBox(ctx, { lessons, progress, locked, plain, literal = false, say, read, skip = "", hello = null, fresh = false, answers }) {
  const { h, view, win, openLesson, make, state } = ctx, doc = view.ownerDocument;
  const may = () => mayMake(ctx, locked);
  const offers = nextOffers(lessons(), progress).filter((o) => (o.kind === "open" ? !fresh && o.id !== skip : may()));
  if (!offers.length && !ctx.making && !(fresh && may())) return null;
  const box = h("div", { class: "pico-next-box" }), own = (t, lang) => h("strong", { translate: "no", lang: lang === "en" ? "en" : "de", text: t });
  const row = (btn, lines) => h("li", { class: "pico-choice-row" }, btn, read?.(lines) ?? "");
  const pick = (act, fn, cls, ...parts) => h("button", { type: "button", class: `pico-choice pico-offer${cls}`, "data-act": act, onclick: fn }, ...parts);

  // Warten auf die Lektion (25.12.2026): sie öffnet sich beim ersten fertigen Schritt. Steht schon eine Ratefrage da, springt nichts von selbst:
  // dann kommt ein Knopf. job: { topic, id, outline, steps, guess, over }
  function waiting(focus) {
    const job = ctx.making, note = h("p", { id: "pico-making", class: "pico-q2", role: "status" });
    const plan = h("ol", { class: "k-steps", "aria-label": "Schritte der Lektion" }), quiz = h("div", { id: "kids-guess", class: "k-guess" }), foot = h("p",
      { class: "pico-row" });
    const lang = make.contentLanguage() === "en" ? "en" : "de";
    note.tabIndex = -1;
    say(h("span", { translate: "no", text: `«${job.topic}»` }), plain ? ". " : ", wie spannend! ", "Deine Lektion entsteht gerade.");
    const go = () => openLesson(job.id, { play: !literal });
    let told = false; // ist alles da, sagt auch Pico nicht mehr «entsteht gerade» (26.12.2026, C-5)
    job.paint = () => {
      const end = job.part ? "Ein Teil der Lektion ist da. Der Rest kam nicht an." : "Deine Lektion ist fertig.";
      const text = job.id ? (job.over ? end : "Der erste Schritt ist da. Der Rest entsteht, während du schaust.")
        : job.guess ? "Sobald der erste Schritt da ist, erscheint hier ein Knopf."
          : literal ? "Danach öffnet sich die Lektion. Drück dort auf «Wiedergabe»." : "Sobald der erste Schritt da ist, geht es los.";
      if (note.textContent !== text) note.replaceChildren(h("span", { text }));
      if (job.id && job.over && !told) {
        told = true;
        say(h("span", { translate: "no", text: `«${job.topic}»` }), plain ? ". " : " – schau mal! ", "Du kannst deine Lektion jetzt ansehen.");
      }
      plan.hidden = !job.outline.length;
      plan.replaceChildren(...job.outline.map((t, i) => h("li", { class: i < job.steps ? "on" : "" }, h("span",
        { class: "pico-tick", "aria-hidden": "true", text: i < job.steps ? "✔" : "" }),
        h("span", { translate: "no", lang, text: t }), i < job.steps ? h("span", { class: "sr-only", text: "(fertig)" }) : "")));
      if (job.guess && !quiz.childNodes.length) drawGuess(job, quiz, lang, foot);
      if (job.id && !foot.childNodes.length) {
        foot.append(h("button", { type: "button", class: "pico-btn primary", "data-act": "kids-first", onclick: go, text: job.over ? "Lektion ansehen"
          : "Schritt 1 ansehen" }));
      } else if (job.id && job.over) foot.firstChild.textContent = "Lektion ansehen";
    };
    job.fail = (error) => { greet(); choose(error); }; // im Kasten, der gerade dasteht (nach «Zurück» ist es ein neuer)
    box.replaceChildren(quiz, note, foot, plan);
    job.paint();
    if (focus) note.focus();
  }
  function drawGuess(job, quiz, lang, foot) {
    const g = job.guess, side = (text) => h("span", { translate: "no", lang, text }), feedback = h("div", { class: "k-feedback", role: "status" });
    const lead = literal || plain ? "Schätz mal, während die Lektion entsteht" : "Rate mal, während Pico zeichnet";
    const list = h("div", { class: "pico-choices k-answers", role: "group", "aria-label": "Antworten" });
    const rows = g.options.map((text, i) => answerRow(answers, i, side(text), { act: "kids-guess", lines: plain ? null : [{ text, language: lang }],
      run: (btn) => {
      if (list.dataset.done) return;
      list.dataset.done = "1"; job.picked = i;
      rows.forEach(({ btn: b }, k) => { b.setAttribute("aria-disabled", "true"); if (k === g.correct) b.classList.add("yes"); });
      if (i !== g.correct) btn.classList.add("nope");
      feedback.replaceChildren(h("p", {}, h("span", { text: i === g.correct ? "Richtig." : "Richtig ist:" }), " ", i === g.correct ? ""
        : side(g.options[g.correct])), h("p", {}, side(g.why)));
      if (again) return;
      foot.querySelector("button")?.focus();
      answers.auto(feedback);
    } }));
    list.append(...rows.map((r) => r.row));
    const again = Number.isInteger(job.picked); // nach «Zurück»: die Antwort und ihre Auflösung stehen noch da
    if (again) rows[job.picked].btn.click();
    quiz.append(h("h3", { class: "hand", text: lead }), h("p", { class: "pico-question" }, side(g.q)), list, feedback);
    if (!again) answers.auto(quiz.querySelector("h3"), quiz.querySelector(".pico-question"));
  }
  function choose(error = "") {
    const list = h("ul", { id: "pico-more", class: "pico-offers", "aria-label": "Weiterlernen" });
    for (const o of offers) {
      const language = o.lang === "en" ? "en" : "de";
      if (o.kind === "open") {
        const why = literal ? "Du hast diese Lektion angefangen. Sieh dir den Rest an." : "Schau die Lektion fertig an.";
        const open = () => openLesson(o.id, { play: true });
        list.append(row(pick("pico-continue", open, " first", own(o.title, o.lang), h("span", { text: why })), [{ text: o.title, language }, { text: why }]));
      } else {
        const why = h("span", { translate: "no", lang: language, text: o.why });
        list.append(row(pick("pico-new", () => create(o.title, o.from), "", own(o.title, o.lang), why), [{ text: `${o.title}. ${o.why}`, language }]));
      }
    }
    const form = may() ? ownForm() : null;
    const only = fresh && !offers.length; // nichts sonst zur Wahl: das Feld steht gleich da
    if (only && form) form.hidden = false;
    else if (form) {
      const label = literal ? "Eigenes Thema" : "Etwas ganz anderes";
      const hint = literal ? "Schreib ein Thema in das Feld." : "Schreib, was dich interessiert.";
      const show = (ev) => { form.hidden = false; ev.currentTarget.setAttribute("aria-expanded", "true"); form.querySelector("input").focus(); };
      const btn = pick("pico-own", show, "", h("strong", { text: label }), h("span", { text: hint }));
      btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "pico-own-form");
      list.append(row(btn, [{ text: label }, { text: hint }]));
    }
    const msg = h("p", { id: "pico-more-msg", class: "meta", role: "status" });
    box.replaceChildren(...[only ? null : list, form, msg].filter(Boolean));
    if (error) { msg.textContent = error; box.querySelector("button")?.focus(); }
  }
  function ownForm() {
    const field = h("input", {
      id: "pico-topic", type: "text", maxlength: "200", autocomplete: "off", "aria-label": "Dein Thema", placeholder: "Zum Beispiel: Dinosaurier",
    });
    const send = (ev) => {
      ev.preventDefault();
      const topic = field.value.trim(), key = normalizeTitle(topic);
      if (!topic) { field.focus(); return; }
      const twin = lessons().find((l) => l.audience === "kids" && [normalizeTitle(l.title), normalizeTitle(l.topic)].includes(key));
      if (twin) openLesson(twin.id, { play: true }); else create(topic, null);
    };
    const go = h("button", { type: "submit", class: "pico-btn primary", text: literal ? "Lektion erstellen" : "Los geht’s" });
    const form = h("form", { id: "pico-own-form", class: "pico-row", onsubmit: send }, field, go);
    form.hidden = true;
    return form;
  }
  async function create(topic, from) {
    const profile = make.profile();
    if (ctx.making || locked() || !audienceOf(profile)) return; // ohne feste Zielgruppe entsteht hier nichts
    const job = ctx.making = { topic, id: null, outline: [], steps: 0, guess: null, over: false, part: false, paint() {}, fail() {} };
    // Nur weiter, wenn das Kind noch bei Pico wartet (auch nach einer Rückkehr); sonst liegt die Lektion unter «Pico etwas Neues zeigen».
    // Nach «Zurück» steht der Kasten noch in der ausgeblendeten Fläche: dann ist das Kind woanders (Quiz, Start) und bleibt dort.
    const waits = () => { const el = doc.getElementById("pico-making"); return !!el && !el.closest("[hidden]"); };
    const here = () => waits() && win.location.hash !== "#lektion" && state.settings.purpose === "kids";
    const language = make.contentLanguage();
    const shown = () => !!doc.getElementById("kids-guess")?.childNodes.length
      || !!doc.querySelector('[data-act="kids-first"]');
    waiting(true);
    generateGuess(make.sample, { topic, profile, language }).then((g) => { if (g && !job.id && ctx.making === job) { job.guess = g; job.paint(); } });
    // «Ruhig und vorhersehbar»: kein Ton ohne Knopfdruck
    const session = make.live.start({ mayOpen: () => here() && !shown(), play: !literal, onReady: (id) => { job.id = id; if (shown()) job.paint(); } });
    const setOutline = (all) => { if (all.length >= job.outline.length) job.outline = all; }; // nach einem Abbruch wäre er kürzer
    let id = null, error = "", whole = false;
    try {
      const made = await generateQuick(make.sample, { topic, title: topic, profile, parentTitle: from?.title, today: make.today(),
        length: make.lessonLength(), language, clear: make.clearMode(),
        onDraft: (l, info) => { setOutline(info?.outline ?? []); job.steps = l.steps.length; job.paint(); session.draft(l, info); } });
      whole = !made.incomplete;
      id = await session.finish(made.lesson, { incomplete: made.incomplete, noAppendix: made.noAppendix });
      // Die Verbindung auf der Tafel; die eben gespeicherte Lektion steht als einzige bekannte da: so trifft der Titel nie eine der Erwachsenen.
      if (from && ctx.store.ready) await ctx.store.linkTerm(from.id, topic, null, [{ id, title: topic }]).catch(() => {});
    } catch (e) {
      if (session.hasDraft()) id = await session.finish(null, { incomplete: true }).catch(() => null); // was da ist, bleibt
      else if (!id) error = make.messageOf(e);
    }
    ctx.making = null;
    const lesson = whole && ctx.allLessons().find((l) => l.id === id);
    if (lesson) ensurePlay(ctx, lesson, locked); // Quiz und Reihenfolge liegen dann bereit
    if (!here()) { ctx.madeError = error; ctx.made?.(); return; } // die Wand zeigt sie; ein Fehler steht beim nächsten «Etwas Neues» da
    if (id && shown()) {
      const titles = lesson ? lesson.steps.map((s) => String(s.title ?? "")) : null;
      Object.assign(job, { id, over: true, part: !whole }, titles ? { outline: titles, steps: titles.length } : {});
      job.paint(); return;
    }
    if (id) { if (!session.opened()) await openLesson(id, { play: !literal }); return; }
    job.fail(error);
  }
  const greet = () => say(hello
    ?? (plain ? "Möchtest du weiterlernen? Dann wähle ein Thema." : "Das hat Spass gemacht! Was zeigst du mir als Nächstes?"));
  if (ctx.making) waiting(false); else { greet(); choose(ctx.madeError); ctx.madeError = ""; }
  return box;
}
