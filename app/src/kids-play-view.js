// Freies Üben im Kindermodus (25.12.2026): Quiz, Karten und «Selber legen» zum Antippen. Nichts wird gespeichert oder gesendet,
// Picos Fragen des Tages bleiben unberührt. t: gemeinsame Helfer aus pico-view.js; home(): zurück zur Startseite.
import { art, artFor, mark, ear, COLORS } from "./kids-art.js";
import { mixed, artTopics } from "./kids-play.js";

const SAY = {
  literal: { ask: "Wähle eine Antwort.", nope: "Diese Antwort ist nicht richtig. Wähle eine andere Antwort.", yes: "Richtig.",
    no: "Diese Antwort ist nicht richtig.",
    quizDone: "Alle Fragen sind fertig.", cardsDone: "Alle Karten sind fertig.", put: "Tippe die Teile der Reihe nach an.", fits: "Die Reihenfolge stimmt.",
    off: "Die Reihenfolge stimmt noch nicht. Tippe ein Teil an, um es wegzunehmen.", think: "Überlege dir zuerst die Antwort. Drehe dann die Karte um." },
  teen: { ask: "Was stimmt?", nope: "Nicht richtig.", yes: "Richtig.", no: "Nicht richtig.", quizDone: "Fertig.", cardsDone: "Alle Karten gewusst.",
    put: "Tipp die Teile der Reihe nach an.", fits: "Stimmt.", off: "Noch nicht richtig. Tipp ein Teil an, um es wieder wegzunehmen.",
      think: "Erst überlegen, dann umdrehen." },
  kid: { ask: "Was meinst du?", nope: "Das war es noch nicht. Probier eine andere!", yes: "Genau!", no: "Knapp daneben. Jetzt wissen wir es.",
    quizDone: "Das hast du durchgezogen!", cardsDone: "Der Stapel ist leer!", put: "Tipp die Teile der Reihe nach an.", fits: "Stimmt genau!",
    off: "Noch nicht ganz. Tipp ein Teil an, um es wieder wegzunehmen.", think: "Überleg zuerst. Dann dreh die Karte um." },
};

// Eine Antwort mit Farbe, Form und eigenem Vorlesen; auch für «Pico fragt» (6–8) und die Ratefrage
export function answerRow(t, i, content, { act, right = null, run, lines = null }) {
  const { h, doc } = t;
  const btn = h("button", { type: "button", class: "pico-choice k-ans", "data-act": act, style: `--c:${COLORS[i % COLORS.length]}`, onclick: () => run(btn),
    ...(right === null ? {} : { "data-right": String(right) }) }, mark(doc, i), content);
  const say = lines && t.canSpeak ? h("button", { type: "button", class: "pico-read small k-ear-btn", "data-act": "kids-ear",
    "aria-label": `Vorlesen: ${lines.map((l) => l.text).join(" ")}`, onclick: () => t.speak(lines) }, ear(doc)) : "";
  return { row: h("div", { class: "pico-choice-row" }, btn, say), btn };
}
export const backButton = (t, run) => t.h("button", { type: "button", class: "k-back", "data-act": "kids-back", onclick: run },
  t.h("span", { "aria-hidden": "true", text: "←" }), " ", t.h("span", { text: "Zurück" }));

export function createPlay(t, box, home) {
  const { h, doc, own, big } = t, say = SAY[t.literal ? "literal" : t.mirror ? "teen" : "kid"];
  const figure = h("div", { class: "pico-figure-box" }), bubble = h("p", { class: "pico-bubble", "aria-live": "polite" }), body = h("div",
    { class: "pico-answer" });
  const count = h("p", { class: "meta pico-count", role: "status" }), bar = h("div", { class: "k-bar", "aria-hidden": "true" });
  const read = h("button", { type: "button", class: "pico-read", "data-act": "kids-read", text: "Vorlesen",
    onclick: () => t.speak(t.linesOf(bubble, ...body.querySelectorAll(".k-feedback, .k-flipped"))) });
  const stage = h("div", { class: "pico-stage" }, figure, h("div", { class: "pico-talk" }, bubble, t.canSpeak ? read : ""));
  figure.hidden = t.mirror;
  const show = (mood, ...parts) => {
    if (!t.mirror) figure.replaceChildren(t.figure(mood));
    bubble.replaceChildren(...parts.map((p) => (typeof p === "string" ? h("span", { text: p }) : p)));
  };
  const progress = (done, total) => bar.replaceChildren(...Array.from({ length: total }, (_, i) => h("i", { class: i < done ? "on" : "" })));
  const question = (side) => h("p", { class: "pico-question" }, own(side));
  const open = (name) => {
    stage.hidden = false;
    box.setAttribute("aria-label", name);
    box.replaceChildren(h("div", { class: "head" }, backButton(t, home), h("h2", { class: "hand", text: name }), count), bar, stage, body);
  };
  const row = (...kids) => h("p", { class: "pico-row" }, ...kids);
  function end(text, note, again) {
    stage.hidden = true; count.textContent = "";
    const head = h("p", { class: "k-end-title hand", text });
    const all = h("div", { id: "kids-end", class: "k-end", tabindex: "-1" }, t.mirror ? "" : t.figure("happy"), head, note ? h("p", { text: note }) : "",
      row(big("Nochmals", "kids-again-all", again), big("Etwas anderes machen", "kids-home", home, "pico-btn primary")));
    body.replaceChildren(all);
    all.focus?.();
    t.auto(head);
  }

  // list(): die Fragen, bei «Nochmals» neu gemischt
  function quiz(list) {
    const items = list();
    let hits = 0;
    open("Quiz");
    const ask = (k) => {
      if (k >= items.length) { progress(k, items.length); end(say.quizDone, `${hits} von ${items.length} auf Anhieb richtig.`, () => quiz(list)); return; }
      const x = items[k];
      let missed = false, done = false;
      count.textContent = `Frage ${k + 1} von ${items.length}`; progress(k, items.length);
      show("ask", say.ask, question(x.q));
      const group = h("div", { class: "pico-choices k-answers", role: "group", "aria-label": "Antworten" }), feedback = h("div",
        { class: "k-feedback", role: "status" }), foot = row();
      const right = x.options.find((o) => o.right);
      const pick = (o, btn) => {
        if (done || btn.getAttribute("aria-disabled") === "true") return;
        if (!o.right) { btn.classList.add("nope"); btn.setAttribute("aria-disabled", "true"); }
        if (!o.right && t.small) {
          missed = true; show("oops", say.nope, question(x.q)); t.auto(bubble.firstChild);
          btn.scrollIntoView?.({ block: "nearest" }); return; } // 6–8: nochmals probieren
        done = true;
        if (o.right && !missed) hits++;
        group.dataset.done = "1";
        rows.forEach(({ btn: b }, i) => { b.setAttribute("aria-disabled", "true"); if (x.options[i].right) b.classList.add("yes"); });
        show(o.right ? "happy" : "oops", o.right ? say.yes : say.no, question(x.q));
        feedback.replaceChildren(o.right ? "" : h("p", {}, h("span", { text: "Richtig ist:" }), " ", own(right.side, "pico-right")),
          x.why ? h("p", {}, own({ text: x.why, language: x.q.language })) : "");
        const next = big(k + 1 < items.length ? "Nächste Frage" : "Fertig", "kids-next", () => ask(k + 1), "pico-btn primary");
        foot.replaceChildren(next); next.focus();
        progress(k + 1, items.length); t.auto(bubble.firstChild, feedback);
      };
      const rows = x.options.map((o, i) => answerRow(t, i, own(o.side), { act: "kids-answer", right: o.right, run: (b) => pick(o, b), lines: t.mirror ? null
        : [t.line(o.side)] }));
      group.append(...rows.map((r) => r.row));
      body.replaceChildren(group, feedback, foot);
      rows[0].btn.focus();
      t.auto(bubble);
    };
    ask(0);
  }

  function cards(list, lesson) {
    const total = list.length, pic = () => art(doc, artFor(lesson.title));
    let pile = [...list];
    open("Karten");
    stage.hidden = true;
    const turn = () => {
      if (!pile.length) { progress(total, total); end(say.cardsDone, "Jede Karte hast du einmal gewusst.", () => cards(list, lesson)); return; }
      const x = pile[0], left = pile.length;
      count.textContent = left === 1 ? "Noch 1 Karte" : `Noch ${left} Karten`; progress(total - left, total);
      const back = h("span", { class: "k-face k-back-face" }), hint = h("p", { class: "k-hint", text: say.think }), foot = h("div",
        { class: "pico-row k-two" }, hint);
      const front = h("span", { class: "k-face" }, pic(), own(x.front, "k-face-text"), h("small", { text: "Antippen zum Umdrehen" }));
      const heard = h("p", { class: "sr-only", role: "status" }); // die Karte ist ein Knopf: ohne dies bliebe die Antwort für Vorleseprogramme still
      const flip = h("button", { type: "button", class: "k-card", "data-act": "kids-flip" }, front, back);
      flip.addEventListener("click", () => {
        const on = flip.classList.toggle("on");
        front.setAttribute("aria-hidden", String(on));
        back.replaceChildren(...(on ? [pic(), own(x.back, "k-face-text k-flipped"), h("small", { text: "Antwort" })] : []));
        heard.replaceChildren(...(on ? [h("span", { text: "Antwort:" }), " ", own(x.back)] : []));
        const knew = () => { pile = pile.slice(1); turn(); }, again = () => { pile = [...pile.slice(1), x]; turn(); };
        foot.replaceChildren(...(on ? [big("Noch nicht gewusst", "kids-again", again), big("Gewusst", "kids-knew", knew, "pico-btn primary")] : [hint]));
        if (on) t.auto(back.querySelector(".k-flipped"));
      });
      const ask = t.canSpeak ? h("button", { type: "button", class: "pico-read", "data-act": "kids-read", text: "Vorlesen",
        onclick: () => t.speak(t.linesOf((flip.classList.contains("on") ? back : front).querySelector(".k-face-text"))) }) : "";
      body.replaceChildren(h("div", { class: "k-deck", "data-left": String(Math.min(left, 3)) }, flip), heard, foot, ask);
      flip.focus();
      t.auto(front.querySelector(".k-face-text"));
    };
    turn();
  }

  function order(o, lesson) {
    const n = o.items.length, all = [...o.items.keys()], pieces = mixed(all), pics = artTopics(o.items),
      side = (text) => ({ text, language: lesson.language === "en" ? "en" : "de" });
    let put = [];
    open("Selber legen");
    const piece = (i, act, run, cls = "") => h("button", { type: "button", class: `k-piece${cls}`, "data-act": act, style: `--c:${COLORS[i % COLORS.length]}`,
      onclick: run },
      pics ? art(doc, pics[i]) : mark(doc, i), own(side(o.items[i])), ...(cls ? [" ", h("span", { class: "sr-only",
        text: cls === " fits" ? "(liegt richtig)" : "(liegt noch falsch)" })] : []));
    const paint = (focus) => {
      const full = put.length === n, ok = full && put.every((v, i) => v === i);
      count.textContent = `${put.length} von ${n} gelegt`; progress(put.length, n);
      show(full ? (ok ? "happy" : "oops") : "ask", full ? (ok ? say.fits : say.off) : say.put, question(side(o.q)));
      const take = (at) => { put = put.filter((_, i) => i !== at); paint('[data-act="kids-put"]'); };
      const slots = h("ol", { class: "k-slots", "aria-label": "Deine Reihenfolge", style: `--n:${n}` }, ...all.map((_, i) => h("li", {}, i >= put.length
        ? h("span", { class: "k-slot", text: String(i + 1) })
        : ok ? h("span", { class: "k-piece yes", style: `--c:${COLORS[put[i] % COLORS.length]}` }, pics ? art(doc, pics[put[i]]) : mark(doc, put[i]),
          own(side(o.items[put[i]])))
          : piece(put[i], "kids-take", () => take(i), full ? (put[i] === i ? " fits" : " off") : ""))));
      const rest = pieces.filter((i) => !put.includes(i));
      body.replaceChildren(slots, ok
        ? h("div", { class: "k-feedback", role: "status" }, o.why ? h("p", {}, own(side(o.why))) : "",
          row(big("Fertig", "kids-home", home, "pico-btn primary")))
        : !rest.length ? ""
          : h("div", { class: "k-pieces", role: "group", "aria-label": "Teile", style: `--n:${n}` }, ...rest.map((i) => piece(i, "kids-put", () => {
          put = [...put, i];
          paint(put.length < n ? '[data-act="kids-put"]' : '[data-act="kids-home"], [data-act="kids-take"].off');
        }))));
      if (focus) body.querySelector(focus)?.focus();
      if (!put.length) t.auto(bubble); else if (full) t.auto(bubble.firstChild, body.querySelector(".k-feedback"));
    };
    paint('[data-act="kids-put"]');
  }
  return { quiz, cards, order };
}
